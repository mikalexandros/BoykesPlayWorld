import { Color, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { BLUE, CREAM, RED, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { keys, visitor } from '../kloof/ritme';

const AT = { x: 22.2, z: -17.4 }, GAP = 0.98, EVERY = 14, SIZE = 1.05;

/** Drie schapen onder één lapjesdeken. Trekt de een, dan ligt de ander in de kou. */
export function buildBlanket(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), ground = H(AT.x, AT.z), place = kit.place(AT.x, AT.z, 2.6, { y: ground + 0.5 }), bed = new Joiner(), quilt = new Joiner();
  const long = 3.5, white = new Color(WHITE), stripe = new Color(0x7fb6ff); bed.tube((t) => V(AT.x + (t - 0.5) * long, ground + 0.17, AT.z + 0.5), (t) => 0.2 * Math.min(1, Math.sin(Math.min(1, Math.max(0, t)) * Math.PI) * 5 + 0.2), (t) => (Math.floor(t * 22) % 4 === 1 ? stripe : white), 22, 10);
  // Deken: bol over de ruggen, in lapjes met een naad ertussen
  const patches = [RED, YELLOW, BLUE, CREAM, 0xff8a3a, 0x5fd0b4].map((c) => new Color(c)), nx = 8, nz = 5, wide = 3.1, arc = (v: number) => { const a = Math.PI * (0.16 + v * 0.8); return [Math.cos(a) * -0.86 - 0.34, Math.sin(a) * 0.98 + 0.02, -Math.cos(a), Math.sin(a)] as const; };
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const c = patches[(i * 2 + k * 5) % patches.length], id: number[] = [];
    for (const [du, dv, up] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [1, 1, 0], [0.5, 0.5, 0.05]]) { const u = (i + 0.03 + du * 0.94) / nx, [z, y, nz1, ny1] = arc((k + 0.03 + dv * 0.94) / nz), sag = Math.max(0, Math.abs(u - 0.5) - 0.42) * 6; id.push(quilt.vertex(V((u - 0.5) * wide, y * (1 - sag * 0.5) + up * ny1, -z + up * nz1 - 0.75), V(0, ny1, -nz1).normalize(), up ? c : c.clone().multiplyScalar(0.86))); }
    for (const [a, b] of [[0, 1], [1, 3], [3, 2], [2, 0]]) quilt.triangle(id[a], id[b], id[4]);
  }
  const pillow = new Mesh(bed.build(), MAT.prop), blanket = new Mesh(quilt.build(), MAT.solid); blanket.position.set(AT.x, ground, AT.z + 0.5); for (const m of [pillow, blanket]) m.castShadow = m.receiveShadow = true; place.add(pillow, blanket);
  const herd = [-1, 0, 1].map((k) => kit.life.add('schaap', { at: [AT.x + k * GAP, ground, AT.z - 0.12], yaw: k * -0.08, look: [0, 1, 0][k + 1], scale: SIZE, act: 'sleep' })), seen = visitor(23, -21, 6); let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), at = (when: number) => !calm && last < when && t >= when;
    // Eerst kruipt de deken stilletjes weg, dan komt de ruk terug.
    blanket.position.x = AT.x + (calm ? 0 : keys(t, [0.8, 0, 3.4, -0.62, 5.2, -0.62, 5.35, -0.7, 5.6, 0.24, 5.85, 0.16, 7.8, 0.16, 10.4, 0.62, 12.2, 0.62, 12.35, 0.7, 12.6, -0.12, 12.85, 0]));
    for (const [i, from] of [[2, 3.7], [0, 10.7]] as const) { if (at(from)) herd[i].emote('druppel', 1.3); herd[i].act = !calm && t > from && t < from + 1.75 ? 'idle' : 'sleep'; }
    if (at(5.4)) { herd[2].hop(0.12); herd[1].hop(0.08); } if (at(12.4)) { herd[0].hop(0.12); herd[1].hop(0.08); } if (seen(time) < 0.05) herd[1].emote('zzz'); last = t;
  });
}
