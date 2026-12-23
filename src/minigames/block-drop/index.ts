import type { GameModule } from '../types';
import { BlockDropSim } from './sim';
import { BlockDropView } from './view';

const game: GameModule<BlockDropSim> = { createSim: (c) => new BlockDropSim(c), createView: (ctx) => new BlockDropView(ctx) };
export default game;
