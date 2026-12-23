import { Color, CylinderGeometry, Group, Matrix4, Quaternion, TorusGeometry, Vector3, type Object3D } from 'three';
import { Timeline } from '../../core/tween';
import type { Mood } from '../../characters/Actor';
import { Player } from '../kit';
import type { Cast } from '../types';
import { bend, LEVEL, WARN_LEFT, type Tower } from './rules';
import { ball, bar, cityMaterial, INK, join, piece, ROLE, soft, type CityUniforms } from './shapes';
import { FONT } from './signs';
import { Pile } from './storeys';

/** De bouwers: ieder op een zwevend platformpje naast de toren, met een bedieningskastje voor de kraan. */
const SCALE = 1.12;
const deck = () => join([
  piece(new CylinderGeometry(0.98, 0.9, 0.17, 24), INK.cream, { p: [0, -0.085, 0], low: '#cdbda8' }), piece(new TorusGeometry(0.97, 0.055, 6, 32), '#ffffff', { p: [0, -0.07, 0], r: [Math.PI / 2, 0, 0], role: ROLE.neon }),
  piece(new CylinderGeometry(0.8, 0.42, 0.26, 16), INK.navy, { p: [0, -0.29, 0] }), piece(new CylinderGeometry(0.12, 0.16, 0.24, 10), INK.steel, { p: [0, -0.52, 0] }),
  piece(new TorusGeometry(0.86, 0.035, 6, 20, Math.PI * 1.15), '#ffffff', { p: [0, 0.62, 0], r: [-Math.PI / 2, 0, -0.24], role: ROLE.accent }), ...[-0.1, 0.55, 1.2, 1.94, 2.6, 3.24].map((a) => bar(0.04, 0.62, 0.04, '#ffffff', [Math.cos(a) * 0.86, 0.31, -Math.sin(a) * 0.86], { role: ROLE.accent })),
  soft(0.3, 0.66, 0.3, 0.06, '#ffffff', [-0.68, 0.33, 0.44], { role: ROLE.accent, seg: 2 }), soft(0.36, 0.08, 0.34, 0.03, INK.cream, [-0.68, 0.7, 0.44], { r: [0.3, 0, 0] }), ball(0.05, '#fff3c8', [-0.76, 0.76, 0.5], { role: ROLE.lamp }), bar(0.035, 0.24, 0.035, INK.steel, [-0.62, 0.84, 0.44], { r: [0, 0, -0.3] }), ball(0.065, '#ff5a4a', [-0.58, 0.97, 0.44]),
]);
const blades = () => join([bar(1.7, 0.02, 0.13, INK.steel, [0, 0, 0]), bar(0.13, 0.02, 1.7, INK.steel, [0, 0, 0]), piece(new CylinderGeometry(0.1, 0.1, 0.1, 10), INK.cream, { p: [0, -0.02, 0] })]);

interface Seat { player: Player; at: Vector3; mood: Mood; until: number; dodge: number; glow: Color }

export class Crew extends Group {
  readonly seats: Seat[]; private decks: Pile; private rotors: Pile; private tl = new Timeline();
  private m = new Matrix4(); private q = new Quaternion(); private one = new Vector3(1, 1, 1).multiplyScalar(SCALE); private goal = new Vector3(); private accent = new Color(); private dim = new Color('#49547f'); private white = new Color(1, 1, 1);
  /** Seats die op het dak van hun toren feestvieren. */
  private onRoof = new Set<number>();
  /** `queue` is de afstand tussen wachtende bouwers aan dezelfde toren. */
  constructor(u: CityUniforms, cast: Cast[], private lanes: number[], private queue: number) {
    super();
    const mat = cityMaterial(u);
    this.decks = new Pile(deck(), mat, cast.length, false); this.rotors = new Pile(blades(), mat, cast.length, false);
    this.seats = cast.map((c) => { const player = new Player(c, { font: `${FONT}, sans-serif`, shadow: 0.3, tagY: 2.72 }); player.scale.setScalar(SCALE); return { player, at: new Vector3(NaN, 0, 0), mood: 'idle', until: 0, dodge: 0, glow: new Color(c.color) }; });
    this.add(this.decks, this.rotors, ...this.seats.map((s) => s.player as Object3D));
  }

  /** Korte reactie; daarna keert de gewone houding terug. */
  react(seat: number, mood: Mood, seconds: number, hop = 0) {
    const s = this.seats[seat]; s.mood = mood; s.until = seconds;
    if (hop) void s.player.actor.leap(this.tl, { height: hop, crouch: 0.06, air: 0.34 }); else s.player.actor.bump(3);
  }
  /** Het platform schiet opzij voor vallende blokken. */
  dodge(tower: Tower) { for (const b of tower.builders) this.seats[b].dodge = 1; }
  celebrate(winners: number[]) { this.seats.forEach((s, i) => { const won = winners.includes(i); s.mood = won ? 'cheer' : 'sad'; s.until = Infinity; if (won) this.onRoof.add(i); }); }

  update(dt: number, time: number, towers: Tower[], lift: number[], roof: (tower: number) => number, playing: boolean) {
    this.tl.update(dt); this.decks.begin(); this.rotors.begin();
    const ease = (rate: number) => 1 - Math.exp(-dt * rate);
    towers.forEach((t, i) => t.builders.forEach((seat, k) => {
      const s = this.seats[seat], n = t.builders.length, wait = (k - t.turn + n) % n, active = wait === 0, { player } = s, edge = t.storeys.slice(-3).reduce((w, b) => Math.max(w, b.x + b.w / 2), 1.5) + bend(t, t.storeys.length);
      const x = Math.min(3.15, Math.max(2.8, edge + 1));
      s.dodge = Math.max(0, s.dodge - dt * 0.9);
      const duck = Math.sin(Math.min(1, s.dodge * 1.6) * Math.PI / 2);
      this.goal.set(this.lanes[i] + x + wait * this.queue, Math.max(-LEVEL + 0.95, lift[i] - 0.75 - wait * 0.5) + duck * 1.1, 1.9 - wait * 0.8 - duck * 4.6);
      if (this.onRoof.has(seat)) this.goal.set(this.lanes[i] + roof(i) + (n > 1 ? (k - (n - 1) / 2) * 1.35 : 0), lift[i] + 1.15, n > 1 ? 0.6 + (k % 2) * 0.7 : 0.4);
      if (Number.isNaN(s.at.x)) s.at.copy(this.goal); else s.at.lerp(this.goal, ease(this.onRoof.has(seat) ? 2.6 : 5));
      const bob = Math.sin(time * 1.7 + seat * 1.9) * 0.05, sway = Math.sin(time * 1.1 + seat) * 0.03;
      player.position.set(s.at.x, s.at.y + bob, s.at.z);
      s.until -= dt; if (s.until <= 0) s.mood = 'idle';
      player.actor.mood = s.mood !== 'idle' ? s.mood : active && playing && t.crane.stage === 'swing' && t.crane.left < WARN_LEFT ? 'ready' : 'idle';
      player.face(this.onRoof.has(seat) ? 0 : active ? -0.5 : -0.3, dt, 6);
      player.tag.visible = n > 1 || player.cast.human; player.tag.position.y = 2.72 + (active && n > 1 ? Math.abs(Math.sin(time * 4)) * 0.16 : 0);
      player.tag.material.opacity = active ? 1 : 0.7;
      player.actor.update(dt, time);
      this.accent.copy(s.glow).lerp(this.dim, active ? 0 : 0.6);
      this.m.compose(player.position, this.q.setFromAxisAngle(FRONT, sway), this.one); this.decks.put(this.m, this.white, this.accent, 1, 1, seat * 0.23);
      this.m.compose(this.goal.copy(player.position).setY(player.position.y - 0.72), this.q.setFromAxisAngle(UP, time * 23 + seat), this.one); this.rotors.put(this.m, this.white, this.accent);
    }));
    this.decks.end(); this.rotors.end();
  }
}
const UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);
