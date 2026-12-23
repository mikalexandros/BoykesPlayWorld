import type { Golf } from '../../game/minigames/golf';
import type { Palm } from '../../game/minigames/palm';
import type { Parel } from '../../game/minigames/parel';
import type { Vang } from '../../game/minigames/vang';
import { GolfView } from './GolfView';
import { PalmView } from './PalmView';
import { ParelView } from './ParelView';
import { VangView } from './VangView';
import type { MiniStage, MiniView } from './view';

export function createView(s: MiniStage): MiniView {
  switch (s.game.id) {
    case 'golf': return new GolfView(s as MiniStage<Golf>);
    case 'palm': return new PalmView(s as MiniStage<Palm>);
    case 'parel': return new ParelView(s as MiniStage<Parel>);
    case 'vang': return new VangView(s as MiniStage<Vang>);
  }
}
