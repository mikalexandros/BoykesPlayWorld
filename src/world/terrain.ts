import { BufferGeometry, Color, DataTexture, Float32BufferAttribute, HalfFloatType, DataUtils, LinearFilter, Mesh, RedFormat } from 'three';
import { clamp, lerp, noise2, smoothstep } from '../core/noise';
import type { Region } from '../game/board';
import type { PathSample, WorldMap } from './islandMap';
import { clay } from './materials';

export const BOUNDS = { minX: -92, maxX: 88, minZ: -128, maxZ: 88 };
const SEA_FLOOR = -6;

const GROUND: Record<Region, [number, number]> = {
  strand: [0x69b04c, 0x9cc957], jungle: [0x2f9a4c, 0x5dbb46], kloof: [0x40994e, 0x74bb52],
  grot: [0x459c60, 0x78b95e], eilanden: [0x5cb056, 0x98cd5c], top: [0x58aa4c, 0xa4c654],
};

const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };

export class Terrain {
  readonly mesh: Mesh;
  readonly depthMap: DataTexture;
  private grid = new Map<number, PathSample[]>();

  constructor(private world: WorldMap) {
    for (const s of world.samples) {
      const cx = Math.floor(s.x / 8), cz = Math.floor(s.z / 8);
      for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) {
        const k = (cx + i) * 1000 + cz + j;
        this.grid.get(k)?.push(s) ?? this.grid.set(k, [s]);
      }
    }
    this.mesh = this.buildMesh();
    this.depthMap = this.buildDepthMap();
  }

  /** Dichtstbijzijnde punt van een pad (binnen ±16 eenheden), met afstand. */
  nearest(x: number, z: number, filter?: (s: PathSample) => boolean): { s: PathSample; d: number } | null {
    let best: PathSample | null = null, bd = Infinity;
    for (const s of this.grid.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) ?? []) {
      if (filter && !filter(s)) continue;
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    return best && { s: best, d: Math.sqrt(bd) };
  }

  height(x: number, z: number): number {
    const coast = noise2(x * 0.11, z * 0.11) * 2.6 + noise2(x * 0.31, z * 0.31) * 0.9;
    let h = SEA_FLOOR;
    for (const b of this.world.def.blobs) {
      const d = (Math.hypot(x - b.x, z - b.z) + coast) / b.r;
      if (d < 1.15) h = smax(h, lerp(SEA_FLOOR, b.h, smoothstep(1.1, 0.42, d)), 2);
    }
    const ground = this.nearest(x, z, (s) => s.style === 'ground');
    if (ground) {
      const { s, d } = ground;
      h = smax(h, lerp(SEA_FLOOR, s.y + 0.2, smoothstep(s.radius + 1.5, s.radius * 0.5, d + coast)), 1.5);
    }
    if (h > 1) h += Math.max(0, noise2(x * 0.17 + 4, z * 0.17)) * Math.min(1.6, (h - 1) * 0.6);
    // Terrassen geven kliffen een uitgesneden silhouet.
    if (h > 3.2) {
      const step = 2.6, f = h / step, i = Math.floor(f);
      h = lerp(h, (i + smoothstep(0.35, 0.75, f - i)) * step, 0.8);
    }
    const near = this.nearest(x, z);
    if (near) {
      const { s, d } = near;
      if (s.style === 'ground') h = lerp(h, s.y - 0.12, smoothstep(5, 2.5, d));
      else if (d < 4) h = Math.min(h, lerp(s.y - 1.5, h, smoothstep(2.2, 4, d)));
      if (ground && s.style !== 'ground' && ground.d < 2.6) h = Math.max(h, lerp(h, ground.s.y - 0.12, smoothstep(2.6, 1.6, ground.d)));
    }
    return h;
  }

  private buildMesh(): Mesh {
    const step = 0.8, nx = Math.round((BOUNDS.maxX - BOUNDS.minX) / step), nz = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / step);
    const pos: number[] = [], col: number[] = [], path: number[] = [], idx: number[] = [];
    const c = new Color(), a = new Color(), b = new Color();
    for (let j = 0; j <= nz; j++) for (let i = 0; i <= nx; i++) {
      const x = BOUNDS.minX + i * step, z = BOUNDS.minZ + j * step, near = this.nearest(x, z);
      pos.push(x, this.height(x, z), z);
      const [lo, hi] = GROUND[near?.s.region ?? (z < -30 ? 'top' : z < 10 ? 'grot' : 'jungle')];
      c.lerpColors(a.setHex(lo), b.setHex(hi), clamp(0.5 + noise2(x * 0.13, z * 0.13) * 0.7)).toArray(col, col.length);
      path.push(near && near.s.style === 'ground' ? smoothstep(3.4, 1.2, near.d) : 0);
    }
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const p = j * (nx + 1) + i, q = p + nx + 1;
      if (Math.max(pos[p * 3 + 1], pos[p * 3 + 4], pos[q * 3 + 1], pos[q * 3 + 4]) < SEA_FLOOR + 0.3) continue;
      idx.push(p, q, p + 1, p + 1, q, q + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    g.setAttribute('color', new Float32BufferAttribute(col, 3));
    g.setAttribute('aPath', new Float32BufferAttribute(path, 1));
    g.setIndex(idx);
    g.computeVertexNormals();
    const mesh = new Mesh(g, clay({
      rim: 0.12,
      attributesGLSL: { vertex: 'attribute float aPath; varying float vPath;', assign: 'vPath = aPath;', fragment: 'varying float vPath;' },
      colorGLSL: /* glsl */ `
        float n = fbm(vWP.xz*.55), fine = fbm(vWP.xz*2.3);
        float up = normalize(vWN).y;
        // Gras met kwaststreken
        float dab = smoothstep(.52,.58, vn(vWP.xz*vec2(1.1,2.6) + n*3.));
        vec3 cc = diffuseColor.rgb * (.9 + .16*n + .1*dab);
        // Zand langs het water, met natte rand
        float sandLine = 1.55 + (n-.5)*1.6;
        vec3 sand = mix(vec3(.93,.70,.38), vec3(1.,.83,.53), smoothstep(.3,.7,fine));
        sand *= 1. - .07*smoothstep(.45,.5, abs(fract(vWP.z*.55 + vn(vWP.xz*.4)*2.2)-.5)*1.1);
        sand = mix(sand*vec3(.70,.66,.62), sand, smoothstep(.12,.42, vWP.y + (n-.5)*.3));
        cc = mix(sand, cc, smoothstep(sandLine-.05, sandLine+.12, vWP.y));
        // Rots op steile stukken, in geschilderde lagen
        vec3 rock = rockColor(vWP, fine);
        float steep = 1. - smoothstep(.68,.76, up + (fine-.5)*.16);
        cc = mix(cc, rock, steep * smoothstep(.2,1.2,vWP.y));
        // Groene rand die over de klif hangt
        cc = mix(cc, diffuseColor.rgb*.72, steep*(1.-steep)*2.2*step(1.8,vWP.y));
        // Aangestampt pad
        float pathM = smoothstep(.34,.46, vPath + (fine-.5)*.5);
        vec3 dirt = mix(vec3(.86,.62,.36), vec3(.97,.78,.49), smoothstep(.35,.65,fine));
        cc = mix(cc, dirt, pathM * (1.-steep));
        // Grotvloer: paars gesteente in de berg
        float cave = smoothstep(28.,25.5,vWP.x)*smoothstep(-.5,2.,vWP.x)*smoothstep(-.6,-2.2,vWP.z)*smoothstep(-16.5,-14.5,vWP.z)*smoothstep(11.,9.5,vWP.y);
        cc = mix(cc, mix(vec3(.17,.11,.33),vec3(.29,.19,.47),fine)*(1.+.7*pathM*(1.-steep)), cave);
        // Onderwater
        cc = mix(cc, vec3(.55,.80,.66), smoothstep(-.1,-3.,vWP.y)*.7);
        diffuseColor.rgb = cc;`,
    }));
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }

  /** Hoogtekaart voor de watershader: bepaalt kleurdiepte en schuim langs elke kust. */
  private buildDepthMap(): DataTexture {
    const w = 360, h = 416, data = new Uint16Array(w * h);
    for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
      data[j * w + i] = DataUtils.toHalfFloat(this.height(
        lerp(BOUNDS.minX, BOUNDS.maxX, (i + 0.5) / w), lerp(BOUNDS.minZ, BOUNDS.maxZ, (j + 0.5) / h)));
    }
    const t = new DataTexture(data, w, h, RedFormat, HalfFloatType);
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }
}
