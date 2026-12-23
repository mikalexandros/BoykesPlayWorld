import { BoxGeometry, Color, DynamicDrawUsage, Group, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshBasicMaterial, type BufferGeometry, type Material } from 'three';
import { LEVEL } from './rules';
import { bay, BAY_W, BAYS, cityMaterial, hull, type Bay, type CityUniforms } from './shapes';

export const DEPTH = 2.1;
/** Kleuren van een bouwer: drie muurtinten en een accent. */
export interface Livery { walls: Color[]; accent: Color; neon: Color }
const livery = (walls: string[], accent: string, neon: string): Livery => ({ walls: walls.map((c) => new Color(c)), accent: new Color(accent), neon: new Color(neon) });
/** Warm ontwerperspalet per personage; onbekende personages krijgen een tint van hun eigen kleur. */
const LIVERIES: Record<string, Livery> = {
  ember: livery(['#e8573f', '#f47b55', '#d8443c'], '#8c2436', '#ff8d6b'),
  dollie: livery(['#3f8fe0', '#6cb2ef', '#2f74c8'], '#1f3d86', '#7fd4ff'),
  buzz: livery(['#f7b02f', '#ffc95c', '#ea9526'], '#8a4b1c', '#ffe27a'),
  sprout: livery(['#5fb556', '#8fcb70', '#3f9a5c'], '#1f5c3e', '#b6ff8a'),
};
export function liveryOf(id: string, color: string): Livery {
  const c = new Color(color), tint = (w: number, k: number) => c.clone().lerp(new Color(w), k);
  return LIVERIES[id] ?? { walls: [c, tint(0xffffff, 0.22), tint(0x000000, 0.1)], accent: tint(0x101838, 0.55), neon: tint(0xffffff, 0.4) };
}

/** Welke raamvakken een soort verdieping heeft, van links naar rechts. */
const LAYOUT: ((i: number, n: number) => Bay)[] = [
  () => 'classic', (i) => (i % 2 ? 'classic' : 'balcony'), () => 'arched', () => 'modern', () => 'cafe', () => 'garden',
  (i, n) => (n % 2 ? i === (n - 1) / 2 : i === n / 2 - 1 || i === n / 2) ? 'neon' : 'porthole',
];
export const SHOP = LAYOUT.length;
LAYOUT.push((i, n) => (i === n - 2 ? 'door' : 'cafe'));

/** Model dat vaak voorkomt: matrix, muurkleur, accent en info per exemplaar. Wordt elk beeld opnieuw gevuld. */
export class Pile extends InstancedMesh<BufferGeometry, Material> {
  private accent: InstancedBufferAttribute; private info: InstancedBufferAttribute;
  constructor(g: BufferGeometry, m: Material, private room: number, shadow = true) {
    super(g, m, room);
    this.accent = new InstancedBufferAttribute(new Float32Array(room * 3), 3); this.info = new InstancedBufferAttribute(new Float32Array(room * 3), 3);
    g.setAttribute('accent', this.accent.setUsage(DynamicDrawUsage)); g.setAttribute('info', this.info.setUsage(DynamicDrawUsage));
    this.instanceMatrix.setUsage(DynamicDrawUsage); this.setColorAt(0, new Color(1, 1, 1)); this.instanceColor!.setUsage(DynamicDrawUsage);
    this.frustumCulled = false; this.castShadow = shadow; this.receiveShadow = true; this.count = 0;
  }
  begin() { this.count = 0; }
  put(m: Matrix4, wall: Color, accent: Color, a = 1, b = 0, c = 0) {
    const i = this.count;
    if (i >= this.room) return;
    this.setMatrixAt(i, m); this.setColorAt(i, wall); this.accent.setXYZ(i, accent.r, accent.g, accent.b); this.info.setXYZ(i, a, b, c); this.count++;
  }
  end() { this.visible = this.count > 0; this.instanceMatrix.needsUpdate = this.instanceColor!.needsUpdate = this.accent.needsUpdate = this.info.needsUpdate = true; }
}

/** Tekent alle verdiepingen van alle torens, ook de hangende en tuimelende, in een handvol tekenopdrachten. */
export class Storeys extends Group {
  private body: Pile; private caster: Pile; private bays: Record<Bay, Pile>; private m = new Matrix4(); private k = new Matrix4();
  constructor(u: CityUniforms) {
    super();
    const mat = cityMaterial(u);
    this.body = new Pile(hull(LEVEL, DEPTH), cityMaterial(u, true), 170, false);
    // Schaduw komt van een kale doos per verdieping; dat scheelt de helft van alle driehoeken.
    this.caster = new Pile(new BoxGeometry(1, LEVEL, DEPTH + 0.1).translate(0, LEVEL / 2, 0), new MeshBasicMaterial({ colorWrite: false, depthWrite: false }), 170); this.caster.receiveShadow = false;
    this.bays = Object.fromEntries(BAYS.map((k) => [k, new Pile(bay(k), mat, 260, false)])) as Record<Bay, Pile>;
    this.add(this.body, this.caster, ...Object.values(this.bays));
  }
  begin() { this.body.begin(); this.caster.begin(); for (const b of Object.values(this.bays)) b.begin(); }
  /** `at` is het midden van de onderkant; `lit` laat alle ramen branden. */
  put(at: Matrix4, w: number, kind: number, style: Livery, lit: number, seed: number) {
    const n = Math.round(w / 0.68), step = w / n;
    this.body.put(at, style.walls[seed % 3], style.accent, w, lit, (seed * 0.37) % 1); this.caster.put(this.m.multiplyMatrices(at, this.k.makeScale(w, 1, 1)), style.accent, style.accent);
    for (let i = 0; i < n; i++) {
      const part = LAYOUT[kind](i, n);
      this.k.makeScale(step / BAY_W * 0.97, 1, 1).setPosition((i + 0.5) * step - w / 2, 0, DEPTH / 2);
      this.bays[part].put(this.m.multiplyMatrices(at, this.k), style.walls[0], part === 'neon' ? style.neon : style.accent, 1, lit, (seed * 0.37 + i * 0.61) % 1);
    }
  }
  end() { this.body.end(); this.caster.end(); for (const b of Object.values(this.bays)) b.end(); }
}
