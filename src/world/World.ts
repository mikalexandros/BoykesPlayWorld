import { DirectionalLight, Fog, HemisphereLight, Scene, type PerspectiveCamera, type Vector3 } from 'three';
import { buildAmbience } from './ambience';
import { buildBridges } from './bridges';
import { buildCave } from './cave';
import { Daylight } from './daylight';
import { buildFinish } from './finish';
import { Gems } from './gems';
import { buildWorldMap, type WorldMap } from './islandMap';
import { Kit } from './kit';
import { buildLandmarks } from './landmarks';
import { Life } from './life';
import { emotes } from './life/emotes';
import { shared } from './materials';
import { buildScatter } from './scatter';
import { buildSetPieces } from './setpieces';
import { buildShops, type Shop } from './shops';
import { Sky } from './sky';
import { Terrain } from './terrain';
import { buildTiles } from './tiles';
import { FOG, makeSea } from './water';

export { STAGE } from './kit';

export class World {
  readonly scene = new Scene();
  readonly map: WorldMap;
  readonly terrain: Terrain;
  readonly sun = new DirectionalLight(0xffe0b4, 2.95);
  private hemi = new HemisphereLight(0xcfd4ff, 0xe0a8d8, 1.65);
  /** Moment van de dag. */
  readonly light = new Daylight(this.sun, this.hemi);
  /** De bewoners. */
  readonly life: Life;
  /** De winkeltjes langs het pad, op id. */
  readonly shops: ReadonlyMap<string, Shop>;
  readonly gems: Gems;
  private sky = new Sky();
  private kit: Kit;

  constructor() {
    this.map = buildWorldMap();
    this.terrain = new Terrain(this.map);
    const { scene } = this, h = (x: number, z: number) => this.terrain.height(x, z);
    scene.fog = new Fog(FOG, 95, 400);
    scene.add(this.hemi, this.sun, this.sun.target, this.sky);
    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -36; cam.right = cam.top = 36; cam.near = 1; cam.far = 170;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;

    scene.add(this.terrain.mesh, makeSea(this.terrain.depthMap), buildBridges(this.map, h), buildScatter(this.terrain));
    this.life = new Life(scene, h); scene.add(emotes.group);
    this.kit = new Kit(scene, this.map, this.terrain, this.life, this.light);
    for (const build of [buildTiles, buildCave, buildLandmarks, buildFinish, buildSetPieces, buildAmbience]) build(this.kit);
    this.shops = buildShops(this.kit); this.gems = new Gems(scene, this.map);
  }

  tilePos(id: number) { return this.map.positions[id].clone().setY(this.map.positions[id].y + 0.24); }

  /** Kaartweergave: groter schaduwbereik zodat de hele archipel is belicht. */
  setOverview(on: boolean) {
    const c = this.sun.shadow.camera, r = on ? 105 : 36;
    c.left = c.bottom = -r; c.right = c.top = r; c.far = on ? 260 : 170;
    c.updateProjectionMatrix();
    this.reach = on ? 1.7 : 1;
  }
  private reach = 1;

  /** `focus` stuurt de schaduwkaart mee met de camera. */
  update(dt: number, time: number, focus: Vector3, camera: PerspectiveCamera) {
    shared.uTime.value = time;
    this.light.update(dt); this.life.update(dt, time, camera); emotes.update(dt, camera); this.gems.update(dt, time);
    this.sky.update(time);
    for (const fn of this.kit.animations) fn(dt, time);
    const snap = 2, x = Math.round(focus.x / snap) * snap, z = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(x, focus.y, z);
    this.sun.position.set(x - 46 * this.reach, focus.y + 56 * this.reach, z + 24 * this.reach);
  }
}
