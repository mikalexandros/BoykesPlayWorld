import { PerspectiveCamera } from 'three';
import { reducedMotion, settings } from '../core/settings';
import { botSkill, type Difficulty } from '../game/difficulty';
import type { MinigameSetup, MiniResult } from '../game/minigame-rules';
import { shared } from '../world/materials';
import { CATALOG, loadGame } from './catalog';
import { Flow } from './flow';
import { Controls } from './input';
import { startPlay, type Play } from './net';
import { runToEnd, type Sim } from './sim';
import type { GameModule, MiniView } from './types';

/** Uitslag van een potje met alleen bots, zonder beeld. */
export async function simulate(setup: MinigameSetup, difficulty: Difficulty): Promise<MiniResult> {
  const { seed, mode, teams, game } = setup;
  return runToEnd((await loadGame(game)).createSim({ seed, mode, teams, difficulty, bots: teams.map((_, i) => botSkill(difficulty, seed, i)) }));
}

/** Speelt een minigame: die vervangt het hele beeld. De spelregels zitten in de simulatie, het beeld in de view; dit is de lijm. */
export class MinigameRun extends Flow {
  sim!: Sim; view!: MiniView;
  protected declare pads: Controls;
  protected camera = new PerspectiveCamera(40, 1, 0.1, 600);
  private game!: GameModule; private feed!: Play; private quiet = false;
  protected get over() { return this.feed.finished; }
  protected override get late() { return this.feed.late; }

  protected async load() { this.game = await loadGame(this.o.setup.game); }

  protected build() {
    const { engine, setup, link, players, difficulty, key = '' } = this.o, { seed, mode, teams } = setup;
    this.pads = new Controls(this.cast, CATALOG[setup.game].controls, engine.renderer.domElement);
    this.ui.root.append(this.pads.root);
    // Elk apparaat begint met dezelfde bezetting, ook als er tijdens het laden iemand wegviel. Daarna pas neemt een bot het over.
    this.sim = this.game.createSim({ seed, mode, teams, difficulty, bots: setup.players.map((p, i) => (link?.crowd[p] ?? players[p].human ? null : botSkill(difficulty, seed, i))) });
    this.cast.forEach((c) => { if (c.human) this.pads.aim(c.seat, this.sim.facing(c.seat)); });
    this.feed = startPlay(this.sim, link?.online ? { link, key, players: setup.players } : undefined);
    setup.players.forEach((p, i) => { if (this.sim.config.bots[i] === null && !players[p].human) this.seatLost(p); });
    this.view = this.game.createView({ sim: this.sim, setup, cast: this.cast, camera: this.camera, renderer: engine.renderer, synth: this.synth, quality: settings.quality, still: reducedMotion(), layer: this.ui.layer, portraits: this.o.portraits, look: (seat) => (CATALOG[setup.game].controls.look ? this.pads.view(seat) : null), say: (t, c, ms) => this.ui.say(t, c, ms) });
    engine.show({ scene: this.view.scene, camera: this.camera, toneMapping: this.view.toneMapping, exposure: this.view.exposure, update: (dt, time) => this.update(dt, time), panes: () => this.view.panes?.() ?? null });
  }

  protected sound(what: 'count' | 'go' | 'end' | 'win') { this.synth.fx(what === 'count' ? 'tick' : what === 'win' ? 'fanfare' : what); }
  protected result() { return this.sim.results(); }
  protected celebrate(winners: number[]) { this.view.finish(winners); }
  protected skip() { runToEnd(this.sim); this.sim.events.length = 0; }
  protected strike() { this.feed?.dispose(); if (this.view) { this.o.engine.show(null); this.view.dispose(); } }

  /** Op de host speelt een bot die plek verder. Gasten horen dat vanzelf via de stand. */
  override seatLost(player: number) {
    super.seatLost(player);
    const seat = this.o.setup.players.indexOf(player);
    if (this.sim && seat >= 0 && this.o.link?.host) this.sim.adopt(seat, botSkill(this.o.difficulty, this.o.setup.seed, seat));
  }

  protected refresh() {
    const { sim } = this, live = sim.live(), teams = sim.results().teams ?? [0, 1].map((t) => { const m = sim.members(t); return m.reduce((s, i) => s + live[i].points, 0) / Math.max(1, m.length); }), early = this.phase === 'intro';
    this.ui.update(live, teams, early ? null : sim.clock(), early ? '' : sim.label());
  }

  update(dt: number, time: number) {
    if (!this.alive || this.halted) return;
    shared.uTime.value = time;
    const step = this.tick(dt);
    if (this.phase === 'play') {
      for (const e of this.feed.advance(step, () => { const now = this.pads.read(step); return this.view.steer?.(now) ?? now; })) {
        if (e.type === 'face' && e.seat !== undefined && this.cast[e.seat].human) this.pads.aim(e.seat, e.yaw as number);
        this.view.handle(e);
      }
      this.refresh();
      const quiet = this.feed.quiet > 1.5; if (quiet !== this.quiet) { this.quiet = quiet; this.ui.say(quiet ? 'De verbinding hapert even…' : '', '', quiet ? 30_000 : 0); }
    }
    this.feed.draw(() => this.view.update(dt, time, this.phase, this.phaseT));
    this.tock(dt);
  }
}
