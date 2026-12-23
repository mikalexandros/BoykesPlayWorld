import { Group, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import { WHEEL } from '../game/wheel';
import { clamp, lerp } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { PAL } from '../world/palette';
import { SHAPE, SoftSprites } from './Particles';
import { TAU } from './shapes';
import { glow, MID, PIVOT, SLOT, WHEEL_MAT, wheelModel } from './wheelModel';

/** Tekenvolgorde: na alles wat bij de wereld hoort. De onderlaag wist eerst de diepte, dus palmen en rotsen snijden nooit door het rad. */
const ORDER = 50, SPARKS = 16, FLAT = new Quaternion();
const smooth = (a: number, b: number, t: number) => { const k = clamp((t - a) / (b - a), 0, 1); return k * k * (3 - 2 * k); };

/** Zachte slagschaduw met daarbinnen een lichtkrans, zodat het rad loskomt van strand, oerwoud en grot. */
const backdrop = new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uLit: glow.uLit },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `varying vec2 vP; uniform float uLit;
    void main(){ float r = length(vP), s = length(vP - vec2(.03,-.09));
      float shade = .46*(1.-smoothstep(1.02,1.42,s)), ring = (.5+.4*uLit)*exp(-max(0.,r-1.12)*mix(15.,7.,uLit));
      vec3 c = mix(vec3(.12,.04,.20), vec3(1.,.90,.70), ring/(ring+shade*(1.-ring)+1e-4)); float a = ring + shade*(1.-ring);
      if (a < .004) discard; gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
    }`,
});
const sheet = new PlaneGeometry(3.4, 3.4);

/** Afgelegde weg (0-1) bij een korte aanzet en een lange uitloop. */
const RISE = 0.11, FADE = 2.3, WAY = RISE / 2 + (1 - RISE) / FADE;
const travel = (t: number) => { if (t < RISE) { const x = t / RISE; return RISE * (x ** 3 - x ** 4 / 2) / WAY; } return 1 - (1 - RISE) / FADE * ((1 - t) / (1 - RISE)) ** FADE / WAY; };
/** Vertraagt vlak bij elke pin en schiet er daarna overheen. Midden in een vak blijft de stand gelijk. */
const catchPin = (u: number, k: number) => u + k * Math.sin(u * TAU) / TAU;

/** Het rad. Hangt voor de camera, zodat het nergens achter een palm of rots verdwijnt. */
export class Wheel extends Group {
  /** Een pin tikt langs de wijzer; `force` is 0-1. */
  onTick: (force: number) => void = () => {};
  private body = new Group(); private disc = new Group(); private pointer = new Group(); private frame: Mesh; private sparks = new SoftSprites(SPARKS);
  /** Stand van het rad in vakken, oplopend met de klok mee. Op een geheel getal staat een vak recht onder de wijzer. */
  private at = 0; private last = 0; private mode: 'idle' | 'spin' | 'rest' = 'idle';
  private bend = 0; private swing = 0; private quiet = 0; private won = -1;
  /** Zoveel beelden staat het rad onzichtbaar klein in beeld, zodat de shaders klaarstaan vóór de eerste beurt. */
  private warm = 3;
  private p = new Vector3();

  constructor() {
    super();
    const { disc, pointer, crest, frame } = wheelModel();
    const back = new Mesh(sheet, backdrop); back.position.z = -0.16; back.renderOrder = ORDER; back.onBeforeRender = (gl) => gl.clearDepth();
    const mesh = (g: BufferGeometry, k: keyof typeof WHEEL_MAT) => { const m = new Mesh(g, WHEEL_MAT[k]); m.renderOrder = ORDER + 1; m.frustumCulled = false; return m; };
    back.frustumCulled = false;
    this.frame = mesh(frame, 'gold');
    this.disc.add(this.frame, mesh(disc.gold, 'gold'), mesh(disc.glass, 'glass'), mesh(disc.glaze, 'glaze'));
    this.pointer.add(mesh(pointer.gold, 'gold'), mesh(pointer.glaze, 'glaze')); this.pointer.position.set(0, PIVOT, 0.16);
    this.sparks.renderOrder = ORDER + 2;
    for (let i = 0; i < SPARKS; i++) this.sparks.tint(i, [PAL.gold[2], PAL.pearl, PAL.rose[2], PAL.mint[2]][i % 4]);
    this.body.add(back, this.disc, mesh(crest.gold, 'gold'), mesh(crest.glaze, 'glaze'), this.pointer, this.sparks);
    this.add(this.body); this.pop(0); this.light(0);
  }

  /** Aanroepen bij elke schermmaat. */
  layout(camera: PerspectiveCamera) {
    const d = 8, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), a = camera.aspect;
    // Maten als deel van de schermhoogte. Het rad steekt 1,47 boven, en 1,17 onder en naast zijn midden uit.
    // De knoppen rechtsboven hebben een vaste maat: op lage schermen wordt het rad kleiner en schuift het eronder.
    const [s, x, y] = a < 1.15 ? [Math.min(0.4 * a, 0.2), 0, -0.035]
      : innerHeight <= 520 ? [Math.min(0.315, 0.17 * a), Math.min(a / 2 - 0.38, 0.8), -0.12]
      : innerHeight <= 660 ? [Math.min(0.27, 0.17 * a), Math.min(a / 2 - 0.35, 0.62), -0.02]
      : [Math.min(0.3, 0.17 * a), Math.min(a / 2 - 0.4, 0.62), 0.025];
    this.position.set(x * h, y * h, -d); this.scale.setScalar(s * h);
    // Naar de camera gekeerd, met een klein beetje kanteling voor de diepte
    this.rotation.set(Math.atan(y * h / d) - 0.05, -Math.atan(x * h / d) * 0.8, 0);
  }

  /** Licht het winnende vak op: het glas veert naar voren en er schuift een gouden lijst omheen. */
  private light(t: number) {
    glow.uLit.value = t; this.frame.visible = t > 0;
    const a = glow.uWin.value * SLOT, r = MID + 0.02 * t;
    this.frame.position.set(Math.sin(a) * r, Math.cos(a) * r, 0.1 * t); this.frame.rotation.z = -a; this.frame.scale.setScalar(0.94 + 0.17 * t);
  }
  /** Verborgen zolang de kaart open is; het draaien loopt gewoon door. */
  cover(on: boolean) { this.body.visible = !on; }
  private pop(t: number) { this.body.scale.setScalar(Math.max(0.001, t)); }

  async appear(tl: Timeline) {
    this.warm = 0; this.mode = 'idle'; this.won = -1; this.bend = this.swing = 0; this.light(0); this.pop(0); this.visible = true;
    const calm = reducedMotion();
    await tl.tween(calm ? 0.2 : 0.5, (t) => { this.pop(t); if (!calm) this.body.rotation.z = (1 - t) * 0.5; }, calm ? ease.out : ease.back);
  }

  /** Draait en komt tot stilstand op vak `slot` (index in WHEEL). Klaar als het rad stilstaat en het vak is uitgelicht. */
  async spin(tl: Timeline, slot: number) {
    const n = WHEEL.length, calm = reducedMotion(), pull = calm ? 0 : 0.7, grip = calm ? 0 : 0.7, from = this.at, start = from - pull;
    // Eerste stand voorbij het minimum aantal slagen waarbij `slot` boven staat, plus een beetje toeval ruim binnen het vak
    const least = Math.ceil(start + (calm ? 3 : n * 4)), to = least + ((-slot - least) % n + n) % n + (Math.random() - 0.5) * 0.4;
    this.mode = 'spin';
    if (!calm) await tl.tween(0.36, (t) => { this.at = from - pull * t; });
    await tl.tween(calm ? 1.4 : 3.1, (t) => { this.at = calm ? lerp(start, to, ease.inOut(t)) : catchPin(lerp(start, to, travel(t)), grip * smooth(0.2, 0.55, t)); }, ease.linear);
    this.mode = 'rest'; glow.uWin.value = this.won = slot;
    await tl.tween(0.32, (t) => this.light(t), calm ? ease.out : ease.back);
    await tl.wait(0.4);
  }

  async hide(tl: Timeline) {
    await tl.tween(0.26, (t) => this.pop(1 - t), (t) => t * t * (2.4 * t - 1.4));
    this.visible = false; this.mode = 'idle'; this.won = -1; this.light(0);
    for (let i = 0; i < SPARKS; i++) this.sparks.hide(i);
  }

  private burst = 0;
  update(dt: number, time: number) {
    if (!this.visible || dt <= 0) return;
    if (this.warm && !--this.warm) { this.visible = false; return; }
    if (this.mode === 'idle' && !reducedMotion()) this.at += dt * 0.32;
    this.disc.rotation.z = -this.at * SLOT;
    const speed = (this.at - this.last) / dt, pins = Math.floor(this.at + 0.5) - Math.floor(this.last + 0.5);
    this.last = this.at; this.quiet -= dt;
    this.flick(dt, speed, pins);
    // Op topsnelheid komen de pinnen sneller voorbij dan het oor ze uit elkaar houdt.
    if (pins && this.mode === 'spin' && this.quiet <= 0) { this.quiet = 0.042; this.onTick(clamp(0.35 + Math.abs(speed) / 34, 0, 1)); }
    this.sparkle(dt, time);
  }

  /** De wijzer veert: een pin duwt hem opzij tot hij eraf schiet, daarna trilt hij uit. */
  private flick(dt: number, speed: number, pins: number) {
    const way = Math.sign(speed), gap = (this.at + 0.5 - Math.round(this.at + 0.5)) * way, reach = gap > -0.1 && gap < 0.13 ? (gap + 0.1) / 0.23 : 0;
    if (Math.abs(speed) > 9) this.swing += Math.abs(pins) * way * 5;
    for (let left = dt; left > 0; left -= 1 / 120) { const s = Math.min(left, 1 / 120); this.swing += (-this.bend * 620 - this.swing * 15) * s; this.bend = clamp(this.bend + this.swing * s, -0.5, 0.5); }
    if (Math.abs(speed) <= 9 && way && reach && this.bend * way < reach * 0.42) { this.bend = reach * 0.42 * way; this.swing = 0; }
    this.pointer.rotation.z = this.bend;
  }

  /** Vonken die uit het winnende vak opstijgen. */
  private sparkle(dt: number, time: number) {
    if (this.won < 0 || reducedMotion()) { this.burst = 0; return; }
    this.burst += dt;
    for (let i = 0; i < SPARKS; i++) {
      const life = 0.6 + (i * 37 % 11) * 0.05, t = this.burst / life, a = i * 2.4 + 0.3, r = 0.16 + 0.42 * (1 - (1 - Math.min(1, t)) ** 3) * (0.7 + (i * 53 % 7) * 0.09);
      if (t >= 1) { this.sparks.hide(i); continue; }
      this.sparks.put(i, i % 4 === 3 ? SHAPE.star : SHAPE.glint, this.p.set(Math.cos(a) * r, 0.62 + Math.sin(a) * r * 0.9 + t * 0.08, 0.34), FLAT, (i % 4 === 3 ? 0.1 : 0.26) * Math.sin(t * Math.PI) ** 0.6 * (0.85 + 0.15 * Math.sin(time * 20 + i)), 1);
    }
  }

  dispose() { this.sparks.dispose(); }
}
