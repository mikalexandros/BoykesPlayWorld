import { BackSide, BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, FrontSide, Group, HalfFloatType, LinearFilter, Mesh, RGFormat, Vector3, type MeshToonMaterial } from 'three';
import { clamp, lerp, noise2, smoothstep } from '../core/noise';
import type { Region } from './islandMap';
import { STAGE } from './kit';
import type { PathSample, WorldMap } from './islandMap';
import { clay } from './materials';
import { LAND } from './palette';

export const BOUNDS = { minX: -92, maxX: 88, minZ: -128, maxZ: 88 };
const SEA_FLOOR = -6, GRID = 0.5, STEP = 2.7, CHUNKS = 4;

/** Gebieden in de volgorde van het pad. Buren op de kaart zijn altijd buren in deze lijst, dus één doorlopend getal wijst elke plek zijn gebied aan. */
const REGIONS = Object.keys(LAND) as Region[];
/** Hoogte tot waar het strand loopt, per gebied. */
const SAND = [2.35, 1.3, 1.1, 1.75, 1.25, 1.1];

/** Nissen waarin de watervallen vrij omlaag vallen: x, zuidgrens, lip, breedte en bodem (null = padhoogte ter plaatse). */
const FALLS: [number, number, number, number, number | null][] = [[50, 18, 15.4, 8, -1.2], [-30, -18, 5.2, 4.5, -1.2], [4, -58, 24, 5, null], [-22, -44, 11.4, 3.5, null]];

/** Ronde kommen waar een waterval op het land neerkomt: x, z, straal en waterhoogte. */
const POOLS: readonly (readonly [number, number, number, number])[] = [[-21.6, -46.7, 2.9, 6.7], [15.3, -60.3, 2.4, 10.9]];

/** Plekken met vast decor: daar en langs de paden houdt de grond zijn eigen hoogte. x, z, straal. */
const FIXED: readonly (readonly [number, number, number])[] = [
  [8, 58, 6], [-6.8, 42.7, 4], [-43.6, 27.6, 4], [-59.2, 30.9, 5.5], [-30, 68, 14], [6, -55, 12.5], [-47, -41, 3], [51, 7, 9], [-30, -19, 6], [15, -62, 9], [-22, -45, 6], [13, -8, 22.5], [5.5, 27.6, 2], [18.5, 30, 2.4], [35.2, 27, 2.2], [-25.5, 40.7, 2.8], [-33.5, 31, 2.2], [-20, 33.6, 2.2],
  // Winkeltjes langs het pad
  [-10.7, 35.2, 4.5], [30.9, 31, 4.5], [37.4, 8.2, 4.5], [17.6, -24.8, 4.5], [-35.4, -11.6, 4.5], [-43.2, -42.8, 4.5], [-7.9, -45.2, 4.5],
];
/** Klifprofiel: een strandje, een steile wand en een vlakke top. `inland` = afstand tot de waterlijn. */
const mesa = (inland: number, top: number) => { const foot = Math.min(0.9, top * 0.22), wall = clamp(top * 0.17, 0.9, 2.4); return foot * smoothstep(0, 1.9, inland) + (top - foot) * (0.95 * smoothstep(1.6, 1.6 + wall, inland) + 0.05 * smoothstep(1.6 + wall, 9, inland)); };
/** Hoe ver in de overgang van zeebodem naar `top` de waterlijn ligt (0-1). */
const waterline = (top: number) => 0.5 - Math.sin(Math.asin(1 + 2 * SEA_FLOOR / (top - SEA_FLOOR)) / 3);

const smax = (a: number, b: number, k: number) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.max(a, b) + h * h * k * 0.25; };
/** Kussenprofiel: steil aan de voet, bol en rustig naar boven toe. */
const pillow = (f: number) => 1 - (1 - Math.min(1, f / 0.9)) ** 2;

/** Padpunt met doorlopende maat langs het pad (in eenheden), helling en gebiedsnummer. */
interface Mark { s: PathSample; at: number; rise: number; region: number }
/** Alles wat het land van de omliggende paden moet weten, in één rondgang verzameld. */
interface Probe { near: Mark | null; nearD: number; ground: Mark | null; groundD: number; pathY: number; level: number; /** Hoogste land dat het pad erachter nog niet voor de camera verstopt. */ sight: number; /** 0 = hier komen twee paden samen. */ calm: number; /** Plek in REGIONS, met een vloeiende overgang tussen buren. */ region: number }

export class Terrain {
  readonly mesh = new Group();
  readonly depthMap: DataTexture;
  private grid = new Map<number, Mark[]>();
  private out: Probe = { near: null, nearD: 0, ground: null, groundD: 0, pathY: 0, level: 0, sight: 99, calm: 1, region: 0 };
  private homes: number[];
  /** Per eiland: afstand tot het midden, gedeeld door de straal, van de plek die `probe` het laatst bekeek. */
  private far: number[] = [];
  /** Per eiland: waar de waterlijn van zijn klif ligt. */
  private shores: number[];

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
    // Land zonder pad hoort bij het gebied van het dichtstbijzijnde pad.
    this.homes = world.def.blobs.map((b) => REGIONS.indexOf(world.samples.reduce((a, q) => (Math.hypot(q.x - b.x, q.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? q : a)).region));
    this.shores = world.def.blobs.map((b) => waterline(b.h));
    const nx = Math.round((BOUNDS.maxX - BOUNDS.minX) / GRID) + 1, nz = Math.round((BOUNDS.maxZ - BOUNDS.minZ) / GRID) + 1;
    const h = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) h[j * nx + i] = this.height(BOUNDS.minX + i * GRID, BOUNDS.minZ + j * GRID);
    this.buildMesh(h, nx, nz);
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
    const o = this.out, { blobs } = this.world.def, marks = this.grid.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) ?? [];
    let nd = Infinity, gd = Infinity, w = 0.012, level = w * 1.4, pw = 0, py = 0, sight = 99, other = Infinity, mw = 1e-6, mr = 0;
    o.near = o.ground = null;
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i], e = 1.5 - (this.far[i] = Math.sqrt((x - b.x) ** 2 + (z - b.z) ** 2) / b.r);
      if (e > 0) { mw += e * e * 0.02; mr += e * e * 0.02 * this.homes[i]; }
    }
    for (const mark of marks) {
      const s = mark.s, d = (s.x - x) ** 2 + (s.z - z) ** 2;
      if (d < nd) { nd = d; o.near = mark; }
      if (s.style === 'ground' && d < gd) { gd = d; o.ground = mark; }
      if (d < 256) {
        const e = 1 - d / 256, k = e * e * e * e * e;
        mw += k; mr += k * mark.region;
        const south = z - s.z;
        if (south > 2) sight = Math.min(sight, s.y + 0.6 + (south - 2) * 0.32 + Math.max(0, Math.abs(x - s.x) - 1.5) * 0.45);
        if (s.style === 'ground') {
          w += k; level += k * s.y;
          // Padhoogte: vloeiend tussen meetpunten én tussen routes die bij elkaar komen.
          if (d < 40) { const e = d + 0.2, q = 1 / (e * e * e); pw += q; py += q * (s.y + clamp((x - s.x) * s.dx + (z - s.z) * s.dz, -1, 1) * mark.rise); }
        }
      }
    }
    if (o.ground && gd < 36) for (const { s, at } of marks) {
      if (s.style === 'ground' && (s.route !== o.ground.s.route || Math.abs(at - o.ground.at) > 9)) other = Math.min(other, (s.x - x) ** 2 + (s.z - z) ** 2);
    }
    o.sight = sight; o.calm = smoothstep(0.3, 1.5, Math.sqrt(other) - Math.sqrt(gd));
    o.region = mr / mw;
    o.nearD = Math.sqrt(nd); o.groundD = Math.sqrt(gd); o.level = level / w; o.pathY = pw ? py / pw : 0;
    return o;
  }

  height(x: number, z: number): number {
    const { near: n, nearD, ground: g, groundD, pathY, level, sight } = this.probe(x, z), near = n?.s, ground = g?.s, { blobs } = this.world.def, { far } = this;
    if (!ground && blobs.every((b, i) => far[i] > 1.2 + 3.1 / b.r)) return SEA_FLOOR; // open zee
    // Verder weg van pad en decor staan strakke tafelbergen in plaats van kussens.
    let free = smoothstep(3.2, 6.5, nearD);
    for (const [fx, fz, r] of FIXED) if (free > 0) free = Math.min(free, smoothstep(r, r + 3.5, Math.sqrt((x - fx) ** 2 + (z - fz) ** 2)));
    const coast = noise2(x * 0.1, z * 0.1) * 2.4 + noise2(x * 0.26, z * 0.26) * 0.7;
    let h = SEA_FLOOR, peak = SEA_FLOOR, cliff = SEA_FLOOR;
    for (let i = 0; i < blobs.length; i++) {
      const b = blobs[i], d = far[i] + coast / b.r;
      if (d > 1.2) continue;
      if (b.h > 30) {
        // De toverberg: een ranke klok met zachte plooien die naar de top toe draaien.
        const a = Math.atan2(z - b.z, x - b.x), fold = Math.sin(a * 5 + d * 4.5) * 0.045 + Math.sin(a * 3 - d * 3 + 1) * 0.04;
        const q = clamp(1.12 - (d + fold * smoothstep(0.15, 0.6, d)) * 1.02);
        peak = lerp(SEA_FLOOR, b.h, 1 - (1 - q) ** 2.1 * (1 + 0.35 * q));
        peak = Math.min(peak, b.h - 0.6 + noise2(x * 0.2, z * 0.2) * 0.3);
      } else {
        const v = lerp(SEA_FLOOR, b.h, smoothstep(1.12, 0.3, d)); h = smax(h, v, 2.5);
        if (free > 0) cliff = smax(cliff, v > 0 && b.h > 3 ? mesa((1.12 - 0.82 * this.shores[i] - d) * b.r, b.h) : v, 1.2);
      }
    }
    if (ground) {
      const R = ground.radius, v = lerp(SEA_FLOOR, ground.y + 0.2, smoothstep(R + 1.5, R * 0.38, groundD + coast)); h = smax(h, v, 1.8);
      if (free > 0) cliff = smax(cliff, v > 0 && ground.y > 3 ? mesa(R + 1.5 - (R * 0.62 + 1.5) * waterline(ground.y + 0.2) - groundD - coast, ground.y + 0.6) : v, 1.2);
    }
    // Zandrichel onder de grotheuvel, zodat die niet als muur in zee staat maar een strandje met schuimrand heeft.
    if (ground && ground.region === 'grot' && !ground.route) h = Math.max(h, lerp(SEA_FLOOR, 0.95, smoothstep(14.4, 11.2, groundD + coast * 0.35) * smoothstep(31.4, 33.8, ground.t + coast * 0.2) * smoothstep(40.8, 37.6, ground.t + coast * 0.3)));
    if (h > 1) h += Math.max(0, noise2(x * 0.15 + 4, z * 0.15)) * Math.min(0.9, (h - 1) * 0.4);
    // Mollige treden: het pad ligt altijd boven op zo'n kussen.
    if (h > 1.6) {
      const f = (h - level - 0.75) / STEP, i = Math.floor(f);
      h = lerp(h, level + 0.75 + (i + pillow(f - i)) * STEP, smoothstep(1.6, 3.2, h) * 0.94);
      h += noise2(x * 0.22 + 31, z * 0.22) * 0.28;
    }
    if (free > 0) h = lerp(h, cliff + noise2(x * 0.12 + 7, z * 0.12) * 0.22 * smoothstep(1, 3, cliff), free);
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
    for (const [px, pz, r, level] of POOLS) {
      const d = Math.sqrt((x - px) ** 2 + (z - pz) ** 2);
      if (d < r + 8) h = lerp(smax(h, level - Math.max(0, d - r - 0.9) * 1.7, 0.8), level, smoothstep(r + 0.9, r + 0.2, d));
    }
    return h;
  }

  /**
   * Legt per punt vast wat de verf moet weten. `form` geeft steilte, bolling (rand van een klif), luwte (voet van een klif)
   * en hoe ver de grond onder de rand erboven ligt; zonder dat laatste volgt het uit de steilte.
   */
  paint(g: BufferGeometry, form: (i: number) => [slope: number, bulge: number, shade: number, below?: number], path = true) {
    const pos = g.attributes.position, n = pos.count, way = new Float32Array(n * 4), shape = new Float32Array(n * 4), place = new Float32Array(n * 2);
    for (let i = 0; i < n; i++) {
      const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), { ground, groundD, pathY, region, calm } = this.probe(x, z), s = ground?.s;
      let at = 0, d = 9, cave = 0;
      if (s && path) {
        const along = (x - s.x) * s.dx + (z - s.z) * s.dz, across = (x - s.x) * -s.dz + (z - s.z) * s.dx;
        at = ground!.at + along;
        // Waar de grond onder een brug wegzakt houdt het pad met een ronde rand op.
        d = Math.min(9, (Math.abs(along) < 0.6 ? Math.abs(across) : groundD) + Math.max(0, pathY - 0.4 - y) * 4);
        // Binnen in de grot is de rots blauw; aan de zuidkant houdt dat op waar de heuvel de grond raakt.
        if (!s.route) cave = smoothstep(32.5, 33.2, s.t) * smoothstep(39.4, 38.8, s.t) * (z > s.z ? smoothstep(7.4, 6.2, groundD) : smoothstep(10.2, 9, groundD)) * smoothstep(s.y + 8.4, s.y + 7, y);
      }
      way.set([at, d, cave, s && path ? calm : 1], i * 4);
      const [slope, bulge, shade, below = slope * 1.1] = form(i), r = Math.floor(region);
      shape.set([below, slope, shade, bulge], i * 4);
      // Het podiumeilandje krijgt een grasveld met een strandje eromheen.
      place.set([region, lerp(0.7, lerp(SAND[r], SAND[r + 1] ?? SAND[r], region - r), smoothstep(5, 9, Math.hypot(x - STAGE.x, z - STAGE.z)))], i * 2);
    }
    g.setAttribute('aWay', new BufferAttribute(way, 4)); g.setAttribute('aShape', new BufferAttribute(shape, 4)); g.setAttribute('aPlace', new BufferAttribute(place, 2));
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

  /** Hoogste punt in een rondje van drie rasterstappen: het verschil met de grond zelf is de afstand tot de rand erboven. */
  private crown(h: Float32Array, nx: number) {
    const wider = (a: Float32Array) => a.map((v, k) => { const i = k % nx, l = i ? a[k - 1] : v, r = i < nx - 1 ? a[k + 1] : v; return l > v ? (r > l ? r : l) : r > v ? r : v; });
    const one = wider(h), two = wider(one), three = wider(two), out = three.slice();
    // Rij voor rij, naar boven en onder steeds smaller.
    [three, two, one].forEach((a, n) => { const step = (n + 1) * nx; for (let k = 0; k < out.length; k++) { const up = a[k - step], down = a[k + step]; if (up > out[k]) out[k] = up; if (down > out[k]) out[k] = down; } });
    return out;
  }

  private buildMesh(h: Float32Array, nx: number, nz: number) {
    const wide = this.blur(h, nx, nz, 7), soft = this.blur(h, nx, nz, 2), round = this.blur(this.blur(h, nx, nz, 1), nx, nz, 1), slope = new Float32Array(h.length);
    const pos = new Float32Array(h.length * 3), nor = new Float32Array(h.length * 3), land = new Float32Array(h.length);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, x = BOUNDS.minX + i * GRID, z = BOUNDS.minZ + j * GRID;
      const gx = (soft[j * nx + Math.min(nx - 1, i + 1)] - soft[j * nx + Math.max(0, i - 1)]) / (2 * GRID), gz = (soft[Math.min(nz - 1, j + 1) * nx + i] - soft[Math.max(0, j - 1) * nx + i]) / (2 * GRID);
      const len = Math.hypot(gx, gz) || 1;
      slope[k] = len;
      // Op steile stukken telt het gladgestreken land, anders kartelt het raster.
      land[k] = lerp(h[k], round[k], smoothstep(0.45, 1, len));
      // Randen schuiven naar buiten en voeten naar binnen: zo wordt een helling een klif met een overhangende rand.
      const out = land[k] > 1 ? clamp((land[k] - soft[k]) * 1.5, -0.45, 0.5) * smoothstep(0.4, 1.1, len) : 0;
      pos.set([x - gx / len * out, land[k], z - gz / len * out], k * 3);
    }
    const even = this.blur(land, nx, nz, 1), top = this.blur(this.crown(land, nx), nx, nz, 1);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const k = j * nx + i, gx = even[k + (i < nx - 1 ? 1 : 0)] - even[k - (i ? 1 : 0)], gz = even[k + (j < nz - 1 ? nx : 0)] - even[k - (j ? nx : 0)], len = Math.hypot(gx, 2 * GRID, gz);
      nor.set([-gx / len, 2 * GRID / len, -gz / len], k * 3);
    }
    const mat = landMaterial(), id = new Int32Array(h.length), owner = new Int8Array(h.length).fill(-1), cut = (n: number, c: number) => Math.round((n - 1) * c / CHUNKS);
    // Alleen vlakken die van de zon af liggen werpen schaduw, en alleen de buitenkant is te zien: geen rafels op en langs kliffen.
    mat.shadowSide = BackSide; mat.side = FrontSide;
    // In stukken, zodat land buiten beeld niets kost.
    for (let c = 0; c < CHUNKS * CHUNKS; c++) {
      const from: number[] = [], idx: number[] = [], v = (k: number) => { if (owner[k] !== c) { owner[k] = c; id[k] = from.push(k) - 1; } return id[k]; };
      for (let j = cut(nz, Math.floor(c / CHUNKS)); j < cut(nz, Math.floor(c / CHUNKS) + 1); j++) for (let i = cut(nx, c % CHUNKS); i < cut(nx, c % CHUNKS + 1); i++) {
        const p = j * nx + i, q = p + nx;
        if (Math.max(h[p], h[p + 1], h[q], h[q + 1]) < -2.75) continue; // te diep om door het water heen te zien
        const [a, b, e, f] = [v(p), v(p + 1), v(q), v(q + 1)];
        // Kies de diagonaal die de hoogtelijn volgt: geen zaagtanden langs schuine kliffen.
        if (Math.abs(h[q] - h[p + 1]) <= Math.abs(h[p] - h[q + 1])) idx.push(a, e, b, b, e, f); else idx.push(a, e, f, a, f, b);
      }
      if (!idx.length) continue;
      const g = new BufferGeometry(), pick = (a: Float32Array) => { const out = new Float32Array(from.length * 3); from.forEach((k, i) => { out[i * 3] = a[k * 3]; out[i * 3 + 1] = a[k * 3 + 1]; out[i * 3 + 2] = a[k * 3 + 2]; }); return new BufferAttribute(out, 3); };
      g.setAttribute('position', pick(pos)); g.setAttribute('normal', pick(nor)); g.setIndex(idx);
      this.paint(g, (i) => { const k = from[i]; return [slope[k], (h[k] - soft[k]) * 2, clamp((wide[k] - h[k]) * 0.55, -0.6, 1), top[k] - land[k]]; });
      const mesh = new Mesh(g, mat); mesh.receiveShadow = mesh.castShadow = true;
      this.mesh.add(mesh);
    }
  }

  /** Kustkaart voor de zee: r = afstand tot de waterlijn (land is negatief), g = hoogte van de bodem. */
  private buildCoast(h: Float32Array, nx: number, nz: number): DataTexture {
    const d = new Float32Array(h.length).fill(1e3), sea = (k: number) => h[k] <= 0;
    // Begin bij de waterlijn zelf, op de plek tussen twee punten waar de grond door nul gaat.
    const cross = (k: number, q: number) => (sea(k) === sea(q) ? 1e3 : (h[k] / (h[k] - h[q])) * GRID);
    for (let j = 1; j < nz - 1; j++) for (let i = 1; i < nx - 1; i++) {
      const k = j * nx + i, x = Math.min(cross(k, k - 1), cross(k, k + 1)), z = Math.min(cross(k, k - nx), cross(k, k + nx));
      if (x < 1e3 || z < 1e3) d[k] = 1 / Math.hypot(1 / Math.max(x, 1e-3), 1 / Math.max(z, 1e-3));
    }
    const seed = d.map((v) => (v < 1e3 ? 1 : 0));
    // Vegend in vier richtingen loopt de afstand vanaf de kust over de hele kaart uit.
    for (const [right, down] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) for (let j = down > 0 ? 0 : nz - 1; j >= 0 && j < nz; j += down) for (let i = right > 0 ? 0 : nx - 1; i >= 0 && i < nx; i += right) {
      const k = j * nx + i; if (seed[k]) continue;
      const a = Math.min(i ? d[k - 1] : 1e3, i < nx - 1 ? d[k + 1] : 1e3), b = Math.min(j ? d[k - nx] : 1e3, j < nz - 1 ? d[k + nx] : 1e3), gap = Math.abs(a - b);
      d[k] = Math.min(d[k], gap >= GRID ? Math.min(a, b) + GRID : (a + b + Math.sqrt(2 * GRID * GRID - gap * gap)) / 2);
    }
    const signed = this.blur(d.map((v, i) => (h[i] > 0 ? -v : v)), nx, nz, 1), data = new Uint16Array(h.length * 2);
    for (let i = 0; i < h.length; i++) { data[i * 2] = DataUtils.toHalfFloat(signed[i]); data[i * 2 + 1] = DataUtils.toHalfFloat(h[i]); }
    const t = new DataTexture(data, nx, nz, RGFormat, HalfFloatType);
    t.magFilter = t.minFilter = LinearFilter;
    t.needsUpdate = true;
    return t;
  }
}

const POOL = { value: POOLS.map(([x, z, r]) => new Vector3(x, z, r)) };
/** Per gebied: gras in twee tonen, zand, drie rotstonen, het pad en zijn stenen rand. */
const TONES = { value: REGIONS.flatMap((r) => [...LAND[r].grass, LAND[r].sand, ...LAND[r].rock, LAND[r].path, LAND[r].curb].map((c) => new Color(c))) };

/** Het geschilderde land: gras, strand, rots en pad, elk met een scherpe, licht golvende rand. Het grotdak gebruikt hetzelfde materiaal met kijkgat. */
export function landMaterial(cutaway = false): MeshToonMaterial {
  const m = clay({
    rim: 0.1, cutaway,
    attributesGLSL: {
      vertex: 'attribute vec4 aWay, aShape; attribute vec2 aPlace; varying vec4 vWay, vShape; varying vec2 vPlace;',
      assign: 'vWay = aWay; vShape = aShape; vPlace = aPlace;',
      fragment: `varying vec4 vWay, vShape; varying vec2 vPlace; uniform vec3 uTones[${REGIONS.length * 8}], uPools[${POOLS.length}];`,
    },
    colorGLSL: /* glsl */ `
      vec2 q = vWP.xz; float y = vWP.y, px = length(fwidth(q))*.7;
      // Twee goedkope golfpatronen: brede deining voor vlakken en ronde lobben voor randen.
      float swell = sin(q.x*.31+1.7*sin(q.y*.19+.4))*sin(q.y*.36+1.4*sin(q.x*.16)+.6);
      vec2 w = q + .5*sin(q.yx*.83+vec2(0.,1.7)); float lobe = (cos(w.x*2.2)+cos(w.y*1.9-w.x*1.1)+cos(w.y*1.9+w.x*1.1))*.3333;
      float rg = clamp(vPlace.x+swell*.18+lobe*.05,0.,5.), rw = max(fwidth(rg),1e-4), rf = smoothstep(-rw,rw,fract(rg)-.5); int r0 = int(rg)*8, r1 = min(r0+8,40);
      #define TONE(k) mix(uTones[r0+k], uTones[r1+k], rf)
      vec3 grassA = TONE(0), sand = TONE(2), rockL = TONE(3), rockM = TONE(4), rockD = TONE(5);
      float hollow = clamp(vShape.z,0.,1.), lip = smoothstep(.05,.45,vShape.w);
      // Gras: brede banen in twee tonen, met een lichte rand waar het over een klif hangt.
      vec3 cc = mix(grassA, TONE(1), crisp(sin(q.x*.50+q.y*.27+swell*1.5)));
      cc = mix(cc, cc*1.06+.01, lip*.7);
      // Zand: een enkele brede golf, nat langs de waterlijn.
      sand = mix(sand, sand*vec3(.955,.93,.90), crisp(swell+.25*lobe-.30));
      sand = mix(sand, sand*vec3(.83,.78,.76), 1.-crisp(y-.17-.05*lobe));
      float ge = y-vPlace.y+swell*.30+lobe*.12, gd = ge*px/max(fwidth(ge),1e-4), grass = crisp(ge);
      sand *= 1.-vec3(.16,.17,.10)*smoothstep(-.34,-.02,gd);
      cc = mix(sand, mix(cc, cc*1.07+.01, 1.-crisp(gd-.16)), grass);
      // Rots begint een stukje onder de rand: het gras hangt er in ronde lappen overheen en werpt schaduw.
      float hang = .46+.42*lobe, re = min(vShape.x-hang, (vShape.y-.62-.12*lobe-1.1*(1.-smoothstep(.5,.9,y/vPlace.y)))*1.6), rock = crisp(re)*step(-.6,y);
      cc = mix(cc, cc*vec3(1.06,1.06,1.02)+.01, smoothstep(-.34,-.24,re)*step(.05,vShape.x)*grass*smoothstep(.3,.8,vShape.y));
      // Hoger op de berg worden de lagen dikker.
      vec3 stone = strata(vec3(q.x, y < 13. ? y : 13.+(y-13.)*.46, q.y), rockL, rockM, rockD);
      stone *= mix(vec3(1.), vec3(.56,.57,.62), (1.-smoothstep(.0,.42,vShape.x-hang))*smoothstep(.5,1.1,vShape.y));
      cc = mix(cc, stone, rock);
      cc *= mix(vec3(1.), vec3(.72,.78,.88), hollow*.55);
      // Vulkaan: een paar lavatongen van verschillende lengte over de rand
      vec2 mv = q-vec2(14.,-92.);
      if (y > 14. && dot(mv,mv) < 900.) {
        float ma = atan(mv.y,mv.x), tong = 2.2+10.5*pow(.5+.5*cos(ma-1.95),26.)+7.*pow(.5+.5*cos(ma-1.22),44.)+8.*pow(.5+.5*cos(ma-3.0),34.)+7.*pow(.5+.5*cos(ma+.35),36.)+9.*pow(.5+.5*cos(ma+1.7),18.);
        float flow = y-39.6+tong+.35*sin(ma*9.), fd = flow*px/max(fwidth(flow),1e-4), hot = crisp(flow);
        vec3 lava = mix(vec3(.60,.05,.03), vec3(.80,.085,.055), crisp(fd-.35)); lava = mix(lava, vec3(.93,.15,.09), crisp(fd-1.1-.3*sin(y*1.3+uTime*.8)));
        cc = mix(cc*(1.-vec3(.36,.38,.36)*smoothstep(-.9,-.1,fd)), lava*.55, hot); totalEmissiveRadiance += lava*hot*(.48+.42*uDusk);
      }
      // Grot: blauwe vloer en wanden
      float cave = vWay.z; cc = mix(cc, mix(strata(vWP, vec3(.136,.356,.672), vec3(.054,.216,.485), vec3(.021,.107,.283)), mix(vec3(.054,.216,.485), vec3(.021,.107,.283), .25+.35*crisp(swell-.1)), smoothstep(.75,.45,vShape.y)), cave);
      // Pad: licht en rustig, met een rand van platte stenen in de kleur van het gebied.
      float d = vWay.y, along = vWay.x, calm = smoothstep(.25,.9,vWay.w), wet = 0.; vec2 pool;
      // Een waterkom is een rond pad van water: zelfde stenen rand, met kringen vanaf de voet van de waterval.
      for (int i = 0; i < ${POOLS.length}; i++) { vec2 pv = q-uPools[i].xy; float pd = length(pv)-uPools[i].z; if (pd < .8) { d = pd+2.2; along = (atan(pv.y,pv.x)*.159155+.5)*floor(uPools[i].z*5.07)*1.24; calm = wet = 1.; pool = pv; } }
      float onWay = (1.-rock*smoothstep(2.,2.4,d))*(1.-smoothstep(.6,1.,vShape.y)*smoothstep(1.4,1.9,d));
      float seg = along/1.24, sh = fract(sin(floor(seg)*91.7)*437.5);
      vec3 way = TONE(6), curb = TONE(7);
      way = mix(way, way*vec3(.965,.945,.92), crisp(d-1.62+.10*lobe));
      if (wet > .5) {
        float rr = length(pool+vec2(0.,1.5)), ring = abs(fract(rr*.62-uTime*.45)-.5);
        way = mix(vec3(.03,.36,.74), vec3(.22,.62,.88), smoothstep(1.2,2.0,d)); way = mix(way, vec3(1.), max(crisp(ring-.462)*smoothstep(3.6,1.6,rr), crisp(d-2.02-.05*sin(along*3.+uTime*1.6))));
      }
      vec2 kq = abs(vec2((fract(seg)-.5)*1.24, d-2.33))-vec2(.585-.05*sh, .20+.03*sh)+.13; float kd = length(max(kq,0.))+min(max(kq.x,kq.y),0.)-.13;
      kd = mix(abs(d-2.33)-.2, kd, calm*(1.-smoothstep(.10,.22,px))); float stoneK = 1.-crisp(kd);
      curb *= mix(.93, 1.06, sh); curb = mix(curb*vec3(.80,.82,.88), curb, 1.-crisp(kd+.075));
      cc *= 1.-vec3(.30,.30,.20)*onWay*(1.-smoothstep(2.42,2.80,d));
      cc = mix(cc, way, onWay*(1.-crisp(d-2.2))); cc = mix(cc, curb, onWay*stoneK);
      // In het donker blijft de route een warm lint: lampjes langs het pad verlichten ook de berm.
      float lamps = uDusk*(1.-cave)*(1.-wet)*onWay*exp(-max(d-2.1,0.)*.62); cc *= mix(vec3(1.), vec3(1.04,.97,.80), lamps);
      totalEmissiveRadiance += cc*vec3(.62,.56,.46)*lamps + curb*stoneK*onWay*cave*.25;
      // Onder water blijft het zand zichtbaar
      cc = mix(cc, sand*vec3(.86,1.02,1.), smoothstep(-.05,-.5,y));
      diffuseColor.rgb = cc;`,
  }), base = m.onBeforeCompile;
  m.vertexColors = false;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); s.uniforms.uTones = TONES; s.uniforms.uPools = POOL; };
  return m;
}
