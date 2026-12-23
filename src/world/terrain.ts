import { BackSide, BufferGeometry, Color, DataTexture, Float32BufferAttribute, HalfFloatType, DataUtils, LinearFilter, Mesh, RGFormat, type MeshToonMaterial } from 'three';
import { clamp, lerp, noise2, smoothstep } from '../core/noise';
import type { Region } from '../game/board';
import { STAGE } from './kit';
import type { PathSample, WorldMap } from './islandMap';
import { clay } from './materials';

export const BOUNDS = { minX: -92, maxX: 88, minZ: -128, maxZ: 88 };
const SEA_FLOOR = -6, GRID = 0.5, STEP = 2.7;

/** Kleurstemming per gebied: gras diep, gras licht, tint van de rots. `sand` = hoogte tot waar het strand loopt, `bloom` = hoeveelheid bloesem in het gras. */
const MOOD: Record<Region, { deep: number; light: number; rock: number; sand: number; bloom: number }> = {
  strand: { deep: 0x1f9a6c, light: 0x9fd85e, rock: 0xffe6c8, sand: 2.35, bloom: 0.35 },
  jungle: { deep: 0x067a5e, light: 0x55c765, rock: 0xf4d6e6, sand: 1.3, bloom: 0.3 },
  kloof: { deep: 0x258c6e, light: 0x9ad968, rock: 0xffd2a0, sand: 1.1, bloom: 0.4 },
  grot: { deep: 0x1c9088, light: 0x7be0a4, rock: 0xd6cbf8, sand: 1.1, bloom: 0.45 },
  eilanden: { deep: 0x0f938c, light: 0x7fe3ac, rock: 0xffe4d6, sand: 1.25, bloom: 0.4 },
  top: { deep: 0x2a9c78, light: 0xa9e27a, rock: 0xffe3d6, sand: 1.1, bloom: 1 },
};
const REGIONS = Object.keys(MOOD) as Region[];
const TINT = REGIONS.map((r) => ({ ...MOOD[r], deep: new Color(MOOD[r].deep), light: new Color(MOOD[r].light), rock: new Color(MOOD[r].rock) }));

/** Nissen waarin de watervallen vrij omlaag vallen: x, zuidgrens, lip, breedte en bodem (null = padhoogte ter plaatse). */
const FALLS: [number, number, number, number, number | null][] = [[50, 18, 15.4, 8, -1.2], [-30, -18, 5.2, 4.5, -1.2], [4, -58, 24, 5, null], [-22, -44, 11.4, 3.5, null]];

const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** Kussenprofiel: steil aan de voet, bol en rustig naar boven toe. */
const pillow = (f: number) => 1 - (1 - Math.min(1, f / 0.9)) ** 2;

/** Padpunt met doorlopende maat langs het pad (in eenheden), helling en gebiedsnummer. */
interface Mark { s: PathSample; at: number; rise: number; region: number }
/** Alles wat het land van de omliggende paden moet weten, in één rondgang verzameld. */
interface Probe { near: Mark | null; nearD: number; ground: Mark | null; groundD: number; pathY: number; level: number; /** Hoogste land dat het pad erachter nog niet voor de camera verstopt. */ sight: number; /** 0 = hier komen twee paden samen. */ calm: number; mood: Float32Array }

export class Terrain {
  readonly mesh: Mesh;
  readonly depthMap: DataTexture;
  private grid = new Map<number, Mark[]>();
  private out: Probe = { near: null, nearD: 0, ground: null, groundD: 0, pathY: 0, level: 0, sight: 99, calm: 1, mood: new Float32Array(REGIONS.length) };

  constructor(readonly world: WorldMap) {
    let at = 0;
    world.samples.forEach((s, i, all) => {
      const a = all[i - 1]?.route === s.route ? all[i - 1] : s, b = all[i + 1]?.route === s.route ? all[i + 1] : s;
      at = a === s ? 0 : at + Math.hypot(s.x - a.x, s.z - a.z);
      const mark: Mark = { s, at, region: REGIONS.indexOf(s.region), rise: (b.y - a.y) / (Math.hypot(b.x - a.x, b.z - a.z) || 1) };
      const cx = Math.floor(s.x / 8), cz = Math.floor(s.z / 8);
      for (let p = -2; p <= 2; p++) for (let q = -2; q <= 2; q++) {
        const k = (cx + p) * 1000 + cz + q;
        this.grid.get(k)?.push(mark) ?? this.grid.set(k, [mark]);
      }
    });
    const nx = Math.round((BOUNDS.maxX - BOUNDS.minX) / GRID) + 1, nz = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / GRID) + 1;
    const h = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = this.height(BOUNDS.minX + i * GRID, BOUNDS.minZ + j * GRID);
    const wide = this.blur(h, nx, nz, 7);
    this.mesh = this.buildMesh(h, wide, nx, nz);
    this.depthMap = this.buildCoast(h, nx, nz);
  }

  /** Dichtstbijzijnde punt van een pad (binnen ±16 eenheden), met afstand. */
  nearest(x: number, z: number, filter?: (s: PathSample) => boolean): { s: PathSample; d: number } | null {
    let best: PathSample | null = null, bd = Infinity;
    for (const { s } of this.grid.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) ?? []) {
      if (filter && !filter(s)) continue;
      const d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < bd) { bd = d; best = s; }
    }
    return best && { s: best, d: Math.sqrt(bd) };
  }

  /** Vloeiend gewogen omgeving: gewichten lopen naar nul binnen het zoekbereik, dus nergens een naad. */
  private probe(x: number, z: number): Probe {
    const o = this.out, m = o.mood.fill(0);
    let nd = Infinity, gd = Infinity, w = 0.012, level = w * 1.4, pw = 0, py = 0, sight = 99, other = Infinity;
    o.near = o.ground = null;
    m[REGIONS.indexOf(z < -34 ? 'top' : z < 0 ? 'grot' : x > 0 && z < 50 ? 'jungle' : 'strand')] = w;
    for (const mark of this.grid.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) ?? []) {
      const s = mark.s, d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < nd) { nd = d; o.near = mark; }
      if (s.style === 'ground' && d < gd) { gd = d; o.ground = mark; }
      if (d < 256) {
        const e = 1 - d / 256, k = e * e * e * e * e;
        m[mark.region] += k;
        const south = z - s.z;
        if (south > 2) sight = Math.min(sight, s.y + 0.6 + (south - 2) * 0.32 + Math.max(0, Math.abs(x - s.x) - 1.5) * 0.45);
        if (s.style === 'ground') {
          w += k; level += k * s.y;
          // Padhoogte: vloeiend tussen meetpunten én tussen routes die bij elkaar komen.
          if (d < 40) { const e = d + 0.2, q = 1 / (e * e * e); pw += q; py += q * (s.y + clamp((x - s.x) * s.dx + (z - s.z) * s.dz, -1, 1) * mark.rise); }
        }
      }
    }
    if (o.ground && gd < 36) for (const { s, at } of this.grid.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) ?? []) {
      if (s.style === 'ground' && (s.route !== o.ground.s.route || Math.abs(at - o.ground.at) > 9)) other = Math.min(other, (s.x - x) ** 2 + (s.z - z) ** 2);
    }
    o.sight = sight; o.calm = smoothstep(0.3, 1.5, Math.sqrt(other) - Math.sqrt(gd));
    let sum = 0; for (const v of m) sum += v;
    for (let i = 0; i < m.length; i++) m[i] /= sum;
    o.nearD = Math.sqrt(nd); o.groundD = Math.sqrt(gd); o.level = level / w; o.pathY = pw ? py / pw : 0;
    return o;
  }

  height(x: number, z: number): number {
    const { near: n, nearD, ground: g, groundD, pathY, level, sight } = this.probe(x, z), near = n?.s, ground = g?.s;
    const coast = noise2(x * 0.1, z * 0.1) * 2.4 + noise2(x * 0.26, z * 0.26) * 0.7;
    let h = SEA_FLOOR, peak = SEA_FLOOR;
    for (const b of this.world.def.blobs) {
      const d = (Math.hypot(x - b.x, z - b.z) + coast) / b.r;
      if (d > 1.2) continue;
      if (b.h > 30) {
        // De toverberg: een ranke klok met zachte plooien die naar de top toe draaien.
        const a = Math.atan2(z - b.z, x - b.x), fold = Math.sin(a * 5 + d * 4.5) * 0.045 + Math.sin(a * 3 - d * 3 + 1) * 0.04;
        const q = clamp(1.12 - (d + fold * smoothstep(0.15, 0.6, d)) * 1.02);
        peak = lerp(SEA_FLOOR, b.h, 1 - (1 - q) ** 2.1 * (1 + 0.35 * q));
        peak = Math.min(peak, b.h - 0.6 + noise2(x * 0.2, z * 0.2) * 0.3);
      } else h = smax(h, lerp(SEA_FLOOR, b.h, smoothstep(1.12, 0.3, d)), 2.5);
    }
    if (ground) h = smax(h, lerp(SEA_FLOOR, ground.y + 0.2, smoothstep(ground.radius + 1.5, ground.radius * 0.38, groundD + coast)), 1.8);
    // Zandrichel onder de grotheuvel, zodat die niet als muur in zee staat maar een strandje met schuimrand heeft.
    if (ground && ground.region === 'grot' && !ground.route) h = Math.max(h, lerp(SEA_FLOOR, 0.95, smoothstep(14.4, 11.2, groundD + coast * 0.35) * smoothstep(31.4, 33.8, ground.t + coast * 0.2) * smoothstep(40.8, 37.6, ground.t + coast * 0.3)));
    if (h > 1) h += Math.max(0, noise2(x * 0.15 + 4, z * 0.15)) * Math.min(0.9, (h - 1) * 0.4);
    // Mollige treden: het pad ligt altijd boven op zo'n kussen.
    if (h > 1.6) {
      const f = (h - level - 0.75) / STEP, i = Math.floor(f);
      h = lerp(h, level + 0.75 + (i + pillow(f - i)) * STEP, smoothstep(1.6, 3.2, h) * 0.94);
      h += noise2(x * 0.22 + 31, z * 0.22) * 0.28;
    }
    h = smax(h, peak, 3);
    for (const [fx, fz, lip, w, base] of FALLS) {
      const side = Math.abs(x - fx) - w / 2;
      if (side < 2.8 && z < fz + 2 && z > fz - 26 && h < lip) h = lerp(h, Math.min(h, base ?? level + 0.3), smoothstep(2.8, 0.1, side) * smoothstep(lip - 0.2, lip - 1.8, h));
    }
    // Niets steekt voor een pad langs omhoog: de camera kijkt vanuit het zuiden mee.
    if (h > sight - 1.5) h = -smax(-h, -sight, 1.5);
    if (near) {
      if (near.style === 'ground') h = lerp(h, pathY - 0.12, smoothstep(5.6, 2.6, nearD));
      else if (nearD < 4) h = Math.min(h, lerp(near.y - 1.5, h, smoothstep(2.2, 4, nearD)));
      if (ground && near.style !== 'ground' && groundD < 2.6) h = Math.max(h, lerp(h, pathY - 0.12, smoothstep(2.6, 1.6, groundD)));
    }
    return h;
  }

  /** Schildert een landoppervlak: gebiedskleuren, padmaten en vorm. `form` geeft per punt steilte en bolling. */
  paint(g: BufferGeometry, form: (i: number) => [slope: number, bulge: number, shade: number], path = true) {
    const pos = g.attributes.position, n = pos.count, c = new Color();
    const light = new Float32Array(n * 3), deep = new Float32Array(n * 3), rock = new Float32Array(n * 3), way = new Float32Array(n * 4), shape = new Float32Array(n * 4), sand = new Float32Array(n * 2).fill(1);
    const mix = (key: 'light' | 'deep' | 'rock', mood: Float32Array, to: Float32Array, i: number) => {
      c.setRGB(0, 0, 0);
      TINT.forEach((t, k) => { c.r += t[key].r * mood[k]; c.g += t[key].g * mood[k]; c.b += t[key].b * mood[k]; });
      c.toArray(to, i * 3);
    };
    for (let i = 0; i < n; i++) {
      if (pos.getY(i) < -5) continue; // diepe zeebodem komt niet in beeld
      const x = pos.getX(i), z = pos.getZ(i), { ground, groundD, pathY, mood, calm } = this.probe(x, z), s = ground?.s;
      mix('light', mood, light, i); mix('deep', mood, deep, i); mix('rock', mood, rock, i);
      let at = 0, d = 9, side = 1, cave = 0;
      if (s && path) {
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = (x - s.x) * -s.dz + (z - s.z) * s.dx;
        at = ground!.at + along;
        // Waar de grond onder een brug wegzakt houdt het pad met een ronde rand op.
        d = Math.min(9, (Math.abs(along) < 0.6 ? Math.abs(across) : groundD) + Math.max(0, pathY - 0.4 - pos.getY(i)) * 4); side = Math.sign(across) || 1;
        if (!s.route) cave = smoothstep(32.5, 33.2, s.t) * smoothstep(39.4, 38.8, s.t) * smoothstep(7.4, 6.2, d) * smoothstep(s.y + 7.5, s.y + 5.5, pos.getY(i));
      }
      way.set([at, d, side, cave], i * 4);
      shape.set([...form(i), TINT.reduce((a, t, k) => a + t.bloom * mood[k], 0)], i * 4);
      sand[i * 2 + 1] = s && path ? calm : 1;
      // Het podiumeilandje krijgt een bloemenweitje met een strandje eromheen.
      sand[i * 2] = lerp(0.7, TINT.reduce((a, t, k) => a + t.sand * mood[k], 0), smoothstep(5, 9, Math.hypot(x - STAGE.x, z - STAGE.z)));
    }
    g.setAttribute('color', new Float32BufferAttribute(light, 3)); g.setAttribute('aDeep', new Float32BufferAttribute(deep, 3)); g.setAttribute('aRock', new Float32BufferAttribute(rock, 3));
    g.setAttribute('aWay', new Float32BufferAttribute(way, 4)); g.setAttribute('aShape', new Float32BufferAttribute(shape, 4)); g.setAttribute('aSand', new Float32BufferAttribute(sand, 2));
  }

  /** Zacht gemiddelde van de hoogte: het verschil met het echte land geeft bolling (rand van een klif) en luwte (voet). */
  private blur(h: Float32Array, nx: number, nz: number, r: number) {
    const pass = (src: Float32Array, lines: number, count: number, line: number, step: number) => {
      const out = new Float32Array(src.length);
      for (let j = 0; j < lines; j++) {
        const at = (i: number) => src[j * line + clamp(i, 0, count - 1) * step];
        let sum = 0;
        for (let k = -r - 1; k < r; k++) sum += at(k);
        for (let i = 0; i < count; i++) { sum += at(i + r) - at(i - r - 1); out[j * line + i * step] = sum / (2 * r + 1); }
      }
      return out;
    };
    return pass(pass(h, nz, nx, nx, 1), nx, nz, 1, nx);
  }

  private buildMesh(h: Float32Array, wide: Float32Array, nx: number, nz: number): Mesh {
    const soft = this.blur(h, nx, nz, 2), round = this.blur(this.blur(h, nx, nz, 1), nx, nz, 1), slope = new Float32Array(h.length);
    const pos = new Float32Array(h.length * 3), nor = new Float32Array(h.length * 3), idx: number[] = [], land = new Float32Array(h.length);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = BOUNDS.minX + i * GRID, z = BOUNDS.minZ + j * GRID;
      const gx = (soft[j * nx + Math.min(nx - 1, i + 1)] - soft[j * nx + Math.max(0, i - 1)]) / (2 * GRID), gz = (soft[Math.min(nz - 1, j + 1) * nx + i] - soft[Math.max(0, j - 1) * nx + i]) / (2 * GRID);
      const len = Math.hypot(gx, gz) || 1;
      slope[k] = len;
      // Op steile stukken telt het gladgestreken land, anders kartelt het raster.
      land[k] = lerp(h[k], round[k], smoothstep(0.45, 1, len));
      // Kliffranden bollen iets naar buiten, zodat het gras er echt overheen hangt.
      const out = land[k] > 1 ? clamp((land[k] - soft[k]) * 1.3, -0.2, 0.42) * smoothstep(0.4, 1.1, len) : 0;
      pos.set([x - gx / len * out, land[k], z - gz / len * out], k * 3);
    }
    for (let j = 0; j < nz - 1; j++) for (let i = 0; i < nx - 1; i++) {
      const p = j * nx + i, q = p + nx;
      if (Math.max(h[p], h[p + 1], h[q], h[q + 1]) < -3.4) continue; // te diep om door het water heen te zien
      // Kies de diagonaal die de hoogtelijn volgt: geen zaagtanden langs schuine kliffen.
      if (Math.abs(h[q] - h[p + 1]) <= Math.abs(h[p] - h[q + 1])) idx.push(p, q, p + 1, p + 1, q, q + 1);
      else idx.push(p, q, q + 1, p, q + 1, p + 1);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const even = this.blur(land, nx, nz, 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, gx = even[k + (i < nx - 1 ? 1 : 0)] - even[k - (i ? 1 : 0)], gz = even[k + (j < nz - 1 ? nx : 0)] - even[k - (j ? nx : 0)], len = Math.hypot(gx, 2 * GRID, gz);
      nor.set([-gx / len, 2 * GRID / len, -gz / len], k * 3);
    }
    g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
    g.setIndex(idx);
    this.paint(g, (i) => [slope[i], (h[i] - soft[i]) * 2, clamp((wide[i] - h[i]) * 0.55, -0.6, 1)]);
    const mat = landMaterial(), mesh = new Mesh(compact(g), mat);
    // Alleen vlakken die van de zon af liggen werpen schaduw: geen rafels op de lichte kant van kliffen.
    mat.shadowSide = BackSide;
    mesh.receiveShadow = mesh.castShadow = true;
    return mesh;
  }

  /** Kustkaart voor de zee: r = afstand tot de waterlijn (land is negatief), g = hoogte van de bodem. */
  private buildCoast(h: Float32Array, nx: number, nz: number): DataTexture {
    const d = new Float32Array(h.length).fill(1e3), at = (i: number, j: number) => d[clamp(j, 0, nz - 1) * nx + clamp(i, 0, nx - 1)];
    // Begin bij de waterlijn zelf, op de plek tussen twee punten waar de grond door nul gaat.
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, cross = (q: number, ok: boolean) => (ok && h[k] > 0 !== h[q] > 0 ? (h[k] / (h[k] - h[q])) * GRID : 1e3);
      const x = Math.min(cross(k - 1, i > 0), cross(k + 1, i < nx - 1)), z = Math.min(cross(k - nx, j > 0), cross(k + nx, j < nz - 1));
      if (Math.min(x, z) < 1e3) d[k] = 1 / Math.hypot(1 / Math.max(x, 1e-3), 1 / Math.max(z, 1e-3));
    }
    const seed = d.map((v) => (v < 1e3 ? 1 : 0));
    // Vegend in vier richtingen loopt de afstand vanaf de kust over de hele kaart uit.
    for (let pass = 0; pass < 8; pass++) for (let q = 0; q < nz; q++) for (let p = 0; p < nx; p++) {
      const i = pass & 1 ? nx - 1 - p : p, j = pass & 2 ? nz - 1 - q : q, k = j * nx + i; if (seed[k]) continue;
      const a = Math.min(at(i - 1, j), at(i + 1, j)), b = Math.min(at(i, j - 1), at(i, j + 1)), far = Math.abs(a - b) >= GRID;
      d[k] = Math.min(d[k], far ? Math.min(a, b) + GRID : (a + b + Math.sqrt(2 * GRID * GRID - (a - b) ** 2)) / 2);
    }
    const signed = this.blur(d.map((v, i) => (h[i] > 0 ? -v : v)), nx, nz, 1), data = new Uint16Array(h.length * 2);
    for (let i = 0; i < h.length; i++) { data[i * 2] = DataUtils.toHalfFloat(signed[i]); data[i * 2 + 1] = DataUtils.toHalfFloat(h[i]); }
    const t = new DataTexture(data, nx, nz, RGFormat, HalfFloatType);
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }
}

/** Laat hoekpunten vallen die geen enkel vlak gebruikt (de diepe zeebodem). */
function compact(g: BufferGeometry): BufferGeometry {
  const old = g.index!.array, to = new Int32Array(g.attributes.position.count).fill(-1), from: number[] = [];
  const idx = Array.from(old, (i) => (to[i] < 0 ? (to[i] = from.push(i) - 1) : to[i]));
  for (const [name, a] of Object.entries(g.attributes)) {
    const n = a.itemSize, out = new Float32Array(from.length * n);
    from.forEach((i, k) => { for (let c = 0; c < n; c++) out[k * n + c] = a.array[i * n + c]; });
    g.setAttribute(name, new Float32BufferAttribute(out, n));
  }
  g.setIndex(idx);
  return g;
}

/** Het geschilderde land: gras, bloesem, strand, rots en het ingelegde parelpad. Grotdak gebruikt hetzelfde materiaal met kijkgat. */
export function landMaterial(cutaway = false): MeshToonMaterial {
  return clay({
    rim: 0.14, cutaway,
    attributesGLSL: {
      vertex: 'attribute vec3 aDeep, aRock; attribute vec4 aWay, aShape; attribute vec2 aSand; varying vec3 vDeep, vRock; varying vec4 vWay, vShape; varying vec2 vSand;',
      assign: 'vDeep=aDeep; vRock=aRock; vWay=aWay; vShape=aShape; vSand=aSand;',
      fragment: /* glsl */ `varying vec3 vDeep, vRock; varying vec4 vWay, vShape; varying vec2 vSand;
        // Dichtstbijzijnde celpunt: xy = richting, z = afstand, w = willekeurig getal.
        vec4 spot(vec2 p){ vec2 i=floor(p), f=fract(p); vec4 r=vec4(0.,0.,9.,0.);
          for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float h=h21(i+o); vec2 q=o+.5+.36*sin(6.28*vec2(h,fract(h*17.3)))-f; float d=dot(q,q); if(d<r.z) r=vec4(q,d,h); }
          r.z=sqrt(r.z); return r; }
        float aa(float e){ float w=max(fwidth(e),1e-4); return smoothstep(-w,w,e); }
        vec3 candy(float h){ return h<.2 ? vec3(.98,.38,.44) : h<.38 ? vec3(.06,.62,.70) : h<.56 ? vec3(1.,.95,.88) : h<.72 ? vec3(.55,.33,.88) : h<.86 ? vec3(1.,.58,.22) : vec3(.22,.76,.58); }`,
    },
    colorGLSL: /* glsl */ `
      vec2 q = vWP.xz; float y = vWP.y;
      float n = fbm(q*.15), fine = fbm(q*1.6 + y*vec2(.9,-.7)), px = length(fwidth(q));
      vec2 off = vWN.xz/(length(vWN.xz)+.06);
      vec4 sp = spot(q*1.2 + off*min(vShape.x,4.)*.55); float lobe = .5 - sp.z;
      vec3 pale = diffuseColor.rgb;
      // Gras: brede gemaaide krullen in twee verwante tonen, met losse penseeltoetsen
      float curl = sin((q.x*.55 + q.y*.38) + n*9.) * .5 + .5;
      float tone = .22 + .34*n + .20*smoothstep(.36,.64,curl) + .10*fine - .30*max(vShape.z,0.) - .22*min(vShape.z,0.);
      vec3 cc = mix(vDeep, pale, clamp(tone,0.,1.));
      float near = 1. - smoothstep(.05,.13,px);
      vec2 bq = q*2.7 + n*2.; vec2 bi = floor(bq), bf = fract(bq)-.5; float bh = h21(bi);
      bf -= (vec2(bh,fract(bh*31.7))-.5)*.4; float ba = bh*1.2-.6 + n; bf = vec2(cos(ba)*bf.x-sin(ba)*bf.y, sin(ba)*bf.x+cos(ba)*bf.y);
      bf.x += bf.y*bf.y*1.6; float blade = (1.-smoothstep(.02,.05+px*2.,abs(bf.x)-.05*(.35-bf.y)))*(1.-smoothstep(.26,.32,abs(bf.y)))*step(.45,bh);
      cc = mix(cc, mix(vDeep, pale, step(.72,bh)*.9+.12), blade*near*.42);
      // Bloesem: tapijtjes van bloemblaadjes en losse bloemetjes
      float bed0 = fbm(q*.19+17.) + (vShape.w-1.)*.34 - .60 + lobe*.10, bloom = smoothstep(-.06,.10,bed0);
      float pa = atan(sp.y,sp.x)*5. + sp.w*20., petal = (.155+.05*cos(pa))*(.65+.6*fract(sp.w*9.1));
      float flower = (1.-smoothstep(-px*1.2-.012,px*1.2+.012, sp.z-petal))*step(1.-.16-.70*bloom, fract(sp.w*5.7));
      vec3 fc = mix(vec3(1.,.56,.72), vec3(1.,.93,.90), step(.5,fract(sp.w*23.))); fc = mix(fc, vec3(1.,.76,.36), step(.86,fract(sp.w*41.))*(1.-bloom));
      fc = mix(fc, vec3(1.,.80,.36), (1.-smoothstep(.045,.06+px,sp.z)));
      cc *= 1. - vec3(.16,.10,.06)*smoothstep(-.035,0.,bed0)*(1.-aa(bed0));
      cc = mix(cc, mix(mix(vec3(.93,.47,.63),vec3(1.,.68,.76),smoothstep(.3,.7,fine)), vec3(1.,.84,.86), smoothstep(-.1,.5,lobe)*.5), smoothstep(-.02,.10,bed0)*.8);
      cc = mix(cc, fc, flower*(1.-smoothstep(.12,.45,px)));
      // Strand: perzikzand met zachte windribbels en een natte parelrand
      vec3 sand = mix(vec3(.98,.75,.54), vec3(1.,.89,.70), smoothstep(.25,.75,n*.6+fine*.4));
      float rip = sin((q.y*1.5 + q.x*.5 + n*11.)*2.6); sand *= 1. + .06*rip*near;
      float grit = (1.-smoothstep(-px-.01,px+.01,sp.z-.05-.05*fract(sp.w*9.1)))*step(.80,fract(sp.w*5.7))*near; sand = mix(sand, mix(vec3(1.,.95,.90),vec3(.96,.52,.50),step(.5,fract(sp.w*19.))), grit*.8);
      sand = mix(sand, sand*vec3(.86,.72,.80), 1.-smoothstep(.10,.34,y+(n-.5)*.4));
      float ge = (y - vSand.x)*.8 - (n-.5)*1.5 + lobe*.30;
      float grass = aa(ge);
      sand *= 1. - vec3(.10,.17,.10)*(1.-grass)*smoothstep(-.20,0.,ge);
      cc = mix(cc, mix(pale,vec3(.92,1.,.62),.4), (1.-smoothstep(.02,.15,ge))*.6);
      cc = mix(sand, cc, grass);
      // Rots onder een geschulpte grasrand
      float lip = smoothstep(-.05,.25,vShape.y), re = vShape.x - 1.12 - lobe*(.15+.75*lip) - 1.4*(1.-smoothstep(vSand.x-.9,vSand.x+.3,y))*smoothstep(1.35,2.05,vSand.x+lobe*.5);
      float rockM = aa(re)*smoothstep(.0,.8,y+(fine-.5)*.5);
      vec3 rock = rockColor(vWP, fine)*vRock*.90;
      rock *= mix(vec3(1.), vec3(.66,.52,.80), smoothstep(.0,.9,vShape.z)*.75 + (1.-smoothstep(.0,.55,re))*lip*.55);
      cc = mix(cc, mix(pale,vec3(.92,1.,.62),.35), smoothstep(-.30,-.04,re)*lip*.65*grass);
      cc = mix(cc, rock, rockM);
      cc *= mix(vec3(1.), vec3(.74,.66,.92), clamp(vShape.z,0.,1.)*.5);
      // Suikertop van de toverberg, in druipende lobben
      vec2 mv = q - vec2(14.,-92.); float ma = atan(mv.y,mv.x);
      float cap = y - 27. + 3.2*sqrt(abs(sin(ma*4.5+sin(ma*3.)*.7))) + 2.*sin(ma*3.+1.);
      float isle = step(y,60.)*step(length(mv),30.);
      cc = mix(cc, mix(vec3(1.,.76,.80), vec3(1.,.97,.93), smoothstep(-1.,5.,cap)), aa(cap)*isle);
      cc *= 1. - vec3(.16,.26,.10)*(1.-aa(cap))*smoothstep(-1.6,0.,cap)*isle;
      // Grot: indigo vloer en wanden met zachte aders van licht
      float cave = vWay.w; float vein = 1.-smoothstep(.0,.07,abs(vn(q*.7+y*.5)-.5));
      cc = mix(cc, mix(vec3(.17,.13,.42),vec3(.34,.24,.62),fine) , cave);
      // Het pad: parelzand, een ingelegde rand van gladde kiezels, schelpen en gouden kralen
      float d = vWay.y, onWay = (1.-rockM*smoothstep(2.,2.4,d))*(1.-smoothstep(.6,1.0,vShape.x)*smoothstep(1.3,1.7,d));
      float strain = length(vec2(dFdx(vWay.x),dFdy(vWay.x)))/max(px,1e-4), calm = (1.-smoothstep(1.6,3.,strain))*smoothstep(.35,.95,vSand.y);
      float L = vWay.x, bed = 1.-aa(d-2.40);
      cc *= 1. - vec3(.20,.24,.12)*onWay*(1.-smoothstep(2.35,2.8,d))*(1.-bed);
      vec3 pearl = mix(vec3(.96,.84,.66), vec3(1.,.95,.82), mix(.6,smoothstep(.3,.7,vn(vec2(L*.35,d*1.4))),calm));
      pearl += .05*cos(6.28*(n*2.+d*.35+vec3(0.,.33,.67)));
      float comb = sin((d*3.6 + vn(vec2(L*.28,3.))*2.6)*4.); pearl *= 1.+.022*comb*near*calm;
      vec3 way = mix(pearl, vec3(.95,.76,.62), smoothstep(1.25,1.70,d)*.6);
      float big = 1.-smoothstep(.10,.30,px), seg = L/.66, si = floor(seg), sh = h21(vec2(si,vWay.z>0.?3.:7.));
      vec2 pq = vec2((fract(seg)-.5)*.66, d-2.05 - (sh-.5)*.05);
      float shell = step(.90,sh), rad = mix(.28,.32,fract(sh*7.7)); vec2 pr = pq*vec2(mix(.98,1.20,fract(sh*13.)),mix(1.12,1.32,fract(sh*29.)));
      float pd = length(pr)-rad+.02; float pebble = 1.-smoothstep(-px*.7-.008,px*.7+.008,pd);
      vec3 pc = mix(candy(fract(sh*3.7)), vec3(1.,.93,.86), .06);
      float dome = clamp(1.-dot(pr,pr)/(rad*rad),0.,1.); pc *= mix(vec3(.72,.60,.84), vec3(1.08), smoothstep(0.,.62,dome));
      float fan = atan(pq.x,pq.y+.3); pc = mix(pc, mix(vec3(1.,.72,.70),vec3(1.,.95,.90),smoothstep(-.4,.5,cos(fan*17.))), shell);
      pc += .42*(1.-smoothstep(.02,.075,length(pq-vec2(-.05,-.06))))*(1.-shell);
      vec2 kq = vec2((fract(seg+.5)-.5)*.66, d-1.83); float bead = 1.-smoothstep(-px*.6-.006,px*.6+.006,length(kq)-.062);
      vec3 band = mix(vec3(.86,.62,.42), mix(vec3(.68,.42,.36),pc,pebble), big); band = mix(band, vec3(1.,.72,.26), bead*big);
      band = mix(vec3(.86,.62,.42), band, calm);
      float inlay = aa(d-1.72)*calm;
      way = mix(way, band, inlay);
      // Licht dat over het pad naar de finish stroomt
      float flow = pow(.5+.5*sin(L*.42-uTime*1.1+vn(vec2(L*.5,d*2.))*1.6),5.), thread = smoothstep(.45,.95,vn(vec2(L*.9-uTime*1.4,d*4.5)));
      float shine = bed*onWay*calm*flow*(1.-smoothstep(1.4,2.2,d))*(.25+.75*thread);
      cc = mix(cc, way*mix(vec3(1.),vec3(.62,.60,.95),cave), bed*onWay);
      totalEmissiveRadiance += shine*mix(vec3(.55,.42,.30),vec3(.12,.50,.60),cave) + cave*(vein*(1.-bed)*vec3(.03,.22,.34) + bed*inlay*pebble*pc*.45);
      // Onder water: zeeglas
      cc = mix(cc, vec3(.36,.84,.78), smoothstep(.15,-1.6,y)*.85);
      diffuseColor.rgb = cc;`,
  });
}
