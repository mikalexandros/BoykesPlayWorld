import { Color, Mesh } from 'three';
import type { LandmarkKind, PathSample, Theme, WorldMap } from './islandMap';
import { Joiner, rounded } from './joiner';
import { MAT } from './materials';
import { CORAL, CREAM, INK, SEA, SUN } from './palette';
import { TAU, V } from './sculpt';
import type { Terrain } from './terrain';

const flat = (hex: number) => { const c = new Color(hex); return () => c; };

/** De grote blikvangers. Elk model staat op de grond, kijkt naar het zuiden en gebruikt de kleuren van zijn kaart. */
const LANDMARKS: Record<LandmarkKind, (j: Joiner, t: Theme) => void> = {
  lighthouse(j, { rock }) {
    j.turned([[2.7, -1.2], [2.5, 0.5], [2.1, 0.7], [0, 0.7]], rock[0], {}, 20);
    const wall = (h: number) => 1.75 - h * 0.075;
    for (const [from, to, hex] of [[0.7, 3.6, CREAM], [3.6, 6, CORAL], [6, 9, CREAM]]) j.turned([[wall(from), from], [wall(to), to]], hex, {}, 24);
    j.turned([[1.1, 8.7], [1.7, 9], [1.7, 9.25], [0, 9.25]], INK, {}, 24); j.turned([[0.82, 9.2], [0.82, 10.6]], 0xffe9b0, {}, 16);
    for (let i = 0; i < 6; i++) j.block(0.09, 1.4, 0.09, INK, { x: Math.cos(i / 6 * TAU) * 0.86, y: 9.9, z: Math.sin(i / 6 * TAU) * 0.86 }, 0.02);
    j.turned([[1.2, 10.5], [1.15, 10.7], [0.55, 11.5], [0.12, 11.85], [0.12, 12.3], [0, 12.35]], CORAL, {}, 20);
    j.slab(rounded(0.95, 1.7, 0.4), 0.2, SEA, { y: 1.5, z: 1.66, rx: -0.07 });
    for (const y of [4.8, 7.4]) j.slab(rounded(0.5, 0.8, 0.24), 0.14, INK, { y, z: wall(y) - 0.03, rx: -0.07 }, 0.03);
  },
  sailboat(j, { wood }) {
    j.lathe(V(0, 0, 0), V(1, 0, 0), [[0.05, -3.4], [0.75, -2.7], [1.15, -1], [1.2, 0.6], [0.8, 2.4], [0.04, 3.7]], (_, p) => new Color(p.y > 0.42 ? CREAM : CORAL), 18, (a) => (Math.sin(a) > 0 ? 0.55 : 1));
    j.slab(rounded(4.6, 1.5, 0.7, 6), 0.16, wood, { x: -0.1, y: 0.62, rx: Math.PI / 2 }); j.turned([[0.11, 0.5], [0.07, 6.6], [0, 6.65]], wood, { x: 0.4 });
    const sail = (sign: number, w: number, h: number) => { const edge = Array.from({ length: 9 }, (_, i) => { const k = i / 8; return [sign * w * (1 - k) * (1 + 0.35 * k), h * k] as const; }), all = [[0, 0] as const, ...edge.slice(0, 8), [0, h] as const]; return sign > 0 ? all : all.reverse(); };
    j.slab(sail(1, 2.6, 4.4), 0.07, CREAM, { x: 0.62, y: 1.5, ry: -0.12 }, 0.02); j.slab(sail(-1, 2.5, 5), 0.07, CORAL, { x: 0.22, y: 1.4, ry: 0.12 }, 0.02);
  },
};

/** Steigers: planken in twee tinten, twee balken eronder en om de paar meter een paar palen. */
function piers(j: Joiner, { samples, def: { theme } }: WorldMap, ground: Terrain) {
  const wood = new Color(theme.wood), deck = [theme.wood, wood.clone().multiplyScalar(0.92).getHex()], post = wood.clone().multiplyScalar(0.78).getHex(), runs: PathSample[][] = [];
  samples.forEach((s, i) => { if (s.style !== 'pier') return; const p = samples[i - 1]; if (p?.style === 'pier' && p.route === s.route) runs.at(-1)!.push(s); else runs.push([s]); });
  for (const run of runs) {
    const last = run.length - 1, side = (s: PathSample, w: number, y: number) => V(s.x - s.dz * w, s.y + y, s.z + s.dx * w);
    // De punten liggen even ver uit elkaar, dus één plank per halve stap geeft overal dezelfde kier.
    run.forEach((s, i) => {
      const n = run[Math.min(i + 1, last)], ry = Math.atan2(s.dx, s.dz), long = Math.hypot(n.x - s.x, n.z - s.z) || 0.9;
      for (const k of i < last ? [0, 0.5] : [0]) j.block(3.3, 0.16, long * 0.42, deck[(i * 2 + k * 2) % 3 ? 0 : 1], { x: s.x + (n.x - s.x) * k, y: s.y + (n.y - s.y) * k - 0.1, z: s.z + (n.z - s.z) * k, ry, rx: -Math.atan2(n.y - s.y, long) }, 0.04);
      if (i % 5 === 2) for (const w of [1.72, -1.72]) { const p = side(s, w, 0.3), foot = Math.max(-1.5, ground.height(p.x, p.z) - 0.3); if (p.y - foot > 0.8) j.turned([[0.19, foot], [0.17, p.y - 0.06], [0.1, p.y], [0, p.y]], post, { x: p.x, z: p.z }, 8); }
    });
    for (const w of [1.05, -1.05]) j.tube((t) => { const f = t * last, i = Math.min(last - 1, Math.floor(f)); return side(run[i], w, -0.3).lerp(side(run[i + 1], w, -0.3), f - i); }, () => 0.13, flat(post), last, 5);
  }
}

/** Treden van het podium, van plek 1 tot en met 3: hoe ver opzij, en hoe hoog. */
export const STEPS = [[0, 1.15], [-2.3, 0.75], [2.3, 0.45]] as const;
/** Podium met een geblokte vlag erboven: overal hetzelfde, zodat je de finish op elke kaart herkent. */
function finish(j: Joiner, { podium: { x, y, z } }: WorldMap) {
  j.at({ x, y, z }, () => {
    STEPS.forEach(([side, h], i) => { j.block(2.2, h + 0.3, 2.1, [SUN, CREAM, CREAM][i], { x: side, y: (h - 0.3) / 2 }, 0.1, 0.9); });
    for (const s of [1, -1]) { j.turned([[0.32, 0], [0.32, 0.2], [0.17, 0.3], [0.15, 5.6], [0, 5.65]], CREAM, { x: s * 4.3, z: -1 }, 12); j.blob(V(s * 4.3, 5.8, -1), 0.3, flat(CORAL), { n: 7, m: 12 }); }
    for (let i = 0; i < 12; i++) for (const r of [0, 1]) j.block(0.7, 0.62, 0.16, (i + r) % 2 ? INK : CREAM, { x: (i - 5.5) * 0.7, y: 5.1 - r * 0.62 - 0.32 * (1 - ((i - 5.5) / 5.5) ** 2), z: -1 }, 0.02, 1);
  });
}

/** Alles wat stilstaat en gebouwd is, samen in één vorm: steigers, blikvangers, podium en de kraampjes die `more` erbij zet. */
export function buildStatics(map: WorldMap, ground: Terrain, more: (j: Joiner) => void): Mesh {
  const j = new Joiner(), { theme, landmarks } = map.def;
  piers(j, map, ground); finish(j, map); more(j); for (const { kind, x, z, y = ground.height(x, z), yaw } of landmarks) j.at({ x, y, z, ry: yaw }, () => LANDMARKS[kind](j, theme));
  const mesh = new Mesh(j.build(), MAT.solid); mesh.castShadow = mesh.receiveShadow = true;
  return mesh;
}
