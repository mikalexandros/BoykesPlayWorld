import type { GameModule } from '../types';
import { createSim, type ColorCrashSim } from './sim';
import { ColorCrashView } from './view';

const game: GameModule<ColorCrashSim> = { createSim, createView: (ctx) => new ColorCrashView(ctx) };
export default game;
