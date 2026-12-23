import { Frustum, Group, Matrix4, Sphere, Vector3, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import { audio } from '../../core/audio';
import { reducedMotion, settings } from '../../core/settings';
import { BPM } from './acts';
import { Body } from './body';
import { onStage } from './emotes';
import { Dweller, type Stage } from './resident';
import { Rig, type Kind } from './rig';
import { CROWD, footprints, rows, STRIDE, Troupe, upload, Wardrobe } from './skin';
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

/** Eén bewoner. Verander `act`, `position` of `yaw` vrij; het lijf beweegt vanzelf mee. */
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

interface Cast { species: Species; kind: Kind; troupe: Troupe; who: Dweller[] }
type Ware = readonly [start: number, size: number];

/** Alle bijkarakters: één tekenopdracht per soort, met botjes die in de shader bewegen. */
export class Life {
  /** 0 = overdag, 1 = avond: dan branden de lampionnen feller. */
  dusk = 0;
  private readonly crowd: Dweller[] = []; private readonly casts: Cast[] = [];
  private readonly group = new Late(() => this.show()); private readonly rig = new Rig(); private readonly prints = footprints();
  private wardrobe: Wardrobe | null = null; private wares: ReadonlyMap<string, Ware> = new Map();
  private readonly stage: Stage; private camera: PerspectiveCamera | null = null; private fresh = false; private turn = 0;
  private readonly frustum = new Frustum(); private readonly view = new Matrix4(); private readonly shown = new Matrix4();
  /** Spullen van wie ver weg staat komen achteraan, want die werpen geen schaduw. */
  private readonly later = new Int32Array(CROWD * 6); private worn = 0; private waiting = 0;

  constructor(readonly scene: Scene, ground: (x: number, z: number) => number) { this.stage = { ground, beat: 0, calm: false, hush: 0 }; this.group.add(this.prints); scene.add(this.group); }

  add(species: Species, o: ResidentOptions): Resident {
    const cast = this.casts.find((c) => c.species === species) ?? this.audition(species), d = new Dweller(species, cast.kind, o, this.stage.ground, (gone) => { for (const list of [this.crowd, cast.who]) list.splice(list.indexOf(gone), 1); });
    // Wie bij een groepje gaat staan, leert hetzelfde dansje.
    const mate = this.crowd.find((c) => c.on === d.on && Math.hypot(c.position.x - d.position.x, c.position.z - d.position.z) < 4.5); d.troop = mate?.troop ?? Math.floor(Math.random() * 1e4);
    this.crowd.push(d); cast.who.push(d);
    return d;
  }
  private audition(species: Species) {
    const kind = KINDS[species] ?? KINDS.kokko!, b = new Body(); kind.build(b);
    const cast: Cast = { species, kind, troupe: new Troupe(b.build()), who: [] }; this.casts.push(cast); this.group.add(cast.troupe);
    if (!this.wardrobe) { const c = closet(); this.wares = c.slots; this.wardrobe = new Wardrobe(c.data, c.wide, c.longest); this.group.add(this.wardrobe); }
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
    const e = cam.matrixWorld.elements, low = settings.quality === 'laag', least = low ? 12 : 3, lens = innerHeight / 2 / Math.tan(cam.fov * Math.PI / 360); let row = 0; this.worn = this.waiting = 0;
    for (const { troupe, who } of this.casts) {
      const from = row; let near = 0;
      for (const d of who) {
        d.locate(); const w = d.world, far = Math.hypot(w.x - e[12], w.y - e[13], w.z - e[14]); d.px = d.tall / Math.max(0.5, far) * lens;
        BALL.center.set(w.x, w.y + d.tall * 0.5, w.z); BALL.radius = d.tall * 0.8 + 0.5; const seen = d.visible && d.px > least && this.frustum.intersectsSphere(BALL) && onStage(d.on);
        if (seen && !d.seen) { d.enter(stage); d.debt = 1; } d.seen = seen;
      }
      // Wie dichtbij staat gaat voorop: alleen het begin van de rij werpt schaduw.
      for (let pass = 0; pass < 2; pass++) for (const d of who) {
        const close = !low && d.px > 26; if (!d.seen || row >= CROWD || close !== (pass === 0)) continue;
        // Verder weg volstaat een paar keer minder rekenen; op iets dat rijdt zou dat trillen.
        if (d.debt && (d.on || d.px > 24 || (this.turn + row) % (d.px > 12 ? 2 : 4) === 0 || d.debt >= 0.2)) d.pose(this.rig, stage);
        rows.set(d.row, row * STRIDE); if (close) near++;
        this.wear(d.hat, row, close); this.wear(d.hold, row, close); row++;
      }
      troupe.from(from); troupe.show(row - from, near);
    }
    const first = this.worn, { later } = this; for (let i = 0; i < this.waiting; i += 3) this.wardrobe!.put(this.worn++, later[i], later[i + 1], later[i + 2]);
    this.wardrobe?.show(this.worn, first); this.prints.geometry.instanceCount = row; this.prints.visible = row > 0; if (row) upload(this.dusk);
  }
  private wear(name: Hat | Hold, row: number, close: boolean) {
    const ware = name === 'geen' ? undefined : this.wares.get(name); if (!ware) return;
    if (close) this.wardrobe!.put(this.worn++, row, ware[0], ware[1]); else { const { later } = this; later[this.waiting++] = row; later[this.waiting++] = ware[0]; later[this.waiting++] = ware[1]; }
  }
}
const SPOT = new Vector3(), BALL = new Sphere();
