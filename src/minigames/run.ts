import { PerspectiveCamera } from 'three';
import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine } from '../core/Engine';
import { reducedMotion, settings } from '../core/settings';
import { Timeline } from '../core/tween';
import type { GameId, MinigameSetup, MiniResult, Outcome } from '../game/minigame-rules';
import type { Link } from '../net/link';
import { button } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { shared } from '../world/materials';
import { CATALOG, loadGame, TEAMS } from './catalog';
import { Controls } from './input';
import { startPlay, type Play } from './net';
import { runToEnd, type Sim } from './sim';
import { Synth } from './synth';
import './ui.css';
import type { Cast, MiniView, StagePhase } from './types';
import { MiniUi } from './ui';

export interface RunOptions {
  engine: Engine;
  setup: MinigameSetup<GameId>;
  /** Alle spelers van de wedstrijd, op volgorde van hun nummer. `local` = een mens op dit apparaat. */
  players: { def: CharacterDef; name: string; human: boolean; local: boolean }[];
  portraits: Portraits;
  /** Element waar de schermen in komen. */
  mount: HTMLElement;
  leave: () => void;
  /** Verbinding van de race en een sleutel die op elk apparaat gelijk is. Zonder verbinding speel je los: geen loting en geen stappen. */
  link?: Link;
  key?: string;
}

/** Bots verschillen per potje een beetje in vaardigheid. */
const skillOf = (seed: number, seat: number) => 0.5 + ((seed >>> (seat * 5)) % 32) / 31 * 0.4;

/** Uitslag van een potje met alleen bots, zonder beeld. */
export async function simulate(setup: MinigameSetup<GameId>): Promise<MiniResult> {
  const { seed, mode, teams, game } = setup;
  return runToEnd((await loadGame(game)).createSim({ seed, mode, teams, bots: teams.map((_, i) => skillOf(seed, i)) }));
}

/** Speelt één minigame van loting tot uitslag. De spelregels zitten in de simulatie, het beeld in de view; dit is de lijm. */
export class MinigameRun {
  readonly ui: MiniUi;
  sim!: Sim; view!: MiniView;
  phase: StagePhase = 'intro';
  private cast: Cast[]; private camera = new PerspectiveCamera(40, 1, 0.1, 600);
  private synth = new Synth(); private controls!: Controls; private tl = new Timeline(); private flow!: Play;
  private phaseT = 0; private halted = false; private alive = true;
  /** Beeld en geluid zijn van deze minigame. */
  private staged = false;
  private waits: { test: () => boolean; done: () => void }[] = []; private last = performance.now(); private quiet = false;
  /** 1 = er staat een venster open en de scène schuift opzij, 0 = de scène staat in het midden. */
  private aside = 1; private panel = true;

  constructor(private o: RunOptions) {
    const { setup, players } = o, teams = TEAMS[setup.mode];
    this.cast = setup.players.map((player, seat) => {
      const { def, name, local } = players[player], team = setup.teams[seat];
      return { seat, player, def, name, human: local, team, color: def.color, teamColor: teams?.[team]?.color ?? def.color };
    });
    this.ui = new MiniUi(setup, this.cast, o.portraits, this.online);
  }

  private get practice() { return !this.o.link; }
  private get online() { return !!this.o.link?.online; }
  private get botsOnly() { return !this.o.setup.players.some((p) => this.o.players[p].human); }
  /** Niemand op dit apparaat doet mee: het verhaal loopt dan vanzelf door. */
  private get watching() { return !this.cast.some((c) => c.human); }

  /** Speelt tot de simulatie klaar is. Geeft de uitslag, of null als de speler de race verliet. */
  async play(): Promise<MiniResult | null> {
    const { engine, setup, mount, link, key = '' } = this.o, { seed, mode, teams } = setup, still = reducedMotion();
    mount.append(this.ui.root);
    this.staged = audio.hold = true; this.synth.fx('reveal');
    const loading = loadGame(setup.game);
    loading.catch(() => {});
    if (!this.practice) await this.ui.reveal(still);
    const game = await loading;
    if (!this.alive) return null;
    this.synth.fx('whoosh');
    await this.ui.cover(true);
    if (!this.alive) return null;

    this.controls = new Controls(this.cast, CATALOG[setup.game].controls, engine.renderer.domElement, mode === 'onevsthree' ? teams.indexOf(0) : -1);
    this.ui.root.append(this.controls.root);
    // Elk apparaat begint met dezelfde bezetting, ook als er tijdens het laden iemand wegviel. Daarna pas neemt een bot het over.
    this.sim = game.createSim({ seed, mode, teams, bots: setup.players.map((p, i) => (link?.crowd[p] ?? this.o.players[p].human ? null : skillOf(seed, i))) });
    this.flow = startPlay(this.sim, link?.online ? { link, key, players: setup.players } : undefined);
    setup.players.forEach((p, i) => { if (this.sim.config.bots[i] === null && !this.o.players[p].human) this.seatLost(p); });
    this.view = game.createView({ sim: this.sim, setup, cast: this.cast, camera: this.camera, renderer: engine.renderer, synth: this.synth, quality: settings.quality, still, layer: this.ui.layer, say: (t, c, ms) => this.ui.say(t, c, ms) });
    engine.show({ scene: this.view.scene, camera: this.camera, toneMapping: this.view.toneMapping, exposure: this.view.exposure, update: (dt, time) => this.update(dt, time) });
    this.ui.closeBox();
    // Twee beelden achter de cirkel, zodat het opbouwen niet als haperen te zien is.
    await this.tl.wait(0.05); await this.tl.wait(0.05);
    if (!this.alive) return null;
    this.ui.tools.append(button('Pauze', () => this.pause(), 'small', { 'data-back': true }));
    void this.ui.cover(false);
    this.refresh();
    const started = this.ui.intro(this.controls, this.watching, this.practice ? () => this.o.leave() : undefined);
    // Online begint iedereen tegelijk. Wie heel lang wacht met Start houdt de rest niet tegen: het sein gaat dan vanzelf.
    if (link) {
      let open = false;
      void started.then(() => { if (this.alive) link.ready(key); }); void link.opened(key).then(() => { open = true; });
      await this.until(() => open || link.behind);
    } else await started;
    if (!this.alive) return null;
    this.ui.closeBox();

    this.panel = false;
    this.setPhase('countdown'); this.ui.playing(true);
    if (this.botsOnly && !this.online) this.ui.tools.prepend(button('Overslaan', () => this.skip(), 'small'));
    // Wie te laat klaar is met laden, valt meteen in.
    for (const n of ['3', '2', '1']) if (!this.flow.late && !link?.behind) { this.ui.count(n); this.synth.fx('tick'); await this.tl.wait(0.8); if (!this.alive) return null; }
    this.ui.count('Go!'); this.synth.fx('go'); void this.tl.wait(0.7).then(() => this.ui.count(''));

    this.setPhase('play'); this.controls.active = true;
    // Is de host al verder zonder dat het hier klaar is, dan wilde de game daar niet laden en beslist het lot.
    await this.until(() => this.flow.finished || !!link?.behind);
    if (!this.alive) return null;
    this.controls.active = false; this.controls.release();
    this.setPhase('outro'); this.ui.closeBox(); this.ui.playing(false); this.refresh();
    this.synth.fx('end'); this.ui.say(this.flow.finished ? 'Klaar!' : 'Het lot beslist!', '', 1300);
    return this.sim.results();
  }

  /** Slotbeeld en uitslag. `back` loopt achter de gesloten cirkel, vlak voordat het bord weer in beeld komt. */
  async finale(outcome: Outcome, back: () => void): Promise<'next' | 'again'> {
    this.view.finish(this.winners(outcome));
    await this.tl.wait(1.7);
    if (!this.alive) return 'next';
    this.panel = true;
    const choice = await this.ui.results(outcome, { practice: this.practice, auto: this.watching ? 3000 : this.online ? 7000 : 0, climax: () => this.synth.fx(outcome.success === false ? 'fail' : 'fanfare') });
    if (!this.alive) return choice;
    this.synth.stop(); this.synth.fx('whoosh');
    await this.ui.cover(true);
    if (!this.alive) return choice;
    this.leaveStage(); back();
    this.ui.closeBox();
    await this.ui.cover(false);
    setTimeout(() => this.dispose(), 650);
    return choice;
  }

  private winners(o: Outcome) { return o.success !== null ? (o.success ? this.cast.map((c) => c.seat) : []) : o.placings.filter((p) => (o.winner === null ? p.place === 1 : p.team === o.winner)).map((p) => p.seat); }
  private setPhase(p: StagePhase) { this.phase = p; this.phaseT = 0; }

  /** Iemand viel online weg: op de host speelt een bot die plek verder. Gasten horen dat vanzelf via de stand. */
  seatLost(player: number) {
    const seat = this.o.setup.players.indexOf(player);
    this.o.players[player].human = false;
    if (this.sim && seat >= 0 && this.o.link?.host) this.sim.adopt(seat, skillOf(this.o.setup.seed, seat));
  }

  /** Alleen bots: reken de rest uit zonder te kijken. */
  private skip() { if (this.phase !== 'play') return; runToEnd(this.sim); this.sim.events.length = 0; }
  /** Wacht tot iets waar is; daar wordt na elk beeld naar gekeken. */
  private until(test: () => boolean) { return new Promise<void>((done) => { this.waits.push({ test, done }); }); }

  /** Online loopt de game door achter het venster, want anderen spelen gewoon verder. */
  private pause() {
    if (this.halted || this.phase === 'outro') return;
    if (this.phase === 'intro') { if (this.practice) this.o.leave(); return; }
    if (!this.online) { this.halted = true; this.synth.duck(0.15); }
    this.controls.release(); this.controls.active = false;
    this.ui.paused(() => { this.halted = false; this.synth.duck(1); this.controls.active = this.phase === 'play'; }, () => this.o.leave(), this.practice);
  }

  private refresh() {
    const { sim } = this, live = sim.live(), teams = sim.results().teams ?? [0, 1].map((t) => { const m = sim.members(t); return m.reduce((s, i) => s + live[i].points, 0) / Math.max(1, m.length); });
    this.ui.update(live, teams, this.phase === 'intro' ? null : sim.clock(), this.phase === 'intro' ? '' : sim.label(), sim.goal());
  }

  private update(dt: number, time: number) {
    if (!this.alive || this.halted) return;
    shared.uTime.value = time;
    // Online telt de echte tijd, ook als dit apparaat maar een paar beelden per seconde haalt: de anderen spelen gewoon door.
    const now = performance.now(), step = this.online ? Math.min(0.5, (now - this.last) / 1000) : dt; this.last = now;
    this.tl.update(step); this.phaseT += step;
    if (this.phase === 'play') {
      for (const e of this.flow.advance(step, () => this.controls.read())) this.view.handle(e);
      this.refresh();
      const quiet = this.flow.quiet > 1.5; if (quiet !== this.quiet) { this.quiet = quiet; this.ui.say(quiet ? 'De verbinding hapert even…' : '', '', quiet ? 30_000 : 0); }
    }
    this.flow.draw(() => this.view.update(dt, time, this.phase, this.phaseT));
    this.slide(dt);
    this.waits = this.waits.filter(({ test, done }) => { const met = test(); if (met) done(); return !met; });
  }

  /** Houdt de scène zichtbaar naast (of op een staand scherm boven) een open venster. */
  private slide(dt: number) {
    this.aside += ((this.panel ? 1 : 0) - this.aside) * (reducedMotion() ? 1 : 1 - Math.exp(-dt * 5));
    const { camera } = this, w = innerWidth, h = innerHeight, tall = w / h < 1.15, k = this.aside;
    if (k < 0.002) { if (camera.view) { camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); } } else camera.setViewOffset(w, h, tall ? 0 : -w * 0.235 * k, tall ? h * 0.27 * k : 0, w, h);
  }

  /** Eén keer, want even later kan er al een volgende minigame bezig zijn. */
  private leaveStage() {
    if (!this.staged) return;
    this.staged = audio.hold = false; this.flow?.dispose(); this.synth.stop();
    if (this.view) { this.o.engine.show(null); this.view.dispose(); }
  }

  dispose() {
    if (!this.alive) return;
    this.alive = false; this.tl.clear(); this.waits.splice(0).forEach((w) => w.done());
    this.leaveStage(); this.controls?.dispose(); this.ui.root.remove();
  }
}
