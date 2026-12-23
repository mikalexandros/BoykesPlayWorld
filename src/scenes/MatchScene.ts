import { Box3, Color, Euler, Group, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector3, type Fog } from 'three';
import { Actor } from '../characters/Actor';
import { characterById } from '../characters/roster';
import { bud, paint, sweep, TAU } from './shapes';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
import { clamp, lerp } from '../core/noise';
import { reducedMotion, settings } from '../core/settings';
import { ease, Timeline } from '../core/tween';
import { chooseRoute } from '../game/ai';
import { distancesToFinish, type Region } from '../game/board';
import { DEFAULT_RULES, Match, type GameEvent } from '../game/match';
import type { MiniResult, MinigameSetup } from '../game/minigame-rules';
import { MinigameRun } from '../minigames/run';
import { Hud, type RouteOption } from '../ui/hud';
import type { Portraits } from '../ui/screens';
import { merge, part } from '../world/geo';
import { gloss, MAT, shared } from '../world/materials';
import { PAL } from '../world/palette';
import type { World } from '../world/World';
import { Dice } from './Dice';
import { MinigameTiles } from './MinigameTiles';
import { Particles, SHAPE, SoftSprites } from './Particles';

/** Events waarna de regels op een antwoord wachten. */
type Question = Extract<GameEvent, { type: 'choice' | 'minigame' }>;
type Bonus = Extract<GameEvent, { type: 'bonus' }>;

const ROUTE_COLORS = ['#ffb070', '#4cc9c0'];
/** Kleur van de landingsrimpel per streek. */
const RIPPLE: Record<Region, number> = { strand: PAL.apricot[2], jungle: PAL.moss[2], kloof: PAL.coral[2], grot: PAL.lagoon[2], eilanden: PAL.sky[2], top: PAL.orchid[2] };
const FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), UP = new Vector3(0, 1, 0), TURNED = new Quaternion();
/** Zeeglas voor de routewijzers: voller van kleur dan de juwelen in de wereld. */
const SEAGLASS = gloss(0.12, 0, { rim: 0.25, glow: 0.3 });
/** Plekken in `auras`: de actieve speler en de twee routes. */
const ACTIVE = 0, ROUTE = 1;

/** Routewijzer: een glazen druppel met de punt omlaag, gevat in gouden bloemblaadjes. */
function pointer(deep: number, full: number) {
  const drop = new SphereGeometry(1, 36, 28), pos = drop.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), k = y < 0 ? 0.52 * (1 - (-y) ** 1.7 * 0.36) : 0.52; pos.setXYZ(i, pos.getX(i) * k, y < 0 ? y * 0.92 : y * 0.5, pos.getZ(i) * k); }
  const g = [PAL.gold[0], 0xffb62e, PAL.gold[1]], petals = Array.from({ length: 6 }, (_, i) => {
    const a = i / 6 * TAU, c = Math.cos(a), s = Math.sin(a), at = (r: number, y: number): [number, number, number] => [c * r, y, s * r];
    return sweep([at(0.05, 0.56), at(0.3, 0.53), at(0.51, 0.3), at(0.6, 0.06)], bud(0.155, 0.5, 0.8), { colors: [g[2], g[1], g[1]], h: 0.24, up: [c, 0.9, s], seg: 10, rad: 8 });
  });
  return [paint(part(drop, deep, full), (p, c) => c.lerp(new Color(deep), Math.max(0, 0.1 - p.y) * 0.8)), merge([...petals, part(new TorusGeometry(0.1, 0.035, 8, 20), g[1], g[2], { p: [0, 0.63, 0], r: [Math.PI / 2, 0, 0] }), part(new SphereGeometry(0.105, 16, 12), g[1], g[2], { p: [0, 0.7, 0] }),
    part(new SphereGeometry(0.06, 14, 10), g[1], g[2], { p: [0, -1.02, 0] })])];
}

let pointers: ReturnType<typeof pointer>[] | undefined;
/** Eén keer modelleren, daarna hergebruiken in elke wedstrijd. */
const routePointers = () => (pointers ??= [pointer(0xf0622a, 0xffa050), pointer(0x0c8488, 0x46d6c4)]);

/** Speelt een wedstrijd af: stuurt commando's naar `Match` en zet de events om in beeld en geluid. */
export class MatchScene {
  readonly hud: Hud;
  private tl = new Timeline();
  private match: Match;
  private dist: number[];
  private actors: Actor[];
  private group = new Group();
  private dice = new Dice();
  private fx = new Particles();
  private arrows: Group[]; private auras = new SoftSprites(3); private ground = 0; private glow = 0;
  private overview = false; private pan = new Vector3(-6, 0, -14); private drag: { x: number; y: number } | null = null;
  private counting: number | null = null;
  private alive = true;
  private choosing = false;
  private intro = true;
  private ended = false;
  private tmp = new Vector3();
  private spots: MinigameTiles; private mini: MinigameRun | null = null;
  /** Camera dichterbij (< 1) of verder weg (> 1), hoeveel lager iemand in beeld staat, en het midden van een groep die samen beweegt. */
  private zoom = 1; private drop = 0; private crowd: Vector3 | null = null;
  /** Stand van vlak voor de minigame. De regels zijn al klaar als de stappen in beeld komen; zo loopt de stand per stap mee. */
  private before: number[] = [];
  private readonly offs: (() => void)[] = [];

  constructor(private engine: Engine, private world: World, private portraits: Portraits, private exit: (again: boolean) => void, seed = (Math.random() * 2 ** 31) | 0) {
    const { board } = world.map;
    this.match = new Match(board, 4, seed, { ...DEFAULT_RULES, tileEffects: settings.tileEffects, minigames: settings.minigames });
    this.dist = distancesToFinish(board);
    this.actors = settings.characters.map((id) => new Actor(characterById(id)));
    this.arrows = routePointers().map(([glass, gold]) => { const g = new Group(); g.add(new Mesh(glass, SEAGLASS), new Mesh(gold, MAT.gold)); g.children.forEach((m) => { m.castShadow = true; }); g.visible = false; return g; });
    ROUTE_COLORS.forEach((c, i) => this.auras.tint(ROUTE + i, c));
    this.dice.onSettle = () => this.fx.reveal(this.tmp.copy(this.dice.position).sub(this.engine.camera.position).setLength(1.7).add(this.dice.position));
    this.actors.forEach((a, i) => { a.position.copy(this.slot(i)); a.rotation.y = 1.2; });
    this.spots = new MinigameTiles(this.match.state.minigames, board.tiles, world.map.positions, reducedMotion());
    this.group.add(...this.actors, this.dice, this.auras, this.fx, this.spots, ...this.arrows);
    world.scene.add(this.group);
    this.hud = new Hud(this.actors.map((a, i) => ({ def: a.def, human: settings.humans[i] })), portraits, { map: () => this.toggleMap(), leave: () => this.exit(false) });
    this.refresh();
    const canvas = engine.renderer.domElement;
    const on = <K extends keyof HTMLElementEventMap>(k: K, fn: (e: HTMLElementEventMap[K]) => void) => { canvas.addEventListener(k, fn); this.offs.push(() => canvas.removeEventListener(k, fn)); };
    on('pointerdown', (e) => { this.drag = { x: e.clientX, y: e.clientY }; });
    on('pointerup', () => { this.drag = null; }); on('pointercancel', () => { this.drag = null; });
    on('pointermove', (e) => {
      if (!this.drag || !this.overview) return;
      const k = 0.17 * this.engine.fit;
      this.pan.x = clamp(this.pan.x - (e.clientX - this.drag.x) * k, -65, 60); this.pan.z = clamp(this.pan.z - (e.clientY - this.drag.y) * k * 1.2, -75, 55);
      this.drag = { x: e.clientX, y: e.clientY };
    });
  }

  /** Speler die in beeld is; de spelregels kunnen al een beurt verder zijn. */
  private active = 0;
  private left(id: number) { return this.dist[this.match.state.players[id].tile]; }
  private refresh(active = this.active) { this.hud.setPlayers(active, this.actors.map((_, i) => this.left(i))); }

  /** Plek op een vakje: alleen in het midden, samen in een kring met wie aan de beurt is vooraan. */
  private slot(player: number, tile = this.match.state.players[player].tile): Vector3 {
    const here = this.match.state.players.filter((p) => p.tile === tile || p.id === player).map((p) => p.id), n = here.length, p = this.world.tilePos(tile);
    if (n === 1) return p;
    const front = Math.max(0, here.indexOf(this.match.state.current)), a = (here.indexOf(player) - front) / n * TAU + Math.PI / 2 + (n === 2 ? 0.5 : 0), r = tile === 0 ? 1.25 : 0.86;
    return p.add(new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }

  private pose = (): Pose => {
    const f = this.engine.fit;
    if (this.overview) return { pos: new Vector3(this.pan.x, 158 * f, this.pan.z + 92 * f), look: this.pan.clone() };
    const a = this.crowd ?? this.actors[this.active].position, ahead = this.world.map.board.tiles[this.match.state.players[this.active].tile].next[0];
    const lead = ahead === undefined || this.crowd ? new Vector3() : this.world.tilePos(ahead).sub(a).setY(0).clampLength(0, 1.8);
    // Bij een routekeuze zoomt de camera uit en schuift het personage omhoog, vrij van de keuzekaarten.
    const c = this.choosing ? 1 : 0, look = a.clone().add(lead.multiplyScalar(1 - c)).add(new Vector3(0, 0.9, -1.2 + c * 4 - this.drop));
    return { pos: look.clone().add(new Vector3(0, (11.5 + c * 4.5) * f * this.zoom, (16.5 + c * 3) * f * this.zoom)), look };
  };

  private toggleMap() {
    if (this.intro || this.ended) return;
    this.overview = !this.overview;
    if (this.overview) this.pan.set(this.actors[this.active].position.x * (this.engine.camera.aspect < 1.15 ? 0.75 : 0.35), 0, clamp(this.actors[this.active].position.z, -40, 20) * 0.3 - 8);
    this.world.setOverview(this.overview);
    this.hud.setMap(this.overview);
    this.engine.follow(this.pose, this.overview ? 3.5 : 3);
  }
  back() { if (this.overview) this.toggleMap(); }

  async run() {
    const { engine, tl } = this, end = this.world.tilePos(this.world.map.board.finish), at = (x: number, y: number, z: number, lx: number, ly: number, lz: number) => () => ({ pos: new Vector3(x, y, z), look: new Vector3(lx, ly, lz) });
    this.actors.forEach((a) => { a.mood = 'cheer'; });
    this.hud.waitSkip(() => { tl.speed = 14; });
    this.hud.say('Wie bereikt als eerste de gouden kokosnoot?', '#ffc94d', 3400);
    if (!reducedMotion()) {
      await engine.fly(3, at(end.x + 4, end.y + 9, end.z + 24, end.x, end.y + 4, end.z - 4), 12, tl);
      await tl.wait(1);
      await engine.fly(2.6, at(-28, 22, 14, -30, 0, -14), 6, tl);
    }
    await engine.fly(2.2, this.pose, 8, tl);
    this.hud.clear();
    this.intro = false;
    engine.follow(this.pose, 3);
    this.actors.forEach((a) => { a.mood = 'idle'; });
    while (this.alive && this.match.state.phase !== 'over') await this.turn();
  }

  private async turn() {
    const { tl } = this, me = this.active = this.match.state.current, actor = this.actors[me], human = settings.humans[me];
    this.refresh();
    actor.mood = 'ready'; this.ground = actor.position.y; this.auras.tint(ACTIVE, `#${new Color(actor.def.color).lerp(new Color(PAL.pearl), 0.22).getHexString()}`);
    this.hud.say(human ? `${actor.def.name} is aan de beurt` : `${actor.def.name} gaat gooien`, actor.def.color);
    audio.play('turn');
    await tl.wait(human ? 0.35 : 0.7);
    await this.dice.appear(tl, actor.position.clone().add(new Vector3(0.25, 4.3, 0.55)));
    if (human) await this.hud.waitRoll(actor.def.name); else await tl.wait(0.65);
    if (!this.alive) return;
    let events = this.match.dispatch({ type: 'roll', player: me });
    for (;;) {
      const ask = await this.play(events);
      if (!ask || !this.alive) break;
      if (ask.type === 'choice') events = this.match.dispatch({ type: 'choose', player: me, to: await this.pickRoute(me, ask) });
      else {
        const result = await this.playMinigame(ask.setup);
        if (!result || !this.alive) return;
        events = this.match.dispatch({ type: 'minigame', player: me, result });
      }
    }
  }

  /** Speelt events op volgorde af. Geeft het laatste event terug als de regels op een routekeuze of minigame wachten. */
  private async play(events: GameEvent[]): Promise<Question | null> {
    const { tl } = this;
    for (const e of events) {
      if (!this.alive) return null;
      const actor = this.actors[e.player];
      switch (e.type) {
        case 'rolled': {
          actor.mood = 'idle';
          // De dobbelsteen wordt geraakt op het hoogste punt van de sprong.
          const leap = actor.leap(tl, { height: 1.2, crouch: 0.2, air: 0.52 });
          await tl.wait(0.46);
          audio.play('hit'); this.fx.hit(this.dice.position);
          const reveal = this.dice.reveal(tl, e.value);
          await leap; this.land(actor.position);
          await reveal;
          this.counting = e.value;
          break;
        }
        case 'step':
          // Rennen over het pad, en met een sprong op het laatste vakje landen.
          if (e.left) await this.runTo(e.player, e.to); else await this.hop(e.player, e.to, 0.5, 1.5);
          this.counting = e.left || null; audio.play('hop', e.left); break;
        case 'choice': return e;
        case 'minigame': {
          // De speler springt tegen de munt boven zijn hoofd. Die barst open, en dan begint de loting.
          this.counting = null; if (!reducedMotion()) this.zoom = 0.78;
          const leap = actor.leap(tl, { height: 1.25, crouch: 0.26, air: 0.52, yaw: 0 });
          await this.spots.strike(tl, this.match.state.players[e.player].tile, 0.5, this.fx);
          audio.play('hit'); audio.play('boost');
          await leap; this.land(actor.position);
          e.setup.players.forEach((p) => { this.actors[p].mood = 'cheer'; });
          await tl.wait(0.35);
          return e;
        }
        case 'placed': await this.awards(events.filter((o): o is Bonus => o.type === 'bonus'), e.outcome.success !== null); break;
        case 'bonus': break; // al gespeeld bij 'placed'
        case 'effect': {
          this.counting = null;
          const good = e.amount > 0;
          this.hud.say(good ? `Meegevoerd: ${e.path.length} vooruit` : `Uitgegleden: ${e.path.length} terug`, good ? '#4cc9c0' : '#ff8fb3');
          audio.play(good ? 'boost' : 'slip');
          actor.mood = good ? 'cheer' : 'slip';
          if (good) this.fx.swirl(actor.position); else this.fx.bubbles(actor.position);
          await tl.wait(0.55);
          if (good) actor.mood = 'idle';
          for (const to of e.path) await (good ? this.hop(e.player, to, 0.36, 1.1, 0.05, true) : this.slide(e.player, to));
          actor.mood = good ? 'cheer' : 'sad';
          await tl.wait(good ? 0.6 : 0.9);
          actor.mood = 'idle';
          break;
        }
        case 'turn': {
          // De beurt is al door; toon eerst het eindresultaat van de vorige speler.
          this.counting = null;
          this.refresh();
          await Promise.all([this.settle(), tl.wait(0.5)]);
          break;
        }
        case 'won': await this.celebrate(e.player); break;
      }
    }
    return null;
  }

  /** De wereld maakt plaats voor de minigame; de uitslag gaat terug naar de spelregels. */
  private async playMinigame(setup: MinigameSetup): Promise<MiniResult | null> {
    if (this.overview) this.toggleMap();
    this.before = this.actors.map((_, i) => this.left(i));
    const { root } = this.hud;
    root.setAttribute('inert', ''); root.classList.add('away');
    this.mini = new MinigameRun({ engine: this.engine, setup, players: this.actors.map((a, i) => ({ def: a.def, human: settings.humans[i] })), portraits: this.portraits, mount: root.parentElement!, leave: () => this.exit(false) });
    const result = await this.mini.play();
    if (!this.alive) return null;
    this.mini = null; root.removeAttribute('inert'); root.classList.remove('away');
    this.zoom = 1; this.actors.forEach((a) => { a.mood = 'idle'; });
    return result;
  }

  /** Stappen die een minigame oplevert: om de beurt op volgorde van plaats, of met zijn allen tegelijk na samenwerken. */
  private async awards(list: Bonus[], together: boolean) {
    const { tl, engine, before: left } = this;
    const words = (b: Bonus) => `${b.path.length} ${b.path.length === 1 ? 'stap' : 'stappen'} ${b.amount > 0 ? 'vooruit' : 'terug'}`, tone = (b: Bonus) => (b.amount > 0 ? '#4cc9c0' : '#ff8fb3');
    if (together && list.length > 1) {
      // Iedereen in één beeld, vrij van de spelerskaarten: die staan links, of boven op een staand scherm. De camera gaat achteruit tot het past.
      // Staan ze te ver uit elkaar, dan worden ze te klein: dan speelt het op de kaart, met de portretten.
      const { fit } = engine, eye = engine.camera.clone(), { aspect } = eye, side = aspect < 1.15 ? 0 : 240 / innerWidth, top = aspect < 1.15 ? 0.3 : 0.1;
      const spots = list.flatMap((b) => [this.actors[b.player].position.clone(), ...b.path.map((t) => this.world.tilePos(t))]), middle = new Box3().setFromPoints(spots).getCenter(new Vector3()), most = list.reduce((a, b) => (b.path.length > a.path.length ? b : a));
      let fits = this.overview;
      for (this.zoom = 1; !fits && this.zoom < 3.2; this.zoom += 0.15) {
        this.crowd = middle.clone().sub(new Vector3(side * 6.5 * aspect, 0, top * 11.5).multiplyScalar(fit * this.zoom));
        const { pos, look } = this.pose(); eye.position.copy(pos); eye.lookAt(look); eye.updateMatrixWorld();
        fits = spots.every((p) => { const v = this.tmp.copy(p).project(eye); return v.x > 2 * side - 0.88 && v.x < 0.88 && v.y > -0.85 && v.y < 0.8 - 2 * top; });
      }
      const opened = !fits;
      if (opened) { this.crowd = null; this.zoom = 1; this.toggleMap(); this.pan.x = middle.x; }
      this.hud.setPlayers(-1, left);
      await engine.fly(opened ? 0.9 : 0.45 + this.zoom * 0.08, this.pose, 0, tl);
      this.hud.say(`Samen ${words(most)}`, tone(most), 1700); audio.play(most.amount > 0 ? 'boost' : 'slip');
      await Promise.all(list.map((b) => this.advance(b, left, -1)));
      await tl.wait(0.55);
      this.crowd = null; this.zoom = 1; if (opened) this.back();
    } else for (const [i, b] of list.entries()) {
      this.drop = 1.5; // ruimte voor de medaille, onder de tekst
      const actor = this.actors[b.player], far = actor.position.distanceTo(this.actors[this.active].position), last = b.path.at(-1) === this.world.map.board.finish;
      this.active = b.player; this.ground = actor.position.y; this.auras.tint(ACTIVE, actor.def.color); this.hud.setPlayers(b.player, left);
      this.hud.say(b.path.length ? `${actor.def.name}: ${words(b)}` : `${actor.def.name} blijft op de start`, tone(b), 1300);
      // Strakker volgen dan bij een gewone beurt, want huppelen gaat snel.
      if (await engine.fly(0.22 + Math.min(0.4, far / 90), this.pose, 0, tl)) engine.follow(this.pose, 6);
      audio.play(b.amount > 0 ? 'boost' : 'slip');
      await this.advance(b, left, b.player);
      // De winnaar krijgt een extra sprong; wie de finish haalt wordt zo meteen al gehuldigd.
      if (i === 0 && b.amount > 0 && !last) { this.fx.confetti(this.tmp.copy(actor.position).setY(actor.position.y + 1)); await actor.leap(tl, { height: 1.2, crouch: 0.08, air: 0.42, spin: 1 }); } else await tl.wait(b.path.length ? 0.16 : 0.5);
      // De race is beslist: de rest loopt tegelijk door, zodat het feest meteen begint.
      if (last) { await Promise.all(list.slice(i + 1).map((o) => this.advance(o, left, b.player))); break; }
    }
    this.drop = 0;
    engine.follow(this.pose, 3);
    // Blij of beteuterd blijven tot de volgende speler klaarstaat.
    void tl.wait(0.8).then(() => { if (!this.ended) this.actors.forEach((a) => { if (a.mood !== 'ready') a.mood = 'idle'; }); });
  }

  /** Huppelt vooruit of glijdt terug langs `path`, naar de eigen plek op het laatste vakje. */
  private async advance({ player, amount, path }: Bonus, left: number[], active: number) {
    const a = this.actors[player], good = amount > 0, seat = this.slot(player).sub(this.world.tilePos(this.match.state.players[player].tile));
    this.spots.award(a, good ? path.length : -path.length);
    a.mood = good ? 'idle' : 'slip';
    for (const [i, to] of path.entries()) {
      const from = a.position.clone(), end = this.world.tilePos(to).add(seat), dx = good ? end.x - from.x : from.x - end.x, dz = good ? end.z - from.z : from.z - end.z, yaw0 = a.rotation.y, yaw = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
      if (good) {
        void this.tl.tween(0.3, (t) => { if (player === this.active) this.ground = lerp(from.y, end.y, t); });
        await a.leap(this.tl, { to: end, height: 0.95, crouch: 0.06, air: 0.25, yaw });
        this.land(end); audio.play('hop', i);
      } else {
        await this.tl.tween(0.34, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * Math.min(1, t * 2); });
        this.fx.bubbles(end);
      }
      left[player] = this.dist[to]; this.hud.setPlayers(active, left);
    }
    a.mood = good ? 'cheer' : 'sad';
  }

  /** Landingsrimpel in de kleur van het gebied. */
  private land(at: Vector3) { this.fx.land(at, RIPPLE[this.world.terrain.nearest(at.x, at.z)?.s.region ?? 'strand']); }

  /** Over het pad van `from` naar `end`: de rechte lijn tussen twee vakjes, tenzij het terrein daarboven uitkomt. */
  private along(p: Vector3, from: Vector3, end: Vector3, t: number) {
    p.lerpVectors(from, end, t);
    this.ground = p.y = Math.max(p.y, this.world.terrain.height(p.x, p.z) + 0.03);
  }

  private async runTo(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.world.tilePos(to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(end.x - from.x, end.z - from.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    a.gait = 'run';
    await this.tl.tween(0.42, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * Math.min(1, t * 2.5); }, ease.linear);
    a.gait = 'none'; this.land(end);
  }

  private async hop(player: number, to: number, air: number, height: number, crouch = 0.12, boost = false) {
    const a = this.actors[player], end = this.world.tilePos(to), y0 = a.position.y;
    void this.tl.tween(crouch + air, (t) => { this.ground = lerp(y0, end.y, t); });
    await a.leap(this.tl, { to: end, height, air, crouch, yaw: Math.atan2(end.x - a.position.x, end.z - a.position.z) });
    if (boost) this.fx.swirl(end); else this.land(end);
  }

  /** Achteruit wegglijden, met het gezicht nog naar voren. */
  private async slide(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.world.tilePos(to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(from.x - end.x, from.z - end.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    await this.tl.tween(0.26, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * t; }, ease.linear);
    this.fx.bubbles(end);
  }

  /** Verdeelt spelers die een vakje delen over de kring. */
  private settle() {
    return Promise.all(this.actors.map((a, i) => {
      const from = a.position.clone(), to = this.slot(i), d = from.distanceTo(to);
      return d < 0.05 ? null : a.leap(this.tl, { to, height: 0.35, crouch: 0.08, air: 0.3 });
    }));
  }

  private async pickRoute(player: number, e: Extract<GameEvent, { type: 'choice' }>): Promise<number> {
    const { board, def } = this.world.map, human = settings.humans[player];
    const branch = def.branches.find((b) => e.options.some((o) => board.tiles[o].route === b.id))!;
    const options: RouteOption[] = e.options.map((to, i) => {
      const side = board.tiles[to].route === branch.id, main = def.mainNames[branch.id];
      return { to, name: side ? branch.name : main.name, hint: side ? (settings.tileEffects ? branch.hint : branch.count > branch.to - branch.from - 1 ? 'De langere weg' : 'De kortere weg') : main.hint, steps: side ? branch.count + 1 : branch.to - branch.from, color: ROUTE_COLORS[i] };
    });
    this.arrows.forEach((m, i) => { m.visible = !!options[i]; if (options[i]) { m.position.copy(this.world.tilePos(options[i].to)); m.userData.y = m.position.y + 2.15; } });
    let to: number;
    this.choosing = true;
    if (human) to = await this.hud.waitRoute(options, e.remaining);
    else { to = chooseRoute(this.match, e.options, Math.random); await this.tl.wait(0.9); this.hud.say(`${this.actors[player].def.name} kiest: ${options.find((o) => o.to === to)!.name}`, options.find((o) => o.to === to)!.color); }
    this.choosing = false;
    audio.play('click');
    this.arrows.forEach((m) => { m.visible = false; });
    return to;
  }

  private async celebrate(winner: number) {
    const { tl } = this, a = this.actors[winner];
    this.active = winner; this.counting = null; this.refresh();
    this.actors.forEach((o, i) => { o.mood = i === winner ? 'cheer' : 'sad'; });
    if (this.overview) this.toggleMap();
    this.ended = true; this.hud.finish();
    audio.play('win');
    void a.leap(tl, { height: 2, air: 0.8, spin: 1, yaw: 0.1 });
    // Winnaar links naast het uitslagbord, of erboven op een smal scherm.
    const f = this.engine.fit, { aspect } = this.engine.camera, tall = aspect < 1.15, side = tall ? 0 : aspect > 2 ? 7.2 : 4.8;
    void this.engine.fly(1.8, () => ({ pos: a.position.clone().add(new Vector3(side - 1, 5.5 * f, 21 * f)), look: a.position.clone().add(new Vector3(side, tall ? 0.5 : 4.9, -2)) }), 0, tl);
    for (let i = 0; i < 6; i++) { this.fx.confetti(a.position.clone().add(new Vector3((i % 3 - 1) * 3.4, 1, -1))); await tl.wait(0.45); }
    const order = this.actors.map((_, i) => i).sort((p, q) => this.left(p) - this.left(q));
    this.hud.results(order.map((i) => ({ def: this.actors[i].def, human: settings.humans[i], left: this.left(i), rolls: this.match.state.players[i].rolls })), this.portraits, () => this.exit(true), () => this.exit(false));
  }

  update(dt: number, time: number) {
    if (!this.intro) this.tl.speed = settings.speed;
    if (!this.hud.paused) this.tl.update(dt);
    for (const a of this.actors) a.update(dt, time);
    this.dice.update(dt, this.engine.camera); this.fx.update(dt, this.engine.camera); this.spots.update(dt, this.overview, this.engine.camera.position, this.actors, this.arrows);
    if (this.dice.visible && Math.sin(time * 22) > 0.97) audio.play('dice');
    this.arrows.forEach((m, i) => {
      if (!m.visible) return this.auras.hide(ROUTE + i);
      const k = Math.sin(time * 2.6 + i * 1.4);
      m.position.y = m.userData.y + k * 0.16; m.rotation.y = time * 0.8; m.scale.setScalar(1.08 + k * 0.03);
      this.tmp.copy(m.position).setY(m.userData.y - 2.05);
      this.auras.put(ROUTE + i, SHAPE.aura, this.tmp, this.spin(time * 0.35), 3 - k * 0.22, 0.95);
    });
    // Zachte krans onder wie aan de beurt is
    this.glow = lerp(this.glow, this.intro || this.overview || this.match.state.phase === 'over' ? 0 : 1, 1 - Math.exp(-dt * 5));
    const me = this.actors[this.active].position;
    if (this.glow > 0.02) this.auras.put(ACTIVE, SHAPE.aura, this.tmp.set(me.x, this.ground + 0.09, me.z), this.spin(time * 0.3), 2.3 + Math.sin(time * 2.4) * 0.08, this.glow * 0.9); else this.auras.hide(ACTIVE);

    // Grotdak openen rond de actieve speler
    const p = this.actors[this.active].position, inCave = !this.overview && p.x > -6 && p.x < 32 && p.z > -11.5 && p.z < 1;
    shared.uCut.value.lerp(p, 1 - Math.exp(-dt * 6));
    shared.uCutRadius.value = lerp(shared.uCutRadius.value, inCave ? 26 : 0, 1 - Math.exp(-dt * 4));
    this.world.dim = lerp(this.world.dim, inCave ? 1 : 0, 1 - Math.exp(-dt * 3));
    const fog = this.world.scene.fog as Fog; fog.near = lerp(fog.near, this.overview ? 190 * this.engine.fit : this.intro ? 190 : 95, 1 - Math.exp(-dt * 3));
    fog.far = fog.near + 305; // op smalle schermen hangt de kaartcamera hoger

    if (this.counting !== null && !this.overview && !this.choosing) {
      const v = this.tmp.copy(p).setY(p.y + 2.5).project(this.engine.camera);
      this.hud.setCount(this.counting, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight);
    } else this.hud.setCount(null);
    this.hud.setMarkers(this.overview ? this.actors.map((a) => { const v = this.tmp.copy(a.position).project(this.engine.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; }) : null, this.active);
  }

  private spin(a: number) { return TURNED.setFromAxisAngle(UP, a).multiply(FLAT); }

  dispose() {
    this.alive = false; this.tl.clear(); this.engine.cancelFlight(); this.mini?.dispose();
    this.offs.forEach((f) => f());
    if (this.overview) this.world.setOverview(false);
    this.world.dim = 0; shared.uCutRadius.value = 0; Object.assign(this.world.scene.fog as Fog, { near: 95, far: 400 });
    this.world.scene.remove(this.group); this.fx.dispose(); this.auras.dispose(); this.spots.dispose(); this.dice.dispose(); this.actors.forEach((a) => a.dispose()); this.hud.root.remove();
  }
}
