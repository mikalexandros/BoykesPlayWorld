import { Color, DoubleSide, Group, Mesh, Quaternion, ShaderMaterial, Vector3, type BufferGeometry } from 'three';
import type { Actor } from '../../characters/Actor';
import type { Joint } from '../../characters/poses';
import type { Pose } from '../../core/Engine';
import { makeRandom } from '../../core/rng';
import { reducedMotion } from '../../core/settings';
import { ease } from '../../core/tween';
import type { MiniCue } from '../../game/minigames/base';
import type { Palm } from '../../game/minigames/palm';
import { FLORA } from '../../world/flora';
import { merge, part } from '../../world/geo';
import { shared } from '../../world/materials';
import { goldenCoconut } from '../../world/models/gate';
import { GOLD, lathe, orb, PORCELAIN, TAU, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';
import { Sculpt, tone, V, type Family } from '../../world/sculpt';
import { pillow } from '../shapes';
import { SHAPE, SoftSprites } from '../Particles';
import { colorRing, damp, foam, islet, model, once, release, splash, Wildlife } from './lagoon';
import { frame } from './stage';
import { ARENA, type MiniStage, type MiniView, type Room } from './view';

/** Hoogte van het zand aan de voet, en hoever de voeten onder de top blijven zolang iemand nog klimt. */
const SAND = 0.46, REACH = 2.25;
/** Plek van een klimmer naast de stam; de blik gaat schuin langs de stam naar de camera, zodat het gezicht zichtbaar blijft. */
const SIDE = 0.66, YAW = -1.12;
const TRUNK: Family = [0x9a6590, 0xe3a894, 0xfde0c0], JADE: Family = [0x12806f, 0x3fc48c, 0xbdf08e];
const girth = (t: number) => 0.35 - 0.08 * t + 0.2 * (1 - t) ** 6;

/** Rechte, geringde stam. Kleurringen op elk kwart maken de tussenstand leesbaar. */
const trunk = (h: number) => once(`stam${h}`, () => {
  const g = new Sculpt(), n = Math.round(h * 1.7), notch = (t: number) => Math.abs(Math.sin(t * n * Math.PI)) ** 0.6;
  g.tube((t) => V(0, h * t, 0), (t) => girth(t) * (0.93 + 0.12 * notch(t)), (t) => tone(TRUNK, 0.16 + t * 0.4 + 0.34 * notch(t)), n * 4, 14);
  return g.build();
});

/** Kroon met de fronds naar opzij en naar achteren: van voren blijft de klimmer vrij. */
const crown = () => once('klimkroon', () => {
  const g = new Sculpt(), r = makeRandom(12), heart = V(0, -1.2, 0), Y = V(0, 1, 0);
  g.blob(V(0, 0, 0), [0.34, 0.26, 0.34], (t) => tone(JADE, t), { n: 7, m: 12, sway: 0.03 });
  const fronds: [number, number, number][] = [[0.12, 0.62, 2.5], [Math.PI - 0.12, 0.62, 2.5], [-0.62, 0.66, 2.35], [Math.PI + 0.62, 0.66, 2.35], [-1.25, 0.8, 2.2], [Math.PI + 1.25, 0.8, 2.2], [0.75, 1.0, 1.5], [Math.PI - 0.75, 1.0, 1.5], [-0.35, 1.12, 1.6], [Math.PI + 0.35, 1.12, 1.6], [-Math.PI / 2, 1.15, 1.6]];
  fronds.forEach(([a, el, len], i) => {
    const bend = -1.75 - r() * 0.2, d = V(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el)), side = d.clone().cross(Y).normalize(), u = side.clone().cross(d).normalize(), hue = (i > 5 ? 0.14 : 0) + r() * 0.1;
    const at = (t: number) => V(0, 0.05, 0).addScaledVector(d, len * Math.sin(bend * t) / bend).addScaledVector(u, len * (1 - Math.cos(bend * t)) / bend);
    g.blade(at(0).addScaledVector(u, 0.05), d, u, len, 0.05, (t) => tone([PAL.leaf[1], PAL.moss[2], PAL.gold[2]], t), { n: 7, bend, round: 0.2, cup: 0, flat: true, sway: (_, t) => 0.12 * t * t });
    for (let k = 1; k <= 12; k++) {
      const t = k / 12.3, p = at(t), f = at(Math.min(1, t + 0.02)).sub(at(t - 0.02)).normalize(), up = side.clone().cross(f), l = len * 0.32 * Math.sin(Math.PI * (0.16 + t * 0.7)) ** 0.8;
      for (const s of [-1, 1]) g.blade(p, side.clone().multiplyScalar(s).addScaledVector(f, 0.42 + t * 0.9).addScaledVector(up, 0.12), up, l, len * 0.062, (q) => tone(JADE, 0.1 + hue + t * 0.45 + q * 0.36), { n: 3, bend: -0.7, cup: 0, flat: true, round: 0.42, taper: 0.4, proxy: heart, soft: 0.5, sway: (_, q) => 0.03 + 0.12 * t * t + q * 0.02 });
    }
  });
  return g.build();
});

const nut = (p: V3, s: number, tones: readonly number[] = [0x9c4a52, 0xd9786a, PAL.apricot[1]]) => [orb(tones, { n: 10, p, s: [s, s * 1.08, s] }), ...[-1, 0, 1].map((k) => orb([PAL.plum], { n: 4, p: [p[0] + k * s * 0.24, p[1] + (k ? 0.12 : -0.12) * s, p[2] + s * 0.95], s: s * 0.1 }))];
const nuts = () => once('noten', () => merge([[-0.34, -0.3, 0.16], [0.3, -0.34, 0.12], [-0.02, -0.22, 0.38], [-0.24, -0.26, -0.3], [0.28, -0.24, -0.26]].flatMap((p, i) => nut(p as V3, 0.2 + (i % 2) * 0.03))));
const looseNut = () => once('noot', () => merge(nut([0, 0, 0], 0.26)));
const prize = () => once('goudnoot', goldenCoconut);

/** Uitroepteken op een gouden munt: verschijnt al bij de waarschuwing. */
const mark = () => once('uitroep', () => merge([
  orb(PAL.gold, { n: 14, s: [0.5, 0.5, 0.13], kind: GOLD }), orb([PAL.coral[0], PAL.rose[0], PAL.rose[1]], { n: 14, p: [0, 0, 0.06], s: [0.42, 0.42, 0.11] }),
  lathe([[0, 0.34], [0.09, 0.31], [0.115, 0.2], [0.075, 0.0], [0.045, -0.08], [0, -0.1]], [0xffffff], { seg: 16, rows: 10, p: [0, 0, 0.16] }), orb([0xffffff], { n: 7, p: [0, -0.22, 0.16], s: 0.085 }),
]));
/** Stekelige ster erachter: de vorm zelf zegt al 'pas op', ook zonder kleur. */
const burst = () => once('stekels', () => {
  const spikes = (r: number) => (a: number) => r * (0.74 + 0.26 * Math.abs(((a / TAU * 11) % 1) * 2 - 1));
  return merge([part(pillow(spikes(1.08), 0.1, 110, 5), PAL.pearl, 0xffffff, { p: [0, 0, -0.14] }), part(pillow(spikes(0.93), 0.13, 110, 5), PAL.rose[0], PAL.coral[1], { p: [0, 0, -0.05] })]);
});

/** Schuine banen die tijdens het schudden rond de stam omhoog lopen. */
const alarm = () => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime, uOn: { value: 0 }, uTone: { value: new Color(PAL.rose[0]) } },
  vertexShader: 'varying vec3 vP, vN; void main(){ vP=position; vN=normalize(normalMatrix*normal); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `varying vec3 vP, vN; uniform float uTime, uOn; uniform vec3 uTone;
    void main(){ float s=fract(vP.y*.9+atan(vP.x,vP.z)/6.2832-uTime*1.6), w=fwidth(vP.y*.9)*1.5+.02, band=smoothstep(.5-w,.5,s)*smoothstep(1.,1.-w,s), rim=pow(1.-abs(vN.z),2.);
      gl_FragColor=vec4(mix(uTone,vec3(1.,.95,.9),band*.85),uOn*(.62+.3*rim));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Klimhouding: `reach` van -1 tot 1 is welke arm boven is. Hoeken zoals in poses.ts. */
type Hold = { w: number; reach: number };
const LIMBS: [Joint, (r: number) => [x: number, y: number, z: number]][] = [
  ['armL', (r) => [-1.6 - r * 0.6, 0, 0.12]], ['armR', (r) => [-1.6 + r * 0.6, 0, -0.12]], ['forearmL', (r) => [-0.1 + r * 0.1, 0, -0.3]], ['forearmR', (r) => [-0.1 - r * 0.1, 0, 0.3]],
  ['thighL', (r) => [-1.15 + r * 0.42, 0, 0.3]], ['thighR', (r) => [-1.15 - r * 0.42, 0, -0.3]], ['shinL', (r) => [1.25 - r * 0.4, 0, 0]], ['shinR', (r) => [1.25 + r * 0.4, 0, 0]],
  ['spine', (r) => [0.12, r * 0.08, 0]], ['head', (r) => [-0.2, 0.5 + r * 0.05, 0]],
];
/** Legt de klimhouding over de gewone houding heen; de poses in Actor kennen geen beurtelings grijpende armen. */
function cling(a: Actor, hold: Hold) {
  const base = a.update.bind(a), rig = a['rig'], bones = a['bones'], q = new Quaternion(), d = new Quaternion(), X = V(1, 0, 0), Y = V(0, 1, 0), Z = V(0, 0, 1);
  a.update = (dt, time) => {
    base(dt, time);
    if (hold.w < 0.01) return;
    for (const [joint, angles] of LIMBS) {
      const i = rig.joints[joint], [x, y, z] = angles(hold.reach);
      q.setFromAxisAngle(X, x).premultiply(d.setFromAxisAngle(Y, y)).premultiply(d.setFromAxisAngle(Z, z));
      bones[i].quaternion.slerp(q.premultiply(rig.unparent[i]).multiply(rig.world[i]), hold.w);
    }
  };
}

interface Climber {
  x: number; palm: Group; crown: Group; nuts: Mesh; prize: Mesh; loose: Mesh; sign: Group; burst: Mesh; glow: Mesh<BufferGeometry, ShaderMaterial>;
  hold: Hold; shown: number; pull: number; hand: number; yaw: number; sign01: number; burst01: number; top: boolean;
}

/** Een klimpalm per speler. Schudt de palm, dan zie je dat aan stam, noten, strepen en een stekelig uitroepteken. */
export class PalmView implements MiniView {
  readonly group = new Group(); readonly light = 'goud';
  private cam: Pose = { pos: new Vector3(), look: new Vector3() }; private points: V3[]; private framed: Room | null = null;
  private climbers: Climber[]; private stars: SoftSprites; private wildlife: Wildlife; private H: number;
  private was: Palm['danger'] = 'none'; private badge: number; private winners: readonly number[] | null = null; private at = new Vector3(); private turn = new Quaternion();

  constructor(private s: MiniStage<Palm>) {
    const { game, actors, engine, fx } = s, n = game.seats, tall = engine.camera.aspect < 1, gap = tall ? (n > 3 ? 2.95 : 3.3) : 4.5, half = (n - 1) / 2 * gap, edge = half + (tall ? 1.75 : 2.6);
    this.badge = tall ? (n > 2 ? 0.72 : 0.85) : 1;
    // De palm wordt zo hoog als er tussen de standen en de knoppen past, zodat de race op elk scherm het beeld vult.
    const room = 2 * edge * (innerHeight - 210) / innerWidth - 1.6;
    this.H = Math.round(Math.min(12.5, Math.max(innerHeight < 480 ? 5.5 : 6.5, room)) * 2) / 2;
    this.points = [[-edge, 0, 0.5], [edge, 0, 0.5], [0, -0.35, 1.5], [0, SAND + this.H + 1.1, 0]];
    this.group.position.copy(ARENA);
    this.climbers = actors.map((a, i) => this.plant(a, (i - (n - 1) / 2) * gap, i));
    s.crowd.row([-edge, 0, -4.6], [edge, 0, -5.4], n + 2, ['pinguin', 'kokko', 'krab'], { act: 'swim' });
    this.group.add(foam(this.climbers.map((c): [number, number, number, number] => [c.x, 0, 1.38, 0.55])));
    this.stars = new SoftSprites(n * 4); this.group.add(this.stars);
    this.wildlife = new Wildlife(edge + 1, this.H * 0.8, fx); this.group.add(this.wildlife);
  }

  private plant(a: Actor, x: number, i: number): Climber {
    const { H } = this, palm = new Group(), top = new Group(), ground = islet(40 + i, 1.35, SAND), sign = new Group(), spikes = model(burst(), PORCELAIN, [0, 0, 0], 0, 1, false);
    const nutty = model(nuts(), PORCELAIN), gold = model(prize(), PORCELAIN, [0, 0.16, 0], 0, 0.3), loose = model(looseNut(), PORCELAIN), glow = new Mesh(trunk(H), alarm());
    top.position.y = H; top.add(model(crown(), FLORA), nutty, gold); loose.visible = false; glow.scale.set(1.13, 0.985, 1.13); glow.renderOrder = 3; glow.visible = false;
    palm.position.set(x, SAND - 0.06, 0); palm.add(model(trunk(H), FLORA), top, glow);
    for (const [k, t] of [0.03, 0.25, 0.5, 0.75].entries()) { const r = model(colorRing(a.def.color, 1, k ? 0.2 : 0.26), PORCELAIN, [0, H * t + 0.06, 0]); const s = girth(t) + 0.02; r.scale.set(s, k ? 0.3 : 0.42, s); palm.add(r); }
    sign.add(model(mark(), PORCELAIN, [0, 0, 0], 0, 1, false), spikes); sign.visible = false;
    ground.position.x = x;
    this.group.add(ground, palm, sign, loose);
    const hold: Hold = { w: 0, reach: 0 };
    cling(a, hold);
    a.position.set(ARENA.x + x + SIDE, SAND, ARENA.z + 0.45); a.rotation.y = -0.35;
    return { x, palm, crown: top, nuts: nutty, prize: gold, loose, sign, burst: spikes, glow, hold, shown: 0, pull: 0, hand: 1, yaw: -0.35, sign01: 0, burst01: 0, top: false };
  }

  pose() {
    const room = this.s.room();
    if (room !== this.framed) { this.framed = room; frame(this.s.engine.camera, this.points, 0.13, room, this.cam); }
    return this.cam;
  }

  score(seat: number) { const { height, topAt, stun } = this.s.game, top = topAt[seat] !== null; return { points: Math.round(height[seat] * 100), note: top ? 'boven!' : stun[seat] > 0 ? 'au!' : '' }; }
  tension() { return Math.max(...this.s.game.height); }
  finish(winners: readonly number[]) { this.winners = winners; this.s.shot.winner(winners, { pitch: 0.1, seconds: 1.2 }); }

  update(dt: number, time: number) {
    const { game, actors, fx } = this.s, danger = game.done ? 'none' : game.danger, calm = reducedMotion() ? 0.35 : 1;
    if (danger !== this.was) {
      this.was = danger;
      if (danger !== 'none') for (const c of this.climbers) fx.burst(this.at.set(c.x, SAND + this.H + 0.2, 0.3).add(ARENA), danger === 'warn' ? [PAL.leaf[1], PAL.moss[1], PAL.moss[2]] : [PAL.rose[1], PAL.leaf[1], PAL.gold[2]], { count: 9, speed: 2.4, up: 1.6, size: 0.34, life: 1.7, gravity: 3.2, drag: 1.6, spread: 0.9, tumble: true, shapes: [SHAPE.petal] });
    }
    this.climbers.forEach((c, i) => {
      const a = actors[i], rustle = danger === 'warn' ? 1 : 0, shake = danger === 'shake' ? 1 : 0;
      c.sign01 = damp(c.sign01, danger === 'none' || c.top ? 0 : shake ? 1 : 0.68, 16, dt); c.burst01 = damp(c.burst01, shake && !c.top ? 1 : 0, 18, dt);
      const lean = (Math.sin(time * 46 + i) * 0.016 * shake + Math.sin(time * 0.9 + i * 1.7) * 0.008) * calm;
      c.palm.rotation.z = lean;
      c.crown.rotation.set(Math.sin(time * 31 + i) * 0.05 * (rustle + shake) * calm, Math.sin(time * 23 + i) * 0.07 * (rustle + shake * 1.4) * calm, Math.sin(time * 37) * 0.05 * (rustle + shake * 1.6) * calm);
      c.nuts.position.set(Math.sin(time * 53) * 0.05 * shake * calm, Math.abs(Math.sin(time * 41)) * 0.05 * shake * calm, 0);
      c.glow.visible = c.burst01 > 0.02; c.glow.material.uniforms.uOn.value = c.burst01;
      this.climb(c, a, i, dt, time, lean);
      this.signal(c, a, time, calm);
    });
    this.wildlife.update(dt, time);
  }

  private climb(c: Climber, a: Actor, i: number, dt: number, time: number, lean: number) {
    const { game, engine } = this.s, stun = game.stun[i] > 0 && !game.done, ended = !!this.winners;
    this.dizzy(i, a, stun, time, engine.camera.quaternion);
    if (c.top) { this.cheer(c, dt, time); return; }
    if (this.winners?.includes(i)) { void this.summit(c, a); return; }
    if (!stun && a.mood === 'slip') a.mood = 'idle';
    // Na afloop glijdt wie niet won omlaag en draait zich naar de camera.
    const goal = ended ? 0 : game.height[i];
    c.shown = damp(c.shown, goal, goal > c.shown ? 17 : ended ? 3.5 : 8, dt); c.pull = Math.max(0, c.pull - dt / 0.17);
    const onTree = !ended && game.time > 0, h = c.shown * (this.H - REACH), foot = Math.min(1, h / 0.5);
    c.hold.w = damp(c.hold.w, onTree && !stun ? 1 : ended && c.shown > 0.03 ? 0.8 : 0, 14, dt); c.hold.reach = damp(c.hold.reach, c.hand * (0.35 + 0.65 * c.pull), 20, dt);
    c.yaw = damp(c.yaw, onTree || c.shown > 0.06 ? YAW : -0.3, 9, dt);
    const y = h + Math.sin((1 - c.pull) * Math.PI) * 0.07, wide = SIDE - 0.14 * foot * c.hold.w;
    a.position.set(ARENA.x + c.x + wide - lean * y, SAND + y, ARENA.z + 0.42 - 0.3 * c.hold.w);
    a.rotation.set(0, c.yaw, lean + c.hold.reach * 0.06 * c.hold.w + (stun ? Math.sin(time * 9) * 0.12 : 0));
  }

  /** Het uitroepteken blijft naast de eigen klimmer, dus precies waar je al kijkt. */
  private signal(c: Climber, a: Actor, time: number, calm: number) {
    c.sign.visible = c.sign01 > 0.03;
    if (!c.sign.visible) return;
    const beat = 1 + Math.sin(time * 16) * 0.07 * c.burst01;
    c.sign.position.set(c.x - 1.12 * this.badge + Math.sin(time * 48) * 0.04 * c.burst01 * calm, a.position.y + 1.35, 0.55);
    c.sign.rotation.z = Math.sin(time * (c.burst01 > 0.5 ? 30 : 11)) * (0.16 - 0.08 * c.burst01) * calm; c.sign.scale.setScalar(c.sign01 * beat * this.badge);
    c.burst.scale.setScalar(Math.max(0.01, c.burst01)); c.burst.rotation.z = time * 0.9 * calm; c.burst.visible = c.burst01 > 0.03;
  }

  private dizzy(i: number, a: Actor, on: boolean, time: number, q: Quaternion) {
    for (let k = 0; k < 4; k++) {
      if (!on) { this.stars.hide(i * 4 + k); continue; }
      const w = time * 6 + k / 4 * TAU;
      this.stars.tint(i * 4 + k, k % 2 ? PAL.gold[1] : PAL.gold[2]);
      this.stars.put(i * 4 + k, SHAPE.star, this.at.set(a.position.x + Math.cos(w) * 0.62, a.position.y + 2.35 + Math.sin(w * 2) * 0.06, a.position.z + Math.sin(w) * 0.62).sub(ARENA), this.turn.copy(q), 0.36);
    }
  }

  /** De gouden noot zweeft naast de winnaar. */
  private cheer(c: Climber, dt: number, time: number) {
    const p = c.prize.position;
    p.set(damp(p.x, -1.05, 6, dt), damp(p.y, 1.35 + Math.sin(time * 2.4) * 0.1, 6, dt), damp(p.z, 0.5, 6, dt)); c.prize.rotation.y = Math.sin(time * 1.6) * 0.5;
    c.hold.w = damp(c.hold.w, 0, 20, dt);
  }

  private async summit(c: Climber, a: Actor) {
    const { tl, fx } = this.s, peak = new Vector3(c.x, SAND + this.H + 0.12, 0).add(ARENA);
    c.top = true; a.rotation.set(0, c.yaw, 0);
    await a.leap(tl, { to: peak, height: 0.7, air: 0.42, crouch: 0.08, yaw: 0 });
    a.mood = 'cheer';
    fx.reveal(this.at.copy(peak).setY(peak.y + 1)); fx.confetti(this.at.copy(peak));
  }

  private async bonk(c: Climber, a: Actor, seat: number) {
    const { tl, fx } = this.s, n = c.loose, x = a.position.x - ARENA.x, z = a.position.z - ARENA.z, head = a.position.y + 2.15, from = Math.max(head + 0.5, SAND + this.H - 0.3), away = seat % 2 ? 1 : 0.8;
    a.mood = 'slip'; n.visible = true;
    await tl.tween(0.13, (t) => n.position.set(x, from + (head - from) * t, z), (t) => t * t);
    a.bump(6); fx.hit(this.at.set(x, head, z + 0.3).add(ARENA));
    await tl.tween(0.62, (t) => { n.position.set(x + away * t * 1.5, head + 4 * t * (1 - t) * 0.9 - head * t * t, z + 1.3 * t); n.rotation.z = -t * 9; }, ease.linear);
    n.visible = false; splash(fx, this.at.copy(n.position).setY(0).add(ARENA), 0.4);
  }

  cue({ kind, seat }: MiniCue) {
    const c = this.climbers[seat], a = this.s.actors[seat];
    if (kind === 'climb') { c.hand = -c.hand; c.pull = 1; a.bump(1.6); }
    if (kind === 'bonk') { this.s.crowd.react('gasp', a.position); void this.bonk(c, a, seat); }
    if (kind === 'top') void this.summit(c, a);
  }

  dispose() { release(this.group); this.stars.dispose(); this.climbers.forEach((c) => c.glow.material.dispose()); }
}
