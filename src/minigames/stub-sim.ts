import { Sim, type PlayerInput, type SimConfig } from './sim';

/** Tijdelijke invulling zolang een game nog niet gebouwd is. */
class StubSim extends Sim {
  state = { score: this.config.teams.map(() => 0) };
  protected tick() { if (this.ticks % 60 === 0) this.state.score = this.state.score.map((s) => s + Math.round(this.random() * 90)); this.done = this.time >= 5; }
  protected bot(): PlayerInput { return { x: this.botRandom() * 2 - 1, y: 0, a: false, b: false }; }
  results() { return { seats: this.state.score.map((s) => ({ score: Math.min(1000, s), tie: 0 })) }; }
  live() { return this.state.score.map((points) => ({ points, out: false })); }
  clock() { return 5 - this.time; }
}
export const createSim = (c: SimConfig) => new StubSim(c);
