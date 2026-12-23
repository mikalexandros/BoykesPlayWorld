import { Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Camera } from 'three';
import type { Particles } from '../../scenes/Particles';
import { SHAPE } from '../../scenes/Particles';
import { Player } from '../kit';
import type { Cast, StagePhase } from '../types';
import type { Floor } from './floor';
import { OUT, SYMBOLS, type Shared } from './glsl';
import { TINTS } from './palette';
import type { ColorCrashSim } from './sim';

/** Vlakken die bij de spelers horen: een lichtring onder de voeten en (bij twee kleuren) een kaartje met je eigen kleur boven je hoofd. */
class Markers extends InstancedMesh {
  readonly look: InstancedBufferAttribute;
  constructor(n: number, material: ShaderMaterial) {
    const g = new PlaneGeometry(1, 1), look = new InstancedBufferAttribute(new Float32Array(n * 4), 4); look.setUsage(DynamicDrawUsage); g.setAttribute('aLook', look);
    super(g, material, n); this.look = look; this.frustumCulled = false; this.instanceMatrix.setUsage(DynamicDrawUsage);
  }
}

interface Body { fall: number; drop: number; y: number; spin: number; yaw: number; air: number }
/** De spelers: lopen, juichen, door de vloer zakken en weer terugkomen. */
export class Crew extends Group {
  readonly players: Player[];
  private rings: Markers; private cards: Markers; private bodies: Body[];
  private m = new Matrix4(); private q = new Quaternion(); private p = new Vector3(); private s = new Vector3();
  /** Als dit gevuld is, bepaalt het eindtafereel waar iedereen staat. */
  private stage: Vector3[] | null = null;
  /** Opstelling tijdens de uitleg: naast elkaar vooraan. In het aftellen rent iedereen naar zijn startplek. */
  private lineup: Vector3[]; private away = 1;
  onLand: (seat: number) => void = () => {};

  constructor(private sim: ColorCrashSim, private cast: Cast[], shared: Shared, private sparks: Particles) {
    super();
    this.players = cast.map((c) => new Player(c, { font: 'Audiowide, sans-serif', shadow: 0.75, tagY: 2.85 }));
    this.players.forEach((p) => { p.tag.scale.multiplyScalar(p.cast.human ? 1.02 : 0.86); p.shadow.scale.setScalar(1.05); });
    this.lineup = cast.map((_, i) => new Vector3((i - (cast.length - 1) / 2) * 1.75, 0, 2.3 + (i % 2) * 0.5));
    this.bodies = cast.map(() => ({ fall: 0, drop: 0, y: 0, spin: 0, yaw: 0, air: 0 }));
    this.rings = new Markers(cast.length, new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
      vertexShader: /* glsl */ `attribute vec4 aLook; varying vec2 vP; varying vec4 vL; varying vec3 vC; void main(){ vP = position.xy*2.; vL = aLook; vC = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vP; varying vec4 vL; varying vec3 vC; uniform float uTime; void main(){ float r = length(vP), w = fwidth(r), a = atan(vP.y, vP.x), dark = smoothstep(.98, .80, r)*smoothstep(.40, .62, r)*.72, ring = smoothstep(.13 + w, .13 - w, abs(r - .74)*1.6);
        float dash = vL.y > .5 ? smoothstep(-.3, .1, sin(a*3. - uTime*3.)) : 1.; vec3 c = mix(vec3(.02,.0,.06), mix(vC*1.15, vec3(1.), .12 + .5*smoothstep(.05, .0, abs(r - .74))), ring); gl_FragColor = vec4(c, max(dark, ring*mix(.45, 1., dash))*vL.x);${OUT} }`,
    }));
    this.rings.renderOrder = 2; cast.forEach((c, i) => this.rings.setColorAt(i, new Color(c.teamColor)));
    this.cards = new Markers(cast.length, new ShaderMaterial({
      transparent: true, depthTest: false, depthWrite: false, uniforms: { uTint: shared.uTint, uInk: shared.uInk },
      vertexShader: /* glsl */ `attribute vec4 aLook; uniform vec3 uTint[8], uInk[8]; varying vec2 vP; varying float vA, vI; varying vec3 vC, vK; void main(){ vP = position.xy*2.; vI = aLook.x; vA = aLook.y; vC = uTint[int(vI + .5)]; vK = uInk[int(vI + .5)]; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vP; varying float vA, vI; varying vec3 vC, vK; ${SYMBOLS} void main(){ float b = box2(vP, vec2(.6)) - .25, w = fwidth(b), s = symbol(vP/.52, vI)*.52; vec3 c = mix(vec3(1.), vC, smoothstep(-.10 + w, -.10 - w, b)); c = mix(c, vK, smoothstep(w, -w, s)); gl_FragColor = vec4(c, smoothstep(w, -w, b)*vA);${OUT} }`,
    }));
    this.cards.renderOrder = 21;
    this.add(...this.players, this.rings, this.cards);
  }

  /** Voeten van een speler in de wereld. */
  at(seat: number, out = new Vector3()) { return out.copy(this.players[seat].actor.position); }

  update(dt: number, time: number, phase: StagePhase, floor: Floor, camera: Camera) {
    const { sim } = this, s = sim.state, two = s.calls.length > 1;
    this.away = phase === 'intro' ? 1 : phase === 'countdown' ? Math.max(0, this.away - dt / 1.1) : 0;
    this.players.forEach((pl, i) => {
      const r = s.runners[i], b = this.bodies[i], a = pl.actor, spot = this.stage?.[i], solid = floor.lift[r.tile];
      const speed = Math.hypot(r.vx, r.vy), down = r.down && !spot;
      if (down) { b.fall += dt; b.drop = 0; } else if (b.fall > 0) { b.fall = 0; b.drop = 0.42; a.halt(); }
      let x = r.x, z = -r.y, y = Math.max(solid, -0.05);
      let run = 0;
      if (this.away > 0) { const from = this.lineup[i], e = this.away * this.away * (3 - 2 * this.away); run = this.away < 1 ? Math.atan2(x - from.x, z - from.z) : 0; x += (from.x - x) * e; z += (from.z - z) * e; }
      if (spot) {
        // Eindtafereel: iedereen springt naar zijn plek
        b.air = Math.min(1, b.air + dt / 0.75); const k = b.air, e = k * k * (3 - 2 * k); x += (spot.x - x) * e; z += (spot.z - z) * e; y = Math.sin(k * Math.PI) * 1.7;
      }
      if (b.drop > 0) { b.drop = Math.max(0, b.drop - dt); y += (b.drop / 0.42) ** 1.6 * 9; if (b.drop === 0) { a.bump(6); this.onLand(i); } }
      if (down) { const u = Math.max(0, b.fall - 0.42); y = b.fall < 0.42 ? solid : -1.5 * u - 15 * u * u; b.spin += dt * (u > 0 ? 7 : 0); } else b.spin = 0;
      if (y < -16) y = -60;
      a.position.set(x, y, z); a.rotation.x = b.spin; a.visible = y > -30;
      const trot = this.away > 0 && this.away < 1, moving = trot || (!down && !spot && speed > 0.5);
      a.gait = moving ? 'run' : 'none'; a.jump = spot && b.air < 1 ? b.air : null;
      if (trot) b.yaw = run; else if (moving) b.yaw = Math.atan2(r.vx, -r.vy); else if (s.phase !== 'show' || phase !== 'play') b.yaw = 0;
      pl.face(b.yaw, dt, moving ? 16 : 8);
      if (phase !== 'outro') a.mood = down ? 'slip' : s.phase === 'judge' && r.ok && !moving && s.t < 1.2 ? 'cheer' : phase === 'countdown' || (phase === 'play' && s.phase === 'shuffle' && !moving) ? 'ready' : 'idle';
      a.update(dt, time);

      const ground = Math.max(solid, 0), show = !down && y < 5;
      pl.shadow.position.set(x, ground + 0.03, z); pl.shadow.visible = show; (pl.shadow.material as { opacity?: number }).opacity = 0.75 / (1 + Math.max(0, y - ground) * 0.8);
      pl.tag.position.set(x, y + (pl.cast.human ? 3.05 : 2.85), z); pl.tag.visible = !down && phase !== 'intro' && y < 6;
      const beat = 1 + (pl.cast.human ? 0.06 * Math.sin(time * 6) : 0);
      this.rings.setMatrixAt(i, this.m.compose(this.p.set(x, ground + 0.045, z), this.q.copy(FLAT), this.s.setScalar(show ? (pl.cast.human ? 1.75 : 1.5) * beat : 0))); this.rings.look.setXYZW(i, 1, pl.cast.human ? 1 : 0, 0, 0);
      const card = two && phase === 'play' && s.phase === 'show' ? Math.min(1, s.t * 6) : 0;
      this.cards.setMatrixAt(i, this.m.compose(this.p.set(x, y + (pl.cast.human ? 3.95 : 3.48), z), camera.quaternion, this.s.setScalar(card * (pl.cast.human ? 1 : 0.74)))); this.cards.look.setXYZW(i, sim.call(i), card, 0, 0);
    });
    for (const o of [this.rings, this.cards]) { o.instanceMatrix.needsUpdate = o.look.needsUpdate = true; }
    this.cards.visible = two;
  }

  /** Vonken bij een goede landing, in de kleur van de tegel. */
  cheer(seat: number, color: number) {
    const p = this.at(seat, this.p).clone(), hex = TINTS[color].hex; p.y += 0.4; this.sparks.ripple(p, hex, 7, 0.75); this.sparks.ripple(p, '#ffffff', 4, 0.5);
    this.sparks.burst(p, [hex, '#ffffff', hex], { count: 12, speed: 3.2, up: 6.5, size: 0.42, life: 0.8, gravity: 9, spread: 0.6, shapes: [SHAPE.glint, SHAPE.star, SHAPE.glint] });
  }
  finish(winners: number[]) {
    const lose = this.cast.map((c) => c.seat).filter((i) => !winners.includes(i)), all = winners.length === 0 || lose.length === 0, spots = this.cast.map(() => new Vector3());
    // Winnaars vooraan in het midden, de anderen erachter in de gaten ertussen, zodat iedereen naast (of boven) de uitslag te zien blijft
    winners.forEach((i, k) => spots[i].set((k - (winners.length - 1) / 2) * 2.1, 0, 3.2));
    const free = winners.length > 2 ? [1.05, -1.05] : lose.length === 3 ? [-2.3, 1.8, 3.2] : [2.4, -2.4];
    if (all) this.cast.forEach((c, i) => spots[c.seat].set((i - (this.cast.length - 1) / 2) * 1.8, 0, 2.2)); else lose.forEach((i, k) => spots[i].set(free[k], 0, winners.length > 2 ? 1 : 0.4));
    this.stage = spots;
    this.players.forEach((p, i) => { p.actor.mood = winners.includes(i) ? 'cheer' : 'sad'; });
  }
}
const FLAT = new Quaternion().setFromAxisAngle(new Vector3(1, 0, 0), -Math.PI / 2);
