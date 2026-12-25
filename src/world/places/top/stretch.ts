import { Color } from 'three';
import { makeRandom } from '../../../core/rng';
import type { Kit } from '../../kit';
import { bunting, PARTY, pole, RED, WHITE } from '../../props';
import { V } from '../../sculpt';
import { rounded } from '../../stationKit';
import { bench, nook, raise } from './bench';

/** De laatste vakjes voor de finish: vlaggetjes langs het pad en confetti in het gras, zodat je ziet dat je er bijna bent. */
export function buildStretch(kit: Kit) {
  const { positions, board: { finish } } = kit.map, line = positions.slice(finish - 6, finish), mid = line[3], b = bench(), { j } = b, r = makeRandom(71);
  /** Plek naast het pad: `u` telt vakjes, `away` is de afstand tot het midden, positief aan de kant van de camera. */
  const beside = (u: number, away: number) => {
    const i = Math.min(line.length - 2, Math.floor(u)), p = line[i].clone().lerp(line[i + 1], u - i), d = line[i + 1].clone().sub(line[i]).setY(0).normalize(), s = d.x < 0 ? -1 : 1;
    p.x -= d.z * away * s; p.z += d.x * away * s; return p.setY(kit.terrain.height(p.x, p.z));
  };
  // Lage paaltjes aan de camerakant: de slinger hangt voor het gras en nooit voor een vakje
  const tops = [0.1, 1.3, 2.5, 3.7, 4.85].map((u, i) => { const p = beside(u, 3.35), h = 1.25; pole(j, h, { x: p.x, y: p.y - 0.1, z: p.z }, 0.09, i % 2 ? WHITE : RED); j.blob(V(p.x, p.y + h, p.z), 0.17, () => new Color(i % 2 ? RED : WHITE), { n: 6, m: 10 }); return V(p.x, p.y + h - 0.2, p.z); });
  tops.slice(1).forEach((to, i) => bunting(j, tops[i], to, { sag: 0.3, size: 0.72, first: i * 2 }));
  for (let i = 0; i < 90; i++) {
    const p = beside(r() * 5, (i % 3 ? 1 : -1) * (2.95 + r() * r() * 3.2)); if (Math.abs(p.y - mid.y) > 2.4) continue;
    j.slab(rounded(0.2, 0.13, 0.04), 0.04, PARTY[i % PARTY.length], { x: p.x, y: p.y + 0.05, z: p.z, rx: -Math.PI / 2 + (r() - 0.5) * 0.5, rz: r() * 6 }, 0.01);
  }
  raise(nook(kit.place(mid.x, mid.z, 10, { y: mid.y + 1 })), b);
}
