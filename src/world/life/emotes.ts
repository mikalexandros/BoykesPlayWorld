import { Group, type Object3D, type PerspectiveCamera } from 'three';
import type { Emote } from './index';

/** Tekstloze ballonnetjes boven hoofden, gedeeld door bewoners en helden. */
class Emotes {
  readonly group = new Group();
  /** Volgt `on` op `height` boven zijn voeten; een nieuw ballonnetje bij hetzelfde hoofd vervangt het vorige. */
  show(_kind: Emote, _on: Object3D, _height = 2.6, _seconds = 1.4) {}
  update(_dt: number, _camera: PerspectiveCamera) {}
}
export const emotes = new Emotes();
