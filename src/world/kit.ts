import { CanvasTexture, DoubleSide, Mesh, MeshBasicMaterial, PlaneGeometry, SRGBColorSpace, Vector3, type BufferGeometry, type Material, type Scene } from 'three';
import type { WorldMap } from './islandMap';
import type { Terrain } from './terrain';

/** Plek van het podiumeilandje waar de personages in het hoofdmenu staan. */
export const STAGE = new Vector3(-30, 1.5, 68);

type Animation = (dt: number, time: number) => void;

/** Gereedschap waarmee elk onderdeel van de wereld zichzelf in de scène zet en animaties aanmeldt. */
export class Kit {
  readonly animations: Animation[] = [];
  constructor(readonly scene: Scene, readonly map: WorldMap, readonly terrain: Terrain) {}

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

  /** Zwevende tekst voor borden. */
  sign(text: string, x: number, y: number, z: number, ry: number, w: number) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d')!;
    g.font = '96px "Cherry Bomb One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = '#2b1b4d'; g.strokeText(text, 256, 68, 480); g.fillStyle = '#fff4dc'; g.fillText(text, 256, 68, 480);
    const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const m = new Mesh(new PlaneGeometry(w, w / 4), new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m);
  }
}
