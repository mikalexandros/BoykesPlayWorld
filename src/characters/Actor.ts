import { Group, IcosahedronGeometry, Mesh, type BufferGeometry } from 'three';
import { merge, part } from '../world/geo';
import { MAT } from '../world/materials';
import type { CharacterDef } from './roster';

export type Mood = 'idle' | 'cheer' | 'sad' | 'ready';
const cache = new Map<string, { body: BufferGeometry; eyes: BufferGeometry; arm: BufferGeometry; feet: BufferGeometry }>();

function geometry(def: CharacterDef) {
  let g = cache.get(def.id);
  if (!g) {
    const ball = new IcosahedronGeometry(1, 2), { x, size: s } = def.eyes;
    g = {
      body: merge(def.body()), arm: def.arm.build(),
      eyes: merge([-1, 1].flatMap((k) => [
        part(ball, 0x231540, 0x231540, { p: [k * x, 0, 0], s: [s * 0.86, s * 1.2, s * 0.6] }),
        part(ball, 0xffffff, 0xffffff, { p: [k * x - s * 0.22, s * 0.42, s * 0.5], s: [s * 0.32, s * 0.38, s * 0.2] })])),
      feet: merge([-1, 1].map((k) => part(ball, def.feet, def.feet, { p: [k * 0.27, 0.11, 0.08], s: [0.2, 0.14, 0.28] }))),
    };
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
  private eyes: Mesh; private arms: Mesh[]; private feet: Mesh;
  private phase = Math.random() * 10;
  private blinkAt = 2 + Math.random() * 3;
  private squash = 1; private squashV = 0;

  constructor(readonly def: CharacterDef) {
    super();
    const g = geometry(def), mesh = (geo: BufferGeometry) => { const m = new Mesh(geo, MAT.character); m.castShadow = true; m.receiveShadow = true; return m; };
    this.feet = mesh(g.feet);
    this.eyes = mesh(g.eyes);
    this.eyes.position.set(0, def.eyes.y, def.eyes.z);
    this.arms = [-1, 1].map((s) => { const a = mesh(g.arm); a.position.set(s * def.arm.x, def.arm.y, def.arm.z); return a; });
    this.torso.add(mesh(g.body), this.eyes, ...this.arms);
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
    this.eyes.scale.y = cheer ? 0.35 : toBlink < 0.14 ? 0.12 : sad ? 0.6 : 1;
  }
}
