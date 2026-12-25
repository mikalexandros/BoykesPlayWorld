import { Color, InstancedMesh, Matrix4, Quaternion } from 'three';
import type { DecorKind, Theme, WorldMap } from './islandMap';
import { MAT } from './materials';
import { Sculpt, TAU, V, type Paint } from './sculpt';
import type { Terrain } from './terrain';

/** Verloop van onder naar boven tussen twee tonen. */
const fade = (a: number, b: number): Paint => { const lo = new Color(a), hi = new Color(b); return (t) => lo.clone().lerp(hi, t); };

/** Hoogte en straal van elke soort op maat 1: daarmee blijft het pad vrij van beeld. */
export const SHAPE: Record<DecorKind, { tall: number; wide: number; gap: number }> = {
  palm: { tall: 6.2, wide: 2.6, gap: 3.2 }, bush: { tall: 1.3, wide: 1.2, gap: 2.6 }, rock: { tall: 1.3, wide: 1.3, gap: 2.8 },
};

const MODELS: Record<DecorKind, (s: Sculpt, t: Theme) => void> = {
  palm(s, { wood, green: [dark, light] }) {
    const top = V(0.9, 5.2, 0);
    s.tube((t) => V(0.9 * t * t, 5.2 * t, 0), (t) => 0.27 - 0.13 * t + 0.09 * Math.max(0, 1 - t * 9), fade(wood, wood), 9, 8, (_, t) => t * t * 0.05);
    for (let i = 0; i < 8; i++) {
      const a = i / 8 * TAU + 0.2, up = i % 2 ? 0.55 : 0.25;
      s.blade(top, V(Math.cos(a), up, Math.sin(a)), V(0, 1, 0), 3, 0.62, fade(dark, light), { n: 6, bend: -1.5, cup: 0.35, taper: 0.55, round: 0.55, sway: (_, t) => 0.05 + t * 0.09, proxy: V(0.9, 3.6, 0), soft: 0.5 });
    }
    s.blob(top, 0.34, fade(dark, dark), { n: 5, m: 8, sway: 0.05 });
  },
  bush(s, { green: [dark, light] }) {
    const paint = fade(dark, light);
    for (const [x, z, r, h] of [[-0.45, 0.1, 0.75, 0.62], [0.5, -0.1, 0.85, 0.8], [0.05, 0.4, 0.6, 0.45]]) s.blob(V(x, h * 0.45, z), [r, h, r], paint, { n: 7, m: 12, sway: 0.01 });
  },
  rock(s, { rock: [light, dark] }) {
    s.blob(V(0, 0.35, 0), [1.2, 0.95, 0.95], fade(dark, light), { n: 7, m: 11, wob: 0.16, seed: 2 }); s.blob(V(0.95, 0.15, 0.45), [0.6, 0.5, 0.55], fade(dark, light), { n: 6, m: 9, wob: 0.14, seed: 5 });
  },
};

export interface Planted { kind: DecorKind; x: number; y: number; z: number; size: number; turn: number }
/** Vast toeval: elke kaart ziet er altijd hetzelfde uit. */
const dice = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/** Staat iets van deze maat op (x, z) naast het pad, en nergens tussen de camera en het pad, een kraampje of het podium? */
export function clearOf({ samples, pads }: WorldMap, x: number, top: number, z: number, wide: number): boolean {
  const hides = (px: number, py: number, pz: number, side: number) => z > pz && Math.abs(x - px) < wide + side && top > py + 0.4 + (z - pz) * 0.62;
  return samples.every((s) => Math.hypot(x - s.x, z - s.z) > Math.min(wide, 1.7) + 2.3 && !hides(s.x, s.y, s.z, 1)) && pads.every((p) => Math.hypot(x - p.x, z - p.z) > p.r + Math.min(wide, 1.7) * 0.6 && !hides(p.x, p.y + 0.6, p.z, 2.4));
}

/** Verdeelt de groepjes over het land: nooit in het water, op een steile wand, op het pad of in beeld ervoor. */
export function plant(map: WorldMap, terrain: Terrain): Planted[] {
  const all: Planted[] = [];
  map.def.groves.forEach(({ kind, x, z, r, n, size = 1 }, g) => {
    const rnd = dice(g * 977 + 11), { tall, wide, gap } = SHAPE[kind];
    for (let left = n, tries = n * 14; left && tries; tries--) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d, k = size * (0.78 + rnd() * 0.44), y = terrain.height(px, pz);
      if (y < 0.45 || terrain.slope(px, pz) > 0.75 || all.some((o) => Math.hypot(o.x - px, o.z - pz) < gap * (k + o.size) * 0.45) || !clearOf(map, px, y + tall * k, pz, wide * k)) continue;
      all.push({ kind, x: px, y, z: pz, size: k, turn: rnd() * TAU }); left--;
    }
  });
  return all;
}

/** Alle planten en rotsen: één tekenopdracht per soort. */
export function buildDecor(map: WorldMap, terrain: Terrain): InstancedMesh[] {
  const all = plant(map, terrain), m = new Matrix4(), q = new Quaternion(), up = V(0, 1, 0);
  return [...new Set(all.map((o) => o.kind))].map((kind) => {
    const list = all.filter((o) => o.kind === kind), s = new Sculpt(); MODELS[kind](s, map.def.theme);
    const mesh = new InstancedMesh(s.build(), MAT.plant, list.length);
    list.forEach((o, i) => mesh.setMatrixAt(i, m.compose(V(o.x, o.y - 0.08, o.z), q.setFromAxisAngle(up, o.turn), V(o.size, o.size, o.size))));
    mesh.castShadow = mesh.receiveShadow = true; mesh.computeBoundingSphere();
    return mesh;
  });
}
