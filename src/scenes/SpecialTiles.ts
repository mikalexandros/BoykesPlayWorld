import { CanvasTexture, DynamicDrawUsage, Euler, Group, InstancedMesh, Matrix4, Quaternion, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type BufferGeometry, type Object3D } from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { ease, type Timeline } from '../core/tween';
import { merge, part } from '../world/geo';
import { MAT } from '../world/materials';
import { disc, Joiner } from '../world/stationKit';
import { UI } from './wheel/icons';
import { GAMES } from '../world/tiles/button';
import { dress, glow, tread, type Suit } from '../world/tiles/feel';
import { SHAPE, type Particles } from './Particles';
import { orb, pillow, TAU } from './shapes';

/**
 * Vakjes waar iets begint zodra je erop landt: een minigame, of een draai aan het gouden of rode rad. Het gewone vakje trekt een pak aan,
 * en erboven hangt wat je krijgt: een dikke gamepad of een klein rad. Elke wedstrijd kiest andere vakjes. Op elke kaart zien ze er hetzelfde uit.
 */

const INK = 0x22334e, CREAM = 0xfcf9f5, BACK = 0x1a273b;
/** Vonken bij het openbarsten, per soort: sterren en confetti. */
const SPARKS: Record<Suit, readonly [number, number, ...number[]]> = { mini: [GAMES[2], CREAM, GAMES[0]], goud: [UI.gold, UI.honey, CREAM, UI.white], rood: [UI.red, CREAM, UI.brick] };
const KINDS = ['mini', 'goud', 'rood'] as const satisfies readonly Suit[];
/** Rusthoogte van het speelgoed boven het vakje, en hoe ver hij opspringt voor wie eronder loopt. */
const REST = 1.75, DODGE = 2.5;
/** Tijd tussen twee sprongetjes. */
const BEAT = 5.6;
const X = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), Z = new Vector3(0, 0, 1), NIL = new Vector3(1e-4, 1e-4, 1e-4);

/** Hangt iets op `at` tussen de camera en een speler in? */
export function covers(at: Vector3, camera: Vector3, player: Vector3, radius = 1.05): boolean {
  return [0.4, 1.3, 2.1].some((h) => {
    const dx = player.x - camera.x, dy = player.y + h - camera.y, dz = player.z - camera.z, x = at.x - camera.x, y = at.y - camera.y, z = at.z - camera.z;
    const t = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz);
    return t > 0 && t < 1 && Math.hypot(x - dx * t, y - dy * t, z - dz * t) < radius;
  });
}

/** Omtrek van een gamepad van voren: een brede romp met twee handvatten. */
const outline = (k: number) => (a: number) => {
  const x = Math.cos(a), y = Math.sin(a), body = (Math.abs(x / 0.47) ** 3 + Math.abs(y / 0.265) ** 3) ** (-1 / 3);
  const grip = (cx: number) => { const b = x * cx - y * 0.2, d = b * b - cx * cx - 0.04 + 0.036; return d < 0 ? 0 : Math.max(0, b + Math.sqrt(d)); };
  return k * (body ** 7 + grip(0.33) ** 7 + grip(-0.33) ** 7) ** (1 / 7);
};
/** Kussentje met een vlakke voorkant en een ronde rand. */
function cushion(rim: (a: number) => number, depth: number) {
  const g = pillow(rim, 1, 44, 3), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, Math.sign(z) * depth * (1 - (1 - Math.abs(z)) ** 2.2)); }
  return g;
}
/** De gamepad: een donkere romp met aan beide kanten een crème schild, een kruis en vier knoppen in de kleuren van de games. */
function gamepad() {
  const g = [part(cushion(outline(1.62), 0.24), BACK, INK), part(cushion(outline(1.42), 0.34), 0xf3ede3, CREAM)], j = new Joiner(), knob = (x: number, y: number, z: number, r: number, hex: number) => g.push(orb([x, y, z], [r, r, 0.09], hex, hex, 2));
  for (const s of [1, -1]) {
    for (const [w, h] of [[0.34, 0.12], [0.12, 0.34]]) j.block(w, h, 0.1, INK, { x: -0.38 * s, y: 0.05, z: 0.34 * s }, 0.03, 1);
    [[0, 1, 2], [1, 0, 0], [0, -1, 2], [-1, 0, 0]].forEach(([x, y, c]) => knob((0.38 + x * 0.135) * s, 0.05 + y * 0.135, 0.33 * s, 0.085, GAMES[c]));
    knob(0, -0.02, 0.33 * s, 0.07, GAMES[2]);
  }
  return merge([...g, j.build()]);
}

/** Een klein rad, van voren en van achteren gelijk: een dikke hoepel, zes vakken met witte lijnen ertussen en een naaf. Goud heeft een schulprand en lampjes, rood pijlpunten tegen de klok in. */
function miniWheel(kind: 'goud' | 'rood') {
  const gold = kind === 'goud', hoop = gold ? UI.gold : UI.red, j = new Joiner();
  const scallop = (r: number) => (a: number) => r + 0.07 * Math.abs(Math.cos(a * 6)), ring = (r: number) => () => r;
  const g = [part(cushion(gold ? scallop(0.88) : ring(0.86), 0.12), BACK, INK), part(cushion(ring(gold ? 0.76 : 0.8), 0.27), hoop, hoop)];
  if (gold) g.push(part(cushion(scallop(0.83), 0.17), UI.honey, UI.honey));
  for (const s of [1, -1]) {
    j.slab(disc(0.57, 36), 0.05, INK, { z: 0.26 * s }, 0.01); j.slab(disc(0.54, 36), 0.05, CREAM, { z: 0.275 * s }, 0.01);
    for (let i = 0; i < 6; i += 2) {
      const wedge = [[0, 0.07], ...Array.from({ length: 7 }, (_, k) => { const a = (k / 6 - 0.5) * (TAU / 6 - 0.08); return [Math.sin(-a) * 0.51, Math.cos(a) * 0.51]; })] as [number, number][];
      j.slab(wedge, 0.05, hoop, { z: 0.29 * s, rz: i / 6 * TAU }, 0.012);
    }
    for (let i = 0; i < 12; i++) {
      const a = (i + 0.5) / 12 * TAU, x = Math.sin(a) * 0.655, y = Math.cos(a) * 0.655;
      if (gold) g.push(orb([x, y, 0.25 * s], [0.05, 0.05, 0.05], UI.white, UI.white, 2)); else if (i % 2) j.slab([[-0.1, 0], [0.05, -0.08], [0.05, 0.08]], 0.05, CREAM, { x, y, z: 0.25 * s, rz: -a }, 0.012);
    }
    g.push(orb([0, 0, 0.29 * s], [0.16, 0.16, 0.09], INK, INK, 3), orb([0, 0, 0.33 * s], [0.12, 0.12, 0.09], CREAM, CREAM, 3));
  }
  return merge([...g, j.build()]);
}

/** Medailles met het aantal stappen, plat als emaille: blauw vooruit, rood terug. */
const MEDALS = [[3, '#2a87d3', '#fffaf0'], [2, '#2a87d3', '#fffaf0'], [1, '#2a87d3', '#fffaf0'], [-1, '#e55140', '#fffaf0']] as const;
const medals = () => new Map(MEDALS.map(([n, back, front]) => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, disc = (r: number, c: string) => { g.beginPath(); g.arc(128, 128, r, 0, TAU); g.fillStyle = c; g.fill(); };
  cv.width = cv.height = 256; disc(126, '#22334e'); disc(116, '#fffaf0'); disc(99, back);
  g.font = '400 136px "Cherry Bomb One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = front; g.fillText(n > 0 ? `+${n}` : `\u2212${-n}`, 126, 134);
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return [n as number, new SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false })] as const;
}));

let models: { toys: Record<Suit, BufferGeometry>; medals: ReturnType<typeof medals> } | undefined;
/** Eén keer modelleren, daarna hergebruiken in elke wedstrijd. */
const build = () => (models ??= { toys: { mini: gamepad(), goud: miniWheel('goud'), rood: miniWheel('rood') }, medals: medals() });

interface Spot { id: number; kind: Suit; /** Plek in de rij van zijn soort. */ i: number; at: Vector3; seed: number; size: number; speed: number; stay: number; held: boolean }
interface Medal { sprite: Sprite; who: Object3D | null; age: number }
/** Zo lang hangt een medaille boven een speler. */
const SHOWN = 1.35;

export class SpecialTiles extends Group {
  private spots: Spot[]; private toys: Record<Suit, InstancedMesh>; private medals: Medal[];
  /** Het vakje dat openbarst; `rattle` bouwt op tot de klap. */
  private struck: Spot | null = null; private rattle = 0; private flash = 0;
  /** Vakje dat een routewijzer aanwijst, per wijzer. */
  private aimed: number[] = [];
  private far = 0; private time = 0;
  private m = new Matrix4(); private p = new Vector3(); private v = new Vector3(); private q = new Quaternion(); private r = new Quaternion(); private e = new Euler();

  /** `ids` zijn de vakjes per soort. */
  constructor(private ids: Record<Suit, readonly number[]>, private positions: Vector3[], private still = false) {
    super();
    const { toys } = build(), white = MAT.solid.color;
    this.spots = KINDS.flatMap((kind) => ids[kind].map((id, i) => ({ id, kind, i, at: positions[id], seed: id * 0.618 % 1, size: 1, speed: 0, stay: 0, held: false })));
    this.toys = Object.fromEntries(KINDS.map((kind) => {
      const m = new InstancedMesh(toys[kind], MAT.solid, ids[kind].length); m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage);
      ids[kind].forEach((_, i) => m.setColorAt(i, white)); dress(ids[kind], kind);
      return [kind, m];
    })) as unknown as Record<Suit, InstancedMesh>;
    this.medals = Array.from({ length: 4 }, () => { const sprite = new Sprite(); sprite.visible = false; sprite.renderOrder = 8; return { sprite, who: null, age: 0 }; });
    this.add(...Object.values(this.toys), ...this.medals.map((o) => o.sprite));
  }

  /** Laat het speelgoed boven vakje `id` trillen en na `after` seconden openbarsten. Klaar op het moment van de klap. */
  async strike(tl: Timeline, id: number, after: number, fx: Particles) {
    const s = this.spots.find((o) => o.id === id);
    if (!s) return tl.wait(after);
    this.struck = s; s.held = true; glow(id, true);
    await tl.tween(after, (t) => { this.rattle = t; s.size = lerp(s.size, 1, 0.25); }, ease.linear);
    const at = s.at.clone().addScaledVector(UP, REST + DODGE), sparks = SPARKS[s.kind];
    fx.ripple(at, CREAM, 5.6, 0.5, true);
    fx.burst(at, [CREAM], { count: 7, speed: 3.4, up: 1.4, size: 1.5, life: 0.5, gravity: 0, drag: 3, grow: 0.9, alpha: 0.85, shapes: [SHAPE.puff] });
    fx.burst(at, sparks.slice(0, 2), { count: 8, speed: 5.4, up: 5, size: 0.95, life: 0.85, gravity: 8, shapes: [SHAPE.star] });
    fx.burst(at, sparks, { count: 10, speed: 6.6, up: 7, size: 0.4, life: 1, gravity: 15, shapes: [SHAPE.pearl] });
    // Opzwellen, wit worden en weg
    void tl.tween(0.15, (t) => { this.flash = 1; s.size = t < 0.5 ? 1 + t * 0.8 : 1.4 * (1 - (t - 0.5) * 2); }, ease.linear).then(() => { s.size = s.speed = this.rattle = this.flash = 0; s.stay = 9; s.held = false; });
    void tl.wait(0.9).then(() => glow(id, false));
  }

  /** Toont boven een speler hoeveel stappen hij krijgt. */
  award(tl: Timeline, who: Object3D, steps: number) {
    const look = build().medals.get(steps), free = this.medals.find((o) => !o.who) ?? this.medals[0];
    if (!look) return;
    free.who = who; free.age = 0; free.sprite.material = look;
    void tl.tween(SHOWN, (t) => { free.age = t * SHOWN; if (t === 1) free.who = null; }, ease.linear);
  }

  /** Het speelgoed wijkt voor spelers en maakt plaats voor `taken` (de routewijzers). Ook de vakjes zelf voelen hier wie er loopt en wat er te kiezen is. */
  update(dt: number, map: boolean, camera: Vector3, players: readonly Object3D[], taken: readonly Object3D[]) {
    const { still, spots, struck, rattle } = this, t = (this.time += dt), h = Math.min(dt, 0.033);
    this.far = lerp(this.far, +map, 1 - Math.exp(-dt * 4)); if (Math.abs(this.far - +map) < 0.002) this.far = +map;
    const { far, toys } = this, kinds = Object.values(toys); for (const m of kinds) m.castShadow = !map;
    tread(players, dt);
    taken.forEach((o, k) => {
      const was = this.aimed[k] ?? -1, now = !o.visible ? -1 : was >= 0 ? was : this.positions.findIndex((p) => Math.hypot(p.x - o.position.x, p.z - o.position.z) < 0.5);
      if (now !== was) { glow(was, false); glow(now, true); this.aimed[k] = now; }
    });
    spots.forEach((s) => {
      let near = 99; for (const o of players) near = Math.min(near, Math.hypot(o.position.x - s.at.x, o.position.z - s.at.z));
      const lift = smoothstep(3.3, 1.5, near) * DODGE * (1 - far), mine = struck === s ? rattle : 0, b = still ? BEAT - 1 : (t + s.seed * BEAT) % BEAT, seg = (from: number, to: number) => clamp((b - from) / (to - from)), arch = (from: number, to: number) => Math.sin(seg(from, to) * Math.PI);
      s.stay = near < 2 ? s.stay + dt : 0;
      // Door de knieën, met een draai omhoog, neerkomen met een veer en een knik, en dan lang niets.
      this.p.copy(s.at); this.p.y += REST + lift - 0.12 * arch(0, 0.24) + 0.5 * arch(0.2, 0.7) + 0.07 * arch(0.7, 0.96) - 0.18 * mine;
      const turn = ease.back(seg(0.16, 0.98)) * TAU, nod = 0.16 * Math.sin(seg(0.7, 1.5) * TAU * 1.5) * (1 - seg(0.7, 1.5)), tall = 1 - 0.18 * arch(0, 0.24) + 0.12 * arch(0.2, 0.45) - 0.16 * arch(0.66, 0.86) - 0.16 * mine;
      // Wie blijft staan heeft niets boven zich; iets vóór een speler, naast een medaille of onder een routewijzer krimpt weg. Op de kaart is hij klein naast een portret.
      const room = map ? (near < 2 ? 0 : near < 6 ? 0.62 : 1) : s.stay > 0.7 || this.medals.some((o) => o.who && Math.hypot(o.who.position.x - s.at.x, o.who.position.z - s.at.z) < 3.3) || this.aimed.includes(s.id) || (near > 2 && players.some((o) => covers(this.p, camera, o.position))) ? 0 : 1;
      if (!s.held) for (let left = dt; left > 1e-4; left -= h) { const k = Math.min(h, left); s.speed += (room - s.size) * 150 * k - s.speed * (room < 1 ? 25 : 13) * k; s.size = Math.max(0, s.size + s.speed * k); }

      // Op de kaart schuift hij langs de kijklijn naar de camera: zo staat hij boven bomen en grotdak, maar nog wel precies op zijn vakje.
      if (far > 0) this.p.addScaledVector(this.v.copy(camera).sub(this.p).normalize(), far * 18);
      const big = s.size * lerp(1, 2.05 * Math.sqrt(this.p.distanceTo(camera) / 170), far), yaw = (s.seed > 0.5 ? 0.3 : -0.3) * (1 - far) * (1 - mine);
      this.q.setFromAxisAngle(X, lerp(-0.3, -1.02, far)).multiply(this.r.setFromEuler(this.e.set(0, yaw + turn * (1 - far) * (1 - mine), nod + Math.sin(mine * 70) * 0.16 * mine)));
      this.p.x += Math.sin(mine * 90) * 0.06 * mine;
      // Een radje draait langzaam rond, elk zijn eigen kant op
      if (s.kind !== 'mini') this.q.multiply(this.r.setFromAxisAngle(Z, (s.kind === 'goud' ? -1 : 1) * (still ? 0 : t * 0.7 + mine * mine * 9)));
      const pads = toys[s.kind];
      pads.setMatrixAt(s.i, this.m.compose(this.p, this.q, this.v.set(big * (2 - tall), big * tall, big).max(NIL)));
      const bright = struck === s ? 1 + mine * 0.35 + this.flash * 2 : 1; pads.instanceColor!.setXYZ(s.i, bright, bright, bright);
    });
    for (const m of kinds) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
    for (const { sprite, who, age } of this.medals) {
      sprite.visible = !!who; if (!who) continue;
      // Van dichtbij boven het hoofd, ver weg groter; op de kaart even groot als de portretten, en erboven.
      const d = sprite.position.copy(who.position).distanceTo(camera), k = Math.min(1, age / 0.26), pixel = 0.65 * d / innerHeight, near = 0.68 * Math.max(1, d / 22) ** 0.6;
      sprite.position.y += 2.95 + (near - 0.68) * 1.4 * (1 - far); sprite.position.z -= far * 92 * pixel;
      sprite.scale.setScalar(2 * (still ? k : ease.back(k)) * lerp(near, 24 * pixel, far) * clamp((SHOWN - age) * 7) + 1e-4);
    }
  }

  dispose() { for (const kind of KINDS) dress(this.ids[kind], null); tread([], 0); this.aimed.forEach((id) => glow(id, false)); Object.values(this.toys).forEach((m) => m.dispose()); }
}
