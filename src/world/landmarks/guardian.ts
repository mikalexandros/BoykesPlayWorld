import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Vector3 } from 'three';
import { clamp, lerp } from '../../core/noise';
import type { Kit } from '../kit';
import { MAT, shared } from '../materials';
import { lampion, ORANGE, RED, shade, TEAL, WHITE, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { Joiner, spot, type Fit } from '../stationKit';

/** Steen, oude verf, en wat er in al die jaren op zijn hoofd terechtkwam. */
interface Look { stone: number; paint: number; crown: 'mos' | 'krans' | 'hoed' | 'bloesem' }
const LOOKS: readonly Look[] = [{ stone: 0xd9c8a6, paint: ORANGE, crown: 'mos' }, { stone: 0xcdc3b4, paint: 0xe0489a, crown: 'krans' }, { stone: 0xd9c8a6, paint: TEAL, crown: 'hoed' }, { stone: 0xb7a8d2, paint: RED, crown: 'bloesem' }];
const INK = 0x2a2450, MOSS = 0x6fbf3f, WIDE = [1.0, 1.09, 1.1, 1.05, 0.99, 0.96, 0.95, 0.9, 0.74], EYE = { x: 0.44, y: 1.5, z: 0.69 };
/** Hoogte van zijn platte kruin, waar iemand op kan slapen. */
export const CROWN = 2.62;

const tint = (hex: number) => { const c = new Color(hex); return () => c; };
/** Blok met afgesleten hoeken: straal in richting `a`, met 0 als voorkant. */
const worn = (a: number) => ((Math.abs(Math.cos(a)) / 0.84) ** 4 + Math.abs(Math.sin(a)) ** 4) ** -0.25;

/** Slapende wachter: een zwaar stenen hoofd met een lampion aan elk oor. Geeft terug waar zijn oogleden zitten. */
export function guardian(j: Joiner, lit: Joiner, f: Fit, k: number): Matrix4[] {
  const { stone, paint, crown } = LOOKS[k], low = new Color(shade(stone, 0.7)), high = new Color(shade(stone, 1.06)), wide = (t: number) => { const i = Math.min(WIDE.length - 2, Math.floor(t * (WIDE.length - 1))); return lerp(WIDE[i], WIDE[i + 1], t * (WIDE.length - 1) - i); };
  lit.at(f, () => j.at(f, () => {
    j.turned([[1.3, -0.4], [1.34, 0.1], [1.26, 0.26], [1.02, 0.34]], [shade(stone, 0.62), shade(stone, 0.7), shade(stone, 0.8)], { ry: 0.2 }, 11);
    j.tube((t) => V(0, 0.24 + t * 2.2, 0), (t, a) => wide(t) * worn(a), (t) => low.clone().lerp(high, clamp(t * 1.7)), 12, 24);
    j.turned([[0.94, CROWN - 0.3], [1.02, CROWN - 0.22], [1.0, CROWN - 0.08], [0.88, CROWN], [0, CROWN]], shade(stone, 0.9), { ry: 0.3 }, 12);
    // Wenkbrauw uit één stuk, een brede neus, een tevreden mond en een kin
    for (const s of [-1, 1]) j.block(0.92, 0.3, 0.36, shade(stone, 1.08), { x: s * 0.4, y: 1.89, z: 0.74, rz: -s * 0.1, ry: s * 0.12 }, 0.1);
    j.block(0.46, 0.78, 0.44, shade(stone, 1.12), { y: 1.4, z: 0.9 }, 0.13, 0.86, 0.66);
    j.tube((t) => V((t - 0.5) * 0.74, 0.82 - Math.sin(t * Math.PI) * 0.1, 0.93 - Math.abs(t - 0.5) * 0.06), () => 0.055, tint(INK), 10, 6);
    for (const s of [-1, 1]) {
      j.block(0.28, 0.86, 0.56, shade(stone, 0.94), { x: s * 1.08, y: 1.42, z: 0.02, rz: s * 0.05 }, 0.09); j.turned([[0.05, -0.05], [0.09, 0], [0.05, 0.05]], YELLOW, { x: s * 1.22, y: 1.02, z: 0.1 }, 8);
      for (const y of [1.1, 0.93]) j.block(0.3, 0.1, 0.08, paint, { x: s * 0.64, y, z: 0.87, rz: -s * 0.14, ry: s * 0.12 }, 0.03);
      lampion(j, lit, { x: s * 1.24, y: 1.0, z: 0.1 }, YELLOW, 0.95, s > 0);
      lit.blob(V(s * EYE.x, EYE.y, EYE.z), [0.28, 0.21, 0.21], tint(0xffe27a), { n: 7, m: 12 }); lit.blob(V(s * EYE.x * 0.94, EYE.y + 0.01, EYE.z + 0.19), [0.08, 0.11, 0.04], tint(INK), { n: 5, m: 8 });
    }
    // Mos kruipt vanaf de voet omhoog
    for (const [x, y, z, r] of [[-1.0, 0.3, 0.62, 0.34], [-0.62, 0.2, 0.98, 0.26], [1.06, 0.24, 0.5, 0.3], [0.94, 0.3, -0.6, 0.4]]) j.blob(V(x, y, z), [r, r * 0.6, r * 0.8], tint(MOSS), { n: 5, m: 9, wob: 0.12, seed: x });
    CROWNS[crown](j);
  }));
  return [-1, 1].map((s) => spot(f, { x: s * EYE.x, y: EYE.y, z: EYE.z }));
}

const flower = (j: Joiner, a: number, r: number, y: number, hex: number, size = 0.2) => j.flower(V(Math.cos(a) * r, y, Math.sin(a) * r), V(Math.cos(a), 0.55, Math.sin(a)), size, 5, tint(hex), { open: 0.8, n: 2, flat: true, heart: tint(YELLOW), heartSize: 0.3 });
const CROWNS: Record<Look['crown'], (j: Joiner) => void> = {
  // Een moskussen met een nest erop
  mos(j) {
    j.blob(V(0, CROWN - 0.04, 0), [1.0, 0.2, 0.86], tint(MOSS), { n: 6, m: 18, wob: 0.1 }); for (const [x, z, r] of [[-0.86, 0.5, 0.3], [0.8, 0.56, 0.24], [0.2, 0.8, 0.26]]) j.blob(V(x, CROWN - 0.2, z), [r, r * 1.3, r * 0.6], tint(shade(MOSS, 0.88)), { n: 6, m: 9 });
    j.turned([[0.2, 0], [0.42, 0.06], [0.5, 0.2], [0.42, 0.26], [0.32, 0.14], [0, 0.1]], [0x8a5733, 0xa06f4b, 0xb5835a], { x: 0.12, y: CROWN + 0.08, z: 0.1 }, 12); for (const [x, z] of [[0, 0], [0.24, 0.1], [0.08, 0.26]]) j.blob(V(x, CROWN + 0.31, z), [0.12, 0.15, 0.12], tint(0xbfe9ff), { n: 5, m: 8 });
  },
  // Bloemenkrans, door de kinderen gevlochten; de kruin zelf blijft vrij
  krans(j) { const n = 13; j.tube((t) => V(Math.cos(t * TAU) * 1.03, CROWN - 0.16, Math.sin(t * TAU) * 0.96), () => 0.1, tint(0x4fae4a), 26, 6); for (let i = 0; i < n; i++) flower(j, i / n * TAU + 0.2, 1.1, CROWN - 0.12 + (i % 2) * 0.05, [0xe0489a, WHITE, ORANGE][i % 3], 0.24); },
  // Hoge roestrode steen met een liaan eromheen
  hoed(j) {
    j.turned([[0.72, 0], [0.8, 0.08], [0.76, 0.5], [0.64, 0.6], [0.44, 0.62], [0.42, 0.8], [0.3, 0.86], [0, 0.87]], [0xc05a3a, 0xd9704a, 0xd9704a, 0xe58a62], { y: CROWN - 0.04, rz: 0.05 }, 14);
    j.tube((t) => V(Math.cos(t * 5.4 + 0.6) * (0.84 - t * 0.02), CROWN + 0.42 - t * 0.5, Math.sin(t * 5.4 + 0.6) * (0.84 - t * 0.02)), () => 0.06, tint(0x4f9e3e), 22, 6); for (let i = 0; i < 7; i++) { const a = i / 7 * 5.4 + 0.7; j.blade(V(Math.cos(a) * 0.86, CROWN + 0.4 - i / 7 * 0.5, Math.sin(a) * 0.86), V(Math.cos(a), -0.5, Math.sin(a)), V(0, 1, 0), 0.34, 0.12, tint(i % 2 ? 0x6fc04e : 0x4fae4a), { n: 3, bend: -0.6, sway: 0.02 }); }
  },
  // Afgewaaide bloesem, en een das die iemand voor hem heeft gebreid
  bloesem(j) {
    j.blob(V(0, CROWN - 0.02, 0), [1.06, 0.2, 0.96], tint(0xffb3cf), { n: 6, m: 18, wob: 0.1 }); for (const [x, z, r, hex] of [[0.66, 0.72, 0.27, 0xffc9dc], [-0.28, 0.9, 0.24, 0xffb3cf], [-0.86, 0.5, 0.28, 0xffc9dc], [0.2, 0.92, 0.17, 0xffa3c4]]) j.blob(V(x, CROWN - 0.14, z), [r, r, r * 0.6], tint(hex), { n: 5, m: 9 });
    const at = (a: number) => V(Math.sin(a), 0, Math.cos(a)).multiplyScalar(worn(a) * 1.13); for (let i = 0; i < 24; i++) { const p = at(i / 24 * TAU), q = at((i + 1) / 24 * TAU), m = p.clone().lerp(q, 0.5); j.block(p.distanceTo(q) + 0.05, 0.3, 0.24, i % 4 < 2 ? RED : WHITE, { x: m.x, y: 0.54, z: m.z, ry: -Math.atan2(q.z - p.z, q.x - p.x) }, 0.07); }
    for (let i = 0; i < 4; i++) j.block(0.34, 0.2, 0.16, i % 2 ? WHITE : RED, { x: 0.52 + i * 0.03, y: 0.4 - i * 0.18, z: 1.12, rz: 0.12 }, 0.05);
  },
};

/** De oogleden van alle wachters. Komt er iemand langs, dan gaat het oog aan die kant open, en daarna slaapt hij gewoon verder. */
export function eyelids(kit: Kit, eyes: readonly Matrix4[]) {
  const s = new Joiner(), lid = LOOKS.map(({ stone }) => new Color(shade(stone, 0.9)));
  // Halve bol die voorover hangt: zijn top zit onder de wenkbrauw, zijn rand met wimpers onder het oog
  s.at({ rx: 0.62 }, () => { s.blob(V(0, 0, 0), [0.33, 0.24, 0.24], tint(0xffffff), { n: 6, m: 18, to: 0.5 }); s.tube((t) => { const a = (t - 0.5) * 2.7; return V(Math.sin(a) * 0.335, 0, Math.cos(a) * 0.245); }, () => 0.032, tint(INK), 12, 6); });
  const mesh = new InstancedMesh(s.build(), MAT.solid, eyes.length), at = eyes.map((m) => new Vector3().setFromMatrixPosition(m)), open = eyes.map(() => 0), speed = eyes.map(() => 0), turn = new Matrix4();
  eyes.forEach((m, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, lid[i >> 1]); }); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.receiveShadow = true; mesh.computeBoundingSphere(); kit.scene.add(mesh);
  kit.animate((dt) => {
    const { value: who } = shared.uCut, step = Math.min(dt, 0.05); let moved = false;
    for (let i = 0; i < eyes.length; i++) {
      const pal = i ^ 1, gap = Math.hypot(who.x - at[i].x, who.z - at[i].z), goal = gap < 8 && gap < Math.hypot(who.x - at[pal].x, who.z - at[pal].z) ? 1 : 0;
      if (Math.abs(goal - open[i]) < 1e-3 && Math.abs(speed[i]) < 1e-3) continue;
      speed[i] += ((goal - open[i]) * (goal ? 60 : 9) - speed[i] * (goal ? 9 : 6)) * step; open[i] += speed[i] * step; moved = true;
      mesh.setMatrixAt(i, turn.makeRotationX(-1.3 * open[i]).premultiply(eyes[i]));
    }
    if (moved) mesh.instanceMatrix.needsUpdate = true;
  });
}
