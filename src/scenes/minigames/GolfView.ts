import { Group, Vector3 } from 'three';
import type { Golf } from '../../game/minigames/golf';
import type { MiniCue } from '../../game/minigames/base';
import { ARENA, type MiniStage, type MiniView } from './view';

export class GolfView implements MiniView {
  readonly group = new Group();
  constructor(private s: MiniStage<Golf>) {}
  pose() { const f = this.s.engine.fit; return { pos: ARENA.clone().add(new Vector3(0, 7 * f, 17 * f)), look: ARENA.clone().add(new Vector3(0, 2, 0)) }; }
  update() { const { game, actors } = this.s; actors.forEach((a, i) => a.position.set(ARENA.x + (i - (game.seats - 1) / 2) * 2.6, ARENA.y + 1 + game.height(i), ARENA.z)); }
  cue(_c: MiniCue) {}
  dispose() {}
}
