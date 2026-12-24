import { BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, Group, IcosahedronGeometry, Mesh, ShaderMaterial, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Actor } from '../../characters/Actor';
import type { Pose } from '../../core/Engine';
import { makeRandom } from '../../core/rng';
import { ease } from '../../core/tween';
import type { MiniCue } from '../../game/minigames/base';
import { HOP, HOP_HEIGHT, type Golf, type Wave } from '../../game/minigames/golf';
import { FLORA, palm } from '../../world/flora';
import { merge } from '../../world/geo';
import { GLSL_NOISE, shared } from '../../world/materials';
import { blend, GOLD, orb, PORCELAIN, ring, skin, TAU, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';
import { SHAPE } from '../Particles';
import { buoy, colorRing, foam, islet, model, once, pearlString, release, splash, Wildlife } from './lagoon';
import { frame } from './stage';
import { ARENA, type MiniStage, type MiniView, type Room } from './view';

/** Afstand waarover een golf aanrolt, waar hij na de spelers uitvloeit, en de hoogte van zijn kam. */
const REACH = 27, FADE = [3.2, 6.8] as const, CREST = 1.3;
/** Bovenkant van een schelpvlot, en de plek waar omgevallen spelers dobberen. */
const DECK = 0.42, SWIM = 2.85;
/** Boeien staan op een derde, twee derde en het eind van de baan: de golf tikt ze af als een aftelling. */
const MARKS = [2 / 3, 1 / 3, 0].map((k) => -REACH * k);

/** Dwarsdoorsnede van de golf, van rug via krul naar voet; de voorkant ligt op z = 0. */
const PROFILE = new CatmullRomCurve3(([[0, -3.6], [0.1, -2.7], [0.36, -1.85], [0.76, -1.15], [1.0, -0.62], [0.99, -0.2], [0.82, -0.02], [0.66, -0.12], [0.62, -0.3], [0.44, -0.4], [0.18, -0.27], [0, 0]] as const).map(([y, z]) => new Vector3(0, y, z)), false, 'centripetal');

/** Golf als één vorm: een glazen vlies (`ball.w` = 0) met rollende schuimbollen op de kam en langs de voet. */
function waveShape(half: number) {
  const pos: number[] = [], nor: number[] = [], ball: number[] = [], along: number[] = [], idx: number[] = [], nx = Math.round(half * 3), np = 30, r = makeRandom(5);
  const line = PROFILE.getSpacedPoints(np), t = new Vector3();
  for (let j = 0; j <= np; j++) {
    t.subVectors(line[Math.min(np, j + 1)], line[Math.max(0, j - 1)]).normalize();
    for (let i = 0; i <= nx; i++) {
      pos.push((i / nx * 2 - 1) * half, line[j].y, line[j].z); nor.push(0, t.z, -t.y); ball.push(0, 0, 0, 0); along.push(j / np);
      if (i < nx && j < np) { const a = j * (nx + 1) + i, b = a + nx + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
    }
  }
  const sphere = mergeVertices(new IcosahedronGeometry(1, 1).deleteAttribute('uv').deleteAttribute('normal'), 1e-3), sp = sphere.attributes.position, si = sphere.index!;
  const puff = (x: number, y: number, z: number, s: number, s1: number) => {
    const base = pos.length / 3, phase = 1 + r() * 6;
    for (let k = 0; k < sp.count; k++) { pos.push(x, y, z); nor.push(sp.getX(k), sp.getY(k), sp.getZ(k)); ball.push(sp.getX(k) * s, sp.getY(k) * s, sp.getZ(k) * s, phase); along.push(s1); }
    for (let k = 0; k < si.count; k++) idx.push(base + si.getX(k));
  };
  // Dikke, hobbelige schuimrol als kern van de kam en een dunnere langs de voet; de bollen liggen er half in.
  const roll = (y: number, z: number, s: number, s1: number) => {
    const base = pos.length / 3, sides = 10, n = nx * 2;
    for (let i = 0; i <= n; i++) for (let k = 0; k < sides; k++) {
      const x = (i / n * 2 - 1) * half, a = k / sides * TAU, lump = s * (0.86 + 0.16 * Math.sin(x * 4.1 + a * 2) + 0.12 * Math.sin(x * 7.3 - a));
      pos.push(x, y, z); nor.push(0.25 * Math.sin(x * 9), Math.sin(a), Math.cos(a)); ball.push(0, Math.sin(a) * lump * 0.86, Math.cos(a) * lump, 1 + x * 0.05 % 1); along.push(s1);
      if (i < n) { const q = base + i * sides + k, w = base + i * sides + (k + 1) % sides; idx.push(q, w, q + sides, w, w + sides, q + sides); }
    }
  };
  roll(0.93, -0.22, 0.25, 0.55); roll(0.03, -0.06, 0.13, 1);
  for (let x = -half; x < half; x += 0.25) {
    const j = () => (r() - 0.5) * 0.16;
    puff(x + j(), 0.88 + j() * 0.5, -0.1 + j() * 0.6, 0.12 + r() ** 2 * 0.15, 0.6); puff(x + 0.12 + j(), 1.03 + j() * 0.4, -0.34 + j(), 0.12 + r() ** 2 * 0.13, 0.5);
    if (r() > 0.5) puff(x + j(), 0.97, -0.66 + j() * 1.6, 0.05 + r() * 0.07, 0.4);
    if (r() > 0.3) puff(x + 0.1 + j(), 0.04, -0.02 + j() * 0.6, 0.07 + r() * 0.1, 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3));
  g.setAttribute('ball', new Float32BufferAttribute(ball, 4)); g.setAttribute('along', new Float32BufferAttribute(along, 1)); g.setIndex(idx);
  return g;
}

const waveMaterial = (half: number) => new ShaderMaterial({
  transparent: true, side: DoubleSide, uniforms: { uTime: shared.uTime, uGrow: { value: 0 }, uSeed: { value: 0 }, uFoam: { value: 1 } },
  vertexShader: /* glsl */ `attribute vec4 ball; attribute float along; uniform float uTime, uGrow, uSeed;
    varying vec3 vN, vP; varying float vS, vBall, vK;
    void main(){
      float ax=abs(position.x)/${half.toFixed(2)}, tip=smoothstep(1.,.66,ax), swell=.95+.06*sin(position.x*1.15+uSeed+uTime*1.3)+.04*sin(position.x*2.7-uSeed*2.);
      float k=uGrow*tip*swell; vec3 p=vec3(position.x, position.y*k*${CREST.toFixed(2)}, position.z*mix(.55,1.,min(1.,k)) - ax*ax*1.1);
      if(ball.w>.5){ float a=ball.w*5.+uTime*(along>.9?3.:6.), puff=(.86+.2*sin(a*1.3))*mix(.35,1.,sqrt(max(0.,uGrow)))*smoothstep(.02,.3,k);
        p+=ball.xyz*puff+vec3(0.,sin(a),cos(a))*.045*k; }
      vec4 w=modelMatrix*vec4(p,1.); vP=vec3(position.x,position.y,w.z); vN=normal; vS=along; vBall=ball.w; vK=k;
      gl_Position=projectionMatrix*viewMatrix*w;
    }`,
  fragmentShader: /* glsl */ `varying vec3 vN, vP; varying float vS, vBall, vK; uniform float uTime, uSeed; ${GLSL_NOISE}
    void main(){
      vec3 n=normalize(vN), c; float a=1.;
      if(vBall>.5){
        // Schuim als zachte parels: koele onderkant, warme top
        float l=dot(n,normalize(vec3(-.45,.8,.42)));
        c=mix(vec3(.42,.68,.92),vec3(.80,.89,1.),smoothstep(-.55,.2,l)); c=mix(c,vec3(1.,.975,.95),smoothstep(.12,.72,l)); c+=vec3(.16,.05,.06)*pow(1.-abs(n.z),3.)*max(0.,n.y);
        a=smoothstep(.03,.2,vK);
      } else {
        float x=vP.x, y=clamp(vP.y,0.,1.), front=smoothstep(.53,.62,vS), bend=vn(vec2(x*.5,uSeed))*1.4;
        float s1=vn(vec2(x*2.4+bend,vS*7.-uTime*2.6+uSeed)), s2=vn(vec2(x*5.3-bend,vS*12.-uTime*3.8)), silk=smoothstep(.42,.86,s1*.6+s2*.4);
        // Rug: zeeglas dat naar de kam oplicht. Holte: licht valt door de dunne kam en zakt weg in saffier.
        vec3 back=mix(vec3(.05,.55,.76),vec3(.34,.90,.86),smoothstep(.1,.95,y)), hollow=mix(vec3(.03,.27,.60),vec3(.06,.62,.78),smoothstep(.05,.42,y)); hollow=mix(hollow,vec3(.58,1.,.86),smoothstep(.40,.86,y));
        c=mix(back,hollow,front); c=mix(c,vec3(.93,1.,.98),silk*mix(.55,.42,front)*smoothstep(.02,.4,y));
        // Parelmoeren weerschijn
        c+=(.5+.5*cos(6.2832*(y*1.3+s1*.5+x*.05+vec3(.0,.33,.67)))-.4)*.13;
        // Kam en voet lossen op in schuim
        float lace=s1*.5+s2*.5; c=mix(c,vec3(1.,.99,.97),max(smoothstep(.80,.97,y+lace*.16-.05)*(1.-front*.6),smoothstep(.20,.05,y+lace*.12)*front));
        a=mix(.82,.96,front)*smoothstep(.02,.2,vK)*mix(smoothstep(.0,.16,vS),1.,front);
      }
      gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});

/** Vlot: een platte parelschelp met een geschulpte rand, gouden bies en parels. */
const raft = () => once('vlot', () => {
  const flute = 14, wave = (a: number) => Math.abs(Math.cos(a * flute / 2)) ** 0.7, top = [PAL.pearl, PAL.shell, PAL.rose[2]], side = [PAL.rose[2], PAL.lilac[1], PAL.lilac[0]];
  const deck = skin(flute * 8, 22, (u, v) => {
    const a = u * TAU, q = v < 0.7 ? v / 0.7 : 1, k = v < 0.7 ? 0 : (v - 0.7) / 0.3, lobe = 1 + 0.07 * (wave(a) - 0.5) * q * q;
    const rad = (v < 0.7 ? 1.3 * q : 1.3 + 0.1 * Math.sin(k * Math.PI) - 0.42 * k * k) * lobe, y = v < 0.7 ? DECK - 0.03 + 0.1 * q ** 5 - 0.035 * (1 - wave(a)) * q * q : DECK + 0.07 - 0.75 * k;
    return [Math.cos(a) * rad, y, Math.sin(a) * rad];
  }, (u, v) => (v < 0.7 ? blend(top, v / 0.7) : blend(side, (v - 0.7) / 0.3)).multiplyScalar(0.92 + 0.08 * wave(u * TAU)));
  const parts = [deck, ring(0.62, 0.028, PAL.gold, { p: [0, DECK - 0.01, 0], seg: 44, sides: 7, kind: GOLD })];
  for (let i = 0; i < flute; i++) { const a = (i + 0.5) / flute * TAU; parts.push(orb([PAL.shell, 0xffffff], { n: 6, p: [Math.cos(a) * 1.27, DECK + 0.05, Math.sin(a) * 1.27], s: 0.062 })); }
  return merge(parts);
});

/** Zwemband in de kleur van de speler, met brede parelbanden. */
const swimRing = (color: string) => once(`zwemband${color}`, () => {
  const tint = new Color(color);
  return skin(16, 80, (u, v) => { const a = u * TAU, b = v * TAU, k = 0.68 + Math.cos(a) * 0.24; return [k * Math.cos(b), Math.sin(a) * 0.21, k * Math.sin(b)]; },
    (u, v) => blend([PAL.lilac[1], 0xffffff], 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(u * TAU))).lerp(tint, Math.floor(v * 8) % 2 ? 0 : 0.9));
});

interface Spot { x: number; air: number | null; raft: Group; ring: Mesh; dip: number; speed: number; land: number; away: boolean; swims: boolean }

/** Golven rollen van achteren onder de schelpvlotten door; wie blijft staan, dobbert daarna in een zwemband. */
export class GolfView implements MiniView {
  readonly group = new Group(); readonly light = 'dag';
  private cam: Pose = { pos: new Vector3(), look: new Vector3() };
  private points: V3[]; private framed: Room | null = null;
  private spots: Spot[] = []; private waves: { mesh: Mesh<BufferGeometry, ShaderMaterial>; z: number; k: number; index: number }[] = [];
  private buoys: { o: Mesh; x: number; z: number; rung: number }[] = []; private wildlife: Wildlife;
  /** Eigen klok: het spel staat stil bij de winnaar, maar de zee rolt nog uit. */
  private clock = 0; private ended = 0; private at = new Vector3();

  constructor(private s: MiniStage<Golf>) {
    const { game, actors, fx, crowd } = s, n = game.seats, tall = s.engine.camera.aspect < 0.9, gap = tall ? 2.6 : n > 2 ? 2.75 : 3.5, half = (n - 1) / 2 * gap, edge = half + (tall ? 1.8 : 2.15), wide = edge + 2.4;
    this.group.position.copy(ARENA);
    this.points = [[-edge - 0.35, 0, 0], [edge + 0.35, 0, 0], [-half, -0.4, SWIM + 0.8], [half, 0.2, -13], [0, 4.6, 0]];
    actors.forEach((a, i) => {
      const x = (i - (n - 1) / 2) * gap, g = new Group(), band = model(swimRing(a.def.color), PORCELAIN);
      g.position.x = x; g.add(model(raft(), PORCELAIN), model(colorRing(a.def.color, 0.98, 0.085), PORCELAIN, [0, DECK + 0.005, 0]));
      band.visible = false; this.group.add(g, band);
      this.spots.push({ x, air: null, raft: g, ring: band, dip: 0, speed: 0, land: 2, away: false, swims: false });
      a.position.set(ARENA.x + x, DECK, ARENA.z);
    });
    const shape = once(`golf${wide}`, () => waveShape(wide));
    for (let i = 0; i < 6; i++) {
      const mesh = new Mesh(shape, waveMaterial(wide)); mesh.material.uniforms.uSeed.value = i * 2.1;
      mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 3 + i * 0.01; this.group.add(mesh); this.waves.push({ mesh, z: -99, k: 0, index: -1 });
    }
    for (const [i, z] of MARKS.entries()) for (const side of [-1, 1]) {
      const o = model(buoy(), PORCELAIN, [side * edge, 0, z], 0, i < 2 ? 1.1 : tall ? 0.72 : 0.95); this.group.add(o); this.buoys.push({ o, x: side * edge, z, rung: -1 });
    }
    this.group.add(model(pearlString(-edge + 0.6, edge - 0.6), PORCELAIN, [0, 0, 0], 0, 1, false));
    // Twee eilandjes met publiek omlijsten de baan zonder hem te raken
    const far: [number, number, number, number][] = [[-wide - 5.5, -17, 3.1, 11], [wide + 6, -20, 3.4, 14]];
    far.forEach(([x, z, r, seed], i) => {
      const o = islet(seed, r, 0.9); o.position.set(x, 0, z);
      o.add(model(once(`golfpalm${i}`, () => palm(4.6 + i, i ? -1.2 : 1.3, 31 + i)), FLORA, [i ? 0.4 : -0.3, 0.7, -0.5])); this.group.add(o);
      crowd.row([x - r * 0.55, 0.78, z + r * 0.36], [x + r * 0.55, 0.78, z + r * 0.36], 4, i ? ['pinguin', 'krab'] : ['krab', 'kokko', 'pinguin']);
    });
    this.group.add(foam([...this.spots.map((p): [number, number, number, number] => [p.x, 0, 1.28, 0.42]), ...this.buoys.map((b): [number, number, number, number] => [b.x, b.z, 0.55, 0.36]), ...far.map(([x, z, r]): [number, number, number, number] => [x, z, r * 1.02, 0.8])]));
    this.wildlife = new Wildlife(wide, 6.5, fx); this.group.add(this.wildlife);
  }

  /** Van iets hogerop zie je de golven over de volle lengte aankomen; op een staand scherm is daar meer ruimte voor. */
  pose() {
    const { camera } = this.s.engine, tall = camera.aspect < 0.9, room = this.s.room();
    if (room === this.framed) return this.cam;
    this.framed = room;
    this.points[3][2] = tall ? -REACH * 0.8 : -12; this.points[4][1] = tall ? 4.2 : 4.5;
    return frame(camera, this.points, tall ? 0.4 : 0.36, { ...room, low: tall ? 0.8 : 0.5 }, this.cam);
  }

  /** Het aantal golven dat iemand droog doorkwam. */
  score(seat: number) { const { game } = this.s, out = game.outAt[seat]; return out === null ? { points: game.passed } : { points: game.waves.findIndex((w) => w.at >= out), out: true, note: 'nat!' }; }
  board() { const { passed } = this.s.game; return { label: `Golf ${passed + 1}` }; }
  tension() { return Math.min(1, this.s.game.passed / 22); }
  finish(winners: readonly number[]) { this.s.shot.winner(winners, { pitch: 0.24 }); }

  /** Hoogte van het water op diepte `z` door alle golven samen. */
  private swell(z: number) { let h = 0; for (const w of this.waves) if (w.k > 0) h = Math.max(h, w.k * Math.exp(-(((z - w.z + 0.75) / 1.25) ** 2))); return h; }

  private roll(w: Wave, index: number, slot: { mesh: Mesh<BufferGeometry, ShaderMaterial>; z: number; k: number; index: number }) {
    const p = (this.clock - w.at + w.lead) / w.lead, z = (p - 1) * REACH;
    // Zodra er een winnaar is, zakken de golven die nog onderweg zijn weg in zee.
    const calm = this.ended && w.at > this.ended ? Math.max(0, 1 - (this.clock - this.ended) * 2.5) : 1;
    const k = ease.out(Math.min(1, Math.max(0, p) / 0.22)) * (1 - ease.inOut(Math.min(1, Math.max(0, (z - FADE[0]) / (FADE[1] - FADE[0]))))) * calm;
    slot.index = index; slot.z = z; slot.k = k; slot.mesh.visible = k > 0.01; slot.mesh.position.z = z; slot.mesh.material.uniforms.uGrow.value = k;
  }

  update(dt: number, time: number) {
    const { game, actors, fx } = this.s;
    if (game.done) { this.ended ||= game.time; this.clock += dt; } else this.clock = game.time;
    for (const w of this.waves) { w.k = 0; w.mesh.visible = false; }
    for (let i = Math.max(0, game.passed - 3), end = Math.min(game.waves.length, game.passed + 4); i < end; i++) {
      const w = game.waves[i];
      if (this.clock > w.at - w.lead && this.clock < w.at + w.lead * FADE[1] / REACH) this.roll(w, i, this.waves[i % this.waves.length]);
    }
    for (const b of this.buoys) {
      const h = this.swell(b.z), slope = this.swell(b.z - 0.4) - this.swell(b.z + 0.4);
      b.o.position.y = h * 0.85 + Math.sin(time * 1.7 + b.x + b.z) * 0.05; b.o.rotation.set(slope * 0.9, 0, Math.sin(time * 1.3 + b.z) * 0.07);
      for (const w of this.waves) if (w.k > 0.5 && b.rung < w.index && w.z > b.z - 0.6) { b.rung = w.index; fx.burst(this.at.set(b.x, 1.5, b.z).add(ARENA), [PAL.gold[2], PAL.pearl], { count: 4, speed: 1.6, up: 1.8, size: 0.4, life: 0.5, gravity: 1, shapes: [SHAPE.glint] }); }
    }
    this.spots.forEach((p, i) => this.stand(p, actors[i], i, dt, time));
    this.wildlife.update(dt, time);
  }

  private stand(p: Spot, a: Actor, i: number, dt: number, time: number) {
    const { game } = this.s, lift = this.swell(0), slope = this.swell(-0.5) - this.swell(0.5);
    // Het vlot veert na bij een landing en wiegt over elke golf.
    p.speed += (-p.dip * 160 - p.speed * 11) * Math.min(dt, 0.033); p.dip += p.speed * Math.min(dt, 0.033);
    p.raft.position.y = p.dip + lift * 0.16 + Math.sin(time * 1.4 + p.x) * 0.03; p.raft.rotation.set(slope * 0.22, 0, Math.sin(time * 1.1 + p.x * 2) * 0.02);
    if (p.away) { if (p.swims) this.swim(p, a, time); return; }
    // Het spel stopt midden in de sprong van de winnaar; die mag hier nog landen.
    p.air = !game.done ? game.hop[i] : p.air !== null && p.air + dt / HOP < 1 ? p.air + dt / HOP : null;
    if (p.air !== null) { a.jump = p.air; p.land = 1; }
    else if (p.land < 2) { if (p.land === 1) { a.bump(5); p.speed -= 1.5; } p.land = Math.min(2, p.land + dt / 0.34); a.jump = p.land < 2 ? p.land : null; }
    a.position.set(ARENA.x + p.x, DECK + Math.max(p.raft.position.y, p.air === null ? 0 : 4 * p.air * (1 - p.air) * HOP_HEIGHT), ARENA.z);
  }

  private swim(p: Spot, a: Actor, time: number) {
    const y = this.swell(SWIM) * 0.75 + Math.sin(time * 1.9 + p.x) * 0.06, tilt = (this.swell(SWIM - 0.4) - this.swell(SWIM + 0.4)) * 0.5;
    a.position.set(ARENA.x + p.x, y - 0.74, ARENA.z + SWIM + 0.3); a.rotation.set(tilt - 0.34, 0, Math.sin(time * 1.5 + p.x) * 0.07);
    p.ring.position.set(p.x, y + 0.06, SWIM); p.ring.rotation.set(tilt + Math.sin(time * 1.6) * 0.05, time * 0.12, a.rotation.z);
  }

  /** Omver: een salto over de rand, een plons, en dan met een zwemband weer boven water. */
  private async tumble(seat: number) {
    const { tl, fx, actors } = this.s, p = this.spots[seat], a = actors[seat], y0 = a.position.y + 1.1, mid = new Vector3();
    p.away = true; a.jump = null; a.mood = 'slip';
    splash(fx, this.at.copy(a.position).setY(0.4), 0.8);
    await tl.tween(0.55, (t) => {
      const turn = t * TAU;
      mid.set(ARENA.x + p.x, y0 + 4 * t * (1 - t) * 1.5 - t * 1.7, ARENA.z + SWIM * t);
      a.rotation.x = turn; a.position.set(mid.x, mid.y - Math.cos(turn) * 1.1, mid.z - Math.sin(turn) * 1.1);
    }, ease.linear);
    splash(fx, this.at.set(ARENA.x + p.x, 0, ARENA.z + SWIM), 1.15);
    p.swims = true; p.ring.visible = true;
    await tl.tween(0.5, (t) => p.ring.scale.setScalar(Math.max(0.01, t)), ease.back);
    await tl.wait(0.7);
    if (a.mood === 'slip') a.mood = 'sad';
  }

  cue({ kind, seat }: MiniCue) {
    const { actors, crowd, fx } = this.s, a = actors[seat];
    if (kind === 'jump') { a.bump(-3); this.spots[seat].speed -= 0.8; }
    if (kind === 'out') { crowd.react('gasp', a.position); void this.tumble(seat); }
    if (kind === 'clear') fx.burst(this.at.set(a.position.x, 1.1, a.position.z), [PAL.lagoon[2], PAL.pearl, PAL.gold[2]], { count: 8, speed: 2.6, up: 3, size: 0.3, life: 0.55, gravity: 7, spread: 0.6, shapes: [SHAPE.pearl, SHAPE.glint, SHAPE.bubble] });
  }

  dispose() { release(this.group); this.waves.forEach((w) => w.mesh.material.dispose()); }
}
