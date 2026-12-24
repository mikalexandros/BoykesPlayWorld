import { Color, NeutralToneMapping, Scene } from 'three';
import type { GameModule } from './types';
import { createSim } from './stub-sim';

export const stub: GameModule = {
  createSim,
  createView: () => { const scene = new Scene(); scene.background = new Color('#cfe6e4'); return { scene, toneMapping: NeutralToneMapping, exposure: 1, handle() {}, update() {}, finish() {}, dispose() {} }; },
};
