import { PerspectiveCamera } from 'three';
import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine } from '../core/Engine';
import { reducedMotion, settings } from '../core/settings';
import { Timeline } from '../core/tween';
import { rankMinigame, type MinigameSetup, type MiniResult, type Outcome } from '../game/minigame-rules';
import { button } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { shared } from '../world/materials';
import { CATALOG, loadGame, TEAMS } from './catalog';
import { Controls } from './input';
import { runToEnd, STEP, type Sim } from './sim';
import { Synth } from './synth';
import './ui.css';
import type { Cast, MiniView, StagePhase } from './types';
import { MiniUi } from './ui';

export interface RunOptions {
  engine: Engine;
  setup: MinigameSetup;
  /** Alle spelers van de wedstrijd, op volgorde van hun nummer. */
  players: { def: CharacterDef; human: boolean }[];
  portraits: Portraits;
  /** Element waar de schermen in komen. */
  mount: HTMLElement;
  leave: () => void;
  /** Los spelen zonder bord: geen loting en geen stappen. */
  practice?: boolean;
}

/** Speelt één minigame van loting tot uitslag. De spelregels zitten in de simulatie, het beeld in de view; dit is de lijm. */
export class MinigameRun {
  readonly ui: MiniUi;
  sim!: Sim; view!: MiniView;
  phase: StagePhase = 'intro';
  /** Keuze na de uitslag bij los spelen. */
  choice: 'next' | 'again' = 'next';
  private cast: Cast[]; private camera = new PerspectiveCamera(40, 1, 0.1, 600);
  private synth = new Synth(); private controls!: Controls; private tl = new Timeline();
  private acc = 0; private phaseT = 0; private halted = false; private alive = true; private staged = false;
  private finished: (() => void) | null = null;
  /** 1 = er staat een venster open en de scène schuift opzij, 0 = de scène staat in het midden. */
  private aside = 1; private panel = true;

  constructor(private o: RunOptions) {
    const { setup, players } = o, teams = TEAMS[setup.mode];
    this.cast = setup.players.map((player, seat) => {
      const { def, human } = players[player], team = setup.teams[seat];
      return { seat, player, def, human, team, color: def.color, teamColor: teams?.[team]?.color ?? def.color };
    });
    this.ui = new MiniUi(setup, this.cast, o.portraits);
  }

  private get botsOnly() { return !this.cast.some((c) => c.human); }

  /** Bots verschillen per potje een beetje in vaardigheid. */
  private skills() { return this.cast.map((c, i) => (c.human ? null : 0.5 + ((this.o.setup.seed >>> (i * 5)) % 32) / 31 * 0.4)); }

  /** Geeft de uitslag, of null als de speler de race verliet. */
  async play(): Promise<MiniResult | null> {
    const { engine, setup, mount, practice = false } = this.o, still = reducedMotion();
    mount.append(this.ui.root);
    audio.hold = true; this.synth.fx('reveal');
    const loading = loadGame(setup.game);
    loading.catch(() => {});
    if (!practice) await this.ui.reveal(still);
    const game = await loading;
    if (!this.alive) return null;
    this.synth.fx('whoosh');
    await this.ui.cover(true);
    if (!this.alive) return null;

    this.controls = new Controls(this.cast, CATALOG[setup.game].controls, engine.renderer.domElement);
    this.ui.root.append(this.controls.root);
    this.sim = game.createSim({ seed: setup.seed, mode: setup.mode, teams: setup.teams, bots: this.skills() });
    this.view = game.createView({ sim: this.sim, setup, cast: this.cast, camera: this.camera, renderer: engine.renderer, synth: this.synth, quality: settings.quality, still, layer: this.ui.layer, say: (t, c, ms) => this.ui.say(t, c, ms) });
    this.staged = true;
    engine.show({ scene: this.view.scene, camera: this.camera, toneMapping: this.view.toneMapping, exposure: this.view.exposure, update: (dt, time) => this.update(dt, time) });
    this.ui.closeBox();
    // Twee beelden achter de cirkel, zodat het opbouwen niet als haperen te zien is.
    await this.tl.wait(0.05); await this.tl.wait(0.05);
    if (!this.alive) return null;
    this.ui.tools.append(button('Pauze', () => this.pause(), 'small', { 'data-back': true }));
    void this.ui.cover(false);
    this.refresh();
    await this.ui.intro(this.controls, this.botsOnly);
    if (!this.alive) return null;

    this.panel = false;
    this.setPhase('countdown'); this.ui.playing(true);
    if (this.botsOnly) this.ui.tools.prepend(button('Overslaan', () => this.skip(), 'small'));
    for (const n of ['3', '2', '1']) { this.ui.count(n); this.synth.fx('tick'); await this.tl.wait(0.8); }
    this.ui.count('Go!'); this.synth.fx('go'); void this.tl.wait(0.7).then(() => this.ui.count(''));
    if (!this.alive) return null;

    this.setPhase('play'); this.controls.active = true;
    if (!this.sim.done) await new Promise<void>((r) => { this.finished = r; });
    this.controls.active = false; this.controls.release();
    if (!this.alive) return null;

    const result = this.sim.results(), outcome = rankMinigame(setup, result);
    this.setPhase('outro'); this.ui.playing(false); this.refresh();
    this.view.finish(this.winners(outcome));
    this.synth.fx('end'); this.ui.say('Klaar!', '', 1300);
    await this.tl.wait(1.7);
    if (!this.alive) return null;
    this.synth.fx(outcome.success === false ? 'fail' : 'fanfare'); this.panel = true;
    this.choice = await this.ui.results(outcome, { practice, auto: !this.o.players.some((p) => p.human) });
    if (!this.alive) return null;
    this.synth.stop(); this.synth.fx('whoosh');
    await this.ui.cover(true);
    this.leaveStage();
    this.ui.closeBox();
    await this.ui.cover(false);
    setTimeout(() => this.dispose(), 650);
    return result;
  }

  private winners(o: Outcome) { return o.success !== null ? (o.success ? this.cast.map((c) => c.seat) : []) : o.placings.filter((p) => (o.winner === null ? p.place === 1 : p.team === o.winner)).map((p) => p.seat); }
  private setPhase(p: StagePhase) { this.phase = p; this.phaseT = 0; }

  /** Alleen bots: reken de rest uit zonder te kijken. */
  private skip() { if (this.phase !== 'play') return; runToEnd(this.sim); this.sim.events.length = 0; this.finish(); }
  private finish() { const f = this.finished; this.finished = null; f?.(); }

  private pause() {
    if (this.halted || this.phase === 'outro') return;
    if (this.phase === 'intro') { if (this.o.practice) this.o.leave(); return; }
    this.halted = true; this.synth.duck(0.15); this.controls.release();
    this.ui.paused(() => { this.halted = false; this.synth.duck(1); }, () => this.o.leave(), !!this.o.practice);
  }

  private refresh() {
    const { sim } = this, live = sim.live(), teams = sim.results().teams ?? [0, 1].map((t) => { const m = sim.members(t); return m.reduce((s, i) => s + live[i].points, 0) / Math.max(1, m.length); });
    this.ui.update(live, teams, this.phase === 'intro' ? null : sim.clock(), this.phase === 'intro' ? '' : sim.label(), sim.goal());
  }

  private update(dt: number, time: number) {
    if (!this.alive || this.halted) return;
    shared.uTime.value = time;
    this.tl.update(dt); this.phaseT += dt;
    if (this.phase === 'play') {
      const inputs = this.controls.read();
      this.acc += dt;
      while (this.acc >= STEP && !this.sim.done) { this.sim.step(inputs); this.acc -= STEP; }
      for (const e of this.sim.events) this.view.handle(e);
      this.sim.events.length = 0;
      this.refresh();
    }
    this.view.update(dt, time, this.phase, this.phaseT);
    this.slide(dt);
    if (this.phase === 'play' && this.sim.done) this.finish();
  }

  /** Houdt de scène zichtbaar naast (of op een staand scherm boven) een open venster. */
  private slide(dt: number) {
    this.aside += ((this.panel ? 1 : 0) - this.aside) * (reducedMotion() ? 1 : 1 - Math.exp(-dt * 5));
    const { camera } = this, w = innerWidth, h = innerHeight, tall = w / h < 1.15, k = this.aside;
    if (k < 0.002) { if (camera.view) { camera.clearViewOffset(); camera.aspect = w / h; camera.updateProjectionMatrix(); } } else camera.setViewOffset(w, h, tall ? 0 : -w * 0.235 * k, tall ? h * 0.27 * k : 0, w, h);
  }

  private leaveStage() {
    if (!this.staged) return;
    this.staged = false;
    this.o.engine.show(null); this.view.dispose(); this.synth.stop(); audio.hold = false;
  }

  dispose() {
    if (!this.alive) return;
    this.alive = false; this.tl.clear(); this.finish();
    this.leaveStage(); audio.hold = false;
    this.controls?.dispose(); this.ui.root.remove();
  }
}
