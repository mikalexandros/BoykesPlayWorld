import { Color, DynamicDrawUsage, Group, InstancedMesh, Mesh, Object3D, TorusGeometry, Vector3, type BufferAttribute, type BufferGeometry } from 'three';
import type { Pose } from '../../core/Engine';
import { PAUSE, ROUND, ROUNDS, type Parel } from '../../game/minigames/parel';
import type { MiniCue } from '../../game/minigames/base';
import { merge, part } from '../../world/geo';
import { gloss, MAT } from '../../world/materials';
import { blend, blossom, GOLD, lathe, orb, PORCELAIN, put, ring, scallop, skin, TAU, tube, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';
import { SHAPE, SoftSprites } from '../Particles';
import { foamRing, hues, Pops, type Hues, type PopText } from './reef';
import { frame } from './stage';
import { ARENA, type MiniStage, type MiniView, type Room } from './view';

/** De baan is een cirkelboog, zodat gelijke stukken op de baan overal even lang zijn. */
const LENGTH = 7.4, ARC = 0.62, R = LENGTH / ARC, RAIL = new Vector3(0, 1.0, 0.8), GROOVE = 0.4;
const TILT = 0.38, STAND = new Vector3(0, 0.95, -0.75);
const railX = (t: number) => Math.sin((t - 0.5) * ARC) * R, railY = (t: number) => R * (1 - Math.cos((t - 0.5) * ARC));
const GOLDS = PAL.gold;

/** Dwarsdoorsnede van de goot: hoek `a` vanaf de opening, straal `r`. */
const around = (t: number, a: number, r: number): V3 => {
  const th = (t - 0.5) * ARC, up = Math.sin(a + TILT) * r;
  return [railX(t) - Math.sin(th) * up, railY(t) + Math.cos(th) * up, Math.cos(a + TILT) * r];
};
const OPEN = 1.5, WRAP = TAU - OPEN * 2;
/** De goot loopt aan beide kanten iets door, zodat de parel ook op zijn keerpunt helemaal te zien is. */
const OVER = 0.045, past = (v: number) => v * (1 + 2 * OVER) - OVER;

/**
 * Zeeglazen goot. Het gouden vak wordt berekend waar de blik het vlak van de parel kruist, dus vanuit elke hoek
 * geldt: wat de parel afdekt, is wat telt.
 */
function grooveMaterial() {
  const zone = { uTarget: { value: 0.5 }, uWidth: { value: 0.15 }, uHeat: { value: 0 } };
  const m = gloss(0.3, 0, {
    rim: 0.2,
    attributesGLSL: { vertex: 'attribute float sway; varying float vDeep; varying vec3 vRail;', assign: 'vDeep = sway; vRail = modelMatrix[3].xyz;', fragment: 'varying float vDeep; varying vec3 vRail; uniform float uTarget, uWidth, uHeat;' },
    colorGLSL: /* glsl */ `{
      vec3 ray = vWP - cameraPosition, q = cameraPosition + ray*((vRail.z - cameraPosition.z)/ray.z) - vRail;
      float t = .5 + atan(q.x, ${R.toFixed(4)} - q.y)/${ARC}, d = abs(t - uTarget)/uWidth, w = max(fwidth(d), .004);
      vec3 glass = mix(vec3(.015,.13,.36), vec3(.03,.42,.56), smoothstep(.0,.95,vDeep));
      glass += vec3(.05,.24,.24)*pow(.5+.5*sin(t*38. + vDeep*2.2 + sin(t*17. - uTime*.6)*1.6 + uTime*.5), 5.);
      vec3 c = glass;
      // Dichtbij: abrikoos glas. In het vak: goud. Het hart: gloeiend wit-goud.
      float near = 1.-smoothstep(2.-w,2.+w,d), gold = 1.-smoothstep(1.-w,1.+w,d), core = 1.-smoothstep(.36-w,.36+w,d);
      c = mix(c, mix(vec3(.62,.12,.34), vec3(.95,.34,.38), vDeep), near*.86);
      vec3 au = mix(vec3(.90,.36,.0), vec3(1.,.60,.03), vDeep) + vec3(.05,.05,.0)*sin(t*150. - uTime*3.);
      c = mix(c, au, gold);
      c = mix(c, mix(vec3(1.,.82,.16), vec3(1.,.93,.42), vDeep), core);
      // Lichte naden op elke grens
      float seam = max(max(1.-smoothstep(w,w*2.2,abs(d-1.)), (1.-smoothstep(w,w*2.2,abs(d-.36)))*.9), (1.-smoothstep(w,w*2.,abs(d-2.)))*.55);
      c = mix(c, vec3(1.,.98,.90), seam);
      float beat = .5+.5*sin(uTime*4.);
      totalEmissiveRadiance += c*(.06 + near*.10 + gold*(.12+.15*uHeat) + core*(.22+.14*beat+.4*uHeat));
      diffuseColor.rgb = c; }`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); Object.assign(s.uniforms, zone); };
  return Object.assign(m, { zone });
}

function buildGroove(): BufferGeometry {
  const nv = 72, nu = 14, g = skin(nu, nv, (u, v) => around(past(v), OPEN + u * WRAP, GROOVE), () => blend([0xffffff], 0), { wrap: false }), deep = g.attributes.sway as BufferAttribute;
  // Van binnen gezien: de normalen wijzen naar de parel; `sway` onthoudt hoe hoog in de goot een punt ligt.
  const n = g.attributes.normal as BufferAttribute, p = g.attributes.position as BufferAttribute;
  for (let i = 0; i < p.count; i++) {
    const v = past(Math.floor(i / (nu + 1)) / nv), a = OPEN + (i % (nu + 1)) / nu * WRAP, [x, y, z] = around(v, a, -1), cx = railX(v), cy = railY(v);
    n.setXYZ(i, x - cx, y - cy, z); deep.setX(i, Math.abs((i % (nu + 1)) / nu * 2 - 1));
  }
  const f = g.index!; for (let k = 0; k < f.count; k += 3) { const a = f.getX(k); f.setX(k, f.getX(k + 1)); f.setX(k + 1, a); }
  return g;
}

/** Parelmoeren slede waar de goot in ligt, met gouden lippen en een krul aan beide kanten. */
function buildRail(h: Hues): BufferGeometry[] {
  const line = (a: number, r: number) => Array.from({ length: 49 }, (_, i) => around(past(i / 48), a, r)), [deep, full, light] = h;
  const parts = [skin(18, 60, (u, v) => {
    const end = Math.min(v, 1 - v) * 60, k = end < 2 ? 0.86 + 0.07 * end : 1, a = OPEN + u * WRAP;
    return around(past(v), a, (GROOVE + 0.2 + 0.1 * Math.sin(u * Math.PI)) * k);
  }, (u) => blend([PAL.shell, PAL.pearl, light, full, deep], u), { wrap: false })];
  for (const [a, r] of [[OPEN - 0.02, GROOVE + 0.1], [OPEN + WRAP + 0.02, GROOVE + 0.1]] as const) parts.push(tube(line(a, r), 0.105, GOLDS, { sides: 9, kind: GOLD, ref: [0, 1, 0] }));
  for (const s of [-1, 1]) {
    const [ex, ey] = [railX(1 + OVER), railY(1 + OVER)], pts: V3[] = [];
    // Slakkenhuis dat vanuit het eind van de goot omhoog rolt
    let x = ex, y = ey - 0.12, a = ARC * (0.5 + OVER), spun = 0;
    while (spun < TAU * 1.12) { const k = 1 / (0.44 - 0.33 * spun / (TAU * 1.12)); pts.push([x * s, y, 0]); a += k * 0.05; spun += k * 0.05; x += Math.cos(a) * 0.05; y += Math.sin(a) * 0.05; }
    parts.push(tube(pts, (t) => 0.44 - 0.3 * t ** 0.7, [full, light, PAL.pearl, PAL.pearl], { sides: 14 }), orb([PAL.shell, 0xffffff], { n: 9, p: [pts[pts.length - 1][0], pts[pts.length - 1][1], 0.12], s: 0.2 }));
  }
  return parts.map((g) => put(g, { p: RAIL.toArray() }));
}

/** Alles wat stilstaat: open schelp, bloembladkussen en slede. */
function buildDevice(h: Hues): BufferGeometry {
  const [deep, full, light] = h, wide = (g: BufferGeometry) => put(g, { s: [3.75, 1, 1.75] });
  const parts = [
    // Schelp achter het personage: parelmoer van binnen, eigen kleur aan de rand
    scallop(2.62, [0xffffff, PAL.pearl, PAL.shell, light, full], [deep, full, light], { ribs: 11, seg: 110, rows: 10, bowl: 0.4, p: [0, 0.62, -1.35], r: [-0.1, 0, 0], s: [1.3, 1, 1] }),
    wide(lathe([[0.3, -0.75], [0.72, -0.5], [0.95, -0.12], [1.0, 0.14], [0.93, 0.3], [0.8, 0.3], [0, 0.26]], [deep, deep, full, light, PAL.pearl, PAL.shell], { seg: 128, rows: 18, lobes: 26, depth: 0.05, ribs: (v) => Math.sin(Math.min(1, v * 1.35) * Math.PI) })),
    wide(ring(0.86, 0.022, GOLDS, { p: [0, 0.31, 0], seg: 90, sides: 6, squash: 2.4, kind: GOLD })),
    lathe([[1.1, 0.2], [1.02, 0.5], [1.12, 0.74], [1.02, 0.91], [0.8, 0.95], [0, 0.95]], [full, light, PAL.pearl, 0xffffff], { seg: 40, rows: 10, p: [0, 0, STAND.z] }), ring(1.07, 0.045, GOLDS, { p: [0, 0.77, STAND.z], seg: 40, sides: 6, kind: GOLD }),
    ...buildRail(h),
  ];
  for (const s of [-1, 1]) {
    const x = s * 2.3, top = RAIL.y + railY(0.5 + 2.3 / LENGTH) - GROOVE - 0.38;
    parts.push(lathe([[0.42, 0.2], [0.36, 0.34], [0.2, 0.5], [0.2, top - 0.18], [0.36, top], [0.3, top + 0.15]], [full, light, PAL.pearl, light], { seg: 20, rows: 12, p: [x, 0, RAIL.z - 0.1] }), ring(0.2, 0.05, GOLDS, { p: [x, (top + 0.4) / 2, RAIL.z - 0.1], seg: 18, sides: 6, kind: GOLD }));
    parts.push(blossom(0.34, [PAL.rose[1], PAL.rose[2], PAL.pearl], [GOLDS[1], GOLDS[2]], { p: [s * 3.05, 0.42, 0.62], r: [0.7, s * 0.3, 0] }), blossom(0.22, [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [GOLDS[1], GOLDS[2]], { p: [s * 2.62, 0.36, 1.12], r: [0.8, 0, 0] }));
  }
  return merge(parts);
}

/** Zuil tot in het water voor de hogere plekken. */
const buildColumn = ([deep, full, light]: Hues, h: number) => merge([
  lathe([[1.9, -h - 0.7], [1.75, -h + 0.05], [1.2, -h + 0.5], [0.72, -h * 0.72], [0.66, -h * 0.4], [1.1, -0.95], [2.0, -0.62], [2.3, -0.45]], [deep, deep, full, light, PAL.pearl, light, full], { seg: 60, rows: 34, lobes: 12, depth: 0.07, s: [1, 1, 0.75] }),
  ring(0.78, 0.09, GOLDS, { p: [0, -h * 0.55, 0], seg: 36, sides: 8, kind: GOLD, s: [1, 1, 0.75] }),
]);

const devices = new Map<string, BufferGeometry>();
let kit: { groove: BufferGeometry; pearl: BufferGeometry; band: BufferGeometry; hoop: BufferGeometry; lamp: BufferGeometry; bezel: BufferGeometry; glass: ReturnType<typeof grooveMaterial> } | undefined;
const buildKit = () => ({
  groove: buildGroove(), glass: grooveMaterial(),
  pearl: orb([PAL.orchid[2], PAL.rose[2], PAL.pearl, 0xffffff, 0xffffff], { n: 20, s: 0.31 }),
  // De band zit precies om het midden: dat punt telt
  band: merge([part(new TorusGeometry(0.31, 0.03, 8, 40).rotateY(Math.PI / 2), GOLDS[0], GOLDS[1])]),
  hoop: part(new TorusGeometry(GROOVE + 0.13, 0.045, 10, 44).rotateY(Math.PI / 2), GOLDS[1], GOLDS[2]),
  lamp: orb([0xb9b0c4, 0xffffff], { n: 9, s: [0.17, 0.17, 0.13] }),
  bezel: part(new TorusGeometry(0.19, 0.045, 8, 26), GOLDS[1], GOLDS[2]),
});

/** Lampkleur per aantal punten, en voor een ronde die nog moet komen. */
const LAMPS = [0x8d86a8, 0xc25a3c, 0x6fe8cf, 0xffe23a].map((c) => new Color(c)), WAITING = new Color(0x4d4a86), NOW = new Color(0xffffff);
const BURST = { count: 18, speed: 3, up: 4.4, size: 0.42, life: 0.9, gravity: 6, shapes: [SHAPE.star, SHAPE.glint, SHAPE.pearl] }, SMALL = { ...BURST, count: 8, speed: 2, up: 2.8, size: 0.32, shapes: [SHAPE.glint, SHAPE.pearl] };
const MISS = { count: 5, speed: 0.7, up: 1.3, size: 0.42, life: 1, gravity: -0.7, drag: 1.6, spread: 0.2, shapes: [SHAPE.bubble] };
const GREYS = [0xb9b2cc, 0xd9d3e6], GOLDEN = [GOLDS[1], GOLDS[2], PAL.pearl, PAL.rose[2]], SILVER = [PAL.mint[1], PAL.mint[2], PAL.pearl], BRONZE = [PAL.apricot[1], PAL.apricot[2]];
const TRAIL = 5, SPRITES = TRAIL + 1;
const smoothstep = (t: number) => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** Parelmikken: ieder een parel in een zeeglazen goot, met een gouden vak dat elke ronde verschuift. */
export class ParelView implements MiniView {
  readonly group = new Group(); readonly light = 'onderwater';
  private seats: { root: Group; pearl: Group; flash: number; results: number[] }[] = [];
  private hoops: InstancedMesh; private lamps: InstancedMesh; private bezels: InstancedMesh;
  private sprites: SoftSprites; private pops: Pops;
  private columns: Mesh[] = []; private foam: Mesh[] = []; private owned: BufferGeometry[] = [];
  private kit = (kit ??= buildKit());
  private aspect = 0; private ended = false;
  private o = new Object3D(); private v = new Vector3(); private c = new Color();
  private cam: Pose = { pos: new Vector3(), look: new Vector3() }; private framed: Room | null = null;
  private resize = () => { if (this.engine.camera.aspect !== this.aspect) this.layout(); };
  private get engine() { return this.s.engine; }

  constructor(private s: MiniStage<Parel>) {
    const n = s.game.seats, k = this.kit;
    s.actors.forEach((a) => {
      let g = devices.get(a.def.color); if (!g) devices.set(a.def.color, g = buildDevice(hues(a.def.color)));
      const root = new Group(), body = new Mesh(g, PORCELAIN), groove = new Mesh(k.groove, k.glass), pearl = new Group();
      body.castShadow = body.receiveShadow = groove.receiveShadow = true; groove.position.copy(RAIL);
      const ball = new Mesh(k.pearl, PORCELAIN); ball.castShadow = true; pearl.add(ball, new Mesh(k.band, MAT.gold));
      root.add(body, groove, pearl); this.group.add(root);
      this.seats.push({ root, pearl, flash: 0, results: [] });
    });
    this.hoops = new InstancedMesh(k.hoop, MAT.gold, n * 2); this.lamps = new InstancedMesh(k.lamp, MAT.jewel, n * ROUNDS); this.bezels = new InstancedMesh(k.bezel, MAT.gold, n * ROUNDS);
    for (const m of [this.hoops, this.lamps]) m.instanceMatrix.setUsage(DynamicDrawUsage);
    for (const m of [this.hoops, this.lamps, this.bezels]) { m.frustumCulled = false; this.group.add(m); }
    for (let i = 0; i < n * ROUNDS; i++) this.lamps.setColorAt(i, WAITING);
    this.sprites = new SoftSprites(n * SPRITES); this.pops = new Pops(n); this.group.add(this.sprites, this.pops);
    s.actors.forEach((a, i) => { for (let j = 0; j < SPRITES; j++) this.sprites.tint(i * SPRITES + j, j ? hues(a.def.color)[2] : GOLDS[2]); });
    s.crowd.row([-11, 0, -6.5], [11, 0, -7.5], 7, ['pinguin', 'krab', 'kokko'], { act: 'swim' });
    this.layout(); s.engine.onResize.add(this.resize);
  }

  /** Naast elkaar waar het past, anders gestapeld; hogere plekken staan op een zuil en iets naar achteren. */
  private layout() {
    this.aspect = this.engine.camera.aspect;
    const n = this.seats.length, cols = this.aspect < 1 ? 1 : 2, rows = Math.ceil(n / cols), rise = this.aspect > 1.9 ? 3.5 : 3.95;
    for (const m of [...this.columns, ...this.foam]) this.group.remove(m);
    this.owned.forEach((g) => g.dispose()); this.owned = []; this.columns = []; this.foam = [];
    this.seats.forEach(({ root }, i) => {
      const up = rows - 1 - Math.floor(i / cols), h = up * rise;
      root.position.set(ARENA.x + (i % cols - (cols - 1) / 2) * 9.6, 0.28 + h, ARENA.z - up * 1.5);
      if (up) {
        const g = buildColumn(hues(this.s.actors[i].def.color), h + 0.28), m = new Mesh(g, PORCELAIN); this.owned.push(g);
        m.position.copy(root.position); m.castShadow = m.receiveShadow = true; this.columns.push(m); this.group.add(m);
        this.foam.push(foamRing(m.position.x, m.position.z, 1.78, 1.35));
      } else this.foam.push(foamRing(root.position.x, root.position.z, 3.5, 1.6));
      for (let j = 0; j < ROUNDS; j++) this.bezels.setMatrixAt(i * ROUNDS + j, this.lampAt(i, j, 1));
      const a = this.s.actors[i]; a.position.copy(root.position).add(STAND); a.rotation.y = 0; a.halt();
    });
    this.group.add(...this.foam); this.bezels.instanceMatrix.needsUpdate = true;
  }

  private lampAt(seat: number, j: number, size: number) {
    const k = j - (ROUNDS - 1) / 2, { o } = this;
    o.position.set(k * 0.62, 0.02 + Math.abs(k) * 0.012, 1.76 - k * k * 0.012).add(this.seats[seat].root.position); o.rotation.set(-0.15, k * 0.05, 0); o.scale.setScalar(size); o.updateMatrix();
    return o.matrix;
  }

  pose() {
    const room = this.s.room();
    if (room === this.framed) return this.cam;
    this.framed = room;
    const points = this.seats.flatMap(({ root: { position: p } }) => [-1, 1].flatMap((x): V3[] => [[p.x - ARENA.x + x * 4.7, p.y - 0.35, p.z - ARENA.z + 1.7], [p.x - ARENA.x + x * 3.2, p.y + 3.35, p.z - ARENA.z - 1.4]]));
    return frame(this.engine.camera, points, this.aspect < 1 ? 0.2 : 0.23, room, this.cam);
  }

  score(seat: number) { return { points: this.s.game.points[seat] }; }
  board() { return { label: `Ronde ${this.s.game.round + 1} van ${ROUNDS}` }; }
  tension() { const { round, local } = this.s.game; return (round + Math.min(1, local / ROUND)) / ROUNDS; }
  finish(winners: readonly number[]) { this.s.shot.winner(winners, { tall: 3.4, wide: 1.9 }); }

  update(dt: number, time: number) {
    const { game, actors } = this.s, { zone } = this.kit.glass, round = game.round, shot = game.shots[round], next = game.shots[Math.min(ROUNDS - 1, round + 1)], rest = game.local - ROUND;
    // Na het tonen van de punten schuift het vak naar zijn nieuwe plek en rolt de parel terug naar het begin.
    const slide = round < ROUNDS - 1 ? smoothstep((rest - 0.45) / (PAUSE - 0.5)) : 0;
    const target = zone.uTarget.value = shot.target + (next.target - shot.target) * slide, width = zone.uWidth.value = shot.width + (next.width - shot.width) * slide;
    let heat = 0;
    this.seats.forEach((seat, i) => {
      const { root, pearl } = seat, a = actors[i], stopped = game.stopped[i] !== null, t = game.position(i) * (1 - slide);
      seat.flash = Math.max(0, seat.flash - dt * 1.6); if (game.last[i] === 3 && stopped) heat = Math.max(heat, seat.flash);
      pearl.position.set(railX(t), railY(t), 0).add(RAIL); this.v.copy(root.position).add(pearl.position);
      // Recht naar de camera gekeerd, zodat de gouden band het midden precies aanwijst.
      pearl.lookAt(this.engine.camera.position); pearl.rotateZ((t - 0.5) * ARC); pearl.scale.setScalar(1 + 0.35 * Math.sin(seat.flash * Math.PI) * seat.flash);
      this.v.z -= 0.12; this.sprites.put(i * SPRITES, SHAPE.puff, this.v, this.engine.camera.quaternion, 1.35 + seat.flash * 1.8 + Math.sin(time * 5) * 0.06, 0.55 + 0.45 * seat.flash);
      for (let j = 1; j <= TRAIL; j++) {
        const at = game.local - j * 0.035;
        if (stopped || rest >= 0 || at < 0) { this.sprites.hide(i * SPRITES + j); continue; }
        const u = game.marker(at); this.v.set(railX(u), railY(u), -0.1).add(RAIL).add(root.position);
        this.sprites.put(i * SPRITES + j, SHAPE.puff, this.v, this.engine.camera.quaternion, 0.72 - j * 0.07, 0.6 - j * 0.1);
      }
      for (let j = 0; j < 2; j++) {
        const u = target + (j ? width : -width), th = (u - 0.5) * ARC, { o } = this;
        o.position.set(railX(u), railY(u), 0).add(RAIL).add(root.position); o.rotation.set(0, 0, th); o.scale.setScalar(1); o.updateMatrix(); this.hoops.setMatrixAt(i * 2 + j, o.matrix);
      }
      for (let j = 0; j < ROUNDS; j++) {
        const got = seat.results[j], now = j === round && got === undefined && game.time > 0 && !game.done, pulse = 0.5 + 0.5 * Math.sin(time * 6);
        this.lamps.setColorAt(i * ROUNDS + j, got !== undefined ? LAMPS[got] : now ? this.c.copy(WAITING).lerp(NOW, 0.25 + 0.6 * pulse) : WAITING);
        this.lamps.setMatrixAt(i * ROUNDS + j, this.lampAt(i, j, got !== undefined ? 1.12 : now ? 1 + pulse * 0.12 : 0.95));
      }
      if (!game.done) a.mood = stopped && slide < 0.5 ? (game.last[i] > 1 ? 'cheer' : game.last[i] ? 'idle' : 'sad') : game.time > 0 && rest < 0 ? 'ready' : 'idle';
      else if (!this.ended) a.mood = 'idle';
      // Het hoofd volgt de parel een klein beetje
      a.rotation.y += ((game.done ? 0 : (t - 0.5) * 0.5) - a.rotation.y) * Math.min(1, dt * 6);
    });
    zone.uHeat.value = heat;
    this.hoops.instanceMatrix.needsUpdate = this.lamps.instanceMatrix.needsUpdate = this.lamps.instanceColor!.needsUpdate = true;
    this.pops.update(dt, this.engine.camera); this.ended = game.done;
  }

  cue({ kind, seat, value }: MiniCue) {
    const { game, fx, actors } = this.s;
    if (kind === 'round') {
      // Wie niets deed, krijgt een grijs lampje; een late stand van een ander apparaat vult het daarna niet meer.
      for (const s of this.seats) for (let j = 0; j < value; j++) s.results[j] ??= 0;
      return;
    }
    if (kind !== 'stop') return;
    const s = this.seats[seat], t = game.stopped[seat] ?? game.position(seat), at = this.v.set(railX(t), railY(t), 0.3).add(RAIL).add(s.root.position);
    s.results[game.round] = value; s.flash = value ? 1 : 0.35;
    if (value) this.pops.show(seat, `+${value}` as PopText, at.x, at.y + 0.95, at.z + 0.25, 0.62 + value * 0.12);
    if (value === 3) { fx.ripple(at, GOLDS[2], 3, 0.55, true); fx.burst(at, GOLDEN, BURST); actors[seat].bump(-3); this.s.crowd.react('good', at); }
    else if (value === 2) { fx.ripple(at, PAL.mint[2], 2.2, 0.5, true); fx.burst(at, SILVER, SMALL); }
    else if (value === 1) fx.burst(at, BRONZE, SMALL);
    else fx.burst(at, GREYS, MISS);
  }

  dispose() {
    this.engine.onResize.delete(this.resize);
    this.owned.forEach((g) => g.dispose()); this.sprites.dispose();
    for (const m of [this.hoops, this.lamps, this.bezels]) m.dispose();
  }
}
