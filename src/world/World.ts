import { DirectionalLight, Fog, HemisphereLight, Scene, Vector3, type InstancedMesh, type Mesh, type PerspectiveCamera } from 'three';
import { lerp } from '../core/noise';
import { buildStatics, STEPS } from './built';
import { buildDecor } from './decor';
import { Gems } from './gems';
import type { WorldMap } from './islandMap';
import { emotes } from './life/emotes';
import { worldMap } from './maps';
import { shared } from './materials';
import { Shop, stall } from './shops';
import { makeSky } from './sky';
import { Terrain } from './terrain';
import { Tiles } from './tiles';
import { makeWater } from './water';

/** Zo ver om het kijkpunt heen valt er schaduw: tijdens het spel, en op de kaart. */
const NEAR = 36, WIDE = 105;

/** Eén kaart in 3D: land, water, vakjes, kraampjes en decor. Wat erop staat en welke kleuren het heeft komt uit de `MapDef`. */
export class World {
  readonly scene = new Scene();
  readonly map: WorldMap;
  readonly terrain: Terrain;
  readonly sun: DirectionalLight;
  /** De kraampjes langs het pad, op id. */
  readonly shops: ReadonlyMap<string, Shop>;
  readonly gems: Gems;
  /** Waar nummer 1, 2 en 3 op het podium staan. */
  readonly podium: readonly Vector3[];
  /** Zichtafstand: 1 tijdens het spel, meer als de camera hoog hangt. */
  reach = 1;
  private readonly tiles: Tiles; private readonly fog: Fog; private readonly beam: Vector3;
  private readonly water; private readonly sky;
  private wide = false; private far = 0;
  private right = new Vector3(); private up = new Vector3();

  /** `id` is de kaart, zie `maps`. */
  constructor(readonly id: string) {
    const map = this.map = worldMap(id), { theme, shops } = map.def, { scene } = this, ground = this.terrain = new Terrain(map);
    this.fog = scene.fog = new Fog(theme.sky.low, 90, 260); shared.uShade.value.setHex(theme.shade); this.beam = new Vector3(...theme.from).normalize();
    this.sun = new DirectionalLight(theme.sun, theme.power); this.sun.castShadow = true; this.sun.shadow.bias = -0.0006;
    this.water = makeWater(ground, theme); this.sky = makeSky(theme); this.tiles = new Tiles(map); this.gems = new Gems(scene, map);
    this.shops = new Map(shops.map((def) => [def.id, new Shop(def, map.stalls.get(def.id)!)]));
    scene.add(new HemisphereLight(theme.above, theme.below, theme.fill), this.sun, this.sun.target, this.sky, ground.mesh, this.water, this.tiles.mesh, ...buildDecor(map, ground), emotes.group, ...[...this.shops.values()].map((s) => s.group));
    scene.add(buildStatics(map, ground, (j) => { for (const { def, group: { position: { x, y, z } } } of this.shops.values()) j.at({ x, y, z }, () => stall(j, def, theme)); }));
    this.podium = STEPS.map(([x, y]) => map.podium.clone().add(new Vector3(x, y, 0)));
    this.setOverview(false);
  }

  /** Geeft alles terug aan de videokaart; daarna is deze wereld niet meer te gebruiken. */
  dispose() {
    // De tekstballonnetjes horen bij alle kaarten samen.
    this.scene.remove(emotes.group); this.tiles.dispose(); this.terrain.dispose(); this.gems.dispose();
    this.scene.traverse((o) => { (o as Mesh).geometry?.dispose(); if ((o as InstancedMesh).isInstancedMesh) (o as InstancedMesh).dispose(); });
    for (const { material } of [this.water, this.sky]) material.dispose();
    this.sun.dispose(); this.scene.clear();
  }

  /** Bovenkant van vakje `id`. */
  tilePos(id: number) { return this.map.positions[id].clone().setY(this.map.positions[id].y + 0.24); }

  /** Kaartweergave: alles in de schaduwkaart en grotere vakjes. */
  setOverview(on: boolean) {
    const c = this.sun.shadow.camera, r = on ? WIDE : NEAR; this.wide = on;
    c.left = c.bottom = -r; c.right = c.top = r; c.near = 1; c.far = on ? 330 : 190; this.sun.shadow.normalBias = r * 0.0034;
    c.updateProjectionMatrix();
  }

  /** `focus` stuurt de schaduwkaart mee met de camera. */
  update(dt: number, time: number, focus: Vector3, camera: PerspectiveCamera) {
    shared.uTime.value = time; this.far = lerp(this.far, +this.wide, 1 - Math.exp(-dt * 5));
    this.fog.near = 90 * this.reach; this.fog.far = 260 * this.reach;
    this.tiles.update(dt, this.far); emotes.update(dt, camera); this.gems.update(dt, time); for (const s of this.shops.values()) s.update(dt, time);
    // De schaduwkaart verspringt in hele beeldpunten, gemeten in het vlak van het licht: dan trillen de randen niet als de camera beweegt.
    const { right, up, sun, beam } = this, texel = (this.wide ? WIDE : NEAR) * 2 / sun.shadow.mapSize.x;
    right.set(beam.z, 0, -beam.x).normalize(); up.crossVectors(beam, right);
    const x = Math.round(focus.dot(right) / texel) * texel, y = Math.round(focus.dot(up) / texel) * texel;
    sun.target.position.copy(right).multiplyScalar(x).addScaledVector(up, y).addScaledVector(beam, focus.dot(beam));
    sun.position.copy(sun.target.position).addScaledVector(beam, this.wide ? 165 : 95);
  }
}
