import { BoxGeometry, BufferAttribute, Group, Matrix4, Mesh, Quaternion, RingGeometry, Vector3, type BufferGeometry, type Camera } from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { merge } from '../world/geo';
import { enamel, HALF, matte, TAU, TOY, WHITE, type Paint } from '../world/goods/toy';
import { SHAPE, SoftSprites } from './Particles';
import { UI } from './wheel/icons';
import { Spring } from './wheel/run';

const NORMAL: Record<number, Vector3> = { 1: new Vector3(0, 0, 1), 6: new Vector3(0, 0, -1), 2: new Vector3(0, 1, 0), 5: new Vector3(0, -1, 0), 3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0) };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, 1], [1, -1]], 3: [[-1, 1], [0, 0], [1, -1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };
/** Halve ribbe, de straal van randen en hoeken, en het vlakke stuk ertussen. */
const SIDE = 0.66, ROUND = 0.21, FLAT = SIDE - ROUND;
const RIGHT = new Vector3(1, 0, 0), UP = new Vector3(0, 1, 0), FRONT = new Vector3(0, 0, 1);
const turned = (axis: Vector3, angle: number) => new Quaternion().setFromAxisAngle(axis, angle), between = (a: Vector3, b: Vector3) => new Quaternion().setFromUnitVectors(a, b);

function painted(g: BufferGeometry, { r, g: green, b, shine }: Paint): BufferGeometry {
  const n = g.attributes.position.count, rgb = [r, green, b]; g.deleteAttribute('uv');
  g.setAttribute('color', new BufferAttribute(new Float32Array(n * 3).map((_, i) => rgb[i % 3]), 3));
  return g.setAttribute('shine', new BufferAttribute(new Float32Array(n).fill(shine), 1));
}
/** Blok met vlakke kanten en dikke, ronde randen. */
function block(paint: Paint): BufferGeometry {
  // Elke ribbe bestaat uit een bocht, een recht stuk en weer een bocht
  const fine = 5, n = fine * 2 + 1, g = painted(new BoxGeometry(2, 2, 2, n, n, n), paint), pos = g.attributes.position, nor = g.attributes.normal, v = new Vector3(), core = new Vector3();
  const spread = (u: number) => { const i = Math.round((u + 1) / 2 * n), far = Math.max(fine - i, i - fine - 1); return (i > fine ? 1 : -1) * (FLAT + ROUND * Math.tan(far / fine * Math.PI / 4)); };
  for (let i = 0; i < pos.count; i++) {
    v.set(spread(pos.getX(i)), spread(pos.getY(i)), spread(pos.getZ(i))); core.copy(v).clampScalar(-FLAT, FLAT);
    v.sub(core).normalize(); nor.setXYZ(i, v.x, v.y, v.z); v.multiplyScalar(ROUND).add(core); pos.setXYZ(i, v.x, v.y, v.z);
  }
  return g;
}
/** Een oog is een plat rondje met de normalen van een kom: het licht valt er andersom in dan op het blok, dus het lijkt een kuiltje. */
function dimple(r: number, x: number, y: number, paint: Paint): BufferGeometry {
  const g = painted(new RingGeometry(0.001, r, 26, 4), paint), pos = g.attributes.position, nor = g.attributes.normal, v = new Vector3();
  for (let i = 0; i < pos.count; i++) { const px = pos.getX(i), py = pos.getY(i), k = -1.15 * (px * px + py * py) / r ** 3; v.set(px * k, py * k, 1).normalize(); nor.setXYZ(i, v.x, v.y, v.z); }
  return g.translate(x, y, SIDE + 0.004);
}
const build = (body: Paint, pip: Paint) => merge([block(body), ...[1, 2, 3, 4, 5, 6].flatMap((f) => PIPS[f].map(([x, y]) => dimple(f === 1 ? 0.225 : f === 6 ? 0.135 : 0.145, x * 0.29, y * (f === 6 ? 0.335 : 0.29), pip).applyQuaternion(between(FRONT, NORMAL[f]))))]);
let models: { white: BufferGeometry; red: BufferGeometry } | undefined;

/** Hoogte boven de grond waarop de steen hangt te wachten. */
const HANG = 4.3, GRAVITY = 88;
/** De worp in hoeken: twee slagen door de lucht, de eerste klap, dan op zijn rand (0 is plat). */
const START = -2 * TAU, KNOCK = -0.45 * TAU, EDGE = -0.95, TOP = -Math.PI / 4;
/** En in seconden: indrukken, stuiteren, omkiepen, nawiebelen, naar de camera, laten zien, weg. */
const PRESS = 0.04, HOP = 0.23, TIP = 0.21, ROCK = 0.1, RISE = 0.18, HOLD = 0.26, LEAVE = 0.14;
/** Zo hoog ligt het midden boven de grond als de steen `a` voorover staat, en zo ver is hij dan over zijn rand gerold. */
const prop = (a: number) => FLAT * (Math.abs(Math.cos(a)) + Math.abs(Math.sin(a))) + ROUND, roll = (a: number) => FLAT * (Math.cos(a) + Math.sin(a)) + ROUND * a;
/** Schuine stand tijdens het wachten, en die van de worp: recht naar je toe, met net wat van de bovenkant en de zijkant erbij. */
const TILT = turned(new Vector3(0.62, 0.78, 0).normalize(), 0.36), LEAN = turned(new Vector3(0.75, 0.66, 0).normalize(), 0.24), STILL = new Quaternion();
/** De maat van het wachten: om de zoveel tijd een kwartslag, die zelf korter duurt. */
const BEAT = 0.66, FLIP = 0.34, PUFFS = 7;

/** Dobbelsteen boven de speler. `reveal` slaat hem omhoog en laat hem vallen, stuiteren en omrollen naar de worp die de spelregels bepaalden. */
export class Dice extends Group {
  /** Wordt aangeroepen op het moment dat de worp zichtbaar tot stilstand komt. */
  onSettle: () => void = () => {};
  /** De steen klapt ergens tegenaan: zacht op de maat tijdens het wachten, hard op de grond. `force` is 0-1. */
  onKnock: (force: number) => void = () => {};
  private body = new Group(); private cube: Mesh; private dust = new SoftSprites(PUFFS);
  private mode: 'hang' | 'fall' | 'leave' = 'hang'; private clock = 0; private flips = 0;
  private base = new Vector3(); private bob = new Spring(210, 11);
  /** Welke kant er tijdens het wachten naar je toe ligt, en de draai naar de camera. */
  private face = new Quaternion(); private view = new Quaternion(); private eye = new Vector3(0, 20, 30);
  private puff = 1; private mark = new Vector3(); private p = new Vector3(); private q = new Quaternion(); private m = new Matrix4();

  constructor() {
    super();
    models ??= { white: build(enamel(0xfffaf2), matte(UI.ink)), red: build(enamel(UI.red), WHITE) };
    this.cube = new Mesh(models.white, TOY); this.cube.castShadow = true; this.body.add(this.cube); this.add(this.body, this.dust); this.visible = false;
    for (let i = 0; i < PUFFS; i++) this.dust.tint(i, 0xfff3dc);
  }

  /** De andere steen, als die ook in beeld is. */
  private mate() { return this.parent?.children.find((o): o is Dice => o !== this && o instanceof Dice && o.visible); }
  private squash(k: number) { this.body.scale.set(1 + k * 0.5, 1 - k, 1 + k * 0.5); }
  private aim() { return this.view.setFromRotationMatrix(this.m.lookAt(this.eye, this.position, UP)); }

  /** Valt van boven in beeld en blijft veren boven het hoofd van de speler. Een steen alleen betekent achteruit en is rood. */
  async appear(tl: Timeline, at: Vector3) {
    const calm = reducedMotion(); let landed = false;
    this.mode = 'hang'; this.clock = this.flips = 0; this.puff = 1; this.base.copy(at); this.bob.rest(); this.squash(0); this.scale.setScalar(0.01); this.visible = true;
    this.face.setFromUnitVectors(NORMAL[1 + Math.floor(Math.random() * 6)], FRONT);
    await tl.tween(0.35, (t) => {
      if (this.mode !== 'hang') return;
      const mate = this.mate(), u = clamp((t * 0.35 - (mate && mate.base.x < at.x ? 0.08 : 0)) / 0.24);
      this.cube.geometry = mate ? models!.white : models!.red; this.scale.setScalar(Math.max(0.01, calm ? t : smoothstep(0, 0.35, u)));
      if (calm) return;
      if (u < 1) this.bob.x = 3 * (1 - u * u); else if (!landed) { landed = true; this.bob.x = 0; this.bob.v = -7; }
    }, ease.linear);
  }

  async reveal(tl: Timeline, value: number) {
    const mate = this.mate(), side = mate && mate.base.x > this.base.x ? -1 : 1; this.mode = 'fall';
    if (!reducedMotion()) await this.fall(tl, value, side, !!mate);
    await this.show(tl, value, side);
    this.mode = 'leave'; this.clock = 0;
  }

  /** Van de klap van onderaf tot hij plat op de grond ligt, met de worp boven. */
  private fall(tl: Timeline, value: number, side: number, pair: boolean) {
    const { cube, position: at } = this, from = at.clone(), floor = this.base.y - HANG, high = from.y - floor;
    // Een steen alleen rolt opzij, zodat de held in beeld blijft; twee stenen rollen elk aan een kant naar voren
    const way = pair ? new Vector3(side * 0.42, 0, 0.91) : new Vector3(0.91, 0, 0.42), axis = UP.clone().cross(way), flat = turned(UP, -Math.atan2(way.z, way.x)).multiply(between(NORMAL[value], UP)), loose = cube.quaternion.clone().multiply(flat.clone().invert());
    const kick = Math.sqrt(2 * GRAVITY * (pair && side > 0 ? 0.75 : 0.5)), air = (kick + Math.sqrt(kick * kick + 2 * GRAVITY * (high - prop(KNOCK)))) / GRAVITY, total = air + PRESS + HOP + TIP + ROCK;
    let hits = 0;
    const land = (n: number, force: number) => { if (hits >= n) return; hits = n; this.onKnock(force); if (force > 0.5) { this.puff = 0; this.mark.set(at.x, floor + 0.12, at.z); } };
    /** `a` = hoek, `far` = afgelegde weg, `y` = hoogte van het midden, `k` = hoe plat hij gedrukt is, `spin` = wat er nog over is van de losse draai. */
    const put = (a: number, far: number, y: number, k: number, back: number, spin = STILL) => { cube.quaternion.setFromAxisAngle(axis, a).multiply(spin).multiply(flat); at.set(from.x + way.x * far, floor + y, from.z + way.z * far - (pair ? 0.3 * back : 0)); this.squash(k); };
    return tl.tween(total, (t) => {
      let s = t * total;
      if (s < air) { const u = s / air; put(lerp(START, KNOCK, u), 0.2 * u, high + kick * s - GRAVITY / 2 * s * s, s < 0.07 ? 0.34 * (1 - s / 0.07) : -0.16 * smoothstep(0.3, 1, u), smoothstep(0, 1, u), this.q.slerpQuaternions(loose, STILL, ease.inOut(u))); return; }
      s -= air; land(1, 1);
      if (s < PRESS) { const k = 0.36 * Math.sin(Math.min(1, s / PRESS + 0.35) * HALF); put(KNOCK, 0.2, prop(KNOCK) * (1 - k), k, 1); return; }
      s -= PRESS;
      if (s < HOP) { const u = s / HOP; put(lerp(KNOCK, EDGE, u), 0.2 + 0.4 * u, lerp(prop(KNOCK), prop(EDGE), u) + GRAVITY / 2 * s * (HOP - s), 0.3 * (1 - clamp(u * 4)) - 0.1 * Math.sin(u * Math.PI), 1); return; }
      s -= HOP; land(2, 0.4);
      // Op zijn rand: hij klimt nog net over het hoogste punt, aarzelt, klapt om en wiebelt na
      const u = s / TIP, after = clamp((s - TIP) / ROCK), a = u < 0.42 ? lerp(EDGE, TOP, 1 - (1 - u / 0.42) ** 2) : u < 1 ? lerp(TOP, 0, ((u - 0.42) / 0.58) ** 2) : 0.13 * Math.sin(after * Math.PI), k = u < 1 ? 0 : 0.16 * (1 - after);
      if (u >= 1) land(3, 0.6);
      put(a, 0.6 + roll(a) - roll(EDGE), prop(a) * (1 - k), k, 1);
    }, ease.linear);
  }

  /** Met een hupje naar de camera: de kant die boven lag is de worp. */
  private async show(tl: Timeline, value: number, side: number) {
    const { cube, position: at } = this, calm = reducedMotion(), from = at.clone(), lay = cube.quaternion.clone(), to = new Vector3(from.x, this.base.y - HANG + 2.05, from.z + 0.55), plain = between(NORMAL[value], FRONT);
    at.copy(to); const view = this.aim().clone();
    // Van de vier rechte standen die waar hij het minst voor hoeft te draaien
    const twist = view.clone().invert().multiply(between(UP, FRONT.clone().applyQuaternion(view))).multiply(lay).multiply(plain.clone().invert()), quarter = Math.round(2 * Math.atan2(twist.z, twist.w) / HALF) * HALF;
    const facing = (sway: number) => cube.quaternion.copy(view).multiply(this.q.setFromAxisAngle(FRONT, sway - side * 0.09)).multiply(LEAN).multiply(this.q.setFromAxisAngle(FRONT, quarter)).multiply(plain), goal = facing(0).clone();
    await tl.tween(calm ? 0.3 : RISE, (t) => { const e = calm ? ease.inOut(t) : ease.back(t); at.lerpVectors(from, to, e); cube.quaternion.slerpQuaternions(lay, goal, ease.out(t)); this.scale.setScalar(1 + 0.22 * e); this.squash(calm ? 0 : -0.2 * Math.sin(t * Math.PI)); }, ease.linear);
    this.onSettle();
    await tl.tween(calm ? 0.6 : HOLD, (t) => { if (calm) return; facing(0.12 * Math.exp(-t * 4) * Math.sin(t * 13)); this.squash(0.14 * Math.exp(-t * 6) * Math.cos(t * 15)); }, ease.linear);
  }

  dispose() { this.dust.dispose(); }

  update(dt: number, camera: Camera) {
    if (!this.visible) return;
    this.eye.copy(camera.position);
    if (this.mode === 'hang') this.hang(dt);
    // De worp is gezien: verdwijnen mag doorlopen terwijl het spel al verdergaat
    if (this.mode === 'leave') { const t = (this.clock += dt) / LEAVE; this.scale.setScalar(Math.max(0.01, 1.22 * (1 + 0.5 * t - 1.5 * t * t))); this.visible = t < 1; }
    this.puff = Math.min(1, this.puff + dt / 0.38);
    for (let i = 0; i < PUFFS; i++) {
      if (this.puff === 1) { this.dust.hide(i); continue; }
      const a = (i + 0.4) / PUFFS * TAU, far = 0.55 + 0.85 * ease.out(this.puff);
      this.dust.put(i, SHAPE.puff, this.p.set(Math.cos(a) * far, 0.25 * this.puff, Math.sin(a) * far).add(this.mark).sub(this.position).divideScalar(this.scale.x), camera.quaternion, 1 + 0.9 * this.puff + (i % 3) * 0.2, (1 - this.puff) ** 1.2);
    }
  }

  /** Wachten op de klap: op de maat klapt hij een kwartslag om, om en om over een andere as, met een rustje ertussen. Twee stenen doen dat om de beurt. */
  private hang(dt: number) {
    const { bob, cube, q } = this, mate = this.mate(); bob.step(dt); this.position.copy(this.base); this.position.y += bob.x;
    if (!reducedMotion()) this.clock += dt;
    const since = this.clock - 0.45 - (mate && mate.base.x < this.base.x ? BEAT / 2 : 0), beats = Math.floor(since / BEAT), axis = () => (this.flips % 2 ? UP : RIGHT);
    if (beats > Math.floor((since - dt) / BEAT) && beats >= 0) { bob.v += 1.6; this.onKnock(0.2); if (beats) { this.face.premultiply(q.setFromAxisAngle(axis(), HALF)).normalize(); this.flips++; } }
    cube.quaternion.copy(this.aim()).multiply(TILT);
    if (beats >= 0) cube.quaternion.multiply(q.setFromAxisAngle(axis(), HALF * ease.back(clamp((since - beats * BEAT) / FLIP))));
    cube.quaternion.multiply(this.face); this.squash(clamp(-bob.v * 0.012, -0.12, 0.2));
  }
}
