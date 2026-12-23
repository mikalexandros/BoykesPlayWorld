import { Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';

/** De bewoners van de archipel. Iedereen maakt zich klaar voor het Kokosfeest van vanavond. */
export type Species = 'kokko' | 'krab' | 'pinguin' | 'zeehond' | 'zaadje' | 'slak' | 'schaap' | 'mol' | 'vonk' | 'toekan';
/** Waar iemand mee bezig is; `idle` = rondkijken, ademen, af en toe verstappen. */
export type Act = 'idle' | 'wave' | 'cheer' | 'dance' | 'sit' | 'sleep' | 'walk' | 'work' | 'music' | 'swim' | 'clap';
/** Tekstloos ballonnetje boven een hoofd. */
export type Emote = 'noot' | 'uitroep' | 'vraag' | 'hart' | 'zzz' | 'druppel' | 'ster' | 'lach';
export type Hat = 'geen' | 'strohoed' | 'pet' | 'helm' | 'feestmuts' | 'koksmuts' | 'bloem' | 'conducteur';
/** Wat er in de buurt gebeurt: een speler loopt langs, landt, heeft geluk of pech, of iemand wint. */
export type Happening = 'pass' | 'land' | 'good' | 'bad' | 'start' | 'win';

export interface ResidentOptions {
  /** Plek in de wereld ([x, z] = op de grond), of ten opzichte van `on`. */
  at: Vector3 | readonly [x: number, z: number] | readonly [x: number, y: number, z: number];
  /** Kijkrichting: 0 = naar het zuiden, dus naar de spelcamera. */
  yaw?: number; scale?: number; act?: Act; hat?: Hat;
  /** Kleurvariant, 0 tot en met 3. */
  look?: number;
  /** Loopt heen en weer langs deze punten, of rond als `loop` aanstaat. */
  path?: readonly (readonly [x: number, z: number])[]; loop?: boolean; pace?: number;
  /** Reageert niet op voorbijgangers, bijvoorbeeld omdat hij slaapt. */
  busy?: boolean;
  /** Zit op of in iets dat beweegt: plek en richting tellen dan vanaf dit object. */
  on?: Object3D;
}

/** Eén bewoner. Verander `act`, `position` of `yaw` vrij; het lijf beweegt vanzelf mee. */
export interface Resident {
  readonly species: Species;
  act: Act; readonly position: Vector3; yaw: number; visible: boolean;
  /** Kijkt hierheen zolang dit is gezet. */
  watch: Vector3 | null;
  hop(height?: number): void;
  emote(kind: Emote, seconds?: number): void;
  remove(): void;
}

/** Alle bijkarakters: één tekenopdracht per soort, met botjes die in de shader bewegen. */
export class Life {
  constructor(readonly scene: Scene, private ground: (x: number, z: number) => number) {}

  add(species: Species, o: ResidentOptions): Resident {
    const at = o.at instanceof Vector3 ? o.at.clone() : o.at.length === 3 ? new Vector3(...o.at) : new Vector3(o.at[0], this.ground(o.at[0], o.at[1]), o.at[1]);
    return { species, act: o.act ?? 'idle', position: at, yaw: o.yaw ?? 0, visible: true, watch: null, hop() {}, emote() {}, remove() {} };
  }
  /** Laat iedereen in de buurt reageren: kijken, zwaaien, juichen of schrikken. */
  react(_what: Happening, _at: Vector3, _radius = 9) {}
  /** Tik op het scherm (in pixels): wie daar staat springt op. */
  poke(_x: number, _y: number, _camera: PerspectiveCamera): Resident | null { return null; }
  update(_dt: number, _time: number, _camera: PerspectiveCamera) {}
}
