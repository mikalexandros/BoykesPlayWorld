import { ConeGeometry, Group, Mesh, Vector3, type Fog } from 'three';
import { Actor } from '../characters/Actor';
import { characterById } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
import { clamp, lerp } from '../core/noise';
import { settings } from '../core/settings';
import { ease, Timeline } from '../core/tween';
import { chooseRoute } from '../game/ai';
import { distancesToFinish } from '../game/board';
import { DEFAULT_RULES, Match, type GameEvent } from '../game/match';
import { Hud, type RouteOption } from '../ui/hud';
import type { Portraits } from '../ui/screens';
import { part } from '../world/geo';
import { MAT, shared } from '../world/materials';
import type { World } from '../world/World';
import { Dice } from './Dice';
import { Particles } from './Particles';

const ROUTE_COLORS = ['#ffb82e', '#2cc4b6'];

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
  private arrows: Mesh[];
  private overview = false; private pan = new Vector3(-6, 0, -14); private drag: { x: number; y: number } | null = null;
  private counting: number | null = null;
  private alive = true;
  private choosing = false;
  private intro = true;
  private tmp = new Vector3();
  private readonly offs: (() => void)[] = [];

  constructor(private engine: Engine, private world: World, private portraits: Portraits, private exit: (again: boolean) => void, seed = (Math.random() * 2 ** 31) | 0) {
    const { board } = world.map;
    this.match = new Match(board, 4, seed, { ...DEFAULT_RULES, tileEffects: settings.tileEffects });
    this.dist = distancesToFinish(board);
    this.actors = settings.characters.map((id) => new Actor(characterById(id)));
    const cone = part(new ConeGeometry(0.62, 1.1, 4), 0xffffff, 0xffffff, { r: [Math.PI, 0, 0], sharp: true });
    this.arrows = ROUTE_COLORS.map((c) => { const m = new Mesh(cone, MAT.glow.clone()); m.material.onBeforeCompile = MAT.glow.onBeforeCompile; m.material.customProgramCacheKey = MAT.glow.customProgramCacheKey; m.material.color.set(c); m.visible = false; return m; });
    this.actors.forEach((a, i) => { a.position.copy(this.slot(i)); a.rotation.y = 1.2; });
    this.group.add(...this.actors, this.dice, this.fx, ...this.arrows);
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

  private get current() { return this.match.state.current; }
  /** Wie er in beeld is. `Match` zet de beurt al door voordat de zetten van deze speler zijn afgespeeld. */
  private star = 0;
  private left(id: number) { return this.dist[this.match.state.players[id].tile]; }
  private refresh(active = this.current) { this.hud.setPlayers(active, this.actors.map((_, i) => this.left(i))); }

  /** Plek op een vakje: alleen in het midden, samen in een kring. */
  private slot(player: number, tile = this.match.state.players[player].tile): Vector3 {
    const here = this.match.state.players.filter((p) => p.tile === tile || p.id === player).map((p) => p.id), n = here.length, p = this.world.tilePos(tile);
    if (n === 1) return p;
    const a = here.indexOf(player) / n * Math.PI * 2 + 0.6, r = tile === 0 ? 1.25 : 0.86;
    return p.add(new Vector3(Math.cos(a) * r, 0, Math.sin(a) * r));
  }

  private pose = (): Pose => {
    const f = this.engine.fit;
    if (this.overview) return { pos: new Vector3(this.pan.x, 158 * f, this.pan.z + 92 * f), look: this.pan.clone() };
    const a = this.actors[this.star].position, ahead = this.world.map.board.tiles[this.match.state.players[this.star].tile].next[0];
    const lead = ahead === undefined ? new Vector3() : this.world.tilePos(ahead).sub(a).setY(0).clampLength(0, 1.8);
    // Bij een routekeuze zoomt de camera uit en schuift het personage omhoog, vrij van de keuzekaarten.
    const c = this.choosing ? 1 : 0, look = a.clone().add(lead.multiplyScalar(1 - c)).add(new Vector3(0, 0.9, -1.2 + c * 4));
    return { pos: look.clone().add(new Vector3(0, (11.5 + c * 4.5) * f, (16.5 + c * 3) * f)), look };
  };

  private toggleMap() {
    if (this.intro) return;
    this.overview = !this.overview;
    if (this.overview) this.pan.set(this.actors[this.star].position.x * 0.35, 0, clamp(this.actors[this.star].position.z, -40, 20) * 0.3 - 8);
    this.world.setOverview(this.overview);
    this.hud.setMap(this.overview);
    this.engine.follow(this.pose, this.overview ? 3.5 : 3);
  }
  back() { if (this.overview) this.toggleMap(); }

  async run() {
    const { engine, tl } = this, end = this.world.tilePos(this.world.map.board.finish), at = (x: number, y: number, z: number, lx: number, ly: number, lz: number) => () => ({ pos: new Vector3(x, y, z), look: new Vector3(lx, ly, lz) });
    this.actors.forEach((a) => { a.mood = 'cheer'; });
    this.hud.waitSkip(() => { tl.speed = 14; });
    this.hud.say('Wie bereikt als eerste de gouden kokosnoot?', '#ffd23f', 3400);
    await engine.fly(3, at(end.x + 4, end.y + 9, end.z + 24, end.x, end.y + 4, end.z - 4), 12, tl);
    await tl.wait(1);
    await engine.fly(2.6, at(-28, 22, 14, -30, 0, -14), 6, tl);
    await engine.fly(2.2, this.pose, 8, tl);
    this.hud.clear();
    this.intro = false;
    engine.follow(this.pose, 3);
    this.actors.forEach((a) => { a.mood = 'idle'; });
    while (this.alive && this.match.state.phase !== 'over') await this.turn();
  }

  private async turn() {
    const { tl } = this, me = this.current, actor = this.actors[me], human = settings.humans[me];
    this.star = me;
    this.refresh();
    actor.mood = 'ready';
    this.hud.say(human ? `${actor.def.name} is aan de beurt` : `${actor.def.name} gaat gooien`, actor.def.color);
    audio.play('turn');
    await tl.wait(human ? 0.35 : 0.7);
    await this.dice.appear(tl, actor.position.clone().add(new Vector3(0, 4.05, 0)));
    if (human) await this.hud.waitRoll(actor.def.name); else await tl.wait(0.65);
    if (!this.alive) return;
    let events = this.match.dispatch({ type: 'roll', player: me });
    for (;;) {
      const choice = await this.play(events);
      if (!choice || !this.alive) break;
      events = this.match.dispatch({ type: 'choose', player: me, to: await this.pickRoute(me, choice) });
    }
  }

  /** Speelt events op volgorde af. Geeft het keuze-event terug als de speler een route moet kiezen. */
  private async play(events: GameEvent[]): Promise<Extract<GameEvent, { type: 'choice' }> | null> {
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
          audio.play('hit'); this.fx.burst(this.dice.position, [0xffffff, 0xffe28a], { count: 14, speed: 5, up: 3, size: 0.14, life: 0.4, gravity: 4 });
          const reveal = this.dice.reveal(tl, e.value);
          await leap; this.fx.dust(actor.position);
          await reveal;
          this.counting = e.value;
          break;
        }
        case 'step':
          // Rennen over het pad, en met een sprong op het laatste vakje landen.
          if (e.left) await this.runTo(e.player, e.to); else await this.hop(e.player, e.to, 0.5, 1.5);
          this.counting = e.left || null; audio.play('hop', e.left); break;
        case 'choice': return e;
        case 'effect': {
          this.counting = null;
          const good = e.amount > 0;
          this.hud.say(good ? `Meegevoerd: ${e.path.length} vooruit` : `Uitgegleden: ${e.path.length} terug`, good ? '#2cc4b6' : '#ff6b4a');
          audio.play(good ? 'boost' : 'slip');
          actor.mood = good ? 'cheer' : 'slip';
          await tl.wait(0.55);
          if (good) actor.mood = 'idle';
          for (const to of e.path) await (good ? this.hop(e.player, to, 0.36, 1.1, 0.05) : this.slide(e.player, to));
          actor.mood = good ? 'cheer' : 'sad';
          await tl.wait(good ? 0.6 : 0.9);
          actor.mood = 'idle';
          break;
        }
        case 'turn': {
          // De beurt is al door; toon eerst het eindresultaat van de vorige speler.
          this.counting = null;
          this.refresh((e.player + 3) % 4);
          await Promise.all([this.settle(), tl.wait(0.5)]);
          break;
        }
        case 'won': await this.celebrate(e.player); break;
      }
    }
    return null;
  }

  /** Hoogte van de grond onderweg: de rechte lijn tussen twee vakjes, tenzij het terrein daarboven uitkomt. */
  private ground(p: Vector3) { p.y = Math.max(p.y, this.world.terrain.height(p.x, p.z) + 0.03); }

  private async runTo(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.world.tilePos(to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(end.x - from.x, end.z - from.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    a.gait = 'run';
    await this.tl.tween(0.42, (t) => { a.position.lerpVectors(from, end, t); this.ground(a.position); a.rotation.y = yaw0 + turn * Math.min(1, t * 2.5); }, ease.linear);
    a.gait = 'none'; this.fx.dust(end);
  }

  private async hop(player: number, to: number, air: number, height: number, crouch = 0.12) {
    const a = this.actors[player], end = this.world.tilePos(to);
    await a.leap(this.tl, { to: end, height, air, crouch, yaw: Math.atan2(end.x - a.position.x, end.z - a.position.z) });
    this.fx.dust(end);
  }

  /** Achteruit wegglijden, met het gezicht nog naar voren. */
  private async slide(player: number, to: number) {
    const a = this.actors[player], from = a.position.clone(), end = this.world.tilePos(to), yaw0 = a.rotation.y;
    const yaw = Math.atan2(from.x - end.x, from.z - end.z), turn = Math.atan2(Math.sin(yaw - yaw0), Math.cos(yaw - yaw0));
    await this.tl.tween(0.26, (t) => { a.position.lerpVectors(from, end, t); this.ground(a.position); a.rotation.y = yaw0 + turn * t; }, ease.linear);
    this.fx.dust(end);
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
    this.arrows.forEach((m, i) => { m.visible = !!options[i]; if (options[i]) { m.position.copy(this.world.tilePos(options[i].to)); m.userData.y = m.position.y + 1.7; } });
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
    this.counting = null; this.refresh(winner);
    this.actors.forEach((o, i) => { o.mood = i === winner ? 'cheer' : 'sad'; });
    if (this.overview) this.toggleMap();
    audio.play('win');
    void a.leap(tl, { height: 2, air: 0.8, spin: 1, yaw: 0.1 });
    
    // Winnaar links naast het uitslagbord, of erboven op een smal scherm.
    const f = this.engine.fit, tall = this.engine.camera.aspect < 1.15, side = tall ? 0 : 3.4;
    void this.engine.fly(1.8, () => ({ pos: a.position.clone().add(new Vector3(side - 1, 4 * f, 13 * f)), look: a.position.clone().add(new Vector3(side, tall ? -1.6 : 2.2, -2)) }), 0, tl);
    for (let i = 0; i < 6; i++) { this.fx.confetti(a.position.clone().add(new Vector3((i % 3 - 1) * 3.4, 1, -1))); await tl.wait(0.45); }
    const order = this.actors.map((_, i) => i).sort((p, q) => this.left(p) - this.left(q));
    this.hud.results(order.map((i) => ({ def: this.actors[i].def, human: settings.humans[i], left: this.left(i), rolls: this.match.state.players[i].rolls })), this.portraits, () => this.exit(true), () => this.exit(false));
  }

  update(dt: number, time: number) {
    if (!this.intro) this.tl.speed = settings.speed;
    this.tl.update(dt);
    for (const a of this.actors) a.update(dt, time);
    this.dice.update(dt, this.engine.camera); this.fx.update(dt);
    if (this.dice.visible && Math.sin(time * 22) > 0.97) audio.play('dice');
    this.arrows.forEach((m, i) => { if (m.visible) { m.position.y = m.userData.y + Math.abs(Math.sin(time * 3.4 + i)) * 0.45; m.rotation.y = time * 1.6; } });

    // Grotdak openen rond de actieve speler
    const p = this.actors[this.star].position, inCave = !this.overview && p.x > -6 && p.x < 32 && p.z > -11.5 && p.z < 1;
    shared.uCut.value.lerp(p, 1 - Math.exp(-dt * 6));
    shared.uCutRadius.value = lerp(shared.uCutRadius.value, inCave ? 9.5 : 0, 1 - Math.exp(-dt * 4));
    this.world.dim = lerp(this.world.dim, inCave ? 1 : 0, 1 - Math.exp(-dt * 3));
    const fog = this.world.scene.fog as Fog; fog.near = lerp(fog.near, this.overview || this.intro ? 190 : 95, 1 - Math.exp(-dt * 3));

    if (this.counting !== null && !this.overview) {
      const v = this.tmp.copy(p).setY(p.y + 2.95).project(this.engine.camera);
      this.hud.setCount(this.counting, (v.x * 0.5 + 0.5) * innerWidth, (-v.y * 0.5 + 0.5) * innerHeight);
    } else this.hud.setCount(null);
  }

  dispose() {
    this.alive = false; this.tl.clear(); this.engine.cancelFlight();
    this.offs.forEach((f) => f());
    if (this.overview) this.world.setOverview(false);
    this.world.dim = 0; shared.uCutRadius.value = 0; (this.world.scene.fog as Fog).near = 95;
    this.world.scene.remove(this.group); this.fx.dispose(); this.actors.forEach((a) => a.dispose()); this.hud.root.remove();
  }
}
