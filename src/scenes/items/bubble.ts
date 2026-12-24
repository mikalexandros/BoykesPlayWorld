import { Mesh, SphereGeometry, Vector3 } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import { clamp, lerp } from '../../core/noise';
import { SOAP } from '../../world/goods';
import { back, inOut, out, type Act, type Stage } from './stage';

const ball = new SphereGeometry(1, 40, 28), SIZE = 1.5;

/** Zeepbel om een held. Hij hangt er losjes omheen: bij een sprong blijft hij een tikje achter, en daarna drilt hij uit. */
export class Bubble extends Mesh {
  /** Zolang hij geblazen wordt, zegt het filmpje waar hij is. */
  loose = false;
  private lag = new Vector3(); private last = new Vector3(); private wob = 0; private speed = 0;
  constructor(private actor: Actor) { super(ball, SOAP); this.visible = false; }

  /** Sluit zich om zijn held. */
  wrap() { this.visible = true; this.loose = false; this.last.copy(this.actor.position); this.lag.setScalar(0); this.poke(); }
  /** Een duw: hij deukt in en drilt na. */
  poke(k = 1) { this.speed -= k * 7; }
  /** Midden van de bel als hij om zijn held zit. */
  heart(to: Vector3) { return to.copy(this.actor.position).setY(this.actor.position.y + SIZE + 0.02); }

  update(dt: number, time: number) {
    if (!this.visible || this.loose || dt <= 0) return;
    const { position: p } = this.actor, { lag, last } = this, h = Math.min(dt, 0.05);
    this.speed += (p.y - last.y) * 3; lag.multiplyScalar(Math.exp(-h * 13)).add(last).sub(p).clampLength(0, 0.32); last.copy(p);
    for (let left = h; left > 0; left -= 1 / 120) { const s = Math.min(left, 1 / 120); this.speed -= (this.wob * 260 + this.speed * 7) * s; this.wob = clamp(this.wob + this.speed * s, -0.24, 0.24); }
    const w = this.wob + Math.sin(time * 2.1) * 0.012;
    this.scale.set(1 - w * 0.6, 1 + w, 1 - w * 0.6).multiplyScalar(SIZE); this.position.copy(p).add(lag); this.position.y += this.scale.y + 0.02;
  }

  /** Knapt: één ring, wat spetters, weg. */
  pop({ drops, cast: { engine, fx } }: Stage) {
    this.visible = false; audio.play('pop', 2);
    fx.ripple(this.position, 0xbfeaff, 5.5, 0.4, true);
    drops.splash(this.position, { count: 14, color: 0xd9f6ff, size: 0.15, speed: 8, up: 1, life: 0.45, fall: 9, drag: 2, flower: engine.camera.quaternion });
  }
}

/** Zeepbel: diep inademen, een veel te grote bel blazen, en die hapt de blazer zelf op. */
export const bel: Act = async (s, { player }) => {
  const { cast: { actors, name, tl } } = s, a = actors[player], p = a.position, bubble = s.bubbles[player];
  void s.shoot(0.4, player, [a], 11);
  const wand = await s.pull(player, 'bel', 1.5, `${name(player)} blaast een zeepbel`), held = wand.position.clone(), mouth = new Vector3(p.x + 0.7, p.y + 1.3, p.z + 0.95);
  wand.getObjectByName('bel')!.visible = false; a.mood = 'think';
  await s.tween(0.18, (t) => { wand.position.lerpVectors(held, mouth, t); wand.rotation.z = -0.25 * t; }, inOut);
  // De bel groeit uit de ring, wiebelt, en wordt groter dan de bedoeling was.
  const ring = new Vector3(mouth.x - 0.25, mouth.y + 0.35, mouth.z + 0.15), big = new Vector3(p.x + 0.35, p.y + 2.2, p.z + 1.9); audio.play('whoosh', 1); bubble.visible = bubble.loose = true;
  await s.tween(0.5, (t) => {
    const k = out(t), r = lerp(0.12, 0.95, k), w = Math.sin(t * 24) * 0.14 * (1 - t);
    bubble.position.lerpVectors(ring, big, k * k); bubble.scale.set(r * (1 + w), r * (1 - w), r);
  });
  audio.play('pop', 0); a.mood = 'idle';
  await s.tween(0.2, (t) => { bubble.position.lerpVectors(big, bubble.heart(s.p), t); bubble.scale.setScalar(lerp(0.95, SIZE, back(t))); }, inOut);
  bubble.wrap(); s.poof(wand, 0.2);
  // Gewichtloos: even zweven in zijn eigen bel.
  await a.leap(tl, { height: 0.9, crouch: 0.08, air: 0.95 * s.pace });
  bubble.poke(0.8); a.mood = 'cheer';
  await s.wait(0.3);
  a.mood = 'idle';
};
