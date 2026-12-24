// @ts-nocheck
// Tijdelijke proefopstelling (niet in git): de wereld zonder de zware onderdelen, zodat de top snel te bekijken is.
import '@fontsource/cherry-bomb-one/latin-400.css';
import { DirectionalLight, Fog, HemisphereLight, Scene, Vector3 } from 'three';
import { Engine } from '../src/core/Engine';
import { Daylight } from '../src/world/daylight';
import { buildWorldMap } from '../src/world/islandMap';
import { Kit } from '../src/world/kit';
import { emotes } from '../src/world/life/emotes';
import { shared } from '../src/world/materials';
import { Sky } from '../src/world/sky';
import { Terrain } from '../src/world/terrain';
import { makeSea } from '../src/world/water';
import { World } from '../src/world/World';
const q = new URLSearchParams(location.search), parts = (q.get('parts') ?? 'finish,top').split(',');
await document.fonts.load('40px "Cherry Bomb One"');
class Lab {
  scene = new Scene(); sun = new DirectionalLight(); hemi = new HemisphereLight(); sky = new Sky(); range = 36; right = new Vector3(); up = new Vector3();
  async make() {
    this.map = buildWorldMap(); this.terrain = new Terrain(this.map); const { scene } = this, h = (x, z) => this.terrain.height(x, z);
    scene.fog = new Fog(0xffffff, 80, 440); this.light = new Daylight(this.sun, this.hemi, scene); scene.add(this.hemi, this.sun, this.sun.target, this.sky); this.sun.castShadow = true; this.sun.shadow.bias = -0.0006;
    scene.add(this.terrain.mesh, makeSea(this.terrain.depthMap)); this.kit = new Kit(scene, this.map, this.terrain, this.light); this.life = this.kit.life; scene.add(emotes.group); this.setOverview(false);
    for (const p of parts) {
      if (p === 'finish') this.finish = (await import('../src/world/finish')).buildFinish(this.kit);
      else if (p === 'top') (await import('../src/world/places/top')).buildTop(this.kit);
      else if (p === 'tiles') (await import('../src/world/tiles')).buildTiles(this.kit);
      else if (p === 'landmarks') (await import('../src/world/landmarks')).buildLandmarks(this.kit);
      else if (p === 'scatter') scene.add((await import('../src/world/scatter')).buildScatter(this.terrain));
      else if (p === 'shops') this.shops = (await import('../src/world/shops')).buildShops(this.kit);
      else if (p === 'setpieces') (await import('../src/world/setpieces')).buildSetPieces(this.kit);
    }
  }
  tilePos(id) { return this.map.positions[id].clone().setY(this.map.positions[id].y + 0.24); }
}
for (const k of ['setOverview', 'update']) Lab.prototype[k] = World.prototype[k];
const world = new Lab(); world.gems = { update() {} }; await world.make();
const engine = new Engine(document.querySelector('canvas'), world.scene, world.sun.shadow, (on) => { world.sun.castShadow = on; });
world.scene.add(engine.camera);
engine.onUpdate = (dt, time) => world.update(dt, time, engine.focus, engine.camera);
window.__game = { engine, world }; document.body.dataset.klaar = '1';
