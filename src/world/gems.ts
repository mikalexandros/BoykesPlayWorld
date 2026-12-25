import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, PlaneGeometry, Quaternion, Vector3, type Object3D, type Scene } from 'three';
import { clamp, lerp } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { GEM, gemShape } from './goods/gem';
import type { WorldMap } from './islandMap';

const TAU = Math.PI * 2;
/** Hoogte van het midden boven het vakje, de maat, en de draai waarbij een kroonvlak recht naar de lamp kijkt. */
const HOVER = 1.02, SIZE = 1.4, REST = 0.3;
/** Vanaf deze afstand wijkt een gem voor een held, en zo hoog boven diens voeten blijft hij. */
const NEAR = 2.7, HEAD = 3;
/** Zo lang blijft een geplukte plek leeg. */
const AWAY = 1.7;

/** Eén sleutelstand: tijd, waarde en hoe hij daar aankomt. `uit` remt af, `in` valt erheen, anders zacht aan beide kanten. */
type Key = readonly [time: number, value: number, ease?: 'uit' | 'in'];
interface Clip { y: readonly Key[]; turn: readonly Key[]; tall: readonly Key[]; lean?: readonly Key[] }
/** Rusten: door de knieën, één snelle draai die uitveert, een glimp, en dan bijna drie tellen niets; alleen zakt hij onmerkbaar tot de volgende sprong. */
const BEAT = 4.4, LANDED = 1.15, REST_CLIP: Clip = {
  y: [[0, -0.05], [0.2, -0.13], [0.5, 0.2, 'uit'], [0.86, 0, 'in'], [1.06, 0.06, 'uit'], [BEAT, -0.05]],
  turn: [[0, 0], [0.2, -0.4], [0.86, TAU + 0.22, 'uit'], [LANDED, TAU]],
  tall: [[0, 1], [0.2, 0.86], [0.38, 1.12, 'uit'], [0.78, 1.02], [0.93, 0.92], [LANDED, 1.04], [1.3, 1]],
};
/** Geplukt: indrukken, tollend omhoog en in elkaar klappen; op `POP` spat hij uiteen. */
const POP = 0.27, GONE = 0.56, TAKE_CLIP: Clip = {
  y: [[0, 0], [0.06, -0.16], [0.26, 0.85, 'uit']],
  turn: [[0, 0], [0.06, -0.4], [POP, TAU * 2, 'uit']],
  tall: [[0, 1], [0.06, 0.68], [0.14, 1.34], [0.21, 1.08], [POP, 0.6]],
};
/** Terug: het tafeltje gluurt boven het vakje uit, wiebelt, zet zich af en ploft met een draai omhoog. Eindigt waar `REST_CLIP` op `LANDED` is. */
const GROW_CLIP: Clip = {
  y: [[0, -HOVER - 0.45], [0.2, -HOVER + 0.05, 'uit'], [0.38, -HOVER], [0.5, -HOVER - 0.17], [0.72, 0.45, 'uit'], [1, -0.05, 'in'], [LANDED, 0.06, 'uit']],
  turn: [[0.5, -TAU * 2], [1.02, 0.2, 'uit'], [LANDED, 0]],
  tall: [[0, 1], [0.38, 1], [0.5, 0.74], [0.62, 1.34, 'uit'], [0.86, 1], [1.02, 0.82], [LANDED, 1.04]],
  lean: [[0.18, 0], [0.23, 0.2], [0.29, -0.18], [0.35, 0.13], [0.42, 0]],
};

const seg = (u: number, a: number, b: number) => clamp((u - a) / (b - a)), soft = (k: number) => k * k * (3 - 2 * k);
function play(keys: readonly Key[], t: number): number {
  let i = 1; while (i < keys.length && keys[i][0] < t) i++;
  if (i === keys.length || t <= keys[0][0]) return keys[i === keys.length ? i - 1 : 0][1];
  const [a, from] = keys[i - 1], [b, to, ease] = keys[i], k = (t - a) / (b - a);
  return lerp(from, to, ease === 'uit' ? 1 - (1 - k) ** 3 : ease === 'in' ? k * k : soft(k));
}

/** Eén plek waar een gem groeit. `clock` telt binnen de toestand, `beat` schuift het rusten op zodat geen twee gems gelijk draaien, `at` is de hoogte van dit moment. */
interface Spot { x: number; y: number; z: number; tilt: Quaternion; state: 'rust' | 'groei' | 'weg'; clock: number; beat: number; near: number; lift: number; at: number; size: number }
interface Burst { x: number; y: number; z: number; age: number }
const SHARDS = 6, BURSTS = 4;

/** Eén vel vierkantjes voor alles wat plat is: `aLook` geeft per stuk de soort (0 schaduw op het vakje, 1 knalring) en de sterkte. */
function flats(count: number) {
  const m = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 aLook; varying vec2 vLook; varying vec2 vAt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLook = aLook; vAt = position.xy;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vLook; varying vec2 vAt;').replace('#include <color_fragment>', /* glsl */ `
      float r = length(vAt), p = vLook.y, d = abs(r - .96 + .28*p) - .28*p, e = fwidth(d);
      diffuseColor = vLook.x < .5 ? vec4(.20, .0, .13, smoothstep(1., .15, r)*.6*p) : vec4(mix(vec3(1., .16, .36), vec3(1., .88, .93), smoothstep(.0, -.2*p, d)), smoothstep(e, -e, d));`);
  };
  m.customProgramCacheKey = () => 'gemvlak';
  return new InstancedMesh(new PlaneGeometry(2, 2), m, count);
}

/** De gems die op het pad groeien. Wie langskomt plukt ze, en zodra het vakje vrij is ploft er een nieuwe omhoog. Alles samen kost twee tekenopdrachten. */
export class Gems {
  /** Wie er over het bord lopen: een gem raakt nooit een held, maar wipt over hem heen of blijft weg. */
  heroes: readonly Object3D[] = [];
  private spots = new Map<number, Spot>();
  private bursts: Burst[] = [];
  private gems: InstancedMesh; private marks: InstancedMesh;
  private glint: InstancedBufferAttribute; private look: InstancedBufferAttribute;
  private facing = new Quaternion();

  constructor(scene: Scene, { board, positions }: WorldMap) {
    for (const t of board.tiles) {
      if (!t.gems) continue;
      // De schaduw ligt net zo schuin als het vakje op zijn helling.
      const p = positions[t.id], a = positions[t.prev[0] ?? t.id], b = positions[t.next[0] ?? t.id], run = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = 0.65 * (b.y - a.y) / run / run;
      const tilt = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), new Vector3(-(b.x - a.x) * k, 1, -(b.z - a.z) * k).normalize());
      this.spots.set(t.id, { x: p.x, y: p.y + 0.25, z: p.z, tilt, state: 'rust', clock: 0, beat: this.spots.size * 0.618 * BEAT, near: 0, lift: 0, at: p.y + 0.25 + HOVER, size: 1 });
    }
    const n = this.spots.size + BURSTS * (SHARDS + 1), shape = gemShape().clone();
    shape.setAttribute('glint', this.glint = new InstancedBufferAttribute(new Float32Array(n), 1)); this.gems = new InstancedMesh(shape, GEM, n);
    this.marks = flats(n); this.marks.geometry.setAttribute('aLook', this.look = new InstancedBufferAttribute(new Float32Array(n * 2), 2));
    for (const m of [this.gems, this.marks]) m.frustumCulled = false;
    for (const a of this.streams) a.setUsage(DynamicDrawUsage);
    this.gems.onBeforeRender = (_gl, _scene, camera) => { camera.getWorldQuaternion(this.facing); };
    scene.add(this.gems, this.marks);
  }
  /** Het glansmateriaal is van alle gems in het spel; de rest is van deze kaart. */
  dispose() { for (const m of [this.gems, this.marks]) { m.geometry.dispose(); m.dispose(); } (this.marks.material as MeshBasicMaterial).dispose(); }
  private get streams() { return [this.gems.instanceMatrix, this.marks.instanceMatrix, this.glint, this.look]; }

  /** Plukt de gem van dit vakje. Was hij net weg, dan springt er toch een uit boven wie hem krijgt. */
  take(tile: number) {
    const s = this.spots.get(tile); if (!s) return;
    if (this.bursts.length === BURSTS) this.bursts.shift();
    this.bursts.push({ x: s.x, y: s.state === 'rust' ? s.at : s.y + HEAD, z: s.z, age: 0 });
    s.state = 'weg'; s.clock = s.size = 0;
  }

  update(dt: number, time: number) {
    const still = reducedMotion(); this.gems.count = this.marks.count = 0;
    for (const s of this.spots.values()) this.tend(s, dt, time, still);
    for (const b of this.bursts) this.burst(b, dt, still);
    if (this.bursts[0]?.age > GONE) this.bursts.shift();
    for (const a of this.streams) a.needsUpdate = true;
  }

  private tend(s: Spot, dt: number, time: number, still: boolean) {
    let gap = 9, feet = 0;
    for (const { position: h } of this.heroes) { const d = Math.hypot(h.x - s.x, h.z - s.z), up = h.y - s.y; if (d < gap && up > -2 && up < 5) { gap = d; feet = up; } }
    s.clock += dt; s.near = gap < NEAR ? s.near + dt : 0;
    if (s.state === 'weg') {
      if (s.clock > AWAY && gap > NEAR + 0.3) { s.state = 'groei'; s.clock = 0; s.lift = 0; }
    } else if (s.near > 0.9 || (s.near && s.state === 'groei' && s.clock < 0.5)) {
      // Wie op het vakje blijft staan, of er net aankomt terwijl hij nog gluurt, heeft het vakje voor zich alleen.
      s.state = 'weg'; s.clock = AWAY - 0.4;
    } else if (s.state === 'groei' && s.clock > LANDED) { s.state = 'rust'; s.beat = LANDED - time; }
    s.size = s.state === 'weg' ? Math.max(0, s.size - dt * 8) : still ? Math.min(1, s.size + dt * 4) : 1; if (!s.size) return;

    // Hoe dichterbij de held, hoe hoger de gem: zo wipt hij altijd over diens hoofd heen.
    s.lift = lerp(s.lift, Math.max(0, feet + HEAD - HOVER) * soft(seg(gap, NEAR, 1.2)), 1 - Math.exp(-dt * 40));
    const clip = s.state === 'groei' ? GROW_CLIP : REST_CLIP, t = still ? LANDED : s.state === 'groei' ? s.clock : (((time + s.beat) % BEAT) + BEAT) % BEAT, glint = seg(t, LANDED, LANDED + 0.45);
    const h = HOVER + play(clip.y, t) + s.lift, k = clamp(h / 3.6); s.at = s.y + h;
    this.gem(s.x, s.at, s.z, play(clip.turn, t), s.size, play(clip.tall, t), clip.lean && play(clip.lean, t), still || clip === GROW_CLIP ? 0 : glint % 1);
    this.mark(0, s.size * (1 - 0.75 * k) * clamp(h * 3 + 1.2), s.x, s.y + 0.035, s.z, s.tilt, lerp(0.55, 0.95, k));
  }

  private burst(b: Burst, dt: number, still: boolean) {
    const t = b.age += dt;
    if (still) { this.gem(b.x, b.y, b.z, 0, Math.sin(Math.PI * seg(t, 0, GONE))); return; }
    const y = b.y + play(TAKE_CLIP.y, t);
    if (t < POP) { this.gem(b.x, y, b.z, play(TAKE_CLIP.turn, t), 1, play(TAKE_CLIP.tall, t)); return; }
    const u = seg(t, POP, GONE), far = 1 - (1 - u) ** 3;
    if (u < 0.8) this.mark(1, 1 - u / 0.8, b.x, y, b.z, this.facing, 0.5 + 1.1 * far);
    for (let i = 0; i < SHARDS; i++) {
      // Scherven waaieren uit in het beeldvlak, om en om groot en klein, en vallen dan.
      const a = (i + 0.25) / SHARDS * TAU, r = 0.25 + (i % 2 ? 1 : 1.35) * far; OUT.set(Math.cos(a) * r, Math.sin(a) * r, 0).applyQuaternion(this.facing);
      this.gem(b.x + OUT.x, y + OUT.y - 1.1 * u * u, b.z + OUT.z, a + u * 9, (i % 2 ? 0.36 : 0.5) * (1 - u ** 3), 1.2, 0.5 + u * 4);
    }
  }

  private gem(x: number, y: number, z: number, turn: number, size: number, tall = 1, lean = 0, glint = 0) {
    // Wat hij in de hoogte wint, verliest hij in de breedte.
    const i = this.gems.count++, wide = SIZE * size / Math.sqrt(tall); Q.setFromAxisAngle(UP, REST + turn); if (lean) Q.multiply(LEAN.setFromAxisAngle(SIDE, lean));
    this.gems.setMatrixAt(i, M.compose(P.set(x, y, z), Q, S.set(wide, SIZE * size * tall, wide))); this.glint.setX(i, glint);
  }
  private mark(kind: 0 | 1, power: number, x: number, y: number, z: number, q: Quaternion, size: number) {
    const i = this.marks.count++; this.marks.setMatrixAt(i, M.compose(P.set(x, y, z), q, S.setScalar(size))); this.look.setXY(i, kind, power);
  }
}
const UP = new Vector3(0, 1, 0), SIDE = new Vector3(1, 0, 0), P = new Vector3(), S = new Vector3(), OUT = new Vector3(), Q = new Quaternion(), LEAN = new Quaternion(), M = new Matrix4();
