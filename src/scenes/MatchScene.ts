import { Box2, Box3, Color, Euler, Group, MathUtils, Mesh, Quaternion, SphereGeometry, TorusGeometry, Vector2, Vector3 } from 'three';
import { Actor } from '../characters/Actor';
import { characterById } from '../characters/roster';
import { bud, paint, sweep, TAU } from './shapes';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
import { clamp, lerp } from '../core/noise';
import { reducedMotion, settings } from '../core/settings';
import { ease, Timeline } from '../core/tween';
import { botCommand } from '../game/ai';
import type { Region } from '../game/board';
import { BAG, gemCount, GIFT, itemInfo, LOOT, ROCKET, START_GEMS, type ItemId } from '../game/items';
import { Match, type Command, type GameEvent } from '../game/match';
import { isBig, type GameId, type MiniResult, type MinigameSetup, type Outcome, type Prize } from '../game/minigame-rules';
import { simulateMini } from '../game/minigames';
import { miniInfo, type MiniId } from '../game/minigames/list';
import { TREASURE, WHEEL } from '../game/wheel';
import { CATALOG, preloadGames } from '../minigames/catalog';
import { MinigameRun, simulate } from '../minigames/run';
import { rulesOf, type Link } from '../net/link';
import { Hud, type Contender, type RouteOption } from '../ui/hud';
import type { Portraits } from '../ui/screens';
import type { GoodsIcons } from '../world/goods';
import { wipe } from '../ui/wipe';
import { merge, part } from '../world/geo';
import { gloss, MAT, shared } from '../world/materials';
import { PAL } from '../world/palette';
import type { Shop } from '../world/shops';
import type { World } from '../world/World';
import { Dice } from './Dice';
import { ItemShow } from './ItemShow';
import { MinigameTiles } from './MinigameTiles';
import { MiniScene } from './MiniScene';
import { Particles, SHAPE, SoftSprites } from './Particles';
import { awardLine, standings, steps } from './story';
import { Wheel } from './Wheel';

type Bonus = Extract<GameEvent, { type: 'bonus' }>;

const ROUTE_COLORS = ['#ffb070', '#4cc9c0'];
/** Kleur van de landingsrimpel per streek. */
const RIPPLE: Record<Region, number> = { strand: PAL.apricot[2], jungle: PAL.moss[2], kloof: PAL.coral[2], grot: PAL.lagoon[2], eilanden: PAL.sky[2], top: PAL.orchid[2] };
const FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0)), UP = new Vector3(0, 1, 0), TURNED = new Quaternion();
/** Zeeglas voor de routewijzers: voller van kleur dan de juwelen in de wereld. */
const SEAGLASS = gloss(0.12, 0, { rim: 0.25, glow: 0.3 });
/** Plekken in `auras`: de actieve speler, de twee routes, en per speler het vakje waar zijn bonusstappen eindigen. */
const ACTIVE = 0, ROUTE = 1, GOAL = 3;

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

/** Tekst en kleur bij elk soort vak op het rad. */
const SPUN = { back: ['Achteruit! Gooi de dobbelsteen', '#ff8fb3'], double: ['Dubbel! Gooi twee dobbelstenen', '#ffc94d'], duel: ['Duel om een schatschelp!', '#c59bf5'], party: ['Iedereen speelt! Wint {} een schat?', '#4cc9c0'] } as const;

/** Uitslag voor een minigame die niet wil laden: het lot beslist. */
const lot = ({ players, seed }: MinigameSetup): MiniResult => ({ seats: players.map((_, i) => ({ score: (seed >>> (i * 7)) % 1000, tie: 0 })), success: seed % 2 === 0 });

/** Speelt een wedstrijd af: haalt commando's uit de `Link`, geeft ze aan `Match` en zet de events om in beeld en geluid. */
export class MatchScene {
  readonly hud: Hud;
  private tl = new Timeline();
  private match: Match;
  private actors: Actor[];
  private group = new Group();
  private dice = [new Dice(), new Dice()]; private wheel = new Wheel();
  private spots: MinigameTiles; private mini: MiniScene | null = null; private big: MinigameRun | null = null; private rounds = 0;
  private fx = new Particles();
  private arrows: Group[]; private auras: SoftSprites; private ground = 0; private glow = 0;
  private overview = false; private pan = new Vector3(-6, 0, -14); /** Hoogte van de kaartcamera; 1 laat het hele eiland zien. */ private span = 1; private drag: { x: number; y: number } | null = null;
  private counting: number | null = null;
  private alive = true;
  private choosing = false;
  private intro = true;
  private ended = false;
  private tmp = new Vector3();
  /** Camera dichterbij (< 1) of verder weg (> 1), hoeveel lager iemand in beeld staat, en het midden van een groep die samen beweegt. */
  private zoom = 1; private drop = 0; private crowd: Vector3 | null = null;
  /** Afstand tot de finish zoals die in beeld is. De regels zijn al klaar voordat iemand een stap zet; zo loopt de stand per stap mee. */
  private shown: number[]; private goals: (Vector3 | null)[];
  private readonly offs: (() => void)[] = [];
  private items: ItemShow;
  /** Gems en tas zoals ze in beeld staan; de spelregels lopen al voor. */
  private purses: { gems: number; bag: ItemId[] }[] = [];
  /** Speler naar wie de camera even kijkt, en de eigen camerastand van een voorwerp dat zijn kunstje doet. */
  private watched: number | null = null; private shot: (() => Pose) | null = null;
  /** Winkel waar de speler voor de toonbank staat. */
  private shop: Shop | null = null;

  constructor(private engine: Engine, private world: World, private portraits: Portraits, private icons: GoodsIcons, private link: Link, private exit: (again: boolean) => void) {
    const { board } = world.map, { seats, seed } = link.config;
    this.match = new Match(board, seats.length, seed, rulesOf(link.config));
    this.actors = seats.map((s) => new Actor(characterById(s.character)));
    this.shown = seats.map(() => this.match.dist[board.start]); this.goals = seats.map(() => null); this.auras = new SoftSprites(GOAL + seats.length);
    this.arrows = routePointers().map(([glass, gold]) => { const g = new Group(); g.add(new Mesh(glass, SEAGLASS), new Mesh(gold, MAT.gold)); g.children.forEach((m) => { m.castShadow = true; }); g.visible = false; return g; });
    ROUTE_COLORS.forEach((c, i) => this.auras.tint(ROUTE + i, c));
    for (const d of this.dice) d.onSettle = () => this.fx.reveal(this.tmp.copy(d.position).sub(this.engine.camera.position).setLength(1.7).add(d.position));
    this.wheel.onTick = (force) => audio.play('tick', force);
    engine.camera.add(this.wheel); this.wheel.layout(engine.camera);
    const fit = () => this.wheel.layout(engine.camera);
    engine.onResize.add(fit); this.offs.push(() => engine.onResize.delete(fit));
    link.onSeat = (player) => this.seatLost(player);
    engine.background = link.online;
    audio.scene('board'); preloadGames();
    this.actors.forEach((a, i) => { a.position.copy(this.slot(i)); a.rotation.y = 1.2; });
    world.gems.heroes = this.actors;
    this.spots = new MinigameTiles(this.match.state.spots, board.tiles, world.map.positions, reducedMotion());
    this.group.add(...this.actors, ...this.dice, this.auras, this.fx, this.spots, ...this.arrows);
    world.scene.add(this.group);
    this.hud = new Hud(this.actors.map((a, i) => ({ def: a.def, name: seats[i].name, human: seats[i].human })), portraits, icons, { map: () => this.toggleMap(), leave: () => this.exit(false) });
    this.items = new ItemShow({ engine, tl: this.tl, world, actors: this.actors, hud: this.hud, fx: this.fx, group: this.group, wheel: this.wheel, name: (i) => this.name(i), seat: (i) => this.slot(i), spot: (i, to) => this.spot(i, to), reach: (i, to) => this.reach(i, to, this.active), pay: (...purse) => this.pay(...purse), shoot: this.shoot });
    this.actors.forEach((_, i) => this.pay(i, START_GEMS));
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
  private refresh(active = this.active) { this.hud.setPlayers(active, this.shown); }
  /** Een speler staat in beeld op vakje `tile`. */
  private reach(player: number, tile: number, active = player) { this.shown[player] = this.match.dist[tile]; this.refresh(active); }

  /** Boekt gems bij of af en werkt de tas bij. */
  private pay(player: number, gems: number, add?: ItemId | null, drop?: ItemId | null) {
    const p = (this.purses[player] ??= { gems: 0, bag: [] });
    p.gems += gems; if (add) p.bag.push(add); if (drop) p.bag.splice(p.bag.indexOf(drop), 1);
    this.hud.setPurse(player, p.gems, p.bag);
  }

  /** Plek op een vakje: alleen in het midden, samen in een kring met wie aan de beurt is vooraan. */
  private slot(player: number, tile = this.match.state.players[player].tile): Vector3 {
    const here = this.match.state.players.filter((p) => p.tile === tile || p.id === player).map((p) => p.id), n = here.length, p = this.world.tilePos(tile);
    if (n === 1) return p;
    const front = Math.max(0, here.indexOf(this.match.state.current)), a = (here.indexOf(player) - front) / n * TAU + Math.PI / 2 + (n === 2 ? 0.5 : 0), r = tile === 0 ? 1.25 : 0.86;
    return p.add(new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }

  private pose = (): Pose => {
    const f = this.engine.fit;
    if (this.overview) return { pos: new Vector3(this.pan.x, 158 * f * this.span, this.pan.z + 92 * f * this.span), look: this.pan.clone() };
    if (this.shot) return this.shot();
    if (this.shop) return this.shop.view(f);
    const a = this.crowd ?? this.actors[this.watched ?? this.active].position, ahead = this.world.map.board.tiles[this.match.state.players[this.active].tile].next[0];
    // Het rad hangt op brede schermen rechts in beeld; wie aan de beurt is staat er dan links naast.
    const lead = this.wheel.visible && this.engine.camera.aspect >= 1.15 ? new Vector3(3, 0, 0) : ahead === undefined || this.crowd ? new Vector3() : this.world.tilePos(ahead).sub(a).setY(0).clampLength(0, 1.8);
    // Bij een routekeuze zoomt de camera uit en schuift het personage omhoog, vrij van de keuzekaarten.
    const c = this.choosing ? 1 : 0, look = a.clone().add(lead.multiplyScalar(1 - c)).add(new Vector3(0, 0.9, -1.2 + c * 4 - this.drop));
    return { pos: look.clone().add(new Vector3(0, (11.5 + c * 4.5) * f * this.zoom, (16.5 + c * 3) * f * this.zoom)), look };
  };

  /** Vliegt naar een eigen camerastand rond `player`, of zonder stand terug naar wie aan de beurt is. Wie de kaart open heeft, houdt die open. */
  private shoot = (seconds: number, shot?: () => Pose, player?: number) => {
    this.shot = shot ?? null; this.watched = player ?? null; this.ground = this.actors[this.active].position.y;
    // Een voorwerp beweegt veel sneller dan een speler: dan volgt de camera op de voet.
    this.engine.follow(this.pose, shot ? 9 : 3);
    return this.engine.fly(seconds, this.pose, 0, this.tl);
  };

  private toggleMap() {
    if (this.intro || this.ended) return;
    this.overview = !this.overview; this.span = 1;
    if (this.overview) this.pan.set(this.actors[this.active].position.x * (this.engine.camera.aspect < 1.15 ? 0.75 : 0.35), 0, clamp(this.actors[this.active].position.z, -40, 20) * 0.3 - 8);
    this.world.setOverview(this.overview);
    this.hud.setMap(this.overview); this.wheel.cover(this.overview);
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
    while (this.alive && this.match.state.phase !== 'over') await this.move();
  }

  private name(player: number) { return this.link.config.seats[player].name; }

  /** Eén zet: laat zien wat er moet gebeuren, wacht op het commando en speelt de gevolgen af. */
  private async move() {
    const { state } = this.match;
    this.watched = null;
    if (state.phase === 'spin') {
      // Na een krab, raket of wissel staat iedereen ergens anders: eerst de kaartjes en plekken goed, dan pas verder.
      if (state.used) { this.active = state.current; this.refresh(); await Promise.all([this.settle(), this.wheel.appear(this.tl)]); } else await this.beginTurn();
    } else if (state.phase === 'choose') await this.settle();
    if (!this.alive) return;
    const cmd = await this.decide();
    if (!this.alive) return;
    this.hud.clear();
    this.choosing = false; this.arrows.forEach((m) => { m.visible = false; });
    await this.play(this.match.dispatch(cmd));
  }

  private async beginTurn() {
    const { tl } = this, me = this.active = this.match.state.current, actor = this.actors[me];
    this.refresh();
    actor.mood = 'ready'; this.ground = actor.position.y; this.auras.tint(ACTIVE, `#${new Color(actor.def.color).lerp(new Color(PAL.pearl), 0.22).getHexString()}`);
    this.hud.say(`${this.name(me)} is aan de beurt`, actor.def.color);
    audio.play('turn');
    await tl.wait(0.35);
    await this.wheel.appear(tl);
  }

  /** Volgnummer van het wachten, zodat een laat antwoord op een oude vraag vervalt. */
  private asking = 0;
  private async decide(): Promise<Command> {
    const { link } = this, me = this.match.state.current, id = ++this.asking, next = link.next();
    this.ground = this.actors[this.active].position.y;
    this.prepare();
    const submit = async (how: () => Promise<Command>) => { const cmd = await how(); if (this.alive && id === this.asking) link.send(cmd); };
    // De uitslag van een minigame stuurt `playMini` zelf.
    if (this.match.state.phase === 'minigame') { const cmd = await next; this.asking++; return cmd; }
    if (!link.owns(me)) this.hud.waiting(`Wachten op ${this.name(me)}…`);
    if (link.human(me)) link.whenIdle?.(() => void submit(() => this.idle()));
    if (link.owns(me)) void submit(() => (link.human(me) ? this.ask() : this.bot()));
    this.takeOver = () => void submit(() => this.bot());
    const cmd = await next;
    this.asking++; this.takeOver = null;
    return cmd;
  }
  private takeOver: (() => void) | null = null;
  private seatLost(player: number) {
    this.hud.becomeBot(player); audio.play('leave');
    this.hud.say(`${this.name(player)} is weg. Een bot speelt verder.`);
    this.mini?.seatLost(player); this.big?.seatLost(player);
    if (this.link.owns(player) && player === this.match.state.current && this.match.state.phase !== 'minigame') this.takeOver?.();
  }

  /** Zet klaar wat iedereen ziet terwijl er een keuze openstaat. */
  private prepare() {
    const { state } = this.match, me = state.current;
    if (state.phase === 'choose') this.showRoutes();
    if (state.phase === 'dice') void this.showDice(state.dice === 'back' ? 1 : 2);
    if (state.phase === 'treasure' && !(this.link.owns(me) && this.link.human(me))) void this.hud.waitShell(`${this.name(me)} kiest een schatschelp`, false);
  }

  private async bot(): Promise<Command> {
    await this.tl.wait({ spin: 0.6, dice: 0.7, choose: 0.9, opponent: 1.1, treasure: 1.4, shop: 1.3, minigame: 0, over: 0 }[this.match.state.phase]);
    return botCommand(this.match, Math.random);
  }

  /** Zet voor wie te lang wegblijft: een bot helpt, maar blijft van de gems en de tas af. */
  private async idle(): Promise<Command> {
    const cmd = await this.bot(), { player } = cmd;
    return cmd.type === 'use' ? { type: 'spin', player } : cmd.type === 'buy' ? { type: 'leave', player } : cmd;
  }

  /** Vraagt de speler op dit apparaat wat die wil doen. */
  private async ask(): Promise<Command> {
    const { state } = this.match, player = state.current, { hud } = this;
    switch (state.phase) {
      case 'spin': {
        const { bag } = state.players[player], choice = await hud.waitTurn(`Draai, ${this.name(player)}!`, state.used ? [] : bag.map((id) => ({ id, usable: this.match.usable(id) })), (id) => this.match.targets(id).map((i) => this.contender(i, id)));
        return choice ? { type: 'use', player, ...choice } : { type: 'spin', player };
      }
      case 'shop': {
        const { special, name, hello } = this.shop!.def, { gems, bag } = state.players[player], item = await hud.waitShop({ name, special, stock: state.stock, gems, bag, hello: this.guests.has(player) ? hello : 'Kies maar uit! Gebruiken doe je straks, vlak voor je draait.' });
        return item ? { type: 'buy', player, item } : { type: 'leave', player };
      }
      case 'dice': await hud.waitPress(state.dice === 'back' ? 'Gooi achteruit!' : 'Gooi er twee!'); return { type: 'roll', player };
      case 'choose': return { type: 'choose', player, to: await hud.waitRoute(this.routes, state.remaining) };
      case 'opponent': return { type: 'challenge', player, opponent: await hud.waitOpponent(this.actors.flatMap((_, i) => (i === player ? [] : [this.contender(i)]))) };
      case 'treasure': return { type: 'open', player, shell: await hud.waitShell(`Kies een schelp: ${TREASURE[state.mini!.prize as Exclude<Prize, 'steps'>].join(', ').replace(/, (\d+)$/, ' of $1')} stappen`, true) };
      default: throw new Error(`Niets te vragen in fase '${state.phase}'`);
    }
  }

  /** Iemand om uit te kiezen, met wat je moet weten voordat je dit voorwerp op die speler gebruikt. */
  private contender(i: number, item?: ItemId): Contender {
    const { players, current } = this.match.state, q = players[i], notes = item === 'wissel' ? [`${this.shown[current] - this.shown[i]} vakjes vooruit`] : [`nog ${this.shown[i]}`];
    if (item === 'meeuw' && !q.bag.length) notes.push(gemCount(Math.min(LOOT, q.gems)));
    if (item && itemInfo(item).kind === 'streek' && q.bubble) notes.push('zeepbel!');
    return { player: i, def: this.actors[i].def, name: this.name(i), note: notes.join(' · '), loot: item === 'meeuw' ? q.bag : undefined };
  }

  private showDice(count: number) {
    const at = this.actors[this.active].position;
    return Promise.all(this.dice.slice(0, count).map((d, i) => d.appear(this.tl, at.clone().add(new Vector3(0.25 + (count > 1 ? (i - 0.5) * 2.3 : 0), 4.3, 0.55)))));
  }

  /** Speelt events op volgorde af. */
  private async play(events: GameEvent[]): Promise<void> {
    const { tl } = this;
    for (const e of events) {
      if (!this.alive) return;
      const actor = this.actors[e.player];
      switch (e.type) {
        case 'spun': {
          const slot = WHEEL[e.slot], [text, color] = slot.kind === 'steps' ? [`${steps(slot.steps)} vooruit`, actor.def.color] : SPUN[slot.kind];
          audio.play('whoosh');
          await this.wheel.spin(tl, e.slot);
          audio.play('land'); this.hud.say(text.replace('{}', this.name(e.player)), color, 2200);
          // Wat er op het spel staat, moet je even kunnen lezen.
          await tl.wait(slot.kind === 'duel' || slot.kind === 'party' ? 1 : 0.55);
          await this.wheel.hide(tl);
          actor.mood = slot.kind === 'back' || slot.kind === 'double' ? 'ready' : 'idle';
          if (slot.kind === 'steps') this.counting = slot.steps;
          break;
        }
        case 'rolled': {
          actor.mood = 'idle';
          // De dobbelstenen worden geraakt op het hoogste punt van de sprong.
          const used = this.dice.slice(0, e.dice.length), leap = actor.leap(tl, { height: 1.2, crouch: 0.2, air: 0.52 });
          await tl.wait(0.46);
          audio.play('hit'); used.forEach((d) => this.fx.hit(d.position));
          const reveal = Promise.all(used.map((d, i) => d.reveal(tl, e.dice[i])));
          await leap; this.land(actor.position);
          await reveal;
          const sum = e.dice.reduce((a, b) => a + b);
          if (e.dice.length > 1) this.hud.say(`${e.dice.join(' + ')} = ${steps(sum)} vooruit`, '#ffc94d', 1400);
          this.counting = sum;
          break;
        }
        case 'back': {
          this.hud.say(e.path.length ? `${steps(e.path.length)} achteruit` : 'Je staat al bij de start', '#ff8fb3', 1400);
          actor.mood = 'slip'; audio.play('slip');
          await tl.wait(0.3);
          for (const [i, to] of e.path.entries()) { await this.slide(e.player, to); this.reach(e.player, to); this.counting = e.path.length - 1 - i || null; audio.play('hop', 5 - i % 6); }
          this.counting = null; actor.mood = 'sad'; await tl.wait(0.7); actor.mood = 'idle';
          break;
        }
        case 'minigame':
          if (e.setup.prize === 'steps') await this.strike(e.player);
          await this.playMini(e.setup);
          this.zoom = 1;
          break;
        case 'placed': {
          const show = this.settled; this.settled = null; await show?.(e.outcome);
          if (!this.alive) return;
          this.actors.forEach((a) => { a.mood = 'idle'; });
          for (const { player, gems } of e.outcome.placings) this.pay(player, gems);
          if (e.setup.prize === 'steps') await this.awards(events.filter((o): o is Bonus => o.type === 'bonus'), e.outcome);
          break;
        }
        case 'bonus': break; // al gespeeld bij 'placed', net als de gems voor een minigame
        case 'treasure':
          audio.play('chest'); this.hud.keepShells(); this.hud.revealShells(e.shell, e.values);
          actor.mood = 'cheer'; this.fx.confetti(actor.position.clone());
          await tl.wait(1.7);
          this.hud.clear(); actor.mood = 'idle'; this.counting = e.values[e.shell];
          break;
        case 'step':
          // Rennen over het pad, en met een sprong op het laatste vakje landen.
          if (!await this.items.ride(e)) await (e.left ? this.runTo(e.player, e.to) : this.hop(e.player, e.to, 0.5, 1.5));
          this.reach(e.player, e.to); this.counting = e.left || null; audio.play('hop', e.left); this.pluck(e.player, e.to, e.gems); break;
        case 'choice': break;
        case 'effect': {
          this.counting = null;
          const good = e.amount > 0;
          this.hud.say(good ? `Meegevoerd: ${e.path.length} vooruit` : `Uitgegleden: ${e.path.length} terug`, good ? '#4cc9c0' : '#ff8fb3');
          audio.play(good ? 'boost' : 'slip');
          actor.mood = good ? 'cheer' : 'slip';
          if (good) this.fx.swirl(actor.position); else this.fx.bubbles(actor.position);
          await tl.wait(0.55);
          if (good) actor.mood = 'idle';
          for (const [i, to] of e.path.entries()) { await (good ? this.hop(e.player, to, 0.36, 1.1, 0.05, true) : this.slide(e.player, to)); this.reach(e.player, to); this.pluck(e.player, to, e.gems[i] ?? 0); }
          actor.mood = good ? 'cheer' : 'sad';
          await tl.wait(good ? 0.6 : 0.9);
          actor.mood = 'idle';
          break;
        }
        case 'used': this.pay(e.player, 0, null, e.item); if (e.item !== 'slinger') void this.wheel.hide(tl); await this.items.play(e); this.counting = e.item === 'raket' ? ROCKET : null; break;
        case 'chased': case 'robbed': await this.items.play(e); break;
        case 'swapped': await this.items.play(e); for (const i of [e.player, e.by]) this.reach(i, this.match.state.players[i].tile, this.active); break;
        case 'stuck': this.counting = null; await this.items.play(e); break;
        case 'skipped': this.active = e.player; this.refresh(); await this.items.play(e); break;
        case 'gems': if (e.why === 'winkel') { this.pay(e.player, e.amount); audio.play('catch'); } break;
        case 'shop': await this.enter(e.player, e.shop, e.stock, e.open); break;
        case 'bought':
          this.sold = true; this.hud.say(`De ${itemInfo(e.item).name} zit in de tas!`, actor.def.color, 1800);
          await this.items.buy(e.player, this.shop!, e.item, e.price, () => this.pay(e.player, -e.price, e.item));
          break;
        case 'left': await this.exitShop(e.player); break;
        case 'turn': {
          this.counting = null;
          await Promise.all([this.settle(), tl.wait(0.5)]);
          break;
        }
        case 'won': await this.celebrate(e.player); break;
      }
    }
  }

  /** Raapt op wat er op dit vakje groeit. */
  private pluck(player: number, tile: number, gems: number) { if (!gems) return; this.world.gems.take(tile); this.pay(player, gems); audio.play('catch'); }

  /** Wie al eens binnen was, en of er deze keer iets verkocht is. */
  private guests = new Set<number>(); private sold = false;
  /** Naar de toonbank. Valt er niets te kopen, dan zwaait de winkelier alleen. */
  private async enter(player: number, id: string, stock: ItemId[], open: boolean) {
    const shop = this.world.shops.get(id)!, full = this.purses[player].bag.length >= BAG;
    this.counting = null;
    if (!open) { this.hud.say(full ? `${this.name(player)}, je tas zit vol!` : `${this.name(player)} krijgt ${gemCount(GIFT)} cadeau!`, '#ffc94d', 1800); await this.items.wave(player, shop, full ? 0 : GIFT); return; }
    if (this.overview && this.link.owns(player) && this.link.human(player)) this.toggleMap();
    this.shop = shop; this.sold = false; this.glow = 0; shop.show(stock); this.hud.say(shop.def.name, '#ffc94d', 1600); audio.play('chest');
    await this.items.arrive(player, shop);
  }
  private async exitShop(player: number) {
    const shop = this.shop!; this.shop = null; this.guests.add(player);
    if (!this.sold && this.link.human(player)) this.hud.say('Kijken is gratis. Tot de volgende!', '#ffc94d', 1600);
    await this.items.leave(player, shop);
  }

  /** Landingsrimpel in de kleur van het gebied. */
  private land(at: Vector3) { this.fx.land(at, RIPPLE[this.world.terrain.nearest(at.x, at.z)?.s.region ?? 'strand']); }

  /** Over het pad van `from` naar `end`: de rechte lijn tussen twee vakjes, tenzij het terrein daarboven uitkomt. */
  private along(p: Vector3, from: Vector3, end: Vector3, t: number) {
    p.lerpVectors(from, end, t);
    this.ground = p.y = Math.max(p.y, this.world.terrain.height(p.x, p.z) + 0.03);
  }

  private async runTo(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.spot(player, to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(end.x - from.x, end.z - from.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    a.gait = 'run';
    await this.tl.tween(0.42, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * Math.min(1, t * 2.5); }, ease.linear);
    a.gait = 'none'; this.land(end);
  }

  private async hop(player: number, to: number, air: number, height: number, crouch = 0.12, boost = false) {
    const a = this.actors[player], end = this.spot(player, to), y0 = a.position.y;
    void this.tl.tween(crouch + air, (t) => { this.ground = lerp(y0, end.y, t); });
    await a.leap(this.tl, { to: end, height, air, crouch, yaw: Math.atan2(end.x - a.position.x, end.z - a.position.z) });
    if (boost) this.fx.swirl(end); else this.land(end);
  }

  /** Achteruit wegglijden, met het gezicht nog naar voren. */
  private async slide(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.spot(player, to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(from.x - end.x, from.z - end.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    await this.tl.tween(0.26, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * t; }, ease.linear);
    this.fx.bubbles(end);
  }

  /**
   * Waar een speler op vakje `tile` neerkomt. Blijft hij daar, dan is dat zijn eigen plek in de kring, en maakt wie er al staat meteen ruimte.
   * Loopt hij door (`seat` is dan zijn plek naast het midden), of staat er iemand die nog moet vertrekken, dan gaat hij er met een boogje omheen.
   */
  private spot(player: number, tile: number, seat?: Vector3): Vector3 {
    const { players } = this.match.state, stays = players[player].tile === tile, middle = this.world.tilePos(tile), own = stays ? this.slot(player) : middle.clone().add(seat ?? this.tmp.set(0, 0, 0));
    if (stays) void this.settle(player);
    const others = this.actors.flatMap((a, i) => (i === player || this.goals[i] ? [] : [stays && players[i].tile === tile ? this.slot(i) : a.position])), clear = (p: Vector3) => others.every((o) => o.distanceTo(p) > 1.1);
    return [own, ...[0.1, 0.9, 0.5, 1.5].map((k) => new Vector3(Math.cos(k * Math.PI), 0, Math.sin(k * Math.PI)).multiplyScalar(1.15).add(middle))].find(clear) ?? own;
  }

  /** Verdeelt spelers die een vakje delen over de kring. Is er een `comer` onderweg, dan schuift alleen wie al op zijn vakje staat. */
  private settle(comer?: number) {
    return Promise.all(this.actors.map((a, i) => {
      const from = a.position.clone(), to = this.slot(i), d = from.distanceTo(to);
      return d < 0.05 || (comer !== undefined && (i === comer || this.goals[i] || d > 2)) ? null : a.leap(this.tl, { to, height: 0.35, crouch: 0.08, air: 0.3 });
    }));
  }

  /** De twee wegen vanaf deze splitsing, zoals ze op de keuzekaarten staan. */
  private get routes(): RouteOption[] {
    const { board, def } = this.world.map, { tileEffects } = this.link.config, { next } = board.tiles[this.match.state.players[this.active].tile];
    const branch = def.branches.find((b) => next.some((o) => board.tiles[o].route === b.id))!, main = def.mainNames[branch.id];
    return next.map((to, i) => {
      const side = board.tiles[to].route === branch.id, road = board.tiles.filter((t) => (side ? t.route === branch.id : !t.route && t.id > branch.from && t.id < branch.to));
      return { to, name: side ? branch.name : main.name, hint: side ? (tileEffects ? branch.hint : branch.count > branch.to - branch.from - 1 ? 'De langere weg' : 'De kortere weg') : main.hint, steps: side ? branch.count + 1 : branch.to - branch.from, gems: road.reduce((n, t) => n + t.gems, 0), shop: road.some((t) => t.shop), color: ROUTE_COLORS[i] };
    });
  }
  private showRoutes() {
    const options = this.routes;
    this.arrows.forEach((m, i) => { m.visible = !!options[i]; if (options[i]) { m.position.copy(this.world.tilePos(options[i].to)); m.userData.y = m.position.y + 2.15; } });
    this.choosing = true;
  }

  /** De speler springt tegen de munt boven het vakje. Die barst open, en dan begint de loting. */
  private async strike(player: number) {
    const { tl } = this, actor = this.actors[player];
    this.counting = null; if (!reducedMotion()) this.zoom = 0.78;
    const leap = actor.leap(tl, { height: 1.25, crouch: 0.26, air: 0.52, yaw: 0 });
    await this.spots.strike(tl, this.match.state.players[player].tile, 0.5, this.fx);
    audio.play('hit'); audio.play('boost');
    await leap; this.land(actor.position);
    this.match.state.mini?.players.forEach((p) => { this.actors[p].mood = 'cheer'; });
    await tl.wait(0.35);
  }

  /** Minigame in een eigen decor. De host stelt de uitslag vast; iedereen speelt hem daarna af. */
  private async playMini(setup: MinigameSetup) {
    const { link, tl } = this, { crowd } = link, { game, players, mode } = setup, player = this.match.state.current, key = `mini-${++this.rounds}`;
    const report = (result: MiniResult) => { if (link.host) link.send({ type: 'result', player, result }); }, name = isBig(game) ? CATALOG[game].title : miniInfo(game).name;
    // Alle apparaten moeten hier hetzelfde kiezen, dus telt wie er was toen dit spel werd vastgelegd.
    if (!players.some((p) => crowd[p]) && (!isBig(game) || crowd.some(Boolean))) {
      // Alleen bots: niemand hoeft te wachten op een spel waar niemand aan meedoet. In een race met alleen bots valt er bij de grote games wel iets te kijken.
      this.hud.say(`${mode === 'duel' ? `${this.name(players[0])} tegen ${this.name(players[1])}` : 'Ieder voor zich'}: ${name}`, '#c59bf5', 2200);
      const [result] = await Promise.all([isBig(game) ? simulate(setup as MinigameSetup<GameId>).catch((e: unknown) => { console.error(e); return lot(setup); }) : simulateMini(game, players.length, setup.seed, Math.random), tl.wait(1.9)]);
      if (!this.alive) return;
      report(result);
      this.settled = (outcome) => this.announce(setup, outcome);
      return;
    }
    if (isBig(game)) return this.playBig(setup as MinigameSetup<GameId>, key, report);
    this.hud.say(name, '#c59bf5', 1200); await tl.wait(0.8);
    if (this.overview) this.toggleMap();
    const reveal = await wipe('golf');
    if (!this.alive) return reveal();
    audio.scene('mini'); this.daylight();
    const mini = this.mini = new MiniScene(this.engine, this.world, link, setup as MinigameSetup<MiniId>, key, this.portraits, this.icons);
    this.group.visible = false; this.hud.root.classList.add('away'); this.hud.root.after(mini.hud.root);
    reveal();
    const result = await mini.run();
    if (!this.alive || !result) return;
    report(result);
    this.settled = async (outcome) => {
      await mini.showResult(outcome);
      if (!this.alive) return;
      const back = await wipe('golf');
      if (this.alive) this.endMini();
      back();
    };
  }
  private settled: ((outcome: Outcome) => Promise<void>) | null = null;
  /** Vertelt op het bord wie er won, als de minigame hier niet te zien was. Ging het om stappen, dan vertellen die genoeg. */
  private async announce({ mode, prize }: MinigameSetup, { placings: [first], winner }: Outcome) {
    if (prize === 'steps') return;
    this.hud.say(`${winner === null ? 'Gelijkspel' : `${this.name(first.player)} wint${mode === 'duel' ? ' het duel' : ''}`}: ${gemCount(first.gems)}!`, this.actors[first.player].def.color, 2200, true);
    await this.tl.wait(1.2);
  }

  /** Een van de vijf grote games: die vervangt het hele beeld en heeft eigen schermen, muziek en bediening. */
  private async playBig(setup: MinigameSetup<GameId>, key: string, report: (result: MiniResult) => void) {
    const { link, engine } = this, { root } = this.hud;
    if (this.overview) this.toggleMap();
    // Online loopt de race door achter 'Race verlaten?'. De game heeft een eigen pauzeknop, dus sluit dat venster.
    this.hud.dismiss?.();
    root.setAttribute('inert', ''); root.classList.add('mg-below');
    const players = this.actors.map((a, i) => ({ def: a.def, name: this.name(i), human: link.human(i), local: link.human(i) && link.owns(i) }));
    const run = this.big = new MinigameRun({ engine, setup, players, portraits: this.portraits, mount: root.parentElement!, link, key, leave: () => this.exit(false) });
    const back = () => { root.removeAttribute('inert'); root.classList.remove('mg-below'); engine.snap(this.pose()); engine.follow(this.pose, 3); };
    try {
      const result = await run.play();
      if (!this.alive) return;
      if (result) report(result);
      this.settled = async (outcome) => {
        // Gaat er in het slotbeeld iets mis, dan gaat de race gewoon door op het bord.
        try { await run.finale(outcome, back); } catch (e) { console.error(e); run.dispose(); back(); }
        this.big = null;
      };
    } catch (e) {
      // De game wil niet laden (verbinding weg, of net een nieuwe versie online). De race gaat door.
      console.error(e);
      if (!this.alive) return;
      run.dispose(); this.big = null; back(); link.ready(key);
      if (link.host) {
        // Het lot beslist; online wacht niemand op dit apparaat.
        report(lot(setup));
        this.settled = async (outcome) => { this.hud.say('Deze minigame laadt niet: het lot beslist', '#c59bf5', 2600, true); await this.tl.wait(2.2); await this.announce(setup, outcome); };
      } else {
        this.hud.waiting('Deze minigame laadt hier niet. De anderen spelen nog');
        this.settled = (outcome) => this.announce(setup, outcome);
      }
    }
  }

  /** Stappen die een minigame oplevert: om de beurt op volgorde van plaats, of met zijn allen tegelijk na samenwerken. */
  private async awards(list: Bonus[], { placings, success }: Outcome) {
    const { tl, engine } = this, { finish } = this.world.map.board;
    if (success !== null && list.length > 1) {
      // Staan ze te ver uit elkaar, dan worden ze te klein: dan speelt het op de kaart, met de portretten.
      const spots = list.flatMap((b) => [this.actors[b.player].position.clone(), ...b.path.map((t) => this.world.tilePos(t))]), most = Math.max(...list.map((b) => b.path.length));
      const opened = !this.overview && !this.gather(spots);
      if (opened) { this.crowd = null; this.zoom = 1; this.toggleMap(); this.gather(spots); }
      this.refresh(-1);
      await engine.fly(opened ? 0.9 : 0.45 + this.zoom * 0.08, this.pose, 0, tl);
      this.hud.say(`${success ? 'Samen gelukt' : 'Net niet gelukt'}: ${steps(most)} ${success ? 'vooruit' : 'terug'}`, success ? '#4cc9c0' : '#ff8fb3', 2200, true); audio.play(success ? 'boost' : 'slip');
      await Promise.all(list.map((b) => this.advance(b, -1)));
      await tl.wait(0.55);
      this.crowd = null; this.zoom = 1; if (opened) this.back();
    } else for (const [i, b] of list.entries()) {
      this.drop = 1.5; // ruimte voor de medaille, onder de tekst
      const { player, amount, path } = b, actor = this.actors[player], far = actor.position.distanceTo(this.actors[this.active].position), last = path.at(-1) === finish;
      this.active = player; this.ground = actor.position.y; this.auras.tint(ACTIVE, actor.def.color); this.refresh();
      this.hud.say(awardLine({ name: this.name(player), place: placings.find((p) => p.player === player)!.place, amount, moved: path.length, finish: last }), actor.def.color, 2600, true);
      // Strakker volgen dan bij een gewone beurt, want huppelen gaat snel.
      if (reducedMotion()) this.surroundings(Infinity);
      if (await engine.fly(0.22 + Math.min(0.4, far / 90), this.pose, 0, tl)) engine.follow(this.pose, 6);
      audio.play(amount > 0 ? 'boost' : 'slip');
      await this.advance(b, player);
      // De winnaar krijgt een extra sprong; wie de finish haalt wordt zo meteen al gehuldigd.
      if (i === 0 && amount > 0 && !last) { this.fx.confetti(this.tmp.copy(actor.position).setY(actor.position.y + 1)); await actor.leap(tl, { height: 1.2, crouch: 0.08, air: 0.42, spin: 1 }); } else await tl.wait(path.length ? 0.16 : 0.5);
      // De race is beslist: de rest loopt tegelijk door, zodat het feest meteen begint.
      if (last) { await Promise.all(list.slice(i + 1).map((o) => this.advance(o, player))); break; }
    }
    this.drop = 0;
    engine.follow(this.pose, 3);
    // Blij of beteuterd blijven tot de volgende speler klaarstaat.
    void tl.wait(0.8).then(() => { if (!this.ended) this.actors.forEach((a) => { if (a.mood !== 'ready') a.mood = 'idle'; }); });
  }

  /**
   * Zet de spelcamera (of de kaartcamera, als die open is) zo dichtbij mogelijk met alle `spots` in beeld, vrij van de spelerskaarten:
   * die staan links, of boven op een staand scherm. Boven ieders hoofd blijft ruimte voor de medaille. Geeft false als ze daarvoor te ver uit elkaar staan.
   */
  private gather(spots: Vector3[]): boolean {
    const eye = this.engine.camera.clone(), tall = eye.aspect < 1.15, map = this.overview, view = new Box2(new Vector2((tall ? 0 : 480 / innerWidth) - 0.88, -0.85), new Vector2(0.88, 1 - ((tall ? 190 : 66) + (map ? 116 : 0)) * 2 / innerHeight)), want = view.getCenter(new Vector2());
    const at = new Box3().setFromPoints(spots).getCenter(map ? this.pan : (this.crowd = new Vector3())), [near, far] = map ? [0.3, 1.5] : [0.9, 3.2], seen = new Box2(), c = new Vector2();
    for (let k = near; k < far; k += near / 9) for (let i = 0; i < 4; i++) {
      if (map) this.span = k; else this.zoom = k;
      const { pos, look } = this.pose(), d = pos.distanceTo(look), high = Math.tan(MathUtils.degToRad(eye.fov / 2)) * d;
      eye.position.copy(pos); eye.lookAt(look); eye.updateMatrixWorld();
      seen.makeEmpty(); for (const p of spots) for (const up of map ? [0] : [0, 4.5]) { const v = this.tmp.copy(p).setY(p.y + up).project(eye); seen.expandByPoint(c.set(v.x, v.y)); }
      if (view.containsBox(seen)) return true;
      // Schuif de groep naar het midden van het vrije deel. De camera kijkt schuin omlaag, dus omhoog in beeld is verder weg over de grond.
      seen.getCenter(c).sub(want); at.x += c.x * high * eye.aspect; at.z -= c.y * high * d / (pos.y - look.y);
    }
    return false;
  }

  /** Huppelt vooruit of glijdt terug langs `path`, naar de eigen plek op het laatste vakje. Daar licht zolang een krans op. */
  private async advance({ player, amount, path, gems }: Bonus, active: number) {
    const a = this.actors[player], good = amount > 0, seat = this.slot(player).sub(this.world.tilePos(this.match.state.players[player].tile));
    a.mood = good ? 'idle' : 'slip';
    if (path.length) { this.spots.award(this.tl, a, amount); this.goals[player] = this.world.tilePos(path.at(-1)!); this.auras.tint(GOAL + player, a.def.color); }
    for (const [i, to] of path.entries()) {
      const from = a.position.clone(), end = this.spot(player, to, seat), dx = good ? end.x - from.x : from.x - end.x, dz = good ? end.z - from.z : from.z - end.z, yaw0 = a.rotation.y, yaw = Math.atan2(dx, dz), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
      if (good) {
        void this.tl.tween(0.3, (t) => { if (player === this.active) this.ground = lerp(from.y, end.y, t); });
        await a.leap(this.tl, { to: end, height: 0.95, crouch: 0.06, air: 0.25, yaw });
        this.land(end); audio.play('hop', i);
      } else {
        await this.tl.tween(0.34, (t) => { this.along(a.position, from, end, t); a.rotation.y = yaw0 + turn * Math.min(1, t * 2); });
        this.fx.bubbles(end);
      }
      this.reach(player, to, active); this.pluck(player, to, gems[i] ?? 0);
    }
    this.goals[player] = null; a.mood = good ? 'cheer' : 'sad';
  }

  private endMini() {
    this.mini?.dispose(); this.mini = null; this.group.visible = true; this.hud.root.classList.remove('away');
    audio.scene('board'); this.surroundings(Infinity); this.engine.snap(this.pose()); this.engine.follow(this.pose, 3);
  }

  private async celebrate(winner: number) {
    const { tl } = this, a = this.actors[winner];
    this.active = winner; this.counting = null; this.refresh();
    this.actors.forEach((o, i) => { o.mood = i === winner ? 'cheer' : 'sad'; });
    if (this.overview) this.toggleMap();
    this.ended = true; this.hud.finish();
    audio.play('win'); audio.scene('win');
    void a.leap(tl, { height: 2, air: 0.8, spin: 1, yaw: 0.1 });
    // Winnaar links naast het uitslagbord, of erboven op een smal scherm.
    const f = this.engine.fit, { aspect } = this.engine.camera, tall = aspect < 1.15, side = tall ? 0 : aspect > 2 ? 7.2 : 4.8;
    void this.engine.fly(1.8, () => ({ pos: a.position.clone().add(new Vector3(side - 1, 5.5 * f, 21 * f)), look: a.position.clone().add(new Vector3(side, tall ? 0.5 : 4.9, -2)) }), 0, tl);
    for (let i = 0; i < 6; i++) { this.fx.confetti(a.position.clone().add(new Vector3((i % 3 - 1) * 3.4, 1, -1))); await tl.wait(0.45); }
    this.hud.results(standings(this.shown, winner).map((i) => ({ def: this.actors[i].def, name: this.name(i), human: this.link.human(i), left: this.shown[i], spins: this.match.state.players[i].spins })), this.portraits, { label: this.link.online ? 'Terug naar de kamer' : 'Nog een race', run: () => this.exit(true) }, () => this.exit(false));
  }

  update(dt: number, time: number) {
    if (!this.intro) this.tl.speed = settings.speed;
    // Online loopt het spel door terwijl iemand het menu open heeft.
    if (!this.hud.paused || this.link.online) this.tl.update(dt);
    if (this.mini) { if (!this.hud.paused || this.link.online) this.mini.update(dt, time); return; }
    for (const a of this.actors) a.update(dt, time);
    for (const d of this.dice) d.update(dt, this.engine.camera);
    this.items.update(dt, time); this.wheel.update(dt, time); this.fx.update(dt, this.engine.camera); this.spots.update(dt, this.overview, this.engine.camera.position, this.actors, this.arrows);
    if (this.dice.some((d) => d.visible) && Math.sin(time * 22) > 0.97) audio.play('dice');
    this.arrows.forEach((m, i) => {
      if (!m.visible) return this.auras.hide(ROUTE + i);
      const k = Math.sin(time * 2.6 + i * 1.4);
      m.position.y = m.userData.y + k * 0.16; m.rotation.y = time * 0.8; m.scale.setScalar(1.08 + k * 0.03);
      this.tmp.copy(m.position).setY(m.userData.y - 2.05);
      this.auras.put(ROUTE + i, SHAPE.aura, this.tmp, this.spin(time * 0.35), 3 - k * 0.22, 0.95);
    });
    this.goals.forEach((at, i) => { if (at && !this.overview) this.auras.put(GOAL + i, SHAPE.aura, this.tmp.copy(at).setY(at.y + 0.1), this.spin(time * 0.5), 3 + Math.sin(time * 9) * 0.25, 0.9); else this.auras.hide(GOAL + i); });
    // Zachte krans onder wie aan de beurt is
    this.glow = lerp(this.glow, this.intro || this.overview || this.shot || this.shop || this.match.state.phase === 'over' ? 0 : 1, 1 - Math.exp(-dt * 5));
    const me = this.actors[this.active].position;
    if (this.glow > 0.02) this.auras.put(ACTIVE, SHAPE.aura, this.tmp.set(me.x, this.ground + 0.09, me.z), this.spin(time * 0.3), 2.3 + Math.sin(time * 2.4) * 0.08, this.glow * 0.9); else this.auras.hide(ACTIVE);

    this.surroundings(dt); const p = me;

    if (this.counting !== null && !this.overview && !this.choosing) {
      const v = this.tmp.copy(p).setY(p.y + (this.actors[this.active].mood === 'sit' ? 3.3 : 2.5)).project(this.engine.camera);
      this.hud.setCount(this.counting, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight);
    } else this.hud.setCount(null);
    this.hud.setMarkers(this.overview ? this.actors.map((a) => { const v = this.tmp.copy(a.position).project(this.engine.camera); return { x: (v.x * 0.5 + 0.5) * innerWidth, y: (-v.y * 0.5 + 0.5) * innerHeight }; }) : null, this.active);
  }

  /** Opent het grotdak rond de actieve speler en past licht en mist aan. Met `Infinity` meteen, zonder overgang. */
  private surroundings(dt: number) {
    const p = this.actors[this.watched ?? this.active].position, inCave = !this.overview && p.x > -6 && p.x < 32 && p.z > -11.5 && p.z < 1, k = (rate: number) => 1 - Math.exp(-dt * rate * this.tl.speed);
    shared.uCut.value.lerp(p, k(6));
    shared.uCutRadius.value = lerp(shared.uCutRadius.value, inCave ? 26 : 0, k(4));
    this.world.light.dim = lerp(this.world.light.dim, inCave ? 1 : 0, k(3));
    // Van grote hoogte moet de mist wijken; op smalle schermen hangt de kaartcamera nog hoger.
    this.world.light.reach = lerp(this.world.light.reach, this.overview ? 2.6 * this.engine.fit : this.intro ? 2 : 1, k(3));
  }
  /** Gewoon daglicht, voor alles buiten het speelbord. */
  private daylight() { Object.assign(this.world.light, { dim: 0, reach: 1 }); shared.uCutRadius.value = 0; }

  private spin(a: number) { return TURNED.setFromAxisAngle(UP, a).multiply(FLAT); }

  dispose() {
    this.alive = false; this.asking++; this.tl.clear(); this.engine.cancelFlight();
    this.mini?.dispose(); this.mini = null; this.big?.dispose(); this.big = null; this.shop?.clear(); this.link.onSeat = () => {}; this.link.close();
    this.engine.camera.remove(this.wheel); this.wheel.dispose();
    this.offs.forEach((f) => f());
    if (this.overview) this.world.setOverview(false);
    this.daylight(); this.engine.background = false;
    this.world.gems.heroes = []; this.world.scene.remove(this.group); this.fx.dispose(); this.items.dispose(); this.auras.dispose(); this.spots.dispose(); this.dice.forEach((d) => d.dispose()); this.actors.forEach((a) => a.dispose()); this.hud.root.remove();
  }
}
