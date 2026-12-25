import { Color, DataTexture, DataUtils, DirectionalLight, Float32BufferAttribute, Fog, Group, HalfFloatType, HemisphereLight, LinearFilter, Mesh, PerspectiveCamera, RGFormat, Scene, ShaderMaterial, SphereGeometry, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Quality } from '../../core/settings';
import { Daylight, day } from '../../world/daylight';
import { FLORA, palm } from '../../world/flora';
import { merge, placed } from '../../world/geo';
import { Life, type Act, type Resident, type ResidentOptions, type Species } from '../../world/life';
import { clay, MAT, shared } from '../../world/materials';
import { BLUE, board, enamel, IRON, PILE, PLANK, RED, shade, WHITE } from '../../world/props';
import { V } from '../../world/sculpt';
import { Joiner, Print, rounded, spot, type Fit } from '../../world/stationKit';
import { BOUNDS } from '../../world/terrain';
import { makeSea } from '../../world/water';

/**
 * De omgeving van de drie games door je eigen ogen: Boykes Island, gezien vanaf het water. De verte (vulkaan, dorp, reuzenrad, vuurtoren, zeppelin) is
 * overal dezelfde; wat er vlakbij staat bouwt elke game zelf met `build`. Alles staat stil in één model, dus het kost per vak maar een paar tekenopdrachten.
 */

/** Rond stuk land met zijn waterlijn op straal `r`; `top` is de hoogte in het midden en `green` begroeit het. */
export interface Land { x: number; z: number; r: number; top: number; green?: boolean; /** Zonder deuken in de kust. */ round?: boolean }
export interface Guest extends Omit<ResidentOptions, 'at' | 'act'> { species: Species; x: number; y: number; z: number; /** Wat hij doet bij de uitslag. */ wild?: Act; act?: Act }
export interface Bench { j: Joiner; /** Palm met zijn voet op (x, y, z). */ palm(x: number, y: number, z: number, size?: number, fine?: boolean): void }
interface Options {
  quality: Quality; /** Hoogte van het water. */ sea: number; /** Halve breedte van het vlak met slagschaduw. */ shade: number;
  lands: readonly Land[]; /** Zandbank onder water rond het midden, met deze straal: daar is de zee lichter. */ shoal?: number; build(b: Bench): void; guests: readonly Guest[]; /** Naambord van de game. */ sign: { text: string; at: Fit; w: number; h: number };
}

// Hoort bij de hele wereld: `disposeTree` moet hem laten staan.
MAT.solid.gradientMap!.userData.keep = true;

const SAND = 0xf5e4c3, WET = 0xe6cfa4, ROCK = [0xe9d0ad, 0xdcba8d, 0xcfa878], GREEN = [0x4f9a5b, 0x60a96b, 0x7bbd80], TAU = Math.PI * 2;
const FAR: readonly Land[] = [{ x: 40, z: -106, r: 44, top: 3, green: true }, { x: -72, z: -52, r: 27, top: 2.4, green: true }, { x: 74, z: -44, r: 12, top: 2.2, green: true }, { x: 62, z: 56, r: 15, top: 2.4, green: true }, { x: -60, z: 50, r: 17, top: 2.8, green: true }];

const wobble = (l: Land, a: number) => (l.round ? l.r : l.r * (1 + 0.05 * Math.sin(a * 3 + l.x) + 0.035 * Math.sin(a * 5 + l.z)));
/** Kustkaart voor de zee uit de wereld: r = afstand tot de waterlijn, g = hoogte van de bodem. */
function coastMap(lands: readonly Land[], shoal = 0) {
  const nx = 145, nz = 173, data = new Uint16Array(nx * nz * 2), { minX, maxX, minZ, maxZ } = BOUNDS;
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
    const x = minX + i / (nx - 1) * (maxX - minX), z = minZ + j / (nz - 1) * (maxZ - minZ); let d = shoal ? Math.max(3.4, Math.hypot(x, z) - shoal) : 1e3;
    for (const l of lands) d = Math.min(d, Math.hypot(x - l.x, z - l.z) - wobble(l, Math.atan2(z - l.z, x - l.x)));
    data[(j * nx + i) * 2] = DataUtils.toHalfFloat(d); data[(j * nx + i) * 2 + 1] = DataUtils.toHalfFloat(Math.max(-6, Math.min(2, -d * 0.36)));
  }
  const t = new DataTexture(data, nx, nz, RGFormat, HalfFloatType); t.magFilter = t.minFilter = LinearFilter; t.needsUpdate = true; return t;
}

/** Gestapelde ringen, elk in één kleur: zo is het land van de wereld ook gelaagd. */
function layers(j: Joiner, o: Vector3, rows: readonly (readonly [r: number, y: number, hex: number])[], m: number, edge: (a: number) => number) {
  for (let i = 0; i < rows.length - 1; i++) { const [r0, y0, hex] = rows[i], [r1, y1] = rows[i + 1], c = new Color(hex); j.lathe(o, V(0, 1, 0), [[r0, y0], [r1, y1]], () => c, m, (a) => edge(a)); }
}
function land(j: Joiner, l: Land) {
  const { r, top, green } = l, rows: [number, number, number][] = [[r + 9, -3.3, WET], [r + 1.6, -0.6, WET], [r + 0.2, -0.05, SAND]];
  const edge = (a: number) => wobble(l, a) / r;
  if (green) rows.push([r * 0.9, top * 0.36, SAND], [r * 0.8, top * 0.4, GREEN[0]], [r * 0.77, top * 0.8, GREEN[1]], [r * 0.4, top, GREEN[1]], [0, top * 1.06, GREEN[1]]); else rows.push([r * 0.93, top, SAND], [0, top, SAND]);
  j.at({ x: l.x, z: l.z }, () => layers(j, V(0, 0, 0), rows, r > 20 ? 36 : 22, edge));
}

/** Rechte balk zonder afgeronde randen: van een paar meter ziet niemand het verschil, en het scheelt driekwart van de driehoeken. */
function beam(j: Joiner, w: number, h: number, d: number, hex: number, f: Fit = {}) {
  const c = new Color(hex); j.at(f, () => {
    for (const s of [-1, 1]) for (const [n, u, v] of [[V(s, 0, 0), V(0, 1, 0), V(0, 0, 1)], [V(0, s, 0), V(1, 0, 0), V(0, 0, 1)], [V(0, 0, s), V(1, 0, 0), V(0, 1, 0)]]) {
      const [a, b, e, g] = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => { const q = n.clone().addScaledVector(u, x).addScaledVector(v, y); return j.vertex(V(q.x * w / 2, q.y * h / 2, q.z * d / 2), n, c); }); j.triangle(a, b, e); j.triangle(a, e, g);
    }
  });
}
/** Paal met banden om en om, zoals bij START. */
export function striped(j: Joiner, f: Fit, h: number, r: number, a = RED, b = WHITE, n = 5) {
  j.at(f, () => { for (let i = 0; i < n; i++) j.turned([[r, h * i / n], [r, h * (i + 1) / n]], i % 2 ? b : a, {}, 9); j.turned([[r * 1.35, h], [r * 1.35, h + r * 0.7], [0, h + r * 0.75]], BLUE, {}, 9); j.blob(V(0, h + r * 1.9, 0), r * 1.35, (t) => new Color(t > 0.5 ? RED : WHITE), { n: 4, m: 8 }); });
}
/** Lang doek in banen, schuin naar voren. */
export function canopy(j: Joiner, f: Fit, w: number, d: number, hex: number, n = Math.round(w / 0.8)) {
  const s = w / n; j.at(f, () => { for (let i = 0; i < n; i++) { const c = i % 2 ? WHITE : hex, x = (i - (n - 1) / 2) * s; beam(j, s, 0.1, d, c, { x, z: d / 2 }); beam(j, s, 0.42, 0.09, c, { x, y: -0.2, z: d }); } });
}
/** Parasol met banen om en om, in het zand gestoken. */
export function parasol(j: Joiner, f: Fit, hex: number, size = 1) {
  j.at(f, () => {
    j.turned([[0.07, -0.3], [0.06, 2.6 * size]], WHITE, {}, 7); const top = V(0, 2.75 * size, 0), rim = (a: number) => V(Math.cos(a) * 1.9 * size, 2.05 * size, Math.sin(a) * 1.9 * size);
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, b = (i + 1) / 10 * TAU, m = (a + b) / 2, n = V(Math.cos(m) * 0.35, 0.94, Math.sin(m) * 0.35), c = new Color(i % 2 ? WHITE : hex); j.triangle(j.vertex(top, V(0, 1, 0), c), j.vertex(rim(a), n, c), j.vertex(rim(b), n, c)); }
    j.blob(top, 0.13 * size, () => new Color(hex), { n: 4, m: 6 });
  });
}
/** Vlonder van lichte en witte planken op palen, bovenkant op y = 0. */
export function pier(j: Joiner, f: Fit, w: number, d: number, legs: number, step = 0.9) {
  const n = Math.max(2, Math.round(w / step)), s = w / n;
  j.at(f, () => {
    for (let i = 0; i < n; i++) beam(j, s - 0.05, 0.18, d, i % 3 === 1 ? WHITE : shade(PLANK, i % 2 ? 1 : 0.95), { x: (i + 0.5) * s - w / 2, y: -0.09 });
    for (const z of [-1, 1]) beam(j, w, 0.34, 0.24, PILE, { y: -0.32, z: z * (d / 2 - 0.3) });
    for (const x of [-1, 0, 1]) for (const z of [-1, 1]) j.turned([[0.24, -legs], [0.22, -0.3]], PILE, { x: x * (w / 2 - 0.4), z: z * (d / 2 - 0.3) }, 8);
  });
}

function hut(j: Joiner, f: Fit, roof: number, s = 1) {
  j.at(f, () => {
    beam(j, 3.4 * s, 2.6 * s, 3 * s, WHITE, { y: 1.3 * s }); j.slab([[2.3 * s, 0], [0, 2.1 * s], [-2.3 * s, 0]], 3.7 * s, roof, { y: 2.5 * s }, 0.12);
    beam(j, 0.9 * s, 1.5 * s, 0.1, roof === RED ? BLUE : RED, { x: -0.6 * s, y: 0.75 * s, z: 1.52 * s }); beam(j, 0.8 * s, 0.7 * s, 0.1, 0x9ccaef, { x: 0.8 * s, y: 1.5 * s, z: 1.52 * s });
  });
}
function sailboat(j: Joiner, f: Fit, hull: number, s = 1) {
  j.at(f, () => { j.block(5 * s, 0.9 * s, 1.6 * s, hull, { y: 0.35 * s }, 0.16, 0.8, 1.25); beam(j, 5.9 * s, 0.16 * s, 2 * s, WHITE, { y: 0.85 * s }); j.turned([[0.1 * s, 0.8 * s], [0.07 * s, 6.4 * s]], PILE, { x: 0.3 * s }, 6); j.slab([[0, 0], [0, 4.8 * s], [-2.5 * s, 0]], 0.1, WHITE, { x: 0.1 * s, y: 1.4 * s }, 0.02); j.slab([[0, 0], [1.7 * s, 0], [0, 3.9 * s]], 0.1, hull, { x: 0.5 * s, y: 1.4 * s }, 0.02); });
}
/** Alles aan de horizon, met zijn voet op het water. */
function horizon(b: Bench) {
  const { j } = b, red = new Color(RED), white = new Color(WHITE);
  // De vulkaan: zandkleurige lagen, een rode kraterrand en lange rode lobben.
  const ridge = (a: number) => 1 + 0.05 * Math.sin(a * 5) + 0.03 * Math.sin(a * 9 + 1), at = V(44, 2.5, -106), k = 11, rock = Array.from({ length: k + 1 }, (_, i) => { const u = i / k; return [29 * (1 - u) ** 1.35 + 8.6, u * 40, ROCK[[0, 1, 0, 2, 1][i % 5]]] as const; });
  layers(j, at, rock, 40, ridge); layers(j, at, [[8.7, 39, RED], [9.3, 41, RED], [8.4, 42.6, 0xca4a3c], [6.4, 41, 0xca4a3c], [0, 39, RED]], 40, (a) => 1 + 0.05 * Math.sin(a * 5));
  j.lathe(at, V(0, 1, 0), [[13.6, 29], [10.8, 34], [9, 40]], () => red, 48, (a, t) => 1.035 - (1 - t) * 0.16 * (0.5 + 0.5 * Math.sin(a * 7 + 0.6)));
  for (const [x, z, r] of [[10, -74, 3.4], [18, -70, 2.6], [64, -73, 3.2], [71, -78, 3.8], [55, -70, 2.4], [3, -82, 4], [30, -69, 2.2], [-86, -42, 3.4], [-52, -46, 2.8], [-80, -34, 2.6], [70, -39, 1.8]] as const) j.blob(V(x, 2 + r * 0.4, z), [r, r * 0.78, r], (t) => new Color(GREEN[0]).lerp(new Color(GREEN[2]), t), { n: 4, m: 8 });
  // Dorp aan de voet en op het eiland ernaast.
  for (const [x, z, ry, hex, s] of [[20, -72, 0, RED, 1.2], [37, -67, -0.2, BLUE, 1.3], [49, -68, -0.4, RED, 1.1], [-78, -38, 0.9, RED, 1.3], [-70, -31, 0.8, BLUE, 1.2], [-56, -38, 0.8, RED, 1.2], [68, 47, -2.4, BLUE, 1.1]] as const) hut(j, { x, y: 1.6, z, ry }, hex, s);
  // Reuzenrad.
  j.at({ x: -68, y: 15.5, z: -46, ry: 0.9 }, () => {
    for (const s of [-0.8, 0.8]) j.tube((t) => V(Math.cos(t * TAU) * 11, Math.sin(t * TAU) * 11, s), () => 0.3, () => red, 30, 5);
    for (let i = 0; i < 4; i++) beam(j, 22, 0.26, 0.26, WHITE, { rz: i * Math.PI / 4 });
    for (let i = 0; i < 8; i++) { const a = (i + 0.5) * TAU / 8, x = Math.cos(a) * 11, y = Math.sin(a) * 11 - 1; beam(j, 1.9, 1.3, 1.9, i % 2 ? WHITE : BLUE, { x, y }); beam(j, 2.3, 0.3, 2.3, i % 2 ? RED : WHITE, { x, y: y + 1.1 }); }
    for (const s of [-1, 1]) for (const x of [-1, 1]) beam(j, 0.6, 16, 0.6, IRON, { x: x * 3.6, y: -7.2, z: s * 1.8, rz: x * 0.44 }); j.turned([[1.1, -1.3], [1.1, 1.3], [0, 1.35]], RED, { rx: Math.PI / 2 }, 12);
  });
  // Vuurtoren op zijn eilandje.
  j.at({ x: 75, y: 2.2, z: -45 }, () => { for (let i = 0; i < 6; i++) j.turned([[3 - i * 0.26, i * 2.9], [2.74 - i * 0.26, (i + 1) * 2.9]], i % 2 ? WHITE : RED, {}, 16); j.turned([[2.2, 17.4], [2.2, 18], [1.1, 18]], IRON, {}, 16); j.turned([[1, 18], [1, 19.8]], 0xf7efe0, {}, 12); j.turned([[1.6, 19.7], [0, 21.6]], RED, {}, 14); });
  // Zeppelin met rode banen.
  j.at({ x: -26, y: 37, z: -82, ry: 0.35 }, () => { j.lathe(V(-7, 0, 0), V(1, 0, 0), Array.from({ length: 13 }, (_, i) => [3.4 * Math.sin(Math.PI * (0.02 + 0.96 * i / 12)) ** 0.7, i / 12 * 14] as [number, number]), (t) => (t < 0.09 || t > 0.42 && t < 0.6 || t > 0.9 ? red : white), 14); for (const a of [0, 1, 2, 3]) j.at({ x: -6, rx: a * Math.PI / 2 }, () => j.slab([[0.8, 1.4], [-1.6, 4], [-2.6, 4], [-1.6, 1.2]], 0.3, RED, {}, 0.06)); beam(j, 3.4, 1.4, 1.5, BLUE, { y: -4.2 }); beam(j, 3.8, 0.24, 1.8, WHITE, { y: -3.5 }); });
  sailboat(j, { x: 41, z: -34, ry: 0.5 }, RED, 1.2); sailboat(j, { x: -44, z: 8, ry: 2.4 }, BLUE, 1.1); sailboat(j, { x: 16, z: 62, ry: -0.4 }, RED, 1.2); sailboat(j, { x: 58, z: 10, ry: 1.2 }, BLUE, 1);
  for (const [x, z, s] of [[8, -72, 1.7], [28, -66, 1.8], [59, -70, 1.7], [-50, -40, 1.6], [66, -40, 1.5], [58, 48, 1.7], [55, 60, 1.4], [-52, 42, 1.7], [-60, 54, 1.8], [82, -48, 1.4]] as const) b.palm(x, 1.2, z, s, false);
}

/** Lucht, wolken en rookpluim in één opdracht, in de kleuren van het daglicht. */
function heaven() {
  const g = new SphereGeometry(255, 24, 14), j = new Joiner(), white = new Color(1, 1, 1), n = g.attributes.position.count;
  g.deleteAttribute('uv'); g.setAttribute('puff', new Float32BufferAttribute(new Float32Array(n), 1)); g.setAttribute('normal', g.attributes.normal);
  const heap = (az: number, el: number, s: number, shape: readonly (readonly [number, number, number])[]) => { const a = az * Math.PI / 180, d = 215, y = Math.tan(el * Math.PI / 180) * d; j.at({ x: Math.sin(a) * d, y, z: -Math.cos(a) * d, ry: -a }, () => shape.forEach(([x, up, r]) => j.blob(V(x * s, up * s, 0), [r * s, r * s * 0.86, r * s * 0.8], () => white, { n: 5, m: 9, to: 0.72 }))); };
  const big = [[-2.4, 0, 0.8], [-1.3, 0.35, 1.15], [0.1, 0.75, 1.5], [1.5, 0.3, 1.15], [2.6, 0, 0.75]] as const, low = [[-1.4, 0, 0.7], [0, 0.25, 1], [1.3, 0, 0.72]] as const;
  for (const [az, el, s, b] of [[-38, 11, 9, 1], [58, 13, 9, 1], [150, 10, 10, 1], [-122, 12, 9, 1], [-68, 20, 5, 0], [92, 9, 6, 0], [-160, 19, 5, 0], [28, 24, 4.5, 0], [118, 21, 5, 0]] as const) heap(az, el, s, b ? big : low);
  // De pluim van de vulkaan waait naar het oosten.
  for (const [x, y, r] of [[44, 47, 3.4], [46, 52, 4.4], [50, 58, 5.4], [56, 63, 5.6], [63, 67, 5], [70, 69, 3.6]] as const) j.blob(V(x, y, -110), r, () => white, { n: 5, m: 9 });
  const c = j.build(); c.deleteAttribute('color'); c.deleteAttribute('sway'); c.setAttribute('puff', new Float32BufferAttribute(new Float32Array(c.attributes.position.count).fill(1), 1));
  const m = new Mesh(merge([g, c]), new ShaderMaterial({
    side: 2, uniforms: { ...day, uTime: shared.uTime },
    vertexShader: 'attribute float puff; varying vec3 vP, vN; varying float vK; uniform float uTime; void main(){ vec3 p = position; if (puff > .5) p += normal*(.5+.5*sin(uTime*.35+p.x*.05+p.y*.13))*.7; vN = normal; vK = puff; vP = (modelMatrix*vec4(p,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `varying vec3 vP, vN; varying float vK; uniform vec3 zenith, high, low, horizon, far, cloudLit, cloudMid, cloudShade, uBeam;
      void main(){ vec3 d = normalize(vP-cameraPosition), c; float y = d.y;
        if (vK < .5) { c = mix(horizon, low, smoothstep(.0,.15,y)); c = mix(c, high, smoothstep(.07,.44,y)); c = mix(c, zenith, smoothstep(.36,.95,y)); c = mix(far, c, smoothstep(-.002,.002,y)); }
        else { float k = dot(normalize(vN),uBeam)*.5+.5; c = mix(cloudShade, cloudMid, smoothstep(.30,.46,k)); c = mix(c, cloudLit, smoothstep(.52,.66,k)); c = mix(c, low, .28*smoothstep(.45,.0,y)); }
        gl_FragColor = vec4(c,1.);
        #include <colorspace_fragment>
      }` }));
  m.renderOrder = 10; m.frustumCulled = false; g.dispose(); c.dispose(); return m;
}

/** Het publiek. De bewoners van de wereld bouwen kost even tijd, dus deze blijven bewaard voor de volgende game. */
let troupe: { life: Life; group: Object3D } | null = null;
const crowd = () => (troupe ??= (() => { const box = new Scene(), life = new Life(box, () => 0), group = box.children[0]; group.children.slice(0, 2).forEach((o) => o.layers.disableAll()); box.clear(); return { life, group }; })());
/** Kijkt van hoog naar iedereen tegelijk, zodat het publiek er in elk vak staat, en telt als ver weg: dan volstaat hun lichte model. */
class Gallery extends PerspectiveCamera {
  constructor() { super(150, 1, 1, 200); this.position.set(0, 60, 0); this.lookAt(0, 0, -0.01); this.updateProjectionMatrix(); this.updateMatrixWorld(); }
  measure() { this.fov = 2 * Math.atan(innerHeight / 1560) * 180 / Math.PI; }
}

/** Het eiland om de arena heen: licht, lucht, zee, land en publiek. */
export class Shore extends Group {
  readonly sun = new DirectionalLight(); readonly fog = new Fog(0xffffff, 80, 440);
  private still: Mesh[]; private guests: { who: Resident; calm: Act; wild: Act }[]; private gallery = new Gallery(); private light: Daylight; private sway = 0;

  constructor(private stage: Scene, o: Options) {
    super();
    const hemi = new HemisphereLight(), { sun } = this, lands = [...FAR, ...o.lands], coast = new Group(); stage.fog = this.fog;
    this.light = new Daylight(sun, hemi, stage); this.light.snap('dag');
    sun.position.copy(this.light.beam).multiplyScalar(40); sun.castShadow = o.quality !== 'laag'; sun.shadow.mapSize.setScalar(o.quality === 'hoog' ? 2048 : 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.04; sun.shadow.radius = 3;
    Object.assign(sun.shadow.camera, { left: -o.shade, right: o.shade, top: o.shade, bottom: -o.shade, near: 4, far: 80 });

    const j = new Joiner(), leaf: BufferGeometry[] = [], kinds = [palm(5.4, 1.1, 3), palm(5, -0.9, 8), palm(5.2, 1, 5, undefined, 0)]; let n = 0;
    const bench: Bench = { j, palm: (x, y, z, size = 1, fine = true) => { leaf.push(placed(kinds[fine ? n % 2 : 2], [x, y, z], n++ * 2.4, size)); } };
    for (const l of lands) land(j, l); horizon(bench); o.build(bench);
    const { text, at, w, h } = o.sign; board(j, at, w, h);
    const label = { x: 0, y: 0, w: 512, h: Math.round(512 * (h - 0.3) / (w - 0.3)), draw: enamel(text, '#2a87d3') }, print = new Print(512, [label]); print.put({ ...label, x: 3, y: 3, w: 506, h: label.h - 6 }, rounded(w - 0.3, h - 0.3, 0.14), spot(at, { z: 0.085 }));
    const paint = clay({ textured: true, rim: 0.2 }); paint.map = print.texture;
    this.still = [new Mesh(j.build(), MAT.prop), new Mesh(merge(leaf), FLORA)]; this.still[0].receiveShadow = true; [...leaf, ...kinds].forEach((g) => g.dispose());
    const sea = makeSea(coastMap(lands, o.shoal)); coast.position.y = o.sea; coast.add(sea, ...this.still, new Mesh(print.build(), paint)); this.add(heaven(), coast, sun, sun.target, hemi);

    const { life, group } = crowd(); stage.add(group);
    this.guests = o.guests.map(({ species, x, y, z, act = 'idle', wild = 'cheer', yaw = Math.atan2(-x, -z), ...rest }, i) => ({ who: life.add(species, { at: [x, y + o.sea, z], act, yaw, look: i, scale: 1.15, ...rest }), calm: act, wild }));
  }

  /** Iedereen springt op, bij een val, een uitschakeling of de uitslag. */
  cheer(seconds = 1.8) { this.sway = Math.max(this.sway, seconds); }
  update(dt: number, time: number) {
    this.sway = Math.max(0, this.sway - dt); for (const g of this.guests) { const act = this.sway > 0 ? g.wild : g.calm; if (g.who.act !== act) g.who.act = act; }
    this.gallery.measure(); troupe!.life.update(dt, time, this.gallery);
  }
  /** Gedeelde materialen van de wereld en het publiek blijven bestaan. Roep dit aan vóór `disposeTree`. */
  dispose() { for (const g of this.guests) g.who.remove(); this.stage.remove(troupe!.group); drop(...this.still); }
}

/** Wit als vertexkleur, zodat een klei-materiaal zijn kleur van de instantie krijgt. */
export function white(g: BufferGeometry) { const n = g.attributes.position.count; g.setAttribute('color', new Float32BufferAttribute(new Float32Array(n * 3).fill(1), 3)); return g; }
/** Wat een game op MAT.solid of een ander gedeeld materiaal zet, gaat hiermee weg zonder dat materiaal te raken. */
export function drop(...meshes: Mesh[]) { for (const m of meshes) { m.removeFromParent(); m.geometry.dispose(); } }
