import { Group, Vector3 } from 'three';
import type { Actor } from '../../characters/Actor';
import type { Engine, Pose } from '../../core/Engine';
import type { Timeline } from '../../core/tween';
import type { MiniCue, MiniGame } from '../../game/minigames/base';
import type { World } from '../../world/World';
import type { Particles } from '../Particles';

/** Open water ten zuiden van de archipel (zeespiegel y = 0); de camera kijkt naar het noorden, met de eilanden erachter. */
export const ARENA = new Vector3(4, 0, 128);

export interface MiniStage<G extends MiniGame = MiniGame> {
  game: G;
  /** Eén personage per plek, al in de scène gezet. De view bepaalt plek, houding en sprong. */
  actors: Actor[];
  engine: Engine; world: World;
  /** Loopt mee met de minigame, altijd op normaal tempo. */
  tl: Timeline;
  fx: Particles;
}

/** Beeld bij een minigame. Leest elk frame de stand uit `game` en reageert op cues; beslist zelf niets. */
export interface MiniView {
  readonly group: Group;
  /** Vaste camera; houd rekening met `engine.fit` voor smalle schermen. */
  pose(): Pose;
  update(dt: number, time: number): void;
  cue(c: MiniCue): void;
  dispose(): void;
}
