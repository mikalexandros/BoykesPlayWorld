import { Group, Vector3 } from 'three';
import { Actor } from '../characters/Actor';
import { audio, type Sound } from '../core/audio';
import type { Outcome } from '../game/minigame-rules';
import { createMini } from '../game/minigames';
import type { MiniCue, MiniGame } from '../game/minigames/base';
import type { MiniId } from '../game/minigames/list';
import { CATALOG } from '../minigames/catalog';
import { beside, Flow, type RunOptions } from '../minigames/flow';
import { Thumbs } from '../minigames/thumbs';
import type { LiveMessage } from '../net/link';
import { shared } from '../world/materials';
import type { World } from '../world/World';
import { createView } from './minigames';
import { Stage } from './minigames/stage';
import { ARENA, type MiniView, type Room } from './minigames/view';
import './minigames/themes.css';

const SOUND: Partial<Record<MiniCue['kind'], Sound>> = { jump: 'jump', out: 'splash', climb: 'climb', bonk: 'bonk', top: 'boost', stop: 'aim', round: 'count', turn: 'hop', catch: 'catch', gold: 'gold', hurt: 'bonk' };
const CALL = { count: 'count', go: 'go', end: 'finish', win: 'fanfare', fail: 'aww' } satisfies Record<string, Sound>;
/** Hoe vaak de eigen stand naar de anderen gaat, hoelang we op een stil apparaat wachten, en na afloop op de laatste standen. */
const SEND_EVERY = 0.1, SILENT = 5, LINGER = 0.9, PATIENCE = 6;
const UP = new Vector3(0, 1, 0);

export interface MiniOptions extends RunOptions<MiniId> {
  world: World;
  /** Het toneel is van de minigame (`this`), of weer van het bord (`null`). Wie het toneel heeft, krijgt elk beeld `update`. */
  stage?: (mini: MiniScene | null) => void;
}

/**
 * Speelt een strandspel in de wereld zelf, op het water bij de archipel. De regels staan in `game/minigames`, het beeld in een `MiniView`;
 * hier lopen de twee klokken: die van de regels volgt altijd de echte tijd, die van het beeld mag even stilstaan of vertragen (zie `Stage`).
 */
export class MiniScene extends Flow<MiniId> {
  protected declare pads: Thumbs; protected declare o: MiniOptions;
  protected override readonly cut = 'De rest is al klaar!';
  private game: MiniGame; private view!: MiniView; private stage!: Stage; private group = new Group();
  private skill: number[]; private heard: number[]; private finals: boolean[];
  private sent = 0; private wait = 0; private closed = false; private space: Room & { key: string } = { key: '', top: 0, right: 0, bottom: 0, left: 0 };
  /** Licht en camera van voor de minigame. */
  private before: (() => void) | null = null;

  constructor(o: MiniOptions) {
    super(o);
    const { players, game, seed } = o.setup;
    this.game = createMini(game, players.length, seed);
    this.skill = players.map(() => 0.3 + Math.random() * 0.5); this.heard = players.map(() => 0); this.finals = players.map(() => false);
    this.claim();
    // Meteen luisteren: een ander apparaat kan al spelen terwijl het hier nog laadt.
    if (o.link) o.link.onLive = this.hear;
  }

  protected get camera() { return this.o.engine.camera; }
  protected get over() { return this.game.done; }
  protected async load() {}

  /** Over welke plekken beslist dit apparaat? Zonder verbinding over allemaal. */
  private claim() { this.o.setup.players.forEach((p, i) => { this.game.owned[i] = this.o.link?.owns(p) ?? true; }); }

  protected build() {
    const { engine, world, setup, portraits, stage } = this.o, { light, scene } = world;
    // Viel er tijdens de loting iemand weg, dan speelt de host die plek.
    this.claim();
    const mood = { ...light }, goal = engine.goal;
    this.before = () => { Object.assign(light, mood); light.update(0); engine.snap(goal()); engine.goal = goal; };
    this.pads = new Thumbs(this.cast, CATALOG[setup.game].controls.a!, portraits, engine.renderer.domElement, (seat) => this.press(seat));
    this.ui.root.append(this.pads.root);
    const actors = this.cast.map((c) => new Actor(c.def));
    this.stage = new Stage(this.game, actors, engine, world, () => this.room(), this.tl, () => this.view.pose());
    this.view = createView(this.stage);
    this.group.add(...actors, this.view.group, this.stage.fx); scene.add(this.group);
    Object.assign(light, { dim: 0, reach: 1 }); light.snap(this.view.light); shared.uCutRadius.value = 0;
    audio.hold = false; audio.scene('mini', setup.game);
    stage?.(this);
    this.view.update(0, engine.time); this.stage.shot.home(0);
  }

  /** Wat er vrij is: naast de uitleg, en daarna tussen de standen bovenaan en de knoppen onderaan. */
  private room(): Room {
    const h = innerHeight, tall = innerWidth / h < 1.15, early = this.phase === 'intro', key = `${innerWidth} ${h} ${early}`, { root } = this.pads;
    if (key !== this.space.key) this.space = { key, ...(early ? beside() : { top: tall ? h * 0.17 : Math.min(84, h * 0.2), bottom: root.childElementCount ? Math.min(h * 0.4, h - root.getBoundingClientRect().top + 6) : h * 0.05, left: 0, right: 0 }) };
    return this.space;
  }

  protected override arrive() {
    const { stage, view } = this, { shot } = stage;
    void (view.arrive?.() ?? this.sweep()).then(() => { if (this.alive && this.phase === 'intro') shot.home(0.8); });
  }
  /** Zonder eigen aankomst: van opzij en van hogerop in één zwaai naar de speelstand. */
  private async sweep() {
    const { pos, look } = this.view.pose(), from = pos.clone().sub(look), at = (turn: number, far: number, up: number) => from.clone().applyAxisAngle(UP, turn).multiplyScalar(far).add(look).setY(pos.y * up + 1.5);
    await this.stage.shot.path(4.2, { cut: true, pos: [at(-0.85, 0.62, 0.55), at(-0.5, 0.95, 1.1), at(-0.16, 1.1, 1.15), pos.clone()], look: [look.clone().lerp(ARENA, 0.4), look.clone(), look.clone(), look.clone()] });
  }
  protected override begin() { this.stage.hurry(); this.stage.shot.home(0.9); }

  protected sound(what: keyof typeof CALL) { audio.play(CALL[what]); }
  protected result() { return this.game.result(); }
  protected override settle() { return this.until(() => this.closed || this.behind); }

  protected celebrate(winners: number[], { winner }: Outcome) {
    const { actors, fx, crowd } = this.stage;
    actors.forEach((a, i) => { a.gait = 'none'; a.mood = winners.includes(i) ? 'cheer' : 'sad'; });
    for (const seat of winners) fx.confetti(actors[seat].position.clone());
    crowd.react(winner === null ? 'good' : 'wild', actors[winners[0]]?.position);
    this.view.finish(winners);
  }

  /** De punten van een strandspel zeggen alleen wie eerder is; in de uitslag staat het getal dat er in beeld stond. */
  protected override tally() { return this.cast.map(({ seat }) => this.view.score(seat).points); }

  protected skip() {
    const { game, view } = this;
    while (!game.done) { game.advance(1 / 60); this.bots(); }
    // Van alles wat er in één klap gebeurde, telt voor het beeld alleen hoe het afliep.
    for (const c of game.drain()) if (c.kind === 'out' || c.kind === 'top') view.cue(c);
  }

  protected strike() {
    const { link, engine, world } = this.o;
    world.scene.remove(this.group); this.view?.dispose(); this.stage?.dispose(); engine.cancelFlight();
    audio.tension(0); audio.scene(link ? 'board' : 'menu');
    this.before?.(); this.o.stage?.(null);
  }

  override dispose() {
    super.dispose();
    const { link } = this.o;
    if (link?.onLive === this.hear) link.onLive = () => {};
  }

  override seatLost(player: number) {
    super.seatLost(player);
    const seat = this.o.setup.players.indexOf(player);
    if (seat >= 0 && this.o.link?.owns(player)) this.game.owned[seat] = true;
  }

  private hear = (m: LiveMessage) => {
    const { key } = this.o, seat = this.o.setup.players.indexOf(m.player);
    if (m.key !== key || seat < 0 || this.game.owned[seat] || !Array.isArray(m.data)) return;
    this.heard[seat] = this.game.time;
    this.game.restore(seat, m.data);
    if (m.final) this.finals[seat] = true;
  };
  private share(seat: number, final = false) {
    const { link, key = '', setup } = this.o;
    if (link?.online && this.game.owned[seat]) link.live({ key, player: setup.players[seat], data: this.game.snapshot(seat), final });
  }
  private press(seat: number) { const did = this.game.press(seat); if (did) this.share(seat); return did; }
  private bots() { const { game, o } = this; for (let i = 0; i < game.seats; i++) if (game.owned[i] && !(o.link ? o.link.human(o.setup.players[i]) : this.cast[i].human) && game.bot(i, this.skill[i], Math.random)) this.press(i); }

  /** De regels, met de echte tijd. Na afloop volgt nog een staartje waarin iedereen zijn laatste stand doorgeeft. */
  private rules(dt: number) {
    const { game } = this, { link } = this.o;
    if (!game.done) {
      game.advance(dt); this.bots();
      this.sent += dt;
      if (this.sent > SEND_EVERY) { this.sent = 0; for (let i = 0; i < game.seats; i++) this.share(i); }
      // Een apparaat dat niets meer van zich laat horen, telt als stilstaan.
      if (link?.host) for (let i = 0; i < game.seats; i++) if (!game.owned[i] && !this.finals[i] && game.time - this.heard[i] > SILENT) game.owned[i] = true;
      return;
    }
    if (this.wait === 0) for (let i = 0; i < game.seats; i++) this.share(i, true);
    this.wait += dt;
    this.closed = this.wait > LINGER && (!link?.host || this.wait > PATIENCE || game.owned.every((o, i) => o || this.finals[i]));
  }

  protected refresh() {
    const early = this.phase === 'intro', { clock = null, label = '' } = this.view.board?.() ?? {};
    const live = this.cast.map((_, i) => { const s = { out: false, ...this.view.score(i) }; this.pads.rest(i, s.out && this.phase === 'play'); return s; });
    this.ui.update(live, [], early ? null : clock, early ? '' : label, null);
  }

  update(dt: number, time: number) {
    if (!this.alive || this.halted || !this.view) return;
    const passed = this.tick(dt), { game, stage, view, phase } = this;
    if (phase === 'play' || (phase === 'outro' && !this.closed)) this.rules(passed);
    if (phase === 'play') { this.pads.poll(); this.refresh(); audio.tension(game.done ? 0 : view.tension?.() ?? 0); }
    for (const c of game.drain()) { const s = SOUND[c.kind]; if (s) audio.play(s, c.kind === 'climb' || c.kind === 'stop' ? c.value : c.seat); view.cue(c); }
    const step = stage.advance(passed);
    if (step > 0) view.update(step, time);
    stage.settle(passed, step, time);
    this.tock(dt);
  }
}
