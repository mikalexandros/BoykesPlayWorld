import { Color, Euler, Matrix4, NeutralToneMapping, Quaternion, Scene, Vector3 } from 'three';
import { makeRandom } from '../../core/rng';
import { Particles, SHAPE } from '../../scenes/Particles';
import { disposeTree, Shake } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { City } from './city';
import { Cranes, MAST } from './crane';
import { Crew } from './crew';
import { Flyers } from './flyers';
import { Framing, type Box } from './framing';
import { Confetti, Rings, Tumble } from './fx';
import { CALM, RUSH, Site } from './music';
import { BASE, bend, LEVEL, PERFECT, topX, WARN_LEFT, below, type Storey, type Tower } from './rules';
import { FLAG, type BlockDropSim } from './sim';
import { Board, Plates, Shouts, WARNING, WORD } from './signs';
import { Sky } from './sky';
import { DEPTH, liveryOf, SHOP, Storeys, type Livery } from './storeys';
import { Flag } from './flag';
import './style.css';

/** Beeldgegevens per toren die de simulatie niet kent. */
interface Look { x: number; lit: number[]; squash: number; squashV: number; board: Board; color: Color; count: number }
const NAVY = new Color('#27325c'), HOT = new Color('#ff7a2b'), RED = new Color('#ee3d2f'), GOLD = new Color('#ffd65a');
const DUST = ['#fff0da', '#e8d3b4', '#d9b894'], SPARK = ['#ffd65a', '#fff3c8', '#ffb347'], FEST = ['#ffd65a', '#ff8536', '#ff7d8c', '#7fd4ff', '#fffaf2', '#8fcb70'].map((c) => new Color(c));

/** Beeld van Block Drop: een kleine stad boven de wolken die met de torens mee de nacht in groeit. */
export class BlockDropView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.04;
  private sky: Sky; private city: City; private storeys: Storeys; private cranes: Cranes; private crew: Crew; private flyers: Flyers; private flag: Flag | null = null;
  private plates = new Plates(170); private shouts = new Shouts(); private rings = new Rings(); private tumble = new Tumble(); private confetti = new Confetti(); private dust = new Particles();
  private shake: Shake; private camera: Framing; private site: Site; private looks: Look[]; private styles: Livery[]; private tints: Color[];
  private queue: number; private day = 0; private winners: number[] | null = null; private party = 0; private quiet = true;
  private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private p = new Vector3(); private s = new Vector3();

  constructor(private ctx: ViewContext<BlockDropSim>) {
    const { sim, cast, setup, synth, quality, still, camera } = ctx, { towers } = sim.state, random = makeRandom(setup.seed);
    this.shake = new Shake(still); this.camera = new Framing(camera, this.shake, () => ['.mg-team', '.mg-mid', '.mg-pads.touch .mg-pad:not(.at-solo) .mg-key'].map((q) => [...ctx.layer.parentElement?.querySelectorAll(q) ?? []])); this.site = new Site(synth);
    this.styles = cast.map((c) => liveryOf(c.def.id, c.color)); this.tints = cast.map((c) => new Color(c.color));
    // Elke toren krijgt een baan die breed genoeg is voor de zwaai en voor wachtende bouwers; op een staand scherm staan die dichter op elkaar.
    const tall = innerWidth / innerHeight < 1.15, side = tall ? 3.3 : 3.75; this.queue = tall ? 1.6 : 2.05;
    const wide = towers.map((t) => ({ left: setup.mode === 'coop' ? 6.6 : side, right: side + (t.builders.length - 1) * this.queue })), total = wide.reduce((n, w) => n + w.left + w.right, 0);
    let at = -total / 2;
    const lanes = wide.map((w) => { const x = at + w.left; at = x + w.right; return x; });
    this.looks = towers.map((t, i) => { const c = cast[t.builders[0]]; return { x: lanes[i], lit: [], squash: 0, squashV: 0, board: new Board(t.builders.length > 1), color: new Color(t.builders.length > 1 ? c.teamColor : c.color), count: 0 }; });
    this.sky = new Sky(quality, random, total); const { u } = this.sky;
    this.city = new City(u, this.looks.map((l) => ({ x: l.x, color: `#${l.color.getHexString()}` })), random, total);
    this.storeys = new Storeys(u); this.cranes = new Cranes(u, lanes); this.crew = new Crew(u, cast, lanes, this.queue); this.flyers = new Flyers(u, total);
    this.scene.add(this.sky, this.city, this.storeys, this.cranes, this.crew, this.flyers, this.plates, this.rings, this.confetti, this.dust, ...this.shouts.sprites, ...this.looks.map((l) => l.board));
    if (setup.mode === 'coop') { this.flag = new Flag(FLAG * LEVEL); this.flag.position.x = lanes[0]; this.scene.add(this.flag); }
    this.tumble.onHit = (p, ground) => {
      this.dust.burst(p, ground ? DUST : ['#ffffff', '#fff0e6'], { count: 12, speed: 3.4, up: 2, size: 1.1, life: 0.7, gravity: 1.2, drag: 2.6, grow: 0.8, alpha: 0.75, spread: 0.7, shapes: [SHAPE.puff] });
      if (ground) { this.shake.hit(0.12); this.site.crash(0.5); }
    };
    synth.play(CALM); synth.duck(0.55);
  }

  private get towers() { return this.ctx.sim.state.towers; }
  private top(i: number) { return this.towers[i].storeys.length * LEVEL; }
  /** Geluid van je eigen toren klinkt harder dan dat van bots. */
  private vol(seat?: number) { return seat !== undefined && this.ctx.cast[seat].human ? 1 : this.ctx.cast.some((c) => c.human) ? 0.3 : 0.6; }

  handle(e: SimEvent) {
    const { synth, cast } = this.ctx, seat = e.seat ?? 0, i = e.tower as number, look = this.looks[i], tower = this.towers[i], vol = this.vol(e.seat);
    switch (e.type) {
      case 'hoist': this.site.hoist(vol); break;
      case 'drop': this.site.release(vol); this.crew.react(seat, 'idle', 0); break;
      case 'tick': if (cast[seat].human) this.site.beep(e.n as number); break;
      case 'turn': if (cast[seat].human) this.site.turn(); break;
      case 'land': this.landed(e, look, tower, vol); break;
      case 'miss': {
        const dir = e.dir as number, level = e.level as number, x = look.x + topX(tower) + (e.off as number), y = level * LEVEL, w = e.w as number, seed = tower.used;
        this.tumble.add(look.x, x, y, { w, kind: e.kind as number }, this.styles[seat], 0, seed, new Vector3(look.x + topX(tower) + dir * below(tower.storeys, level).w / 2, y, 0), dir, 0.75, 0.42);
        this.shouts.show(WORD.miss, this.p.set(look.x, y + 1.4, 2)); this.site.land(vol, true); this.site.slip(vol); this.crew.react(seat, 'slip', 0.9); this.crew.dodge(tower); look.squashV -= 1.2; break;
      }
      case 'topple': this.topple(e, look, tower, vol); break;
      case 'last': synth.play(RUSH); this.site.rush(); this.ctx.say('Nog 10 seconden!', '', 900); break;
      case 'flag': this.shouts.show(WORD.flag, this.p.set(look.x, this.top(i) + 1.8, 2)); this.rings.show(this.p.set(look.x, this.top(i) - LEVEL / 2, 1.3), 4, LEVEL, '#fffaf2', 1.1); this.confetti.burst(this.p.set(look.x, this.top(i) + 0.5, 1), FEST, 90); synth.fx('fanfare'); break;
    }
  }

  private landed(e: SimEvent, look: Look, tower: Tower, vol: number) {
    const seat = e.seat!, level = e.level as number, streak = e.streak as number, off = Math.abs(e.off as number), s = tower.storeys[level - 1], y = (level - 1) * LEVEL, x = look.x + topX(tower), w = s?.w ?? BASE, crooked = off > BASE * 0.17;
    look.squashV -= e.perfect ? 1.5 : 2.4; this.site.land(vol, crooked); this.shake.hit(this.ctx.cast[seat].human ? 0.05 : 0.02);
    if (e.perfect) {
      this.rings.show(this.p.set(x, y + LEVEL / 2, DEPTH / 2 + 0.15), w + 0.1, LEVEL + 0.1, streak > 2 ? '#ffd65a' : '#ffe9b0', 0.75);
      this.dust.burst(this.p.set(x, y + 0.3, DEPTH / 2), SPARK, { count: 9 + Math.min(8, streak * 2), speed: 3.6, up: 3, size: 0.42, life: 0.7, gravity: 4, spread: w / 2, shapes: [SHAPE.glint, SHAPE.star] });
      this.shouts.show(Math.min(7, streak - 1) + WORD.perfect, this.p.set(look.x, y + LEVEL + 0.9, 2)); this.site.perfect(vol, streak); this.crew.react(seat, streak > 1 ? 'cheer' : 'idle', streak > 1 ? 0.8 : 0, streak > 1 ? 0 : 0.55);
      return;
    }
    for (const side of [-1, 1]) this.dust.burst(this.p.set(x + side * w / 2, y + 0.1, DEPTH / 2), DUST, { count: crooked ? 6 : 3, speed: 1.9, up: 0.9, size: crooked ? 0.85 : 0.55, life: 0.55, gravity: 0.4, drag: 3, grow: 0.5, alpha: 0.7, spread: 0.3, shapes: [SHAPE.puff] });
    if (crooked) { this.site.creak(vol); this.crew.react(seat, 'slip', 0.45); if (tower.margin > 0) this.shouts.show(WORD.crooked, this.p.set(look.x, y + LEVEL + 0.9, 2)); }
  }

  private topple(e: SimEvent, look: Look, tower: Tower, vol: number) {
    const lost = e.lost as Storey[], from = e.from as number, dir = e.dir as number, base = below(tower.storeys, from), pivot = new Vector3(look.x + (dir > 0 ? Math.min(base.x + base.w / 2, lost[0].x + lost[0].w / 2) : Math.max(base.x - base.w / 2, lost[0].x - lost[0].w / 2)), from * LEVEL, 0);
    lost.forEach((s, k) => this.tumble.add(look.x, look.x + s.x, (from + k) * LEVEL, s, this.styles[s.by], look.lit[from + k] ?? 0, from + k, pivot, dir, 0.4 + k * 0.025, 0.62));
    look.lit.length = Math.min(look.lit.length, from);
    this.shouts.show(WORD.topple, this.p.set(look.x, from * LEVEL + 2.4, 2)); this.site.topple(vol, lost.length); this.shake.hit(0.1 + lost.length * 0.025); this.crew.dodge(tower);
    for (const b of tower.builders) this.crew.react(b, b === e.seat ? 'sad' : 'slip', 1.6);
  }

  /** Vlak dat in beeld moet: van iets onder de laagste top tot boven de hoogste kraan. */
  private playBox(): Box {
    const tops = this.cranes.rigs.map((r) => r.lift), first = this.looks[0], last = this.looks[this.looks.length - 1], extra = (this.towers[this.towers.length - 1].builders.length - 1) * this.queue;
    return { x0: first.x - (this.flag ? 6.9 : 3.6), x1: last.x + 4.3 + extra, y0: Math.min(...tops) - LEVEL * (tops.length < 3 ? 4 : 2.6), y1: Math.max(...tops, 0) + 5.9 + 2 * Math.max(...this.looks.map((l) => l.board.half)) };
  }
  /** Naamborden groeien mee als de camera ver weg staat, zodat ze ook op een telefoon leesbaar blijven. */
  private boards() { return Math.min(1.7, Math.max(1, 30 * this.camera.height / innerHeight / 0.95)); }
  private shot(dt: number, time: number, phase: StagePhase, t: number) {
    const box = this.playBox(), { still } = this.ctx, drift = still ? 0 : 1;
    if (phase === 'intro') { this.camera.follow({ ...box, y0: -3.4, y1: 8.6 }, dt, 0, { yaw: (-0.34 + Math.min(1, t / 14) * 0.5) * drift, pitch: 0.1, rate: 1.2 }); return; }
    // Bij samenwerken zakt de straat op een staand scherm iets, zodat ook de vlag meteen te zien is.
    if (phase !== 'outro') { this.camera.follow(box, dt, 1, { rate: phase === 'countdown' ? 3 : 2.2, floor: this.flag ? -Math.max(4.6, this.camera.height * 0.13) : undefined }); return; }
    // Eerst alle torens in één beeld van straat tot dak, dan naar de winnaar.
    const won = this.towers.flatMap((w, i) => (w.builders.some((b) => this.winners?.includes(b)) ? [i] : []));
    if (t < 1.5 || won.length !== 1) { this.camera.follow({ ...box, y0: -2.6 }, dt, 0.3, { rate: 2.4, floor: -3.6, yaw: 0.05 * drift }); return; }
    const x = this.looks[won[0]].x + 0.4, y = this.cranes.rigs[won[0]].lift;
    this.camera.follow({ x0: x - 5.2, x1: x + 5.2, y0: y - 4.6, y1: y + 5.4 }, dt, 0, { rate: 1.5, yaw: Math.sin(time * 0.25) * 0.16 * drift, pitch: 0.07 });
  }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, cast, camera } = this.ctx, playing = phase === 'play';
    if (phase !== 'intro' && this.quiet) { this.quiet = false; this.ctx.synth.duck(1); }
    this.shot(dt, time, phase, t);
    const peak = Math.max(...this.cranes.rigs.map((r) => r.lift)) / LEVEL, goal = Math.min(2, peak < 8 ? Math.max(0, peak - 1) / 7 : 1 + (peak - 8) / 7.5);
    this.day += (goal - this.day) * (1 - Math.exp(-dt * 0.9));
    this.sky.update(dt, time, this.day, camera.aspect, this.camera.at.x, this.camera.at.y, this.camera.width, this.camera.height, this.camera.yaw);
    this.city.update(dt, this.camera.bottom < 1.6); this.flyers.update(dt, time); this.flag?.update(time, this.day);

    this.storeys.begin(); this.cranes.begin(); this.plates.begin();
    this.towers.forEach((tower, i) => this.drawTower(tower, i, dt, time, playing));
    this.tumble.update(dt, this.storeys, this.camera.bottom);
    this.storeys.end(); this.cranes.end(); this.plates.end();
    this.crew.update(dt, time, this.towers, this.cranes.rigs.map((r) => r.lift), (n) => topX(this.towers[n]), playing);

    if (this.winners?.length && (this.party -= dt) < 0) {
      this.party = 0.55 + Math.random() * 0.4;
      const own = this.winners[Math.floor(Math.random() * this.winners.length)], n = sim.towerOf(own);
      this.confetti.burst(this.p.set(this.looks[n].x + (Math.random() - 0.5) * 5, this.top(n) + 1, 0.5), [...FEST, new Color(cast[own].color)], 30, 0.85);
      this.p.set(this.looks[n].x + (Math.random() - 0.5) * 11, this.top(n) + 3 + Math.random() * 4, -3);
      this.dust.burst(this.p, [FEST[Math.floor(Math.random() * FEST.length)].getHex(), '#fffaf2'], { count: 22, speed: 5.5, up: 4.5, size: 0.55, life: 1.1, gravity: 3.5, drag: 1.6, shapes: [SHAPE.glint, SHAPE.star] });
    }
    this.rings.update(dt); this.confetti.update(dt); this.shouts.update(dt, Math.min(Math.max(0.9, this.camera.height * 0.048), this.camera.width * 0.05)); this.dust.update(dt, camera);
  }

  private drawTower(t: Tower, i: number, dt: number, time: number, playing: boolean) {
    const { sim, cast } = this.ctx, look = this.looks[i], c = t.crane, seat = sim.builder(t), rig = this.cranes.rigs[i], won = !!this.winners?.some((w) => t.builders.includes(w));
    const h = Math.min(dt, 0.033); look.squashV += (-look.squash * 420 - look.squashV * 17) * h; look.squash += look.squashV * h;
    // Winkel op de begane grond, dan alle verdiepingen; elke verdieping leunt een beetje mee met het wiegen.
    this.storeys.put(this.m.makeTranslation(look.x, -LEVEL, 0), BASE * 1.22, SHOP, this.styles[t.builders[0]], 1, 3 + i);
    let y = 0; const n = t.storeys.length;
    for (let k = 0; k < n; k++) {
      const s = t.storeys[k], squash = 1 + look.squash * Math.exp(-(n - 1 - k) * 0.55), dx = bend(t, k), lean = Math.atan2(bend(t, k + 1) - dx, LEVEL);
      look.lit[k] = (look.lit[k] ?? 0) + ((s.perfect || won ? 1 : 0) - (look.lit[k] ?? 0)) * (1 - Math.exp(-dt * (won ? 2.5 : 9)));
      this.m.compose(this.p.set(look.x + s.x + dx, y, 0), this.q.setFromEuler(this.e.set(0, 0, -lean)), this.s.set(1 - (squash - 1) * 0.5, squash, 1));
      if (y > this.camera.bottom - 2.5) this.storeys.put(this.m, s.w, s.kind, this.styles[s.by], look.lit[k], k + 1);
      y += LEVEL * squash;
    }
    const held = c.stage === 'hoist' || c.stage === 'swing', color = this.tints[seat], topAt = topX(t);
    let block: { x: number; y: number; tilt: number; size: number } | null = null, drop = null;
    if (held || c.stage === 'fall') {
      const k = c.stage === 'hoist' ? Math.min(1, c.t / 0.3) : 1, grow = k < 1 ? k * (2.2 - 1.2 * k) : 1, tilt = held ? (rig.x - c.x) * 0.07 : 0, lift = held ? (1 - k) * 0.8 : 0;
      this.m.compose(this.p.set(look.x + c.x, c.y + lift + (1 - grow) * LEVEL, 0), this.q.setFromEuler(this.e.set(0, 0, tilt)), this.s.set(grow, c.stage === 'fall' ? 1.05 : grow, grow));
      this.storeys.put(this.m, c.w, c.kind, this.styles[seat], 0, n + 1);
      if (held) block = { x: c.x, y: c.y + lift, tilt, size: grow };
      if (c.stage === 'swing') drop = { y: n * LEVEL, gold: Math.abs(c.x - topAt) < PERFECT * 1.5, color: Math.abs(c.x - topAt) < PERFECT * 1.5 ? GOLD : color };
    }
    this.cranes.put(i, t, look.color, dt, block, drop, this.camera.bottom);

    look.board.scale.setScalar(this.boards()); look.board.position.set(look.x + MAST.x + 2.75, this.cranes.jib(i) + 0.55 + look.board.half, MAST.z + 0.34);
    look.board.set(n, cast[seat].def.name, cast[seat].color, sim.state.won || sim.state.left === 0);
    const z = MAST.z + 0.32, x = look.x + MAST.x;
    for (let k = Math.max(0, Math.floor(this.camera.bottom / LEVEL)); k < Math.min(n, 40); k++) { const now = k === n - 1; this.plates.put(x, (k + 0.5) * LEVEL, z + (now ? 0.05 : 0), now ? 0.98 : 0.68, k + 1, now ? HOT : NAVY); }
    if (c.stage === 'swing' && c.left < WARN_LEFT && playing) this.plates.put(look.x + c.x, c.y + LEVEL / 2, DEPTH / 2 + 0.55, 1.35 + 0.14 * Math.abs(Math.sin(time * 9)), Math.ceil(c.left), c.left < 1 ? RED : HOT, 1, c.left / WARN_LEFT);
    if (n > 2 && t.margin < 0.32 && !this.winners) { const s = t.storeys[t.weak]; this.plates.put(look.x + s.x + bend(t, t.weak) + t.side * (s.w / 2 + 0.1), (t.weak + 0.5) * LEVEL, DEPTH / 2 + 0.5, 0.95 + 0.12 * Math.sin(time * 10), WARNING, RED, 0.75 + 0.25 * Math.sin(time * 10), 1); }
  }

  finish(winners: number[]) {
    this.winners = winners; this.crew.celebrate(winners); this.towers.forEach((t, i) => { if (t.builders.some((b) => winners.includes(b))) this.cranes.rigs[i].raise = 2.6; }); this.party = 0; this.ctx.synth.duck(0.4);
  }
  dispose() { disposeTree(this.scene); }
}
