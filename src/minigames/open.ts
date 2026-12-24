import { isBig, type GameId } from '../game/minigame-rules';
import { MiniScene, type MiniOptions } from '../scenes/MiniScene';
import type { Flow, RunOptions } from './flow';
import { MinigameRun } from './run';

/** Zet een minigame klaar: een strandspel speelt in de wereld zelf, een grote game vervangt het hele beeld. */
export const openGame = (o: RunOptions & Pick<MiniOptions, 'world' | 'stage'>): Flow => (isBig(o.setup.game) ? new MinigameRun(o as RunOptions<GameId>) : new MiniScene(o as MiniOptions));
