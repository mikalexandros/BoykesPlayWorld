import { Group } from 'three';
import { Actor } from '../characters/Actor';
import { characterById } from '../characters/roster';
import { audio, type Sound } from '../core/audio';
import type { Engine } from '../core/Engine';
import { Timeline } from '../core/tween';
import { prizeGems } from '../game/items';
import type { MiniRound } from '../game/match';
import { createMini } from '../game/minigames';
import type { MiniCue, MiniGame, Outcome } from '../game/minigames/base';
import { miniInfo } from '../game/minigames/list';
import type { Link, LiveMessage } from '../net/link';
import { MiniHud } from '../ui/minihud';
import type { Portraits } from '../ui/screens';
import type { GoodsIcons } from '../world/goods';
import type { World } from '../world/World';
import { createView } from './minigames';
import type { MiniView } from './minigames/view';
import { Particles } from './Particles';

const SOUND: Partial<Record<MiniCue['kind'], Sound>> = { jump: 'jump', out: 'splash', climb: 'climb', bonk: 'bonk', top: 'boost', stop: 'aim', round: 'count', turn: 'hop', catch: 'catch', gold: 'gold', hurt: 'bonk', warn: 'gasp', look: 'whistle', drop: 'aim', hit: 'hit', tok: 'tick', puff: 'pop' };
/** Hoe vaak de eigen stand naar de anderen gaat, en hoelang we op een stil apparaat wachten. */
const SEND_EVERY = 0.1, SILENT = 5;

/** Speelt één minigame, van uitleg tot uitslag. De regels zitten in `game/minigames`, het decor in een `MiniView`. */
export class MiniScene {
  readonly hud: MiniHud;
  private game: MiniGame; private view: MiniView;
  private actors: Actor[]; private group = new Group(); private fx = new Particles(); private tl = new Timeline();
  private skill: number[]; private running = false; private sent = 0;
  private heard: number[]; private finals: boolean[];
  private finish: (() => void) | null = null;
  private alive = true;

  constructor(private engine: Engine, private world: World, private link: Link, private round: MiniRound, private key: string, portraits: Portraits, icons: GoodsIcons) {
    const { players } = round, seats = players.map((p) => link.config.seats[p]);
    this.game = createMini(round.game, players.length, round.seed);
    players.forEach((p, i) => { this.game.owned[i] = link.owns(p); });
    this.skill = players.map(() => 0.3 + Math.random() * 0.5); this.heard = players.map(() => 0); this.finals = players.map(() => false);
    this.actors = seats.map((s) => new Actor(characterById(s.character)));
    this.view = createView({ game: this.game, actors: this.actors, engine, world, tl: this.tl, fx: this.fx });
    this.group.add(...this.actors, this.view.group, this.fx);
    world.scene.add(this.group);
    this.hud = new MiniHud(miniInfo(round.game), seats.map((s, i) => ({ def: this.actors[i].def, name: s.name, local: s.human && link.owns(players[i]) })), portraits, icons, round.prize === 'duel');
    link.onLive = (m) => this.receive(m);
    this.view.update(0, engine.time); engine.snap(this.view.pose());
  }

  /** Speelt het spel uit. Alleen de host kent de definitieve uitslag; weg halverwege geeft niets. */
  async run(): Promise<Outcome | null> {
    const { hud, tl } = this;
    this.labels();
    // Wie te lang wacht met 'Klaar!' houdt online de rest niet tegen: het sein gaat dan vanzelf.
    void hud.intro().then(() => { if (this.alive) this.link.ready(this.key); });
    await this.link.opened(this.key);
    if (!this.alive) return null;
    hud.clearCenter();
    for (const n of ['3', '2', '1']) { hud.shout(n); audio.play('count'); await tl.wait(0.75); }
    hud.shout('Go!'); audio.play('go'); void tl.wait(0.7).then(() => hud.clearCenter());
    this.running = true;
    hud.play((seat) => { if (this.running && this.game.press(seat)) this.share(seat); });
    await new Promise<void>((r) => { this.finish = r; });
    hud.stop();
    return this.game.outcome(this.round.players);
  }

  /** Toont de uitslag die voor iedereen geldt. */
  async showResult({ ranking, places }: Outcome) {
    const { players, prize } = this.round, { seats } = this.link.config, spinner = seats[players[0]].name;
    const scores = ranking.map((p, i) => ({ seat: players.indexOf(p), place: places[i], gems: prizeGems(prize, places[i]) })), best = scores.filter((s) => !s.place).map((s) => s.seat), tie = best.length > 1;
    this.actors.forEach((a, i) => { a.gait = 'none'; a.mood = best.includes(i) ? 'cheer' : 'sad'; });
    for (const seat of best) this.fx.confetti(this.actors[seat].position.clone());
    this.hud.result(scores, tie ? 'Gelijkspel!' : `${seats[ranking[0]].name} wint!`, scores[0].seat ? `Geen schelp voor ${spinner}, wel gems!` : tie ? `De schelp is voor ${spinner}, want die draaide.` : 'Tijd voor een schatschelp!');
    await this.tl.wait(3.2);
  }

  private receive(m: LiveMessage) {
    const seat = this.round.players.indexOf(m.player);
    if (m.key !== this.key || seat < 0 || this.game.owned[seat] || !Array.isArray(m.data)) return;
    this.heard[seat] = this.game.time;
    this.game.restore(seat, m.data);
    if (m.final) this.finals[seat] = true;
  }
  private share(seat: number, final = false) { if (this.link.online && this.game.owned[seat]) this.link.live({ key: this.key, player: this.round.players[seat], data: this.game.snapshot(seat), final }); }
  private labels() { for (let i = 0; i < this.game.seats; i++) this.hud.setLabel(i, this.game.label(i)); }

  /** Iemand viel weg: de host speelt die plek verder als bot. */
  seatLost(player: number) { const seat = this.round.players.indexOf(player); if (seat >= 0 && this.link.owns(player)) this.game.owned[seat] = true; }

  private wait = 0;
  update(dt: number, time: number) {
    const { game, link } = this;
    if (this.running) {
      if (!game.done) {
        game.advance(dt);
        for (let i = 0; i < game.seats; i++) if (game.owned[i] && !link.human(this.round.players[i]) && game.bot(i, this.skill[i], Math.random) && game.press(i)) this.share(i);
        this.sent += dt;
        if (this.sent > SEND_EVERY) { this.sent = 0; for (let i = 0; i < game.seats; i++) this.share(i); }
        // Een apparaat dat niets meer van zich laat horen, telt als stilstaan.
        if (link.host) for (let i = 0; i < game.seats; i++) if (!game.owned[i] && !this.finals[i] && game.time - this.heard[i] > SILENT) game.owned[i] = true;
      } else {
        if (this.wait === 0) for (let i = 0; i < game.seats; i++) this.share(i, true);
        this.wait += dt;
        if (this.wait > 0.9 && (!link.host || this.wait > 6 || game.owned.every((o, i) => o || this.finals[i]))) { this.running = false; this.finish?.(); }
      }
      this.labels();
    }
    for (const c of game.drain()) { const s = SOUND[c.kind]; if (s) audio.play(s, c.kind === 'climb' || c.kind === 'stop' ? c.value : c.seat); this.view.cue(c); }
    this.tl.update(dt);
    this.view.update(dt, time);
    for (const a of this.actors) a.update(dt, time);
    this.fx.update(dt, this.engine.camera);
  }

  dispose() {
    this.alive = false; this.running = false; this.link.onLive = () => {}; this.tl.clear();
    this.world.scene.remove(this.group); this.view.dispose(); this.fx.dispose(); this.actors.forEach((a) => a.dispose()); this.hud.dispose();
  }
}
