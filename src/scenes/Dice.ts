import { BoxGeometry, BufferAttribute, Group, Matrix4, Mesh, Quaternion, RingGeometry, Vector3, type BufferGeometry, type Camera } from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { merge } from '../world/geo';
import { enamel, HALF, matte, TAU, TOY, WHITE, type Paint } from '../world/goods/toy';
import { SHAPE, SoftSprites } from './Particles';
import { Spring } from './wheel/run';
import { UI } from './wheel/icons';

const NORMAL: Record<number, Vector3> = { 1: new Vector3(0, 0, 1), 6: new Vector3(0, 0, -1), 2: new Vector3(0, 1, 0), 5: new Vector3(0, -1, 0), 3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0) };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** Halve ribbe en de straal van randen en hoeken. */
const SIDE = 0.66, ROUND = 0.21, FLAT = SIDE - ROUND;
const UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);

/** Blok met vlakke kanten en dikke, ronde randen; de ogen liggen er als kuiltjes in. */
function build(body: Paint, pip: Paint): BufferGeometry {
  const fine = 5, n = fine * 2 + 1, v = new Vector3(), core = new Vector3(), limit = new Vector3(FLAT, FLAT, FLAT), low = limit.clone().negate();
  const paint = (g: BufferGeometry, { r, g: green, b, shine }: Paint) => { const c = g.attributes.position.count; g.deleteAttribute('uv'); g.setAttribute('color', new BufferAttribute(new Float32Array(c * 3).map((_, i) => [r, green, b][i % 3]), 3)); return g.setAttribute('shine', new BufferAttribute(new Float32Array(c).fill(shine), 1)); };
  const spread = (u: number) => { const i = Math.round((u + 1) / 2 * n), side = i > fine ? 1 : -1; return side * (FLAT + ROUND * Math.tan(((side > 0 ? i - fine - 1 : fine - i) / fine) * Math.PI / 4)); };
  const block = paint(new BoxGeometry(2, 2, 2, n, n, n), body), pos = block.attributes.position, nor = block.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i); v.set(spread(v.x), spread(v.y), spread(v.z)); core.copy(v).clamp(low, limit);
    v.sub(core).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(ROUND).add(core); pos.setXYZ(i, v.x, v.y, v.z);
  }
  // Een kuiltje is een plat rondje met de normalen van een kom: het licht valt er andersom in dan op het blok
  const dimple = (r: number, x: number, y: number, turn: Quaternion) => {
    const g = paint(new RingGeometry(0.001, r, 26, 4), pip), p = g.attributes.position, q = g.attributes.normal;
    for (let i = 0; i < p.count; i++) { const k = 1.15 * (Math.hypot(p.getX(i), p.getY(i)) / r) ** 2 / r; v.set(-p.getX(i) * k, -p.getY(i) * k, 1).normalize(); q.setXYZ(i, v.x, v.y, v.z); }
    return g.translate(x, y, SIDE + 0.004).applyQuaternion(turn);
  };
  return merge([block, ...[1, 2, 3, 4, 5, 6].flatMap((f) => { const turn = new Quaternion().setFromUnitVectors(FRONT, NORMAL[f]); return PIPS[f].map(([x, y]) => dimple(f === 1 ? 0.225 : f === 6 ? 0.135 : 0.145, x * 0.29, y * (f === 6 ? 0.335 : 0.29), turn)); })]);
}
let models: { white: BufferGeometry; red: BufferGeometry } | undefined;

/** Zo hoog ligt het midden boven de grond als de steen `a` voorover staat, en zo ver is hij dan over zijn rand gerold. */
const prop = (a: number) => FLAT * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) + ROUND;
const roll = (a: number) => FLAT * (Math.sin(a + HALF) - Math.cos(a + HALF)) + ROUND * a;

/** Hoogte boven de grond waarop de steen hangt te wachten. */
const HANG = 4.3, GRAVITY = 88;
/** De worp in hoeken: twee slagen in de lucht, dan de eerste klap, dan op zijn rand, dan plat. */
const START = -2 * TAU, KNOCK = -0.45 * TAU, EDGE = -0.95;
const PRESS = 0.04, HOP = 0.23, TIP = 0.21, ROCK = 0.1, RISE = 0.18, HOLD = 0.26, LEAVE = 0.14;
const PUFFS = 7;
/** Schuine stand tijdens het wachten, en die van de worp: recht naar je toe, met net wat van de bovenkant en de zijkant erbij. */
const TILT = new Quaternion().setFromAxisAngle(new Vector3(0.62, 0.78, 0).normalize(), 0.36), LEAN = new Quaternion().setFromAxisAngle(new Vector3(0.75, 0.66, 0).normalize(), 0.24);
const across = [new Vector3(1, 0, 0), new Vector3(0, 1, 0)];

/** Dobbelsteen boven de speler. `reveal` slaat hem omhoog en laat hem vallen, stuiteren en omrollen naar de worp die de spelregels bepaalden. */
export class Dice extends Group {
  /** Wordt aangeroepen op het moment dat de worp zichtbaar tot stilstand komt. */
  onSettle: () => void = () => {};
  /** De steen raakt de grond; `force` is 0-1. */
  onBounce: (force: number) => void = () => {};
  private body = new Group(); private cube: Mesh; private dust = new SoftSprites(PUFFS);
  private mode: 'hang' | 'fall' | 'leave' = 'hang';
  private base = new Vector3(); private bob = new Spring(210, 11); private clock = 0; private flips = 0;
  /** Stand in beeld (zes nette kanten naar de camera), en de stand in de wereld. */
  private face = new Quaternion(); private view = new Quaternion(); private eye = new Vector3(0, 20, 30);
  private puff = 1; private mark = new Vector3(); private p = new Vector3(); private q = new Quaternion(); private m = new Matrix4();

  constructor() {
    super();
    models ??= { white: build(enamel(0xfffaf2), matte(UI.ink)), red: build(enamel(UI.red), WHITE) };
    this.cube = new Mesh(models.white, TOY); this.cube.castShadow = true; this.body.add(this.cube); this.add(this.body, this.dust); this.visible = false;
    for (let i = 0; i < PUFFS; i++) this.dust.tint(i, 0xfff3dc);
  }

  /** De andere steen, als die ook in beeld is. Een steen alleen betekent achteruit en is rood. */
  private mate() { return this.parent?.children.find((o): o is Dice => o !== this && o instanceof Dice && o.visible); }
  private squash(k: number) { this.body.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5); }
  /** Draait `view` zo dat +z naar de camera wijst. */
  private aim() { return this.view.setFromRotationMatrix(this.m.lookAt(this.eye, this.position, UP)); }

  /** Valt van boven in beeld en blijft veren op ooghoogte van de sprong. */
  async appear(tl: Timeline, at: Vector3) {
    const calm = reducedMotion(); this.base.copy(at); this.mode = 'hang'; this.clock = 0; this.flips = 0; this.puff = 1; this.bob.rest(); this.visible = true; this.scale.setScalar(0.01); this.squash(0); this.face.setFromUnitVectors(NORMAL[1 + Math.floor(Math.random() * 6)], FRONT);
    let landed = false;
    await tl.tween(0.35, (t) => {
      if (this.mode !== 'hang') return;
      const mate = this.mate(), u = clamp((t * 0.35 - (mate && mate.base.x < at.x ? 0.08 : 0)) / 0.24);
      this.cube.geometry = mate ? models!.white : models!.red;
      this.scale.setScalar(calm ? Math.max(0.01, t) : Math.max(0.01, smoothstep(0, 0.35, u)));
      if (u < 1) this.bob.x = calm ? 0 : 3 * (1 - u * u); else if (!landed) { landed = true; this.bob.x = 0; this.bob.v = calm ? 0 : -7; }
    }, ease.linear);
  }

  async reveal(tl: Timeline, value: number) {
    const calm = reducedMotion(), mate = this.mate(), side = mate && mate.base.x > this.base.x ? -1 : 1, { cube, position: at } = this;
    const from = at.clone(), floor = this.base.y - HANG, spin = cube.quaternion.clone(); this.mode = 'fall';
    // Een steen alleen rolt opzij, zodat de held in beeld blijft; twee stenen rollen elk aan een kant naar voren
    const way = new Vector3(mate ? side * 0.42 : 0.91, 0, mate ? 0.91 : 0.42), axis = UP.clone().cross(way), pop = mate && side > 0 ? 0.75 : 0.5;
    const flat = new Quaternion().setFromAxisAngle(UP, -Math.atan2(way.z, way.x)).multiply(new Quaternion().setFromUnitVectors(NORMAL[value], UP)), loose = spin.clone().multiply(flat.clone().invert()), still = new Quaternion();
    const kick = Math.sqrt(2 * GRAVITY * pop), high = from.y - floor, knock = (kick + Math.sqrt(kick * kick + 2 * GRAVITY * (high - prop(KNOCK)))) / GRAVITY, leap = GRAVITY * HOP / 2;
    const times = [knock, PRESS, HOP, TIP, ROCK], total = times.reduce((a, b) => a + b); let hits = 0;
    const land = (n: number, force: number) => { if (hits < n) { hits = n; this.onBounce(force); if (force > 0.5) { this.puff = 0; this.mark.set(at.x, floor + 0.12, at.z); } } };
    const lie = (a: number, far: number, y: number) => { cube.quaternion.setFromAxisAngle(axis, a).multiply(this.q).multiply(flat); at.set(from.x + way.x * far, floor + y, from.z + way.z * far - (mate ? 0.3 : 0) * smoothstep(0, knock, this.clock)); };
    this.clock = 0;
    if (!calm) await tl.tween(total, (t) => {
      let s = this.clock = t * total; this.q.copy(still);
      if (s < knock) { this.q.slerpQuaternions(loose, still, ease.inOut(s / knock)); lie(lerp(START, KNOCK, s / knock), 0.2 * s / knock, high + kick * s - GRAVITY / 2 * s * s); this.squash(s < 0.07 ? 0.34 * (1 - s / 0.07) : -0.16 * smoothstep(0.12, knock, s)); return; }
      s -= knock; land(1, 1);
      if (s < PRESS) { const k = 0.36 * Math.sin(Math.min(1, s / PRESS + 0.35) * HALF); lie(KNOCK, 0.2, prop(KNOCK) * (1 - k)); this.squash(k); return; }
      s -= PRESS;
      if (s < HOP) { const u = s / HOP; lie(lerp(KNOCK, EDGE, u), 0.2 + 0.4 * u, lerp(prop(KNOCK), prop(EDGE), u) + leap * s - GRAVITY / 2 * s * s); this.squash(0.3 * (1 - clamp(u * 4)) - 0.1 * Math.sin(u * Math.PI)); return; }
      s -= HOP; land(2, 0.4);
      // Op zijn rand: hij klimt nog net over het hoogste punt, aarzelt en klapt om
      const top = -Math.PI / 4, a = s < TIP ? (s < TIP * 0.42 ? lerp(EDGE, top, 1 - (1 - s / TIP / 0.42) ** 2) : lerp(top, 0, ((s / TIP - 0.42) / 0.58) ** 2)) : 0.13 * Math.sin(clamp((s - TIP) / ROCK) * Math.PI);
      if (s >= TIP) land(3, 0.6);
      const k = s < TIP ? 0 : 0.16 * (1 - clamp((s - TIP) / ROCK)); lie(a, 0.6 + roll(a) - roll(EDGE), prop(a) * (1 - k)); this.squash(k);
    }, ease.linear);
    // Met een hupje naar de camera: de kant die boven lag is de worp
    const rest = at.clone(), lay = cube.quaternion.clone(), show = new Vector3(calm ? from.x : rest.x, floor + 2.05, rest.z + 0.55), { q } = this; at.copy(show); this.aim();
    const best = q.setFromUnitVectors(UP, FRONT.clone().applyQuaternion(this.view)).multiply(lay), plain = new Quaternion().setFromUnitVectors(NORMAL[value], FRONT), twist = this.view.clone().invert().multiply(best).multiply(plain.clone().invert());
    const upright = Math.round(2 * Math.atan2(twist.z, twist.w) / HALF) * HALF, facing = (lean: number) => this.view.clone().multiply(new Quaternion().setFromAxisAngle(FRONT, side * -0.09 + lean)).multiply(LEAN).multiply(new Quaternion().setFromAxisAngle(FRONT, upright)).multiply(plain), goal = facing(0);
    await tl.tween(calm ? 0.3 : RISE, (t) => { const e = calm ? ease.inOut(t) : ease.back(t); at.lerpVectors(rest, show, e); cube.quaternion.slerpQuaternions(lay, goal, ease.out(t)); this.scale.setScalar(1 + 0.22 * e); this.squash(calm ? 0 : -0.2 * Math.sin(t * Math.PI)); }, ease.linear);
    this.onSettle();
    await tl.tween(calm ? 0.6 : HOLD, (t) => { cube.quaternion.copy(facing(calm ? 0 : 0.12 * Math.exp(-t * 4) * Math.sin(t * 13))); this.squash(calm ? 0 : 0.14 * Math.exp(-t * 6) * Math.cos(t * 15)); }, ease.linear);
    this.mode = 'leave'; this.clock = 0;
  }

  dispose() { this.dust.dispose(); }

  update(dt: number, camera: Camera) {
    if (!this.visible) return;
    this.eye.copy(camera.position);
    if (this.mode === 'hang') this.hang(dt);
    // De worp staat er al; opruimen mag doorlopen terwijl het spel verdergaat
    if (this.mode === 'leave') { const t = (this.clock += dt) / LEAVE; this.scale.setScalar(Math.max(0.01, 1.22 * (1 + 0.5 * t - 1.5 * t * t))); if (t >= 1) this.visible = false; }
    this.puff = Math.min(1, this.puff + dt / 0.38);
    for (let i = 0; i < PUFFS; i++) {
      const a = (i + 0.4) / PUFFS * TAU, far = 0.55 + 0.85 * ease.out(this.puff);
      if (this.puff < 1) this.dust.put(i, SHAPE.puff, this.p.set(Math.cos(a) * far, 0.25 * this.puff, Math.sin(a) * far).add(this.mark).sub(this.position).divideScalar(this.scale.x), camera.quaternion, 1 + 0.9 * this.puff + (i % 3) * 0.2, (1 - this.puff) ** 1.2); else this.dust.hide(i);
    }
  }

  /** Wachten op de klap: op de maat klapt hij een kwartslag om, telkens een andere kant op, met een rustje ertussen. */
  private hang(dt: number) {
    const beat = 0.66, before = this.clock; this.bob.step(dt); this.position.copy(this.base); this.position.y += this.bob.x;
    const calm = reducedMotion(); if (!calm) this.clock += dt;
    const start = 0.45 + (this.mate() && this.mate()!.base.x < this.base.x ? beat / 2 : 0), beats = Math.floor((this.clock - start) / beat), u = clamp((this.clock - start - beats * beat) / 0.34);
    if (this.clock > start && beats > Math.floor((before - start) / beat)) { this.bob.v += 1.6; if (beats > 0) this.face.premultiply(this.q.setFromAxisAngle(across[this.flips++ % 2], HALF)).normalize(); }
    this.cube.quaternion.copy(this.aim()).multiply(TILT);
    if (this.clock > start) this.cube.quaternion.multiply(this.q.setFromAxisAngle(across[this.flips % 2], HALF * ease.back(u)));
    this.cube.quaternion.multiply(this.face); this.squash(clamp(-this.bob.v * 0.012, -0.12, 0.2));
  }
}
