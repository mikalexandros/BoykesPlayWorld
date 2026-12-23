import { Frustum, Group, Matrix4, Mesh, Sphere, Vector3, type BufferGeometry, type Material, type Object3D, type PerspectiveCamera, type Scene } from 'three';
import type { Daylight } from './daylight';
import type { WorldMap } from './islandMap';
import { Life } from './life';
import { Puffs } from './stationPuffs';
import type { Terrain } from './terrain';

/** Plek van het podiumeilandje waar de personages in het hoofdmenu staan. */
export const STAGE = new Vector3(-30, 1.5, 68);

type Animation = (dt: number, time: number) => void;
/** Zo ver buiten beeld telt een tafereel nog mee, want zijn schaduw kan er wel in vallen. */
const SHADOW = 9;

/**
 * Een tafereel: doet alleen mee, getekend én in beweging, zolang de camera het kan zien. Alles erin staat gewoon op wereldplekken.
 * Rijdt of zwemt het zelf ergens heen, verzet dan `center`.
 */
export class Place extends Group {
  readonly center: Vector3;
  private readonly ball: Sphere; private readonly moves: Animation[] = []; private readonly small: [thing: Object3D, within: number][] = [];
  constructor(x: number, y: number, z: number, radius: number, private readonly far: number) {
    super();
    this.ball = new Sphere(this.center = new Vector3(x, y, z), radius + SHADOW); this.visible = false;
  }
  /** Beweging die stilstaat zolang niemand kijkt. Reken met `time` en niet met optellen, dan klopt hij meteen weer. */
  animate(fn: Animation) { this.moves.push(fn); }
  /** Klein spul dat pas te zien is als de camera binnen `within` is. */
  detail<T extends Object3D>(thing: T, within: number): T { this.small.push([thing, within]); this.add(thing); return thing; }
  run(dt: number, time: number) { if (this.visible) for (const fn of this.moves) fn(dt, time); }
  /** Vlak voor het tekenen, als vaststaat waar de camera is. */
  look(eye: Vector3, view: Frustum, wide: boolean, time: number) {
    const away = Math.max(0, this.ball.distanceToPoint(eye)), seen = (wide || away < this.far) && view.intersectsSphere(this.ball), fresh = seen && !this.visible;
    this.visible = seen;
    if (seen) for (const [thing, within] of this.small) thing.visible = !wide && away < within;
    if (fresh) this.run(0, time);
  }
}

/** Komt bij elk beeld langs vlak voor het tekenen. Dan pas staat de camera vast, ook na een sprong naar een andere plek. */
class Usher extends Group { constructor(private readonly run: () => void) { super(); this.matrixAutoUpdate = false; } updateMatrixWorld() { this.run(); } }

/** Gereedschap waarmee elk onderdeel van de wereld zichzelf in de scène zet en animaties aanmeldt. */
export class Kit {
  private readonly moves: Animation[] = []; private readonly places: Place[] = [];
  private camera: PerspectiveCamera | null = null; private time = 0;
  private readonly view = new Frustum(); private readonly lens = new Matrix4(); private readonly eye = new Vector3();
  /** Kaartweergave: alles telt mee, hoe ver ook, maar zonder het kleine spul. */
  wide = false;
  /** De bewoners. */
  readonly life: Life;
  /** Gedeelde wolkjes: rook uit een schoorsteen, stoom, stof. */
  readonly puffs = new Puffs(150, 2);
  constructor(readonly scene: Scene, readonly map: WorldMap, readonly terrain: Terrain, readonly light: Daylight) {
    // Deze volgorde telt: eerst wie er in beeld is, dan pas de bewoners die erop zitten.
    scene.add(new Usher(() => this.look())); this.life = new Life(scene, (x, z) => terrain.height(x, z)); scene.add(this.puffs);
  }

  /** Beweging die altijd doorgaat. Voor alles op één plek is `place().animate` zuiniger. */
  animate(fn: Animation) { this.moves.push(fn); }

  /** Nieuw tafereel rond (x, z). `far`: vanaf deze afstand is het niet meer te zien. */
  place(x: number, z: number, radius: number, o: { y?: number; far?: number } = {}): Place {
    const p = new Place(x, o.y ?? Math.max(0, this.terrain.height(x, z)), z, radius, o.far ?? 260);
    this.places.push(p); this.scene.add(p);
    return p;
  }

  update(dt: number, time: number, camera: PerspectiveCamera) {
    this.camera = camera; this.time = time;
    for (const fn of this.moves) fn(dt, time);
    for (const p of this.places) p.run(dt, time);
    this.puffs.update(dt);
  }
  private look() {
    const { camera: cam } = this; if (!cam) return;
    cam.updateWorldMatrix(true, false);
    this.view.setFromProjectionMatrix(this.lens.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse)); this.eye.setFromMatrixPosition(cam.matrixWorld);
    for (const p of this.places) p.look(this.eye, this.view, this.wide, this.time);
  }

  /** Kijkrichting (yaw) op een vakje richting het volgende. */
  tileYaw(from: number, to: number) { const a = this.map.positions[from], b = this.map.positions[to]; return Math.atan2(b.x - a.x, b.z - a.z); }

  /** Zet een model op de grond (of op vaste hoogte `y`). */
  add(geo: BufferGeometry, mat: Material, x: number, z: number, o: { y?: number; ry?: number; s?: number } = {}) {
    const m = new Mesh(geo, mat);
    m.position.set(x, o.y ?? this.terrain.height(x, z), z); m.rotation.y = o.ry ?? 0; m.scale.setScalar(o.s ?? 1);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }
}
