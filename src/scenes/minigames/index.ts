import type { Ballon } from '../../game/minigames/ballon';
import type { Golf } from '../../game/minigames/golf';
import type { Koffer } from '../../game/minigames/koffer';
import type { Palm } from '../../game/minigames/palm';
import type { Parel } from '../../game/minigames/parel';
import type { Perron } from '../../game/minigames/perron';
import type { Trommel } from '../../game/minigames/trommel';
import type { Vang } from '../../game/minigames/vang';
import { GolfView } from './GolfView';
import { PalmView } from './PalmView';
import { ParelView } from './ParelView';
import { ProefView } from './ProefView';
import { VangView } from './VangView';
import type { MiniStage, MiniView } from './view';

export function createView(s: MiniStage): MiniView {
  switch (s.game.id) {
    case 'golf': return new GolfView(s as MiniStage<Golf>);
    case 'palm': return new PalmView(s as MiniStage<Palm>);
    case 'parel': return new ParelView(s as MiniStage<Parel>);
    case 'vang': return new VangView(s as MiniStage<Vang>);
    default: return new ProefView(s as MiniStage<Perron | Koffer | Trommel | Ballon>);
  }
}
