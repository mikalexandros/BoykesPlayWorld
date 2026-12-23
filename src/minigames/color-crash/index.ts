import type { GameModule } from '../types';
import { ColorCrashSim } from './sim';
import { ColorCrashView } from './view';

const game: GameModule<ColorCrashSim> = { createSim: (c) => new ColorCrashSim(c), createView: (ctx) => new ColorCrashView(ctx) };
export default game;
