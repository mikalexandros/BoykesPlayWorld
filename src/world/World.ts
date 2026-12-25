import { DirectionalLight, Fog, HemisphereLight, Scene, Vector3, type InstancedMesh, type Mesh, type PerspectiveCamera } from 'three';
import { buildAmbience } from './ambience';
import { buildBridges } from './bridges';
import { buildCave } from './cave';
import { Daylight } from './daylight';
import { buildFinish, type Finish } from './finish';
import { Gems } from './gems';
import type { WorldMap } from './islandMap';
import { Kit } from './kit';
import { buildLandmarks } from './landmarks';
import type { Life } from './life';
import { emotes } from './life/emotes';
import { worldMap } from './maps';
import { shared } from './materials';
import { buildPlaces } from './places';
import { buildScatter } from './scatter';
import { buildSetPieces } from './setpieces';
import { buildShops, type Shop } from './shops';
import { Sky } from './sky';
import { Terrain } from './terrain';
import { buildTiles } from './tiles';
import { Train } from './train';
import { makeSea } from './water';

export { STAGE } from './kit';

/** Eén kaart in 3D, met alles wat erop leeft. Zwaar om te bouwen, dus bewaar hem zolang dezelfde kaart nodig is. */
export class World {
  readonly scene = new Scene();
  readonly map: WorldMap;
  readonly terrain: Terrain;
  readonly sun = new DirectionalLight();
  private hemi = new HemisphereLight();
  /** Moment van de dag. */
  readonly light: Daylight;
  /** De bewoners. */
  readonly life: Life;
  /** De winkeltjes langs het pad, op id. */
  readonly shops: ReadonlyMap<string, Shop>;
  readonly gems: Gems;
  readonly train: Train;
  /** Het feesttheater op de top. */
  readonly finish: Finish;
  private sky = new Sky();
  private kit: Kit;

  /** `id` is de kaart, zie `maps`. */
  constructor(readonly id: string) {
    this.map = worldMap(id);
    this.terrain = new Terrain(this.map);
    const { scene } = this, h = (x: number, z: number) => this.terrain.height(x, z);
    scene.fog = new Fog(0xffffff, 80, 440);
    this.light = new Daylight(this.sun, this.hemi, scene);
    scene.add(this.hemi, this.sun, this.sun.target, this.sky);
    this.sun.castShadow = true;
    this.sun.shadow.bias = -0.0006;

    scene.add(this.terrain.mesh, makeSea(this.terrain.depthMap), buildBridges(this.map, h), buildScatter(this.terrain));
    this.kit = new Kit(scene, this.map, this.terrain, this.light); this.life = this.kit.life; scene.add(emotes.group);
    this.setOverview(false);
    for (const build of [buildTiles, buildCave, buildLandmarks, buildSetPieces, buildAmbience, buildPlaces]) build(this.kit);
    this.shops = buildShops(this.kit); this.gems = new Gems(scene, this.map); this.train = new Train(this.kit); this.finish = buildFinish(this.kit);
  }

  /** Geeft alles terug aan de videokaart; daarna is deze wereld niet meer te gebruiken. Gedeelde materialen blijven bestaan. */
  dispose() {
    this.scene.remove(emotes.group);
    this.scene.traverse((o) => { (o as Mesh).geometry?.dispose(); if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose(); });
    this.sun.dispose(); this.scene.clear();
  }

  tilePos(id: number) { return this.map.positions[id].clone().setY(this.map.positions[id].y + 0.24); }

  /** Kaartweergave: groter schaduwbereik zodat de hele archipel is belicht. */
  setOverview(on: boolean) {
    const c = this.sun.shadow.camera, r = this.range = on ? 105 : 36;
    this.kit.wide = on;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = on ? 330 : 190;
    // Net genoeg afstand voor de zachte rand: zo tekent een klif geen strepen op zichzelf.
    this.sun.shadow.normalBias = r * 0.0034;
    c.updateProjectionMatrix();
  }
  private range = 36;
  private right = new Vector3(); private up = new Vector3();

  /** `focus` stuurt de schaduwkaart mee met de camera. */
  update(dt: number, time: number, focus: Vector3, camera: PerspectiveCamera) {
    shared.uTime.value = time;
    // De tekstballonnetjes horen bij alle kaarten samen en reizen mee met wie er in beeld is.
    if (emotes.group.parent !== this.scene) this.scene.add(emotes.group);
    this.light.update(dt); this.life.update(dt, time, camera); emotes.update(dt, camera); this.gems.update(dt, time);
    this.sky.update(time, camera);
    this.kit.update(dt, time, camera);
    // De schaduwkaart verspringt in hele beeldpunten, gemeten in het vlak van het licht: dan trillen de randen niet als de camera beweegt.
    const { beam } = this.light, { right, up, sun } = this, texel = this.range * 2 / sun.shadow.mapSize.x;
    right.set(beam.z, 0, -beam.x).normalize(); up.crossVectors(beam, right);
    const x = Math.round(focus.dot(right) / texel) * texel, y = Math.round(focus.dot(up) / texel) * texel;
    sun.target.position.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(beam, focus.dot(beam));
    sun.position.copy(sun.target.position).addScaledVector(beam, this.range > 36 ? 165 : 95);
  }
}
