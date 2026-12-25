import { Mesh, type Scene } from 'three';
import type { Quality } from '../../core/settings';
import { clay } from '../../world/materials';
import { BLUE, bunting, fence, IRON, PILE, pole, RED, WHITE } from '../../world/props';
import { V } from '../../world/sculpt';
import { Joiner, rounded } from '../../world/stationKit';
import { canopy, pier, Shore, striped } from '../fp/shore';
import { HALF } from './sim';

/** Hoogte van het water onder het plein. */
export const SEA = -3;
const TOP = -SEA, OUT = HALF + 0.42, SIGN = HALF + 5.5, COLORS = [RED, WHITE, BLUE, WHITE] as const;

/** Het feestpodium in de baai: een wit plein op palen, met steigers vol publiek eromheen. `frames` zijn de borden waar de geroepen kleur op verschijnt. */
export function bay(scene: Scene, quality: Quality): Shore & { frames: Mesh } {
  const shore = new Shore(scene, {
    quality, sea: SEA, shade: 12, shoal: 13, lands: [{ x: -29, z: 24, r: 7, top: 1.1, green: true }, { x: 31, z: 22, r: 6, top: 1, green: true }, { x: 0, z: -31, r: 9, top: 0.9 }, { x: -13, z: -36, r: 8, top: 1.2, green: true }],
    sign: { text: 'Kleurenklap', at: { y: 7.3, z: -23.4 }, w: 7.4, h: 1.7 },
    build({ j, palm }) {
      for (let k = 0; k < 4; k++) j.at({ ry: k * Math.PI / 2 }, () => {
        // Witte rand met een blauwe band eronder, op stevige palen.
        j.block(OUT * 2 + 0.5, 0.42, 0.5, WHITE, { y: TOP - 0.13, z: OUT }, 0.12); j.block(OUT * 2 + 0.1, 0.5, 0.3, BLUE, { y: TOP - 0.56, z: OUT }, 0.06);
        for (const x of [-0.5, 0, 0.5]) j.turned([[0.34, -3], [0.3, TOP - 0.8]], PILE, { x: x * OUT, z: OUT - 0.1 }, 10);
        striped(j, { x: OUT, y: TOP - 0.1, z: OUT }, 2.5, 0.24); j.turned([[0.42, -3], [0.38, TOP - 0.3]], IRON, { x: OUT, z: OUT }, 10);
      });
      // De grote steiger met het podiumbord en een luifel, en aan twee kanten een kleine.
      const side = (ry: number, w: number, hex: number) => j.at({ ry }, () => {
        pier(j, { y: 1.5, z: -21.5 }, w, 5, 4, 1.1); fence(j, [[-w / 2 + 0.2, 1.5, -19.2], [w / 2 - 0.2, 1.5, -19.2]], WHITE, 0.62);
        for (const x of [-1, 1]) { striped(j, { x: x * (w / 2 - 0.4), y: 1.5, z: -23.6 }, 4.4, 0.16, hex); pole(j, 3.1, { x: x * (w / 2 - 0.4), y: 1.5, z: -19.5 }, 0.1, WHITE); }
        canopy(j, { y: 5.3, z: -23.6, rx: 0.28 }, w - 0.6, 3.2, hex); bunting(j, V(-w / 2 + 0.4, 4.6, -19.5), V(w / 2 - 0.4, 4.6, -19.5), { sag: 0.5, n: Math.round(w * 0.9), colors: COLORS });
      });
      side(0, 17, RED); side(Math.PI / 2, 10, BLUE); side(-Math.PI / 2, 10, BLUE); pier(j, { y: 1.4, z: -27, ry: Math.PI / 2 }, 7, 2.2, 4);
      palm(-29, 1, 24, 1.3); palm(-32, 0.8, 21, 1.05); palm(31, 0.9, 22, 1.25); palm(-14, 1, -34, 1.35); palm(-10, 1, -37, 1.1); palm(7, 0.6, -33, 1.2);
    },
    guests: [...[-6.6, -4.4, -2.2, 0, 2.2, 4.4, 6.6].map((x, i) => ({ species: i % 3 === 1 ? 'pinguin' as const : 'kokko' as const, x, y: 1.5, z: -20.6 - (i % 2) * 0.9, hat: (['strohoed', 'geen', 'conducteur', 'bloem'] as const)[i % 4], hold: (['vlag', 'geen', 'geen', 'ballon'] as const)[i % 4], act: (['wave', 'idle', 'clap', 'idle'] as const)[i % 4], wild: i % 2 ? 'dance' as const : 'cheer' as const })),
      ...[[-20.8, -2], [-21.4, 1.4], [20.8, -1.4], [21.4, 2]].map(([x, z], i) => ({ species: i % 2 ? 'kokko' as const : 'pinguin' as const, x, y: 1.5, z, hat: i % 2 ? 'strohoed' as const : 'geen' as const, act: i % 2 ? 'idle' as const : 'wave' as const }))],
  });
  // De borden zijn alleen te zien voor ogen met genoeg ruimte erboven, net als de tegels die erop verschijnen.
  const j = new Joiner(); for (let k = 0; k < 4; k++) j.at({ ry: k * Math.PI / 2 }, () => { for (const x of [-2.2, 2.2]) striped(j, { x, y: SEA - 1, z: SIGN + 0.45 }, 9.4, 0.2, IRON, IRON, 1); j.slab(rounded(5.9, 5.9, 0.6), 0.3, WHITE, { y: 5.5, z: SIGN + 0.3 }, 0.08); j.slab(rounded(5.5, 5.5, 0.55), 0.34, BLUE, { y: 5.5, z: SIGN + 0.3 }, 0.03); j.slab(rounded(5.15, 5.15, 0.45), 0.37, WHITE, { y: 5.5, z: SIGN + 0.3 }, 0.03); });
  const frames = new Mesh(j.build(), clay({ glow: 0.35 })); shore.add(frames); return Object.assign(shore, { frames });
}
