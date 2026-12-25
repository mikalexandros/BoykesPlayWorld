import { Group, Mesh, MeshBasicMaterial, MeshLambertMaterial, SphereGeometry, Sprite, SpriteMaterial, Vector3, type BufferGeometry, type Material } from 'three';
import { Actor } from '../../characters/Actor';
import { drawn } from '../kit';
import type { Cast } from '../types';
import { HUE } from './bay';
import { armsOf, reachOf, stretchTo } from './gloves';
import { SHIELD, WATER, type Boxer } from './sim';

/** Hoogte van de ogen boven de voeten. */
export const EYE = 1.62;

/** Een bokser zoals de anderen hem zien: personage, twee handschoenen en zijn percentage. */
export class Fighter {
  readonly actor: Actor; readonly extra = new Group(); readonly hands: Mesh[];
  private arms; private tag: Sprite; private plate; private shown = -1; private bubble: Mesh; private tumble = 0; private lean = 0; private roll = 0; private v = new Vector3(); private pole = new Vector3(); private stop = 0; private late = 0;

  constructor(cast: Cast, glove: BufferGeometry, material: MeshLambertMaterial, ball: SphereGeometry) {
    this.actor = new Actor(cast.def); this.actor.rotation.order = 'YXZ'; this.actor.traverse((o) => { if ((o as Mesh).isMesh) (o as Mesh).castShadow = true; });
    this.arms = armsOf(this.actor);
    this.hands = [-1, 1].map((side) => { const m = new Mesh(glove, material); m.scale.set(-side, 1, 1).multiplyScalar(1.25); m.castShadow = true; m.rotation.order = 'YXZ'; this.extra.add(m); return m; });
    this.plate = drawn(192, 96, () => {});
    this.tag = new Sprite(new SpriteMaterial({ map: this.plate.map, transparent: true, depthWrite: false })); this.tag.scale.set(0.8, 0.4, 1); this.tag.renderOrder = 5;
    this.bubble = new Mesh(ball, new MeshBasicMaterial({ color: HUE.cream, transparent: true, opacity: 0.28, depthWrite: false })); this.bubble.renderOrder = 4;
    this.extra.add(this.tag, this.bubble);
  }

  hit(power: number) { this.stop = 0.05 + power * 0.07; }
  hurt(power: number) { this.actor.bump(4 + power * 4); }

  /** Percentage boven het hoofd; pas te zien als er iets te melden is. */
  private label(dmg: number) {
    if (dmg === this.shown) return; this.shown = dmg;
    this.plate.redraw((g, w, h) => {
      if (!dmg) return; const hot = dmg >= 70; g.font = '400 56px "Cherry Bomb One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const text = `${dmg}%`, tw = g.measureText(text).width + 40;
      g.fillStyle = hot ? HUE.coral : HUE.cream; g.beginPath(); g.roundRect((w - tw) / 2, 10, tw, h - 20, 38); g.fill(); g.fillStyle = hot ? '#fffaf1' : '#22304a'; g.fillText(text, w / 2, h / 2 + 4);
    });
  }

  update(p: Boxer, dt: number, time: number, fight: boolean) {
    const { actor, v } = this, speed = Math.hypot(p.wx, p.wy), knock = Math.hypot(p.kx, p.ky), cos = Math.cos(p.yaw), sin = Math.sin(p.yaw);
    actor.still = true; actor.position.set(p.x, p.h, -p.y);
    // Een klap gooit het bovenlijf mee in de richting waarin hij vliegt; wie valt, buitelt.
    const flying = !p.out && knock > 1.6, soft = 1 - Math.exp(-dt * (flying ? 22 : 9)), f = flying ? (p.kx * sin + p.ky * cos) * 0.075 : 0, s = flying ? (p.kx * cos - p.ky * sin) * 0.075 : 0;
    this.lean += (Math.max(-0.65, Math.min(0.65, f)) - this.lean) * soft; this.roll += (Math.max(-0.65, Math.min(0.65, s)) - this.roll) * soft; this.tumble = p.out && !p.wet ? this.tumble - dt * 6.5 : 0;
    actor.rotation.set(p.wet ? 0 : this.lean + this.tumble, p.wet ? Math.atan2(-p.x, p.y) : Math.PI - p.yaw, p.wet ? 0 : this.roll);
    if (p.wet) { actor.mood = 'swim'; actor.gait = 'none'; actor.position.y = WATER + Math.sin(time * 2.4) * 0.06; }
    else if (p.out || flying && (p.h > 0.05 || knock > 4)) { actor.mood = 'slip'; actor.gait = 'none'; } else { actor.mood = fight ? 'idle' : 'ready'; actor.gait = speed > 0.7 ? (speed > 2.6 ? 'run' : 'walk') : 'none'; }
    actor.shade = !p.out; actor.update(dt, time);

    this.stop = Math.max(0, this.stop - dt); if (this.stop > 0) this.late = Math.min(0.12, this.late + dt); if (p.act === 'idle' || p.act === 'charge') this.late = 0;
    const gloves = !p.wet; this.extra.position.copy(actor.position); if (gloves) actor.updateWorldMatrix(true, true);
    this.hands.forEach((g, i) => {
      g.visible = gloves; if (!gloves) return;
      const side = i ? 1 : -1, k = reachOf(p, i, this.late), out = Math.max(0, k), back = Math.max(0, -k), loose = p.out || flying ? 1 : 0, bob = Math.sin(time * 9 + i * Math.PI) * 0.03 * Math.min(1, speed / 3), buzz = back * Math.sin(time * 60) * 0.02;
      // In dekking voor de borst; bij een klap op de arm maaien ze wijd uit.
      const x = side * (0.33 - out * 0.22 + back * 0.32 + loose * 0.42) + buzz, y = 1.02 + out * 0.2 + back * 0.12 + bob + loose * 0.34, z = 0.62 + out * 0.82 - back * 0.72 - loose * 0.35;
      v.set(x, y, -z); if (p.out) v.applyAxisAngle(this.pole.set(1, 0, 0), -this.tumble); else { v.x += this.roll * y; v.z -= this.lean * y; }
      const X = v.x * cos - v.z * sin, Z = v.x * sin + v.z * cos; g.position.set(X, v.y, Z); g.rotation.set(0.12 - back * 0.3 - this.tumble, -p.yaw, side * (-0.3 + out * 0.5)); g.scale.set(-side, 1, 1).multiplyScalar(1.25 + back * 0.32 + out * p.power * 0.25);
      this.pole.set(side * 0.8 * cos, -1, side * 0.8 * sin); stretchTo(this.arms[i], v.set(X - sin * 0.3, g.position.y - 0.02, Z + cos * 0.3).add(this.extra.position), this.pole);
    });
    this.label(fight && !p.out ? p.dmg : 0); this.tag.visible = fight && !p.out && p.dmg > 0; this.tag.position.y = 2.5;
    this.bubble.visible = fight && p.shield > 0 && !p.out; if (this.bubble.visible) { this.bubble.position.y = 1.05; this.bubble.scale.setScalar(1.35 * Math.min(1, p.shield * 6, (SHIELD - p.shield) * 8 + 0.2)); }
  }

  /** Slotbeeld: zonder gevecht, op een vaste plek met het gezicht naar de camera. */
  pose(x: number, z: number, won: boolean, dt: number, time: number) {
    const { actor } = this; actor.still = false; actor.position.set(x, 0, z); actor.rotation.set(0, 0, 0); actor.gait = 'none'; actor.mood = won ? 'dance' : 'clap'; actor.shade = true; actor.update(dt, time);
    this.tag.visible = this.bubble.visible = false; this.hands.forEach((g) => { g.visible = false; });
  }
  dispose() { this.actor.dispose(); this.plate.map.dispose(); (this.tag.material as Material).dispose(); (this.bubble.material as Material).dispose(); }
}
