import type { MiniResult } from '../../game/minigames';
import { NO_INPUT, Sim, STEP, type LiveSeat, type PlayerInput, type SimConfig } from '../sim';

/** Tijdelijke invulling: na drie seconden is het klaar met willekeurige punten. */
export class BalancePanicSim extends Sim<{ left: number; points: number[] }> {
  readonly state;
  constructor(config: SimConfig) { super(config); this.state = { left: 3, points: config.teams.map(() => Math.round(this.range(100, 900))) }; }
  protected tick() { this.state.left -= STEP; if (this.state.left <= 0) this.done = true; }
  protected bot(): PlayerInput { return NO_INPUT; }
  results(): MiniResult { return { seats: this.state.points.map((score) => ({ score, tie: 0 })), success: this.config.mode === 'coop' ? true : undefined }; }
  live(): LiveSeat[] { return this.state.points.map((points) => ({ points, out: false })); }
  clock() { return this.state.left; }
}
