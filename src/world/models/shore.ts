import type { BufferGeometry } from 'three';
import { makeRandom } from '../../core/rng';
import { merge } from '../geo';
import { PAL } from '../palette';
import { blossom, curl, GOLD, lathe, orb, petal, put, scallop, TAU, tube, type V3 } from './craft';

/** Strand- en paddecor: alles rond gedraaid, met de huiskrul als terugkerend motief. */
const GOLDS = PAL.gold;

/** Wachter van gestapelde keien met een slaperig gezicht; `k` kiest gedaante, tinten en hoofddeksel. */
export function guardian(k: number): BufferGeometry {
  const fam = [[PAL.mint, PAL.lagoon, PAL.coral], [PAL.coral, PAL.apricot, PAL.mint], [PAL.lilac, PAL.peri, PAL.gold], [PAL.rose, PAL.orchid, PAL.mint]][k % 4], tall = [3, 2, 3, 2][k % 4], r = makeRandom(31 + k), parts: BufferGeometry[] = [];
  let y = 0;
  for (let i = 0; i < tall; i++) {
    const w = (tall === 3 ? [1.12, 0.92, 0.98] : [1.2, 1.05])[i], h = (tall === 3 ? [0.62, 0.52, 0.86] : [0.82, 0.95])[i], tone = i % 2 ? fam[1] : fam[0], x = (r() - 0.5) * 0.16, head = i === tall - 1;
    y += h * 0.93;
    parts.push(orb([tone[0], tone[1], tone[2], PAL.pearl], { n: 14, lump: 0.035, p: [x, y, 0], r: [0, r() * TAU, (r() - 0.5) * 0.1], s: [w, h, w * 0.94] }));
    if (!head) {
      // Inleg: parelkrans in de voeg en gouden krul op de buik
      for (let j = 0; j < 9; j++) { const a = (j - 4) * 0.27, q = j % 2 ? 0.07 : 0.1; parts.push(orb([PAL.shell, 0xffffff], { n: 6, p: [x + Math.sin(a) * w * 0.86, y + h * 0.52, Math.cos(a) * w * 0.82], s: q })); }
      if (i === 0) for (const s of [-1, 1]) parts.push(put(tube(curl(0.2, 0.1, 1.0, 0.11, 0.035, 22).map(([a, b]) => [a * s, b, -((a * 0.9) ** 2) * 0.35] as V3), (t) => 0.036 - 0.016 * t, GOLDS, { sides: 6, kind: GOLD }), { p: [x, y + 0.12, w * 0.945], r: [-0.05, 0, 0] }));
    } else {
      const z = (px: number, py: number) => Math.sqrt(Math.max(0, 1 - (px / w) ** 2 - (py / h) ** 2)) * w * 0.94;
      const arc = (cx: number, cy: number, rx: number, ry: number, from: number, to: number, t: number) => tube(Array.from({ length: 11 }, (_, q) => { const a = from + (to - from) * q / 10, px = cx + Math.cos(a) * rx, py = cy + Math.sin(a) * ry; return [x + px, y + py, z(px, py) + 0.012] as V3; }), (q) => t * (0.7 + 0.5 * Math.sin(q * Math.PI)), [PAL.plum], { sides: 7, cap: 2 });
      for (const s of [-1, 1]) {
        parts.push(arc(s * w * 0.36, h * 0.12, w * 0.16, h * 0.15, Math.PI * 1.08, Math.PI * 1.92, 0.042), orb([fam[2][1], fam[2][2]], { n: 7, p: [x + s * w * 0.58, y - h * 0.17, z(w * 0.58, h * 0.17) - 0.02], r: [0, s * 0.65, 0], s: [w * 0.13, h * 0.1, 0.05] }));
        if (k % 2) parts.push(orb([tone[0], tone[1], tone[2]], { n: 9, p: [x + s * w * 0.66, y + h * 0.78, 0], r: [0, 0, -s * 0.5], s: [w * 0.24, h * 0.32, w * 0.2] }));
      }
      parts.push(arc(0, -h * 0.12, w * 0.14, h * 0.15, Math.PI * 1.12, Math.PI * 1.88, 0.036), orb([tone[1], tone[2]], { n: 7, p: [x, y - h * 0.02, z(0, 0)], s: [0.09, 0.075, 0.07] }));
      // Hoofddeksel: spruit, bloesemkrans of schelp
      const top = y + h * 0.95;
      if (k % 4 === 2) parts.push(scallop(0.72, [PAL.pearl, PAL.gold[2]], [PAL.gold[1], PAL.apricot[2]], { ribs: 7, seg: 35, rows: 5, p: [x, top - 0.12, 0.1], r: [-0.15, 0, 0.1] }));
      else if (k % 2) for (let j = 0; j < 7; j++) { const a = j * 0.52 - 1.56; parts.push(blossom(0.2 + (j % 3 === 0 ? 0.08 : 0), j % 2 ? PAL.rose : [PAL.apricot[1], PAL.apricot[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [x + Math.sin(a) * w * 0.52, y + h * 0.88 - Math.abs(Math.sin(a)) * 0.05, Math.cos(a) * w * 0.42], r: [0.75, a, 0] })); }
      else { for (let j = 0; j < 4; j++) parts.push(petal(0.75 - j % 2 * 0.2, 0.2, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 7, thick: 0.05, lift: 0.5, droop: 0.32, rib: 0.03, p: [x, top - 0.08, 0], r: [0, j * 1.7 + 0.5, 0] })); parts.push(orb([PAL.rose[1], PAL.rose[2]], { n: 7, p: [x, top + 0.08, 0], s: 0.12 })); }
    }
    y += h * 0.93;
  }
  // Moskussens en een bloem aan de voet
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + k, s = 0.24 + r() * 0.2; parts.push(orb([PAL.leaf[0], PAL.moss[1], PAL.moss[2]], { n: 7, p: [Math.cos(a) * 1.1, s * 0.3, Math.sin(a) * 1.05], s: [s * 1.3, s * 0.75, s * 1.2] })); }
  parts.push(blossom(0.3, PAL.rose, [PAL.gold[1], PAL.gold[2]], { p: [0.85, 0.35, 0.95], r: [0.6, 0.3, 0] }), blossom(0.22, [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { p: [0.5, 0.2, 1.2], r: [0.7, 0, 0] }));
  return merge(parts);
}

/** Lantaarn: een sierlijke krul met een glazen klokje waarin een lichtparel hangt. Licht hangt op LAMP. */
export const LAMP: V3 = [0.66, 1.72, 0];
/** Kraterlip van de vulkaan: zachte deegrand met brede lobben. */
export const craterLip = () => lathe([[11.4, -4.2], [9.6, -1.6], [8.3, 1.0], [7.6, 2.7], [6.8, 3.3], [6.0, 2.9], [5.5, 1.6]], [0xa5afb8, 0x9ba9b4, PAL.rose[0], PAL.rose[1], PAL.coral[1], PAL.apricot[1], PAL.coral[0]], { seg: 84, rows: 20, lobes: 9, depth: 0.09, ribs: (v) => Math.sin(Math.min(1, v * 1.25) * Math.PI) });

/** Pluizig wolkje uit een paar bollen; pruimenlila van onderen, room van boven. */
export function puffCloud(): BufferGeometry {
  return merge(([[0, 0, 0, 1], [0.82, -0.12, 0.1, 0.66], [-0.8, -0.1, 0.05, 0.7], [0.36, 0.5, -0.05, 0.66], [-0.36, 0.38, 0.15, 0.6], [0.1, -0.2, 0.55, 0.62]] as const).map(([x, y, z, s]) => orb([PAL.lilac[1], PAL.orchid[2], PAL.rose[2], PAL.shell], { n: 9, p: [x, y, z], s })));
}
