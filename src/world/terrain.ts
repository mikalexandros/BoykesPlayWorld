import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, RedFormat } from 'three';
import { clamp, lerp, noise2, smoothstep } from '../core/noise';
import type { WorldMap } from './islandMap';
import { clay } from './materials';

/** Maat van een ruit in het land, en hoe breed het pad geschilderd is (halve breedte). */
const STEP = 0.8, PATH = 1.95;
/** Ver buiten de kaart: de buitenste rand van het land loopt daar vlak naartoe, voorbij de mist. */
const FAR = 420;

/**
 * Het land van een kaart: één hoogtekaart, uitgerekend uit het pad en de paar vormen in `Land`. Langs het pad ligt het land precies op padhoogte
 * en ten zuiden ervan nooit in de kijklijn van de camera, dus wat een kaart ook bedenkt: de spelers blijven in beeld.
 */
export class Terrain {
  readonly mesh: Mesh<BufferGeometry, ReturnType<typeof clay>>;
  readonly bounds: { x0: number; x1: number; z0: number; z1: number };
  /** Hoogte per punt, voor de diepte van het water. */
  readonly depth: DataTexture;
  private readonly h: Float32Array; private readonly nx: number; private readonly nz: number;

  constructor(map: WorldMap) {
    const { def: { land, theme }, samples, pads } = map, { hills, floor } = land, xs = samples.map((s) => s.x), zs = samples.map((s) => s.z);
    const x0 = Math.min(...xs, ...hills.map((o) => o.x - o.r)) - 12, x1 = Math.max(...xs, ...hills.map((o) => o.x + o.r)) + 12, z0 = Math.min(...zs, ...hills.map((o) => o.z - o.r)) - 12, z1 = Math.max(...zs, ...hills.map((o) => o.z + o.r)) + 12;
    const nx = this.nx = Math.ceil((x1 - x0) / STEP) + 1, nz = this.nz = Math.ceil((z1 - z0) / STEP) + 1, size = nx * nz, h = this.h = new Float32Array(size), X = (i: number) => x0 + i * STEP, Z = (j: number) => z0 + j * STEP;
    this.bounds = { x0, x1, z0, z1 };

    /** Loopt langs alle punten in de rechthoek rond (x, z). */
    const around = (x: number, z: number, west: number, east: number, north: number, south: number, see: (k: number, dx: number, dz: number) => void) => {
      const i1 = Math.min(nx - 1, Math.ceil((x + east - x0) / STEP)), j1 = Math.min(nz - 1, Math.ceil((z + south - z0) / STEP));
      for (let j = Math.max(0, Math.floor((z - north - z0) / STEP)); j <= j1; j++) for (let i = Math.max(0, Math.floor((x - west - x0) / STEP)); i <= i1; i++) see(j * nx + i, X(i) - x, Z(j) - z);
    };
    const weight = new Float32Array(size), sum = new Float32Array(size), near = new Float32Array(size).fill(1e4), path = new Float32Array(size).fill(99), cap = new Float32Array(size).fill(1e4), under = new Float32Array(size).fill(1e4), wide = land.radius + land.edge;
    samples.forEach((s, n) => {
      if (s.style === 'ground') {
        const see = (k: number, dx: number, dz: number) => { const d = dx * dx + dz * dz, w = 1 / (d + 0.4) ** 2; weight[k] += w; sum[k] += w * s.y; if (d < near[k]) near[k] = d; if (d < 25) path[k] = Math.min(path[k], Math.sqrt(d)); };
        // Dichtbij telt elk punt van het pad; voor het land verderop is één op de drie genoeg.
        const r = n % 3 ? Math.min(5, wide) : wide; around(s.x, s.z, r, r, r, r, see);
      }
      else around(s.x, s.z, 6, 6, 6, 6, (k, dx, dz) => { const d = Math.hypot(dx, dz); under[k] = Math.min(under[k], s.y - 0.4 + Math.max(0, d - 2.4) * 1.3); });
      around(s.x, s.z, 7, 7, 0, 34, (k, dx, dz) => { cap[k] = Math.min(cap[k], s.y + 0.2 + dz * 0.45 + Math.max(0, Math.abs(dx) - 4) * 1.4); });
    });
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = X(i), z = Z(j), d = Math.sqrt(near[k]), free = smoothstep(2.6, 8, d);
      const wave = noise2(x * 0.045 + 3, z * 0.045 - 7) + 0.4 * noise2(x * 0.11, z * 0.11 + 5);
      let y = weight[k] ? lerp(floor, sum[k] / weight[k] + wave * land.roll * free, 1 - smoothstep(land.radius, wide, d)) : floor;
      for (const o of hills) {
        const r = Math.hypot(x - o.x, z - o.z) / o.r;
        if (r < 1) y = Math.max(y, lerp(y, o.h, (1 - r * r) ** 2 * free));
      }
      if (d > 2.4) y = Math.min(y, Math.max(floor, cap[k]));
      h[k] = Math.min(y, under[k]);
    }
    for (const p of pads) around(p.x, p.z, p.r + 3, p.r + 3, p.r + 3, p.r + 3, (k, dx, dz) => {
      const d = Math.hypot(dx, dz), flat = 1 - smoothstep(p.r, p.r + 3, d); h[k] = lerp(h[k], p.y - 0.1, flat * smoothstep(1.2, 2.6, path[k]));
      if (p.paved) path[k] = Math.min(path[k], d - p.r + PATH + 0.4);
    });

    // Twee keer gladstrijken haalt de tanden van steile randen; het pad zelf blijft precies liggen.
    for (let pass = 0; pass < 2; pass++) for (const [step, i0, j0] of [[1, 1, 0], [nx, 0, 1]]) { const was = h.slice(); for (let j = j0; j < nz - j0; j++) for (let i = i0; i < nx - i0; i++) { const k = j * nx + i; if (path[k] > 2.4) h[k] = was[k] / 2 + (was[k - step] + was[k + step]) / 4; } }

    const pos = new Float32Array(size * 3), nor = new Float32Array(size * 3), index = new Uint32Array((nx - 1) * (nz - 1) * 6), half = new Uint16Array(size);
    let used = 0;
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, l = h[i ? k - 1 : k], r = h[i < nx - 1 ? k + 1 : k], a = h[j ? k - nx : k], b = h[j < nz - 1 ? k + nx : k], q = 1 / Math.hypot(l - r, 2 * STEP, a - b);
      pos[k * 3] = i === 0 ? -FAR : i === nx - 1 ? FAR : X(i); pos[k * 3 + 1] = h[k]; pos[k * 3 + 2] = j === 0 ? -FAR : j === nz - 1 ? FAR : Z(j);
      nor[k * 3] = (l - r) * q; nor[k * 3 + 1] = 2 * STEP * q; nor[k * 3 + 2] = (a - b) * q; half[k] = DataUtils.toHalfFloat(h[k]);
      // Wat diep onder water ligt, ziet niemand: dat land hoeft niet getekend.
      if (i < nx - 1 && j < nz - 1 && Math.max(h[k], h[k + 1], h[k + nx], h[k + nx + 1]) > -0.6) { index.set([k, k + nx, k + 1, k + 1, k + nx, k + nx + 1], used); used += 6; }
    }
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(pos, 3)); g.setAttribute('normal', new BufferAttribute(nor, 3)); g.setAttribute('aPath', new BufferAttribute(path, 1)); g.setIndex(new BufferAttribute(index.slice(0, used), 1));
    this.depth = new DataTexture(half, nx, nz, RedFormat, HalfFloatType); this.depth.minFilter = this.depth.magFilter = LinearFilter; this.depth.needsUpdate = true;
    const hue = (hex: number) => ({ value: new Color(hex) });
    this.mesh = new Mesh(g, clay({
      textured: true, rim: 0,
      uniforms: { uGround: hue(theme.ground), uPatch: hue(theme.patch), uShore: hue(theme.shore), uRockA: hue(theme.rock[0]), uRockB: hue(theme.rock[1]), uRoad: hue(theme.path), uTide: { value: theme.shoreTop } },
      attributesGLSL: { vertex: 'attribute float aPath; varying float vPath;', assign: 'vPath = aPath;', fragment: 'varying float vPath; uniform vec3 uGround, uPatch, uShore, uRockA, uRockB, uRoad; uniform float uTide;' },
      // Grote vlakken met een heldere grens: gras, oever, rots en pad. Meer staat er niet op.
      colorGLSL: /* glsl */ `
        float soft = vn(vWP.xz*.1)*.7 + vn(vWP.xz*.23)*.3;
        vec3 land = mix(uGround, uPatch, crisp(vn(vWP.xz*.05+4.)*.72 + vn(vWP.xz*.13)*.28 - .55));
        // Nat zand vlak langs het water.
        land = mix(uShore*mix(.9, 1., crisp(vWP.y - .3 - soft*.25)), land, crisp(vWP.y - uTide - soft*.9 + .45));
        float band = vWP.y*.42 + sin(vWP.x*.11 + sin(vWP.z*.09))*.5;
        land = mix(land, mix(uRockA, uRockB, crisp(sin(band*3.1)-.35)*.7), crisp(.75 - vWN.y + (soft-.5)*.08));
        diffuseColor.rgb = mix(land, uRoad, crisp(${PATH.toFixed(2)} - vPath + (vn(vWP.xz*.7)-.5)*.32));`,
    }));
    this.mesh.castShadow = this.mesh.receiveShadow = true; this.mesh.frustumCulled = false;
  }

  /** Hoogte van de grond op (x, z); onder nul staat er water. */
  height(x: number, z: number): number {
    const { h, nx, nz, bounds: { x0, z0 } } = this, u = clamp((x - x0) / STEP, 0, nx - 1.001), v = clamp((z - z0) / STEP, 0, nz - 1.001), i = Math.floor(u), j = Math.floor(v), k = j * nx + i;
    return lerp(lerp(h[k], h[k + 1], u - i), lerp(h[k + nx], h[k + nx + 1], u - i), v - j);
  }
  /** Hoe scheef de grond ligt: hoogteverschil per meter. */
  slope(x: number, z: number) { return Math.hypot(this.height(x + 1, z) - this.height(x - 1, z), this.height(x, z + 1) - this.height(x, z - 1)) / 2; }
  dispose() { this.depth.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
