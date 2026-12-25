import { BufferAttribute, BufferGeometry, Color, Euler, Matrix4, Quaternion, Vector3 } from 'three';
import { mergeGeometries, mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { noise3 } from '../core/noise';

/**
 * Kleine "boetseerkit". Elk onderdeel krijgt een kleurverloop, een handmatige vervorming en windgevoeligheid
 * als vertexdata, zodat een compleet model één geometrie met één gedeeld materiaal is.
 */
interface PartOptions {
  p?: [number, number, number]; r?: [number, number, number]; s?: [number, number, number] | number;
  /** Boetseer-vervorming: sterkte en frequentie. */
  wob?: number; freq?: number; seed?: number;
  /** Windgevoeligheid, vast of per hoogte (na plaatsing). */
  sway?: number | ((y: number, x: number, z: number) => number);
  /** Laat bestaande vertexkleuren staan (voor onderdelen die al geverfd zijn). */
  keepColor?: boolean;
  /** Behoud harde randen. */
  sharp?: boolean;
}

export function part(source: BufferGeometry, bottom: number, top = bottom, o: PartOptions = {}): BufferGeometry {
  let g = source.clone();
  g.deleteAttribute('uv');
  g.morphAttributes = {};
  if (!o.sharp && !o.keepColor) { g.deleteAttribute('normal'); g = mergeVertices(g, 1e-3); }
  else if (!g.index) g.setIndex([...Array(g.attributes.position.count).keys()]);
  const pos = g.attributes.position as BufferAttribute;
  const v = new Vector3();
  if (o.wob) {
    const f = o.freq ?? 1.6, k = o.seed ?? 0;
    for (let i = 0; i < pos.count; i++) {
      v.fromBufferAttribute(pos, i);
      pos.setXYZ(i,
        v.x + noise3(v.x * f + k, v.y * f, v.z * f) * o.wob,
        v.y + noise3(v.x * f, v.y * f + k + 9, v.z * f) * o.wob,
        v.z + noise3(v.x * f, v.y * f, v.z * f + k + 17) * o.wob);
    }
  }
  if ((!o.sharp && !o.keepColor) || o.wob) g.computeVertexNormals();
  g.computeBoundingBox();
  const { min, max } = g.boundingBox!, a = new Color(bottom), b = new Color(top), c = new Color();
  const colors = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) {
    c.lerpColors(a, b, (pos.getY(i) - min.y) / (max.y - min.y || 1)).toArray(colors, i * 3);
  }
  if (!o.keepColor) g.setAttribute('color', new BufferAttribute(colors, 3));
  const s = typeof o.s === 'number' ? [o.s, o.s, o.s] : o.s ?? [1, 1, 1];
  g.applyMatrix4(new Matrix4().compose(
    new Vector3(...(o.p ?? [0, 0, 0])), new Quaternion().setFromEuler(new Euler(...(o.r ?? [0, 0, 0]))), new Vector3(...s)));
  const sway = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) sway[i] = typeof o.sway === 'function' ? o.sway(pos.getY(i), pos.getX(i), pos.getZ(i)) : o.sway ?? 0;
  g.setAttribute('sway', new BufferAttribute(sway, 1));
  return g;
}

export function merge(parts: BufferGeometry[]): BufferGeometry {
  const g = mergeGeometries(parts);
  if (!g) throw new Error('Geometrieën passen niet bij elkaar');
  return g;
}

/** Verplaats een samengesteld model, bijvoorbeeld om het in een groter model te hergebruiken. */
export const placed = (g: BufferGeometry, p: [number, number, number], ry = 0, s = 1) =>
  g.clone().applyMatrix4(new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(0, ry, 0)), new Vector3(s, s, s)));
