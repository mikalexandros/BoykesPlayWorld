import type { Flow, RunOptions } from './flow';
import { MinigameRun } from './run';

/** Zet een minigame klaar. Die vervangt het hele beeld tot de uitslag bekend is. */
export const openGame = (o: RunOptions): Flow => new MinigameRun(o);
