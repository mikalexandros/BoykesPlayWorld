import { Mesh, Vector3, type BufferGeometry, type Material, type Scene } from 'three';
import type { Daylight } from './daylight';
import type { WorldMap } from './islandMap';
import type { Life } from './life';
import type { Terrain } from './terrain';

/** Plek van het podiumeilandje waar de personages in het hoofdmenu staan. */
export const STAGE = new Vector3(-30, 1.5, 68);

type Animation = (dt: number, time: number) => void;

/** Gereedschap waarmee elk onderdeel van de wereld zichzelf in de scène zet en animaties aanmeldt. */
export class Kit {
  readonly animations: Animation[] = [];
  constructor(readonly scene: Scene, readonly map: WorldMap, readonly terrain: Terrain, readonly life: Life, readonly light: Daylight) {}

  animate(fn: Animation) { this.animations.push(fn); }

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
