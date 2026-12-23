import { Color, Group, Matrix4, Mesh, SphereGeometry, type BufferGeometry } from 'three';
import { merge, part } from '../world/geo';
import { gloss, MAT } from '../world/materials';
import type { CharacterDef } from './roster';
import { orb, paint } from './sculpt';

export type Mood = 'idle' | 'cheer' | 'sad' | 'ready';
interface Model { body: BufferGeometry; shine: BufferGeometry; eyes: BufferGeometry; arm: BufferGeometry; feet: BufferGeometry }
const cache = new Map<string, Model>();
const PLACE = new Matrix4();
const EYE = gloss(0.07, 0, { rim: 0.2, glow: 0.42 });

/** Glanzend oog: donkere rand, iris die naar onderen oplicht, pupil en twee lichtjes. De pool van de bol wijst naar voren. */
function eye(x: number, s: number, iris: [number, number]) {
  const rim = new Color(0x2e1742), deep = new Color(iris[0]), light = new Color(iris[1]), smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  const g = paint(part(new SphereGeometry(1, 32, 20).rotateX(Math.PI / 2), 0, 0), (p, c) => {
    const r = Math.hypot(p.x, p.y), pupil = Math.hypot(p.x, p.y - 0.08);
    c.copy(deep).lerp(light, smooth(0.25, -0.7, p.y)).lerp(rim, Math.max(smooth(0.74, 0.86, r), 1 - smooth(0.46, 0.55, pupil), p.z < 0 ? 1 : 0));
  });
  return [g.applyMatrix4(PLACE.makeScale(s * 0.9, s * 1.22, s * 0.62).setPosition(x, 0, 0)),
    orb([x - s * 0.27, s * 0.5, s * 0.5], [s * 0.27, s * 0.33, s * 0.12], 0xffffff, 0xffffff, 2), orb([x + s * 0.3, -s * 0.48, s * 0.49], [s * 0.13, s * 0.15, s * 0.08], 0xffffff, 0xffffff, 2)];
}
function model(def: CharacterDef) {
  let g = cache.get(def.id);
  if (!g) {
    const { x, size, iris } = def.eyes, { body, shine } = def.build();
    g = { body: merge(body), shine: merge(shine), arm: def.arm.build(), feet: merge(def.feet()), eyes: merge([-1, 1].flatMap((k) => eye(k * x, size, iris))) };
    cache.set(def.id, g);
  }
  return g;
}

/** Personage in de wereld, met volledig procedurele animatie (ademen, knipperen, landen, juichen). */
export class Actor extends Group {
  mood: Mood = 'idle';
  /** 1 = normaal, <1 = ingedrukt, >1 = uitgerekt. Volume blijft behouden. */
  stretch = 1;
  private torso = new Group();
  private eyes: Mesh | null = null; private arms: Mesh[]; private feet: Mesh;
  private phase = Math.random() * 10;
  private blinkAt = 2 + Math.random() * 3;
  private squash = 1; private squashV = 0;

  constructor(readonly def: CharacterDef) {
    super();
    const g = model(def), mesh = (geo: BufferGeometry, mat: Mesh['material'] = MAT.character) => { const m = new Mesh(geo, mat); m.castShadow = true; m.receiveShadow = true; return m; };
    this.feet = mesh(g.feet);
    if (def.eyes.size) { this.eyes = mesh(g.eyes, EYE); this.eyes.castShadow = false; this.eyes.position.set(0, def.eyes.y, def.eyes.z); this.torso.add(this.eyes); }
    this.arms = [-1, 1].map((s) => { const a = mesh(g.arm); a.position.set(s * def.arm.x, def.arm.y, def.arm.z); return a; });
    const shine = mesh(g.shine, MAT.glaze); shine.castShadow = false;
    this.torso.add(mesh(g.body), shine, ...this.arms);
    this.add(this.torso, this.feet);
  }

  /** Veerkrachtige impuls, bijvoorbeeld bij een landing. */
  bump(strength = 4) { this.squashV -= strength; }

  update(dt: number, time: number) {
    const t = time + this.phase, h = Math.min(dt, 0.033);
    this.squashV += ((1 - this.squash) * 260 - this.squashV * 14) * h;
    this.squash = Math.max(0.55, this.squash + this.squashV * h);
    const cheer = this.mood === 'cheer', sad = this.mood === 'sad', ready = this.mood === 'ready';
    const hop = cheer ? Math.abs(Math.sin(t * 6)) : 0;
    const sy = this.squash * this.stretch * (1 + Math.sin(t * (ready ? 5 : 2.4)) * 0.022) * (sad ? 0.9 : 1), sx = 1 / Math.sqrt(sy);
    this.torso.scale.set(sx, sy, sx);
    this.torso.position.y = 0.06 + hop * 0.55;
    this.feet.position.y = hop * 0.42;
    this.torso.rotation.z = Math.sin(t * (cheer ? 6 : 1.2)) * (cheer ? 0.12 : 0.03);
    this.torso.rotation.x = sad ? 0.22 : 0;
    this.arms.forEach((a, i) => {
      const s = i ? 1 : -1;
      a.rotation.z = s * (cheer ? 2.5 + Math.sin(t * 12) * 0.3 : ready ? 0.7 + Math.sin(t * 5) * 0.2 : sad ? 0.1 : 0.38 + Math.sin(t * 2.4) * 0.08);
      a.rotation.x = Math.sin(t * 2.4 + i) * 0.08;
    });
    if (t > this.blinkAt) this.blinkAt = t + 1.8 + Math.random() * 3.4;
    const toBlink = this.blinkAt - t;
    if (this.eyes) this.eyes.scale.y = toBlink < 0.14 ? 0.12 : cheer ? 1.06 : sad ? 0.6 : 1;
  }
}
