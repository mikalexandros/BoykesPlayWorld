import { ConeGeometry, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type BufferGeometry } from 'three';
import { FALL, PACE, REACH, type Drop, type Vang } from '../../game/minigames/vang';
import type { MiniCue } from '../../game/minigames/base';
import type { Pose } from '../../core/Engine';
import { reducedMotion } from '../../core/settings';
import * as F from '../../world/flora';
import { merge, part } from '../../world/geo';
import { MAT, shared } from '../../world/materials';
import { blend, GOLD, lathe, orb, petal, PORCELAIN, put, ring, skin, TAU, tube, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';
import { SHAPE, SoftSprites } from '../Particles';
import { foamRing, hues, Pops, type Hues } from './reef';
import { frame } from './stage';
import { ARENA, type MiniStage, type MiniView, type Room } from './view';

/** Halve lengte van de strook in meters; de mand is precies zo breed als de vangafstand. */
const REEL = 3, BASKET = REACH * REEL, EDGE = 0.94;
/** Hoogtes: zand, bovenrand van de mand en de palmkruin. */
const SAND = 0.62, RIM = SAND + 2.45, CROWN = 6.5;
/** Seconden: trillen in de kruin, van mand naar zand, en de boog naar het water. */
const HANG = 0.35, TOUCH = 0.2, SKIP = 0.72;
const HALF = 3.5, DEPTH = 1.5, GOLDS = PAL.gold;

/** Afgeronde rechthoek als omtrek van het eiland. */
const plan = (a: number): [number, number] => { const c = Math.cos(a), s = Math.sin(a), k = (Math.abs(c) ** 3.2 + Math.abs(s) ** 3.2) ** (-1 / 3.2); return [c * k, s * k]; };

/** Zandeiland op een geschulpte schaal in de kleur van de speler. */
function buildIsland([deep, full, light]: Hues): { bowl: BufferGeometry; sand: BufferGeometry } {
  const profile = [[0.72, -0.9], [0.86, -0.4], [0.97, -0.02], [1.03, 0.26], [1.04, 0.42], [1.0, 0.54], [0.93, 0.52], [0.9, 0.4]] as const, rows = 21;
  const at = (v: number) => { const f = v * (profile.length - 1), i = Math.min(profile.length - 2, Math.floor(f)), t = f - i; return [profile[i][0] + (profile[i + 1][0] - profile[i][0]) * t, profile[i][1] + (profile[i + 1][1] - profile[i][1]) * t]; };
  const bowl = [skin(150, rows, (u, v) => {
    const a = u * TAU, [x, z] = plan(a), [r, y] = at(v), lobe = 1 + 0.06 * (Math.abs(Math.cos(a * 17)) - 0.6) * Math.sin(Math.min(1, v * 1.25) * Math.PI);
    return [x * HALF * (1 - (1 - r) * 0.4) * lobe, y, z * DEPTH * r * lobe];
  }, (_, v) => blend([deep, full, full, light, PAL.pearl, 0xffffff], v))];
  bowl.push(tube(Array.from({ length: 97 }, (_, i) => { const [x, z] = plan(i / 96 * TAU); return [x * HALF * 1.018, 0.31, z * DEPTH * 1.05] as V3; }), 0.05, GOLDS, { ref: [0, 1, 0], sides: 7, cap: 1, kind: GOLD }));
  // Parels aan de uiteinden markeren waar de loper omkeert
  for (const s of [-1, 1]) bowl.push(ring(0.2, 0.05, GOLDS, { p: [s * (REEL + 0.2), SAND + 0.05, 0.75], seg: 22, sides: 7, kind: GOLD }), orb([light, PAL.pearl, 0xffffff], { n: 12, p: [s * (REEL + 0.2), SAND + 0.2, 0.75], s: 0.22 }));
  const sand = [skin(120, 12, (u, v) => {
    const [x, z] = plan(u * TAU), r = 1 - v, w = Math.sin(x * r * HALF * 2.1 + 1) * 0.02 + Math.sin(x * r * HALF * 5.3 + z * r * 4) * 0.012;
    return [x * HALF * 0.972 * r, 0.4 + (SAND - 0.4) * Math.min(1, v * 3.2) ** 0.6 + (v > 0.2 ? w : 0), z * DEPTH * 0.92 * r];
  }, (_, v) => blend([0xf2b183, 0xffd9a6, 0xffe9c4, 0xffedcf], v * 1.6))];
  return { bowl: merge(bowl), sand: merge(sand) };
}

/** Begroeiing langs de achterrand; de loopstrook blijft vrij. */
function buildGarden(): BufferGeometry {
  const at = (g: BufferGeometry, x: number, z: number, s: number, ry = 0) => put(g, { p: [x, SAND - 0.05, z], r: [0, ry, 0], s });
  return merge([
    at(F.hibiscus(PAL.rose[1], PAL.rose[2], 3), -2.35, -1.02, 0.62, 0.4), at(F.fern(4), 2.5, -1.0, 0.55, 1.2), at(F.rock(3), 3.1, -0.78, 0.34, 0.6), at(F.grassTuft(5), -3.2, -0.72, 0.8), at(F.grassTuft(8), 1.75, -1.12, 0.75, 2),
    at(F.shell(2), -1.3, -1.08, 0.7, 0.3), at(F.starfish(), 0.9, -1.12, 0.75, 0.5), at(F.coral(PAL.coral, 4), -0.3, -1.22, 0.42, 1), at(F.starfish(), -2.6, 1.02, 0.5, 1.9), at(F.shell(7), 2.2, 1.06, 0.42, -0.4),
  ]);
}

/** Rotszuil tot in het water voor de hogere plekken. */
const buildColumn = (h: number) => skin(64, 26, (u, v) => {
    const a = u * TAU, [x, z] = plan(a), waist = 0.44 + 0.5 * Math.abs(v - 0.42) ** 1.7 * 2.2, bump = 1 + 0.06 * Math.sin(a * 3 + v * 7) + 0.035 * Math.sin(a * 7 - v * 11);
    return [x * HALF * 0.86 * Math.min(0.95, waist) * bump, -h - 0.8 + v * (h + 0.7), z * DEPTH * Math.min(0.95, waist + 0.12) * bump];
  }, (_, v) => blend([PAL.lilac[0], PAL.stone[0], PAL.coral[2], PAL.stone[1], PAL.apricot[2], PAL.shell, PAL.rose[2]], v));

/** Gevlochten mand; de buitenkant van de rand ligt exact op de vangafstand. */
function buildBasket([deep, full, light]: Hues): BufferGeometry {
  const W = [PAL.wood[0], PAL.wood[1], PAL.apricot[2]];
  const weave = (u: number, v: number) => 0.022 * Math.sin(u * TAU * 14 + Math.floor(v * 7) * Math.PI) * Math.sin(v * 7 * Math.PI) ** 2;
  return merge([
    skin(84, 14, (u, v) => { const a = u * TAU, r = BASKET * (0.62 + 0.33 * v ** 0.7) + weave(u, v); return [Math.cos(a) * r, -0.52 + v * 0.5, Math.sin(a) * r]; }, (u, v) => blend(W, 0.3 + 0.5 * v + weave(u, v) * 14)),
    lathe([[BASKET * 0.9, -0.03], [BASKET * 0.72, -0.3], [0, -0.34]], [W[1], W[0], W[0]], { seg: 40, rows: 6 }), lathe([[BASKET * 0.62, -0.5], [0, -0.52]], [W[0]], { seg: 30, rows: 2 }),
    ring(BASKET - 0.075, 0.075, [deep, full, light], { seg: 44, sides: 9 }), ring(BASKET * 0.845, 0.03, GOLDS, { p: [0, -0.22, 0], seg: 36, sides: 5, kind: GOLD }),
  ]);
}

const NUT = 0.36, URCHIN = 0.27;
function face(z: number, y: number, dark: number): BufferGeometry[] {
  return [-1, 1].map((s) => orb([dark, dark], { n: 5, p: [s * 0.115, y, z], s: [0.045, 0.06, 0.03] }));
}
/** Kokosnoot met drie ogen en een blaadje; de gouden draagt hetzelfde model in goud. */
function buildNut(gold: boolean): BufferGeometry {
  const kind = gold ? GOLD : 0, tones = gold ? GOLDS : [0x4a2a30, 0x8a5a3c, 0xcf9a62], c = blend;
  const hair = (u: number, v: number) => Math.max(0, Math.sin((u * 12 + Math.sin(v * 6) * 0.35) * TAU)) ** 3 * Math.sin(v * Math.PI);
  return merge([
    skin(48, 12, (u, v) => { const a = u * TAU, b = v * Math.PI, r = NUT * (1 + 0.035 * hair(u, v)), w = Math.sin(b); return [Math.cos(a) * w * r, -Math.cos(b) * r * 1.06, Math.sin(a) * w * r]; }, (u, v) => c(tones, 0.12 + v * 0.62 + hair(u, v) * 0.3), { kind }),
    ...face(NUT * 0.955, 0.06, gold ? 0x8a3a12 : 0x3d1d33), orb([gold ? 0x8a3a12 : 0x3d1d33], { n: 5, p: [0, -0.05, NUT * 0.985], s: [0.04, 0.035, 0.025] }),
    ...[-1, 1].map((s) => orb([PAL.coral[1], PAL.rose[1]], { n: 4, p: [s * 0.19, -0.03, NUT * 0.86], r: [0, s * 0.55, 0], s: [0.045, 0.028, 0.02] })),
    ...[0, 1, 2].map((i) => petal(0.34 - i * 0.05, 0.095, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 4, thick: 0.03, lift: 0.2, droop: 0.12, p: [0, NUT * 0.98, 0], r: [0, i * 2.2 + 0.4, 0] })),
  ]);
}
/** Zee-egel: lange stekels rondom, met boze oogjes. Het silhouet alleen al zegt: afblijven. */
function buildUrchin(): BufferGeometry {
  const parts: BufferGeometry[] = [orb([PAL.plum, 0x8a1f8f, PAL.orchid[0]], { n: 14, s: URCHIN })], n = 46, up = new Vector3(0, 1, 0), d = new Vector3(), q = new Quaternion(), e = new Euler();
  for (let i = 0; i < n; i++) {
    const y = 1 - (i + 0.5) / n * 2, a = i * 2.39996, w = Math.sqrt(1 - y * y); d.set(Math.cos(a) * w, y, Math.sin(a) * w);
    // Rond het gezicht blijft plek voor de ogen
    if (d.z > 0.86) continue;
    const len = 0.42 + (i % 3) * 0.07; e.setFromQuaternion(q.setFromUnitVectors(up, d));
    parts.push(part(new ConeGeometry(0.062, len, 5).translate(0, len / 2, 0), 0xb0209a, i % 3 ? 0xff7ad0 : 0xffd0f0, { p: d.multiplyScalar(URCHIN * 0.8).toArray(), r: [e.x, e.y, e.z] }));
  }
  for (const s of [-1, 1]) parts.push(orb([0xffffff], { n: 9, p: [s * 0.1, 0.05, URCHIN * 0.88], s: [0.085, 0.095, 0.05] }), orb([0x2a1038], { n: 7, p: [s * 0.085, 0.035, URCHIN * 1.05], s: [0.04, 0.05, 0.03] }),
    tube([[s * 0.2, 0.2, URCHIN * 0.86], [s * 0.11, 0.155, URCHIN * 1.02], [s * 0.03, 0.1, URCHIN * 1.08]], 0.024, [0x43144a], { sides: 6 }));
  return merge(parts);
}

/** Landingsplek op het zand: ronde schaduw met krimpende gouden ring, of een pulserende stekelster voor een egel. */
const markMaterial = () => new ShaderMaterial({
  transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
  vertexShader: 'attribute vec2 mark; varying vec2 vP, vM; void main(){ vP=position.xz; vM=mark; gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec2 vP, vM; uniform float uTime;
    float line(float d,float w){ float f=fwidth(d); return smoothstep(w+f,w-f,abs(d)); }
    void main(){
      float k=vM.x, r=length(vP), a=atan(vP.x,vP.y); vec3 c; float o;
      if(vM.y<1.5){
        float big=.16+.30*k*k; o=(1.-smoothstep(big*.55,big,r))*(.25+.45*k); c=vec3(.36,.14,.34);
        float ring=line(r-mix(.95,.46,k),.06), aim=line(r-.46,.03)*.6; vec3 rc=vM.y>.5?vec3(1.,.55,.0):vec3(.0,.50,.56);
        float e=max(ring,aim)*smoothstep(0.,.12,k); c=mix(c,rc,e/max(.001,e+o*(1.-e))); o=max(o,e);
        if(vM.y>.5){ float ray=smoothstep(.55,.95,cos(a*8.+uTime*2.))*smoothstep(.98,.7,r)*smoothstep(.40,.55,r)*.55*k; c=mix(c,vec3(1.,.84,.3),ray*(1.-e)); o=max(o,ray); }
      } else {
        float beat=.5+.5*sin(uTime*(9.+k*8.)), sp=abs(fract((a+uTime*.6)/6.2832*9.)-.5)*2., edge=mix(.50,.96,pow(sp,1.5))*mix(.72,1.,k);
        float f=fwidth(r-edge)+.01, fill=smoothstep(f,-f,r-edge), rim=fill*smoothstep(-.17-f,-.17+f,r-edge);
        c=mix(vec3(.62,.03,.42),vec3(1.,.16,.52),beat*.6); c=mix(c,vec3(1.,.93,.97),rim); o=max(fill*(.42+.35*k),rim*.95)*smoothstep(0.,.12,k);
        // Uitroepteken
        float bang=max(smoothstep(.02,-.02,max(abs(vP.x)-(.085-.05*(vP.y+.05)*1.4),abs(vP.y+.12)-.2)),smoothstep(.02,-.02,length(vP-vec2(0.,.23))-.075)); c=mix(c,vec3(1.),bang); o=max(o,bang*smoothstep(0.,.2,k));
      }
      if(o<.01) discard; gl_FragColor=vec4(c,o);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

let kit: { palm: BufferGeometry; garden: BufferGeometry; nut: BufferGeometry; gold: BufferGeometry; urchin: BufferGeometry; mark: BufferGeometry; paint: ShaderMaterial } | undefined;
const buildKit = () => ({ palm: F.palm(CROWN - SAND, 2.1, 3, [0x5a3438, 0x96643f, 0xd9a86c]), garden: buildGarden(), nut: buildNut(false), gold: buildNut(true), urchin: buildUrchin(), mark: new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), paint: markMaterial() });
const dressed = new Map<string, { bowl: BufferGeometry; sand: BufferGeometry; basket: BufferGeometry }>();

const KINDS = ['noot', 'goud', 'egel'] as const, KIND = { noot: 0, goud: 1, egel: 2 };
/** Hoogstens zoveel dingen tegelijk per plek: in de lucht, op weg naar het water, en in de mand. */
const AIR = 8, PILE = 5, STARS = 5;
/** Plekken in de mand, van onder naar boven. */
const NEST: V3[] = [[-0.21, 0, 0.1], [0.21, 0, 0.12], [0, 0.01, -0.2], [0.03, 0.22, 0.1], [-0.05, 0.27, -0.12]];
const enum Fate { Falling, Caught, Hurt }
const SPLASH = { count: 5, speed: 1.4, up: 2.6, size: 0.3, life: 0.6, gravity: 6, shapes: [SHAPE.pearl, SHAPE.bubble] }, POP = { count: 9, speed: 2.2, up: 2.8, size: 0.36, life: 0.6, gravity: 4.5, shapes: [SHAPE.glint, SHAPE.star, SHAPE.pearl] }, RICH = { ...POP, count: 20, speed: 3.2, up: 4, size: 0.44, life: 0.85 };
const DUST = { count: 4, speed: 1, up: 0.7, size: 0.45, life: 0.45, gravity: 0.4, drag: 3, grow: 0.5, alpha: 0.55, spread: 0.2, shapes: [SHAPE.puff] }, GLIMMER = { count: 1, speed: 0.3, up: 0.3, size: 0.4, life: 0.5, gravity: 0.5, spread: 0.3, shapes: [SHAPE.glint] };
const WATER = [PAL.lagoon[2], PAL.pearl, PAL.mint[2]], WARM = [GOLDS[2], PAL.apricot[2], PAL.pearl], GILT = [GOLDS[1], GOLDS[2], PAL.pearl, PAL.rose[2]], SANDY = [PAL.shell, PAL.apricot[2]];

interface Seat { root: Group; basket: Group; x: number; turn: number; lag: number; lagV: number; pop: number; dip: number; fate: Uint8Array; pile: number[] }

/** Kokosvangen: ieder een eigen zandeilandje onder twee palmen, met dezelfde regen van noten, goud en egels. */
export class VangView implements MiniView {
  readonly group = new Group(); readonly light = 'avond';
  private seats: Seat[] = [];
  private things: InstancedMesh[]; private marks: InstancedMesh; private mark: InstancedBufferAttribute; private palms: InstancedMesh; private gardens: InstancedMesh;
  private stars: SoftSprites; private pops: Pops;
  private extras: Mesh[] = []; private owned: BufferGeometry[] = [];
  private used = [0, 0, 0]; private marked = 0; private first = 0; private before = -1; private aspect = 0; private ended = false; private glim = 0; private tail = 0;
  private m = new Matrix4(); private p = new Vector3(); private q = new Quaternion(); private e = new Euler(); private k = new Vector3(); private at = new Vector3();
  private cam: Pose = { pos: new Vector3(), look: new Vector3() }; private framed: Room | null = null;
  private resize = () => { if (this.engine.camera.aspect !== this.aspect) this.layout(); };
  private get engine() { return this.s.engine; }
  private get last() { return this.s.game.drops.at(-1)!.at; }

  constructor(private s: MiniStage<Vang>) {
    const n = s.game.seats, k = (kit ??= buildKit());
    s.actors.forEach((a) => {
      let d = dressed.get(a.def.color); if (!d) { const h = hues(a.def.color); dressed.set(a.def.color, d = { ...buildIsland(h), basket: buildBasket(h) }); }
      const root = new Group(), basket = new Group(), bowl = new Mesh(d.bowl, PORCELAIN), sand = new Mesh(d.sand, MAT.solid), wicker = new Mesh(d.basket, PORCELAIN);
      for (const m of [bowl, sand, wicker]) m.castShadow = m.receiveShadow = true;
      basket.add(wicker); root.add(bowl, sand); this.group.add(root, basket);
      this.seats.push({ root, basket, x: s.game.x[0], turn: 0, lag: 0, lagV: 0, pop: 0, dip: 0, fate: new Uint8Array(s.game.drops.length), pile: [] });
    });
    this.things = [k.nut, k.gold, k.urchin].map((g, i) => { const m = new InstancedMesh(g, PORCELAIN, n * (i < 2 ? AIR + PILE : AIR)); m.castShadow = true; m.count = 0; return m; });
    this.mark = new InstancedBufferAttribute(new Float32Array(n * AIR * 2), 2); this.mark.setUsage(DynamicDrawUsage);
    const quad = k.mark.clone(); quad.setAttribute('mark', this.mark); this.owned.push(quad);
    this.marks = new InstancedMesh(quad, k.paint, n * AIR); this.marks.renderOrder = 2; this.marks.count = 0;
    this.palms = new InstancedMesh(k.palm, F.FLORA, n * 2); this.gardens = new InstancedMesh(k.garden, F.FLORA, n);
    this.palms.castShadow = this.gardens.receiveShadow = true;
    this.stars = new SoftSprites(n * STARS); for (let i = 0; i < n * STARS; i++) this.stars.tint(i, i % 2 ? GOLDS[1] : PAL.orchid[2]);
    this.pops = new Pops(n);
    for (const m of [...this.things, this.marks, this.palms, this.gardens]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); this.group.add(m); }
    this.group.add(this.stars, this.pops);
    s.crowd.row([-13, 0, -7], [13, 0, -8], 8, ['kokko', 'pinguin', 'krab'], { act: 'swim' });
    this.layout(); s.engine.onResize.add(this.resize);
  }

  /** Liggend scherm: alles naast elkaar. Staand: twee aan twee, of bij een duel boven elkaar. */
  private layout() {
    this.aspect = this.engine.camera.aspect;
    const n = this.seats.length, cols = this.aspect >= 1 ? n : n > 2 ? 2 : 1, rows = Math.ceil(n / cols), rise = n > 2 ? 9.2 : 7.6;
    for (const m of this.extras) this.group.remove(m);
    // De eerste geometrie hoort bij de landingsplekken en blijft
    for (const g of this.owned.splice(1)) g.dispose();
    this.extras = [];
    this.seats.forEach(({ root }, i) => {
      const up = rows - 1 - Math.floor(i / cols), h = up * rise, x = ARENA.x + (i % cols - (cols - 1) / 2) * 7.35, z = ARENA.z - up * 2.2;
      root.position.set(x, h, z);
      if (up) {
        const g = buildColumn(h), c = new Mesh(g, PORCELAIN); this.owned.push(g); c.position.set(x, h, z - 0.2); c.castShadow = c.receiveShadow = true; this.extras.push(c, foamRing(x, z - 0.2, 2.9, 1.5));
      } else this.extras.push(foamRing(x, z, HALF * 0.96, DEPTH * 0.98));
      for (const s of [0, 1]) this.palms.setMatrixAt(i * 2 + s, this.m.compose(this.p.set(x + (s ? 3.12 : -3.12), h + SAND, z - 0.85), this.q.setFromEuler(this.e.set(0, s ? Math.PI + 0.12 : -0.12, 0)), this.k.set(1, s ? 0.94 : 1, 1)));
      this.gardens.setMatrixAt(i, this.m.makeTranslation(x, h, z));
      this.s.actors[i].halt();
    });
    this.palms.instanceMatrix.needsUpdate = this.gardens.instanceMatrix.needsUpdate = true;
    this.group.add(...this.extras);
  }

  pose() {
    const room = this.s.room();
    if (room === this.framed) return this.cam;
    this.framed = room;
    const points = this.seats.flatMap(({ root: { position: p } }) => [-1, 1].flatMap((s): V3[] => [[p.x - ARENA.x + s * (HALF + 0.12), p.y, p.z - ARENA.z + DEPTH], [p.x - ARENA.x + s * 3.2, p.y + CROWN + 0.9, p.z - ARENA.z - 0.8]]));
    return frame(this.engine.camera, points, this.aspect < 1 ? 0.24 : 0.27, room, this.cam);
  }

  score(seat: number) { const { points, stun } = this.s.game; return { points: points[seat], note: stun[seat] > 0 ? 'au!' : '' }; }
  /** De klok telt af tot de laatste noot landt. */
  board() { return { clock: this.last - this.s.game.time }; }
  tension() { return Math.min(1, this.s.game.time / this.last); }
  finish(winners: readonly number[]) { this.s.shot.winner(winners, { tall: 3.6 }); }

  private put(kind: number, x: number, y: number, z: number, size: number, rx: number, ry: number, rz: number, sy = size) {
    const m = this.things[kind]; if (this.used[kind] >= m.instanceMatrix.count) return;
    m.setMatrixAt(this.used[kind]++, this.m.compose(this.p.set(x, y, z), this.q.setFromEuler(this.e.set(rx, ry, rz)), this.k.set(size, sy, size)));
  }

  /** Alle dingen in de lucht, rechtstreeks uit de speltijd berekend. */
  private rain(dt: number, time: number) {
    const { game } = this.s, { drops } = game;
    // De speltijd stopt bij het eindsignaal; wat nog stuitert, maakt zijn boog af.
    if (game.done) this.tail += dt;
    const now = game.time + this.tail, prev = this.before; this.before = now;
    this.used.fill(0); this.marked = 0;
    while (this.first < drops.length && now - drops[this.first].at > TOUCH + SKIP + 0.1) this.first++;
    for (let i = this.first; i < drops.length && drops[i].at - FALL <= now; i++) for (let s = 0; s < this.seats.length; s++) this.drop(drops[i], i, s, now - drops[i].at, prev - drops[i].at, time);
    this.seats.forEach((s) => s.pile.forEach((kind, j) => {
      const [x, y, z] = NEST[j], c = Math.cos(s.basket.rotation.z), n = Math.sin(s.basket.rotation.z), grow = j === s.pile.length - 1 ? 1 + 0.35 * s.pop : 1;
      this.put(kind, s.basket.position.x + x * c - y * n, s.basket.position.y + x * n + y * c, s.basket.position.z + z, 0.62 * grow, 0.2, (j * 1.3) % 1 - 0.5, (j % 3 - 1) * 0.4);
    }));
    this.things.forEach((m, i) => { m.count = this.used[i]; m.instanceMatrix.needsUpdate = true; });
    this.marks.count = this.marked; this.marks.instanceMatrix.needsUpdate = this.mark.needsUpdate = true;
  }

  private drop(d: Drop, i: number, seat: number, t: number, was: number, time: number) {
    const { root: { position: o }, fate, basket } = this.seats[seat], kind = KIND[d.kind], x = o.x + d.x * REEL, wild = kind === 2, spin = i * 2.1 + seat;
    if (t < 0) {
      const life = t + FALL, k = Math.max(0, (life - HANG) / (FALL - HANG)), shake = life < HANG ? Math.sin(life * 46) * 0.05 : 0, size = Math.min(1, life / 0.2) * (life < 0.3 ? 1 + 0.25 * Math.sin(life / 0.3 * Math.PI) : 1);
      const y = o.y + CROWN - 0.35 - (CROWN - 0.35 - RIM) * k * k;
      this.put(kind, x + shake, y, o.z + 0.12, size, Math.sin(time * 3 + spin) * 0.18, Math.sin(time * 2.1 + spin) * 0.4, wild ? Math.sin(time * 5 + spin) * 0.35 : Math.sin(spin) * 0.5 + k * (i % 2 ? 1.4 : -1.4), size * (1 + 0.1 * k * (wild ? 0 : 1)));
      if (this.marked < this.marks.instanceMatrix.count) {
        const r = wild ? 0.62 : BASKET * 1.25;
        this.marks.setMatrixAt(this.marked, this.m.compose(this.p.set(x, o.y + SAND + 0.05, o.z + 0.25), this.q.identity(), this.k.set(r, 1, r))); this.mark.setXY(this.marked++, life / FALL, kind);
      }
      if (kind === 1 && this.glim > 0.09 && k > 0) this.s.fx.burst(this.at.set(x, y + 0.2, o.z + 0.1), GILT, GLIMMER);
      return;
    }
    if (fate[i] === Fate.Caught) {
      // In een oogwenk naar het midden van de mand; daarna ligt hij op de stapel
      const k = Math.min(1, t / 0.14); if (k < 1) this.put(kind, x + (basket.position.x - x) * k, basket.position.y + 0.12 - k * 0.05, basket.position.z, 1 - 0.38 * k, 0.2, 0, 0);
      return;
    }
    const hurt = fate[i] === Fate.Hurt, touch = hurt ? 0 : TOUCH, high = hurt ? RIM : SAND + 0.32;
    if (t < touch) { this.put(kind, x, o.y + RIM + (high - RIM) * t / touch, o.z + 0.12 + 0.35 * t / touch, 1, 0.1, 0, spin); return; }
    // Stuitert met een boog van het eiland; om en om naar links en rechts
    const u = (t - touch) / SKIP, side = i % 2 ? 1 : -1, back = hurt ? -1 : 1, px = x + side * u * (hurt ? 1.4 : 0.55), y = o.y + high * (1 - u * u) + 4 * u * (1 - u) * (hurt ? 0.9 : 1.05), z = o.z + 0.47 + back * u * (hurt ? 3 : 2.1);
    if (was < touch && !hurt) this.s.fx.burst(this.at.set(x, o.y + SAND, o.z + 0.5), SANDY, DUST);
    if (u < 1) this.put(kind, px, y, z, o.y > 0 ? 1 - u ** 3 : 1, u * 7 * back, 0, spin - side * u * 4);
    else if (was < touch + SKIP && !o.y) { this.s.fx.ripple(this.at.set(px, 0.03, z), PAL.pearl, 1.7, 0.7); this.s.fx.burst(this.at, WATER, SPLASH); }
  }

  update(dt: number, time: number) {
    const { game, actors } = this.s, going = game.time > 0 && !game.done;
    this.glim += dt; this.rain(dt, time); if (this.glim > 0.09) this.glim = 0;
    this.seats.forEach((seat, i) => {
      const a = actors[i], { root: { position: o }, basket } = seat, stun = game.stun[i] > 0 && !game.done, run = going && !stun, x = game.x[i], old = seat.x;
      if (game.owned[i]) seat.x = x;
      else {
        // De stand van een ander apparaat komt met schokjes binnen: zelf doorlopen en rustig bijsturen.
        const ahead = seat.x + (run ? game.dir[i] * PACE * dt : 0); seat.x = Math.max(-EDGE, Math.min(EDGE, ahead + (x - ahead) * (1 - Math.exp(-9 * dt))));
      }
      const speed = dt > 0 ? (seat.x - old) * REEL / dt : 0, still = reducedMotion();
      a.position.set(o.x + seat.x * REEL, o.y + SAND + 0.02, o.z - 0.05);
      const goal = run ? game.dir[i] * 1.18 : 0; seat.turn += (goal - seat.turn) * (1 - Math.exp(-15 * dt)); a.rotation.y = seat.turn;
      if (!game.done) { a.gait = run ? 'run' : 'none'; a.mood = stun ? 'slip' : 'idle'; }
      else if (!this.ended) { a.gait = 'none'; a.mood = 'idle'; }
      // Mand: veert na bij draaien, deint op de pas en zakt in bij een vangst
      seat.lagV += ((speed * 0.045 - seat.lag) * 150 - seat.lagV * 12) * Math.min(dt, 0.033); seat.lag += seat.lagV * Math.min(dt, 0.033);
      seat.pop = Math.max(0, seat.pop - dt * 4); seat.dip = Math.max(0, seat.dip - dt * 3.4);
      const hop = a.mood === 'cheer' ? 0.22 + Math.abs(Math.sin(time * 3.2)) * 0.25 : run && !still ? Math.abs(Math.sin(time * 11 + i)) * 0.05 : 0;
      basket.position.set(a.position.x, o.y + RIM + 0.02 + hop - Math.sin(seat.dip * Math.PI) * 0.14, a.position.z);
      basket.rotation.z = seat.lag + (stun ? Math.sin(time * 14) * 0.13 : 0); basket.scale.set(1 + 0.08 * seat.pop, 1 - 0.12 * seat.pop, 1 + 0.08 * seat.pop);
      for (let j = 0; j < STARS; j++) {
        if (!stun) { this.stars.hide(i * STARS + j); continue; }
        const w = time * 6 + j / STARS * TAU; this.p.set(a.position.x + Math.cos(w) * 0.85, o.y + SAND + 2.15 + Math.sin(w * 2) * 0.06, a.position.z + Math.sin(w) * 0.6);
        this.stars.put(i * STARS + j, SHAPE.star, this.p, this.engine.camera.quaternion, 0.36);
      }
    });
    this.pops.update(dt, this.engine.camera); this.ended = game.done;
  }

  cue({ kind, seat, value }: MiniCue) {
    const { fx, actors, game } = this.s;
    if (kind === 'turn') { const { root: { position: o }, x } = this.seats[seat]; fx.burst(this.at.set(o.x + x * REEL, o.y + SAND + 0.05, o.z + 0.1), SANDY, DUST); return; }
    if (kind !== 'catch' && kind !== 'gold' && kind !== 'hurt') return;
    const s = this.seats[seat], at = this.at.copy(s.basket.position), hurt = kind === 'hurt';
    s.fate[value] = hurt ? Fate.Hurt : Fate.Caught; s.dip = 1; actors[seat].bump(hurt ? 6 : 2.5); at.y += 0.25;
    if (hurt) {
      s.pile.length = Math.max(0, s.pile.length - 2);
      fx.hit(at); this.pops.show(seat, '-2', at.x, at.y + 0.6, at.z + 0.4, 0.8);
    } else {
      const k = KINDS.indexOf(game.drops[value].kind); s.pop = 1;
      // Volle mand: de onderste maakt plaats
      if (s.pile.length === PILE) s.pile.shift(); s.pile.push(k);
      fx.burst(at, k ? GILT : WARM, k ? RICH : POP); if (k) { fx.ripple(at, GOLDS[2], 3, 0.5, true); this.s.crowd.react('good', at); }
      this.pops.show(seat, k ? '+3' : '+1', at.x, at.y + 0.45, at.z + 0.4, k ? 1.05 : 0.8);
    }
  }

  dispose() {
    this.engine.onResize.delete(this.resize);
    this.owned.forEach((g) => g.dispose()); this.stars.dispose();
    for (const m of [...this.things, this.marks, this.palms, this.gardens]) m.dispose();
  }
}
