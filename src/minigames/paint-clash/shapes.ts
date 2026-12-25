import { BufferAttribute, CapsuleGeometry, Color, CylinderGeometry, Euler, Matrix4, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

type Spot = [x: number, y: number, z: number];
/** Zet een vorm op zijn plek en geeft hem één kleur, klaar om samen te voegen. */
export function tint(g: BufferGeometry, color: string, at: Spot = [0, 0, 0], turn: Spot = [0, 0, 0], size: Spot = [1, 1, 1]) {
  const f = g.index ? g.toNonIndexed() : g; if (f !== g) g.dispose();
  f.applyMatrix4(new Matrix4().compose(new Vector3(...at), new Quaternion().setFromEuler(new Euler(...turn)), new Vector3(...size)));
  const c = new Color(color), n = f.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  f.setAttribute('color', new BufferAttribute(a, 3)); return f;
}
/** Voegt vormen samen tot één geometrie, zodat het geheel in één keer getekend wordt. */
export function merge(parts: BufferGeometry[]) { const g = mergeGeometries(parts)!; parts.forEach((p) => p.dispose()); return g; }
export const slab = (w: number, h: number, d: number, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

const CREAM = '#fbf4e6', INK = '#22304a';
/** Verfpistool: een mollig stuk speelgoed met een bol vol verf erop. Wijst naar -z; de greep zit in de oorsprong. */
export function gunShape(color: string) {
  return [
    tint(slab(0.14, 0.16, 0.42, 0.05), CREAM, [0, 0.13, -0.16]), tint(slab(0.148, 0.045, 0.3, 0.02), color, [0, 0.13, -0.18]),
    tint(new CylinderGeometry(0.045, 0.045, 0.4, 14), INK, [0, 0.15, -0.52], [Math.PI / 2, 0, 0]), tint(new CylinderGeometry(0.062, 0.062, 0.09, 14), CREAM, [0, 0.15, -0.7], [Math.PI / 2, 0, 0]),
    tint(slab(0.1, 0.24, 0.13, 0.04), INK, [0, -0.02, 0.02], [0.25, 0, 0]), tint(new CylinderGeometry(0.05, 0.05, 0.1, 12), INK, [0, 0.24, -0.16]),
    tint(new SphereGeometry(0.105, 18, 14), color, [0, 0.33, -0.16], [0, 0, 0], [1, 0.9, 1.25]), tint(new CylinderGeometry(0.045, 0.055, 0.04, 14), CREAM, [0, 0.42, -0.16]),
  ];
}
/** Wat je zelf in handen hebt: pistool, hand en arm met een polsband. */
export const heldShape = (color: string, sleeve: string) => merge([...gunShape(color),
  tint(new SphereGeometry(0.1, 16, 12), sleeve, [0, -0.03, 0.05], [0.2, 0, 0], [0.95, 1.1, 1.05]), tint(new CapsuleGeometry(0.036, 0.09, 4, 8), sleeve, [-0.075, 0.03, -0.03], [1.35, 0, 0.1]),
  tint(new CylinderGeometry(0.095, 0.1, 0.08, 16), CREAM, [0.02, -0.12, 0.13], [0.75, 0, -0.25]), tint(new CylinderGeometry(0.075, 0.12, 0.6, 16), sleeve, [0.11, -0.36, 0.33], [0.75, 0, -0.25]),
]);
export const painted = () => new MeshLambertMaterial({ vertexColors: true });
export const solid = (g: BufferGeometry) => new Mesh(g, painted());
