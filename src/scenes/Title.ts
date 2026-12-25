import { BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, Raycaster, ShaderMaterial, Shape, SphereGeometry, Vector2, Vector3, type PerspectiveCamera } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { merge, part } from '../world/geo';
import { Puffs } from '../world/stationPuffs';
import fontData from '../assets/title-font.json';
import { balloon } from './balloon';

const font = new Font(fontData as unknown as FontData), advance = (ch: string) => (fontData.glyphs as Record<string, { ha: number }>)[ch].ha / 1000;
const RED = 0xe55140, BLUE = 0x2a87d3, INK = 0x22334e, WHITE = 0xffffff;
/** De o van World is een wereldbol met een gezicht. */
const GLOBE = 0;

interface Word { text: string; tones: number[]; /** Draaiing (graden) en hoogte per letter: het woord danst in plaats van in het gelid te staan. */ tilt: number[]; lift: number[]; gap: number; heavy?: boolean }
const WORDS: Word[] = [
  { text: 'boykes', tones: [BLUE, BLUE, BLUE, BLUE, BLUE, BLUE], tilt: [7, -4, 4, -5, 4, -6], lift: [0, 0.02, 0.05, 0.03, 0, 0.02], gap: 0.01 },
  { text: 'Play', tones: [RED, RED, RED, RED], tilt: [5, -3, 3, -4], lift: [0, 0, 0, 0], gap: -0.015, heavy: true },
  { text: 'World', tones: [BLUE, GLOBE, BLUE, BLUE, BLUE], tilt: [4, -5, 4, -3, -6], lift: [0, 0.03, 0.02, 0.05, 0.02], gap: 0.01 },
];
/** Opmaak per woord: lettermaat, begin en grondlijn. Zonder begin sluit het woord aan op het vorige. */
const LOCKS = {
  breed: [[140, 66, 146], [228, 50, 345], [178, null, 322]],
  hoog: [[172, 6, 150], [284, 2, 392], [206, 14, 578]],
} as const;
type Lock = keyof typeof LOCKS;
/** `titel` = groot in het midden, `menu` = opzij (of bovenaan, op een hoog scherm) om plaats te maken voor de borden. */
export type TitleSpot = 'titel' | 'menu';
interface Place { x: number; y: number; s: number }

/** Speelgoedplastic met een eigen lamp: vlakke kleur aan de voorkant, licht op de bovenrand. Zo blijft het logo op elk moment van de dag gelijk. */
const TOY = new ShaderMaterial({
  vertexColors: true,
  vertexShader: `varying vec3 vN; varying vec3 vC; void main(){ vC = color; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec3 vN; varying vec3 vC;
    void main(){ vec3 n = normalize(vN); float up = dot(n, normalize(vec3(-.28,.86,.42))) - .42*n.z;
      vec3 c = vC * mix(vec3(.62,.60,.72), vec3(1.), smoothstep(-.62,-.06,up)); c = mix(c, vec3(1.), .42*smoothstep(.30,.62,up)*step(.02, dot(vC, vec3(.34))));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

const ball = new SphereGeometry(1, 28, 18), tint = new Color();
const solid = (hex: number) => { const c = new Color(hex); return (_x: number, _y: number, _r: number, out: Color) => { out.copy(c); }; };
/** Vlakke plaat met een ronde rand: hoogte `H`, hoe groter `q` hoe scherper de rand. */
const plate = (H: number, q: number) => (r: number): [number, number] => { const e = Math.exp(-r * q); return [H * (1 - e), H * q * e]; };

/** Witte rand en inktblauwe dikte achter een letter; die dikte zakt naar achteren weg, zodat je hem altijd onder de letter ziet. */
function backing(shapes: Shape[]) {
  // Zonder gaatjes: achter de letter zit één dichte plaat
  const full = shapes.map((s) => new Shape(s.getPoints(10)));
  const white = balloon(full, { step: 0.034, grow: 0.082, tint, flat: true, z: -0.03, depth: 0.07, profile: plate(0.03, 40), color: solid(WHITE) });
  const ink = balloon(full, { step: 0.04, grow: 0.112, tint, flat: true, z: -0.13, depth: 0.34, profile: plate(0.02, 50), color: solid(INK) }), p = ink.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, p.getY(i) + (p.getZ(i) + 0.13) * 0.4);
  return [white, ink];
}
function letter(ch: string, tone: number): BufferGeometry {
  const shapes = font.generateShapes(ch, 1), face = balloon(shapes, { step: 0.024, tint, z: 0.02, profile: (r) => { const [h, m] = plate(0.075, 17)(r); return [h + r * 0.22, m + 0.22]; }, color: solid(tone) });
  return merge([face, ...backing(shapes)]).translate(-advance(ch) / 2, 0, 0);
}
/** Landen op de bol: middelpunt en straal op de schijf (1 = de rand). Ze houden het midden vrij voor zijn gezicht. */
const LANDS = [[-0.62, 0.52, 0.34], [-0.3, 0.74, 0.27], [-0.86, 0.2, 0.2], [0.5, 0.72, 0.2], [0.86, 0.1, 0.24], [0.78, -0.28, 0.3], [0.52, -0.62, 0.24], [-0.7, -0.46, 0.24], [-0.5, -0.7, 0.22]] as const;
/** De wereldbol: een bolle blauwe zee met groen land erop, twee oogjes en een brede lach. */
function globe(): BufferGeometry {
  const R = 0.262, y = 0.25, N = 34, M = 112, pos: number[] = [], col: number[] = [], idx: number[] = [], sea = new Color(0x3a9be6), deep = new Color(BLUE), green = new Color(0x4fae5c), c = new Color();
  const land = (u: number, v: number) => { let d = 9; for (const [a, b, r] of LANDS) { const e = Math.hypot(u - a, v - b) - r, h = Math.max(0, 0.14 - Math.abs(d - e)); d = Math.min(d, e) - h * h / 0.56; } return d; };
  // Alleen de voorkant: de achterkant zit achter de witte plaat. Land steekt met een rond randje boven zee uit
  for (let j = 0; j <= N; j++) for (let i = 0; i < M; i++) {
    const a = i / M * Math.PI * 2, b = j / N * Math.PI / 2, u = Math.cos(a) * Math.sin(b), v = Math.sin(a) * Math.sin(b), d = land(u, v), up = Math.min(1, Math.max(0, -d / 0.05)) ** 0.5;
    pos.push(u * R, y + v * R, 0.02 + Math.cos(b) * 0.17 + up * 0.022); (d < 0 ? c.copy(green) : c.copy(deep).lerp(sea, Math.min(1, Math.max(0, 0.5 + v * 0.7 - u * 0.3)))).toArray(col, col.length);
    if (j < N) { const n = (i + 1) % M, p = j * M; idx.push(p + i, p + M + i, p + n, p + n, p + M + i, p + M + n); }
  }
  const ocean = new BufferGeometry(); ocean.setAttribute('position', new Float32BufferAttribute(pos, 3)); ocean.setAttribute('color', new Float32BufferAttribute(col, 3)); ocean.setAttribute('sway', new Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); ocean.setIndex(idx); ocean.computeVertexNormals();
  const spot = (x: number, dy: number, r: number, hex: number, z = 0) => part(ball, hex, hex, { p: [x * R, y + dy * R, 0.19 - (x * x + dy * dy) * 0.07 + z], s: [r * R, r * R * 1.3, 0.025] });
  // Halve maan als open mond
  const grin = new Shape(); grin.absarc(0.01 * R, y - 0.16 * R, 0.29 * R, Math.PI, Math.PI * 2, false); grin.closePath();
  const outline = new Shape(); outline.absarc(0, y, R, 0, Math.PI * 2, false);
  return merge([ocean, spot(-0.27, 0.16, 0.115, INK), spot(0.29, 0.16, 0.115, INK), spot(-0.305, 0.23, 0.042, WHITE, 0.018), spot(0.255, 0.23, 0.042, WHITE, 0.018),
    balloon([grin], { step: 0.012, tint, flat: true, z: 0.185, profile: plate(0.02, 60), color: solid(INK) }), ...backing([outline])]);
}

class Letter {
  readonly mesh: Mesh;
  spots: Record<TitleSpot, Place> = { titel: { x: 0, y: 0, s: 1 }, menu: { x: 0, y: 0, s: 1 } };
  /** 0 = titelplek, 1 = menuplek. */
  k = 0;
  /** Hoogte boven zijn plek, in lettermaten; en de stand van de veer die hem laat in- en uitdeuken. */
  hop = 0; squash = 1; speed = 0; spin = 0;
  /** Laatste animatie die deze letter mag bewegen. */
  run = 0;
  constructor(readonly ch: string, readonly i: number, readonly word: number, tone: number, readonly tilt: number, readonly heavy: boolean) { this.mesh = new Mesh(tone === GLOBE ? globe() : letter(ch, tone), TOY); this.mesh.geometry.computeBoundingBox(); }
  bump(force: number) { this.speed -= force; }
  get at() { const { titel: a, menu: b } = this.spots, k = this.k; return { x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k, s: a.s + (b.s - a.s) * k }; }
  update(dt: number) {
    this.speed += ((1 - this.squash) * 520 - this.speed * 19) * dt; this.squash = Math.min(1.3, Math.max(0.55, this.squash + this.speed * dt));
    const { x, y, s } = this.at, wide = s / Math.sqrt(this.squash);
    this.mesh.position.set(x, y + this.hop * s, this.word === 1 ? 0 : -0.62 * s); this.mesh.scale.set(wide, s * this.squash, s); this.mesh.rotation.set(0, this.spin, this.tilt);
  }
}

/** Het logo, vast aan de camera en gemeten in schermpixels. Letters vallen met gewicht op hun plek en springen op als je ze aantikt. */
export class Title extends Group {
  private letters: Letter[] = [];
  private puffs = new Puffs();
  private ray = new Raycaster();
  private shown = false; private runs = 0; private rest = 4;
  private unit = 1;
  /** Een zware letter dreunt neer (alleen bij de eerste keer). */
  onThud = () => {};

  constructor() {
    super();
    WORDS.forEach((w, n) => [...w.text].forEach((ch, k) => { const l = new Letter(ch, this.letters.length, n, w.tones[k], w.tilt[k] * Math.PI / 180, !!w.heavy); this.letters.push(l); this.add(l.mesh); }));
    this.add(this.puffs);
    this.visible = false;
  }

  /** Zet alle letters van een opmaak passend in een vak (pixels, oorsprong linksboven); geeft de onderkant van het logo. */
  private fit(lock: Lock, spot: TitleSpot, box: { x: number; y: number; w: number; h: number; left?: boolean }) {
    const at: Place[] = [], [x0, y0, x1, y1] = [[], [], [], []] as number[][];
    let x = 0, i = 0;
    WORDS.forEach((w, n) => {
      const [size, start, base] = LOCKS[lock][n]; x = start ?? x - 2;
      [...w.text].forEach((ch, k) => {
        const l = this.letters[i++], b = l.mesh.geometry.boundingBox!, p = { x: x + advance(ch) * size / 2, y: -base + w.lift[k] * size, s: size }; at.push(p); x += (advance(ch) + w.gap) * size;
        x0.push(p.x + b.min.x * size); x1.push(p.x + b.max.x * size); y0.push(p.y + b.min.y * size); y1.push(p.y + b.max.y * size);
      });
    });
    const L = Math.min(...x0), R = Math.max(...x1), B = Math.min(...y0), T = Math.max(...y1), s = Math.min(box.w / (R - L), box.h / (T - B)), dx = (box.left ? box.x : box.x + (box.w - (R - L) * s) / 2) - innerWidth / 2, dy = innerHeight / 2 - box.y;
    at.forEach((p, j) => { this.letters[j].spots[spot] = { x: (p.x - L) * s + dx, y: dy - (T - p.y) * s, s: p.s * s }; });
    return box.y + (T - B) * s;
  }

  /** Meet het logo op voor dit scherm. De onderrand in het menu komt als `--logo` beschikbaar voor de opmaak eronder. */
  layout(camera: PerspectiveCamera) {
    const W = innerWidth, H = innerHeight, d = 5, tall = W / H < 1.15, low = H < 520;
    this.unit = 2 * d * Math.tan(camera.fov * Math.PI / 360) / H; this.scale.setScalar(this.unit); this.position.z = -d;
    let bottom: number;
    if (tall) { this.fit('hoog', 'titel', { x: W * 0.08, y: H * 0.055, w: W * 0.84, h: H * 0.4 }); bottom = this.fit('breed', 'menu', { x: 14, y: Math.max(14, H * 0.022), w: W - 28, h: H * 0.2 }); }
    else { this.fit('breed', 'titel', { x: W * 0.1, y: H * 0.022, w: W * 0.8, h: H * (low ? 0.42 : 0.395) }); bottom = this.fit('breed', 'menu', { x: low ? 14 : W * 0.022, y: H * 0.03, w: Math.min(W * 0.43, H * 0.8), h: H * (low ? 0.24 : 0.275), left: true }); }
    document.documentElement.style.setProperty('--logo', `${Math.round(bottom)}px`);
  }

  /** Eerste keer: letter voor letter vallen, het zware woord als laatste dreun. Later: vlot terug op hun plek. */
  async show(tl: Timeline, spot: TitleSpot, grand = false) {
    const run = ++this.runs, fresh = !this.visible;
    this.visible = this.shown = true;
    if (reducedMotion()) { for (const l of this.letters) { l.run = run; l.k = spot === 'menu' ? 1 : 0; l.hop = 0; } return; }
    await Promise.all(this.letters.map(async (l) => {
      l.run = run;
      if (!fresh) return this.slide(tl, l, spot, run);
      l.k = spot === 'menu' ? 1 : 0; const from = (innerHeight / 2 - l.at.y) / l.at.s + 0.6; l.hop = from;
      await tl.wait(grand ? 0.45 + 0.075 * l.i + (l.heavy ? 0.06 * (l.i - 5) : l.word > 1 ? 0.24 : 0) : 0.022 * l.i);
      await tl.tween(grand ? 0.34 : 0.26, (t) => { if (l.run === run) l.hop = from * (1 - t * t); }, ease.linear);
      if (l.run !== run) return;
      l.bump(l.heavy ? 11 : 8); if (grand || l.i % 4 === 0) audio.play('letter', l.i % 5);
      if (grand) this.dust(l);
      // Het zware woord laat de rest even meedeuken
      if (grand && l.heavy) { this.onThud(); for (const o of this.letters) if (o !== l && o.hop === 0) o.bump(2.2); }
    }));
    if (grand && run === this.runs) audio.play('title');
  }
  private dust(l: Letter) { const { x, y, s } = l.at; this.puffs.burst(new Vector3(x, y - s * 0.06, -s * 0.9), { count: l.heavy ? 9 : 6, size: s * (l.heavy ? 0.19 : 0.13), speed: s * (l.heavy ? 3.4 : 2.7), up: s * 0.25, ring: s * 0.3, life: 0.42, upright: true }); }

  /** Van titelplek naar menuplek of terug: elke letter neemt zijn eigen boogje. */
  private async slide(tl: Timeline, l: Letter, spot: TitleSpot, run: number) {
    const from = l.k, to = spot === 'menu' ? 1 : 0, high = l.hop;
    await tl.wait(0.014 * l.i);
    l.bump(5);
    await tl.tween(0.5, (t) => { if (l.run !== run) return; l.k = from + (to - from) * ease.inOut(t); l.hop = high * (1 - t) + Math.sin(t * Math.PI) * 0.32; }, ease.linear);
    if (l.run === run) { l.k = to; l.hop = 0; l.bump(6); }
  }

  async hide(tl: Timeline) {
    if (!this.shown) return;
    this.shown = false;
    const run = ++this.runs;
    if (!reducedMotion()) await Promise.all(this.letters.map(async (l) => {
      l.run = run; const from = l.hop, up = (innerHeight / 2 - l.at.y) / l.at.s + 0.9;
      await tl.wait(0.01 * (this.letters.length - l.i)); l.bump(6);
      await tl.tween(0.3, (t) => { if (l.run === run) l.hop = from + (up - from) * t * t * (2.2 * t - 1.2); }, ease.linear);
    }));
    if (run === this.runs) this.visible = false;
  }

  /** Golf door het hele logo, als antwoord op de eerste druk. */
  bounce(tl: Timeline) { for (const l of this.letters) void tl.wait(0.016 * l.i).then(() => this.jump(tl, l, 0.26, 0)); }
  private async jump(tl: Timeline, l: Letter, height: number, turns: number) {
    const run = l.run;
    l.bump(7);
    await tl.tween(0.12, () => {});
    await tl.tween(0.36, (t) => { if (l.run === run) { l.hop = 4 * t * (1 - t) * height; l.spin = ease.inOut(t) * Math.PI * 2 * turns; } }, ease.linear);
    if (l.run === run) { l.hop = 0; l.spin = 0; l.bump(8); }
  }

  /** Aanraking (NDC). Geeft true als er een letter is geraakt. */
  poke(p: Vector2, camera: PerspectiveCamera, tl: Timeline) {
    if (!this.shown) return false;
    this.ray.setFromCamera(p, camera);
    const hit = this.ray.intersectObjects(this.letters.map((l) => l.mesh), false)[0], l = hit && this.letters.find((k) => k.mesh === hit.object);
    if (!l || l.hop > 0.01) return false;
    if (reducedMotion()) l.bump(6); else void this.jump(tl, l, 0.5, 1);
    return true;
  }

  update(dt: number, tl: Timeline) {
    if (!this.visible) return;
    const h = Math.min(dt, 0.033);
    for (const l of this.letters) l.update(h);
    this.puffs.update(dt);
    // Alleen de wereldbol is onrustig: die wil draaien. De rest van het logo staat stil.
    this.rest -= dt;
    if (this.rest < 0) { this.rest = 4.5 + Math.random() * 4; const world = this.letters.find((l) => l.word === 2 && l.ch === 'o')!; if (this.shown && world.hop === 0 && !reducedMotion()) void this.jump(tl, world, 0.2, 0).then(() => this.jump(tl, world, 0.3, this.rest > 6.5 ? 1 : 0)); }
  }
}
