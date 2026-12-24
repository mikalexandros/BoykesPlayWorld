import { Frustum, Group, Matrix4, Sphere, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { audio } from '../../core/audio';
import { reducedMotion, settings } from '../../core/settings';
import { shared } from '../materials';
import { BPM } from './acts';
import { Body } from './body';
import { onStage } from './emotes';
import { Dweller, type Stage } from './resident';
import { Rig, type Kind } from './rig';
import { CROWD, footprints, lights, ROW, rows, STRIDE, Troupe, upload, Wardrobe } from './skin';
import { KINDS } from './species';
import { closet } from './wear';

/** De volgorde is ook het nummer van hun stem in `audio.play('chirp', nummer)`. */
const SPECIES = ['kokko', 'krab', 'pinguin', 'zeehond', 'zaadje', 'slak', 'schaap', 'mol', 'vonk', 'toekan'] as const;
/** De bewoners van de archipel. Iedereen maakt zich klaar voor het Kokosfeest van vanavond. */
export type Species = typeof SPECIES[number];
/** Waar iemand mee bezig is; `idle` = rondkijken, ademen, af en toe verstappen. */
export type Act = 'idle' | 'wave' | 'cheer' | 'dance' | 'sit' | 'sleep' | 'walk' | 'work' | 'music' | 'swim' | 'clap';
/** Tekstloos ballonnetje boven een hoofd. */
export type Emote = 'noot' | 'uitroep' | 'vraag' | 'hart' | 'zzz' | 'druppel' | 'ster' | 'lach';
export type Hat = 'geen' | 'strohoed' | 'pet' | 'helm' | 'feestmuts' | 'koksmuts' | 'bloem' | 'conducteur';
/** Wat iemand vasthoudt. Bepaalt ook wat hij doet bij `work` en `music`: een hamer slaat, een bezem veegt, een trommel trommelt. */
export type Hold = 'geen' | 'ijsje' | 'friet' | 'vlag' | 'lantaarn' | 'hengel' | 'hamer' | 'bezem' | 'maracas' | 'trommel' | 'trompet' | 'koffer' | 'dienblad' | 'ballon' | 'slinger';
/** Wat er in de buurt gebeurt: een speler loopt langs, landt, heeft geluk of pech, of iemand wint. */
export type Happening = 'pass' | 'land' | 'good' | 'bad' | 'start' | 'win';

export interface ResidentOptions {
  /** Plek in de wereld ([x, z] = op de grond), of ten opzichte van `on`. */
  at: Vector3 | readonly [x: number, z: number] | readonly [x: number, y: number, z: number];
  /** Kijkrichting: 0 = naar het zuiden, dus naar de spelcamera. */
  yaw?: number; scale?: number; act?: Act; hat?: Hat; hold?: Hold;
  /** Kleurvariant, 0 tot en met 3. */
  look?: number;
  /** Loopt heen en weer langs deze punten, of rond als `loop` aanstaat. */
  path?: readonly (readonly [x: number, z: number])[]; loop?: boolean; pace?: number;
  /** Reageert niet op voorbijgangers, bijvoorbeeld omdat hij slaapt. */
  busy?: boolean;
  /** Zit op of in iets dat beweegt: plek en richting tellen dan vanaf dit object. */
  on?: Object3D;
}

/**
 * Eén bewoner. Verander `act`, `position` of `yaw` vrij; het lijf beweegt vanzelf mee.
 * Zet je `visible` uit, dan duikt een mol onder de grond; geef hem een andere `position`, zet `visible` weer aan, en hij komt daar boven.
 */
export interface Resident {
  readonly species: Species;
  act: Act; readonly position: Vector3; yaw: number; visible: boolean; hat: Hat; hold: Hold;
  /** Kijkt hierheen zolang dit is gezet. */
  watch: Vector3 | null;
  hop(height?: number): void;
  emote(kind: Emote, seconds?: number): void;
  remove(): void;
}

/** Alles wat na de camera moet: pas als het beeld wordt getekend, staat vast wie er te zien is en waar de trein rijdt. */
class Late extends Group { constructor(private readonly run: () => void) { super(); this.matrixAutoUpdate = false; } updateMatrixWorld(force?: boolean) { this.run(); super.updateMatrixWorld(force); } }

/** Een soort op het toneel: fijn geboetseerd voor dichtbij, grof voor in de verte. */
interface Cast { species: Species; kind: Kind; near: Troupe; far: Troupe; who: Dweller[] }
const COARSE = 0.4;

/** Alle bijkarakters: één tekenopdracht per soort en één voor zijn soortgenoten in de verte, met botjes die in de shader bewegen. */
export class Life {
  private readonly crowd: Dweller[] = []; private readonly casts: Cast[] = [];
  private readonly group = new Late(() => this.show()); private readonly rig = new Rig(); private readonly prints = footprints();
  private readonly lights = lights(); private lit = false;
  private wares: { near: Wardrobe; far: Wardrobe } | null = null;
  private readonly stage: Stage; private camera: PerspectiveCamera | null = null; private fresh = false; private turn = 0;
  private readonly frustum = new Frustum(); private readonly view = new Matrix4(); private readonly shown = new Matrix4();

  constructor(readonly scene: Scene, ground: (x: number, z: number) => number) { this.stage = { ground, beat: 0, calm: false, hush: 0 }; this.group.add(this.prints, this.lights); scene.add(this.group); }

  add(species: Species, o: ResidentOptions): Resident {
    const cast = this.casts.find((c) => c.species === species) ?? this.audition(species), d = new Dweller(species, cast.kind, o, this.stage.ground, (gone) => { for (const list of [this.crowd, cast.who]) list.splice(list.indexOf(gone), 1); });
    // Wie bij een groepje gaat staan, leert hetzelfde dansje.
    const mate = this.crowd.find((c) => c.on === d.on && Math.hypot(c.position.x - d.position.x, c.position.z - d.position.z) < 4.5); d.troop = mate?.troop ?? Math.floor(Math.random() * 1e4);
    this.crowd.push(d); cast.who.push(d);
    return d;
  }
  private audition(species: Species) {
    const kind = KINDS[species] ?? KINDS.kokko!, sculpt = (fine: number) => { const b = new Body(fine); kind.build(b); return b.build(); };
    const cast: Cast = { species, kind, near: new Troupe(sculpt(1), true), far: new Troupe(sculpt(COARSE), false), who: [] }; this.casts.push(cast); this.group.add(cast.near, cast.far);
    if (!this.wares) { this.wares = { near: new Wardrobe(closet(), true), far: new Wardrobe(closet(COARSE), false) }; this.group.add(this.wares.near, this.wares.far); }
    return cast;
  }

  /** Laat iedereen in de buurt reageren: kijken, zwaaien, juichen of schrikken. */
  react(what: Happening, at: Vector3, radius = 9) {
    for (const d of this.crowd) { const far = Math.hypot(d.world.x - at.x, d.world.z - at.z); if (far < radius && d.visible) d.hear(what, at, far / 15 + 0.04 + Math.random() ** 2 * 0.38); }
  }
  /** Tik op het scherm (in pixels): wie daar staat springt op. */
  poke(x: number, y: number, camera: PerspectiveCamera): Resident | null {
    let best: Dweller | null = null, close = 1;
    for (const d of this.crowd) {
      if (!d.seen) continue;
      SPOT.copy(d.world).setY(d.world.y + d.tall * 0.5).project(camera); if (SPOT.z > 1) continue;
      const far = Math.hypot((SPOT.x + 1) / 2 * innerWidth - x, (1 - SPOT.y) / 2 * innerHeight - y) / Math.max(24, d.px * 0.62); if (far < close) { close = far; best = d; }
    }
    if (best) { best.startle(); audio.play('chirp', SPECIES.indexOf(best.species)); }
    return best;
  }

  update(dt: number, time: number, camera: PerspectiveCamera) {
    const s = this.stage, step = Math.min(dt, 0.05); s.beat = time * BPM / 60; s.calm = reducedMotion(); s.hush -= dt; this.camera = camera; this.fresh = true; this.turn++;
    for (const d of this.crowd) d.live(step, s, this.crowd);
  }

  /** Kiest wie er in beeld is, zet hun houding, en pakt ze per soort achter elkaar in de textuur. */
  private show() {
    const { camera: cam, stage } = this; if (!cam) return;
    cam.updateWorldMatrix(true, false);
    if (!this.fresh && this.shown.equals(cam.matrixWorld)) return;
    this.fresh = false; this.shown.copy(cam.matrixWorld); this.frustum.setFromProjectionMatrix(this.view.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    const e = cam.matrixWorld.elements, low = settings.quality === 'laag', lens = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360); let row = 0; this.lit = false;
    for (const { near, far, who } of this.casts) {
      for (const d of who) {
        d.locate(); const w = d.world; d.px = d.tall / Math.max(0.5, Math.hypot(w.x - e[12], w.y - e[13], w.z - e[14])) * lens; d.close = d.px > (low ? 40 : 26);
        BALL.center.set(w.x, w.y + d.tall * 0.5, w.z); BALL.radius = d.tall * 0.8 + 0.5; const seen = d.there && d.px > (low ? 12 : 3) && this.frustum.intersectsSphere(BALL) && onStage(d.on);
        if (seen && !d.seen) d.enter(stage); else if (!seen && d.seen) d.leave();
      }
      row = this.pack(near, this.wares!.near, who, true, row); row = this.pack(far, this.wares!.far, who, false, row);
    }
    this.wares?.near.show(); this.wares?.far.show(); this.prints.geometry.instanceCount = row; this.prints.visible = row > 0; if (row) upload();
    this.lights.geometry.instanceCount = row; this.lights.visible = this.lit && shared.uDusk.value > 0.01;
  }
  /** Zet wie dichtbij staat, of juist ver weg, achter elkaar vanaf rij `from`; geeft de volgende vrije rij terug. */
  private pack(troupe: Troupe, wares: Wardrobe, who: readonly Dweller[], close: boolean, from: number): number {
    let row = from;
    for (const d of who) {
      if (!d.seen || d.close !== close || row >= CROWD) continue;
      // Verder weg volstaat een paar keer minder rekenen; op iets dat rijdt zou dat trillen.
      if (d.debt && (d.on || d.px > 24 || (this.turn + row) % (d.px > 12 ? 2 : 4) === 0 || d.debt >= 0.2)) d.pose(this.rig, this.stage);
      rows.set(d.row, row * STRIDE); wares.wear(d.hat, row); wares.wear(d.hold, row); this.lit ||= d.row[ROW.lamp + 3] > 0; row++;
    }
    troupe.show(from, row - from);
    return row;
  }
}
const SPOT = new Vector3(), BALL = new Sphere();
