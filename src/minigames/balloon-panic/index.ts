import type { GameModule } from '../types';
import { BalloonPanicSim } from './sim';
import { BalloonPanicView } from './view';

const game: GameModule<BalloonPanicSim> = { createSim: (c) => new BalloonPanicSim(c), createView: (ctx) => new BalloonPanicView(ctx) };
export default game;
