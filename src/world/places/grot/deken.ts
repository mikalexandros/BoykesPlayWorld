import { Color, Mesh, Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { CREAM, WHITE } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { keys, puppet, visitor } from '../kloof/ritme';

const AT = { x: 22.3, z: -18.05 }, GAP = 1.0, EVERY = 14, SIZE = 1.05, WIDE = 3.5;
const CORAL = 0xf5776a, SKY = 0x8fc4f5, HONEY = 0xffcf6b, LINEN = 0xfff1dc;

/** Doorsnede van de deken, van de omslag achter de koppen tot op het gras: [diepte, hoogte]. */
const FOLD = [[0.0, 0.56], [-0.04, 0.78], [-0.2, 0.93], [-0.46, 0.96], [-0.72, 0.84], [-0.94, 0.52], [-1.08, 0.2], [-1.16, 0.02]] as const;
const fold = (v: number) => { const f = Math.min(FOLD.length - 1.001, Math.max(0, v * (FOLD.length - 1))), i = Math.floor(f), k = f - i, [a, b] = [FOLD[i], FOLD[i + 1]]; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k] as const; };

/** Lapjesdeken als plat patroon. Hoe hij over de ruggen valt, rekent de shader uit: zo glijdt hij er echt overheen. */
function quilt() {
  const j = new Joiner(), nx = 7, nz = 4, cells = 3, patch = [CORAL, SKY, HONEY].map((c) => new Color(c)), plain = new Color(LINEN), hem = new Color(CREAM);
  for (let i = 0; i < nx; i++) for (let k = 0; k <= nz; k++) {
    // De voorste baan is de omgeslagen rand.
    const [v0, v1] = k ? [0.16 + (k - 1) * 0.21, 0.16 + k * 0.21] : [0, 0.16], tint = k ? ((i + k) % 2 ? plain : patch[(i * 2 + k) % 3]) : hem, row: number[][] = [];
    for (let b = 0; b <= cells; b++) row.push(Array.from({ length: cells + 1 }, (_, a) => {
      const v = v0 + (v1 - v0) * b / cells, [z, y] = fold(v), [z1, y1] = fold(v + 0.06), [z0, y0] = fold(v - 0.06), seam = k ? Math.min(1, a, cells - a, b, cells - b) : 1;
      return j.vertex(V(((i + a / cells) / nx - 0.5) * WIDE, y, z), V(0, z0 - z1, y1 - y0), tint.clone().multiplyScalar(0.84 + seam * 0.16), 0);
    }));
    for (let b = 0; b < cells; b++) j.strip(row[b][0], row[b + 1][0], cells + 1);
  }
  return j.build();
}

/** Drie schapen onder één lapjesdeken. Trekt de een, dan ligt de ander in de kou. */
export function buildBlanket(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), ground = H(AT.x, AT.z), place = kit.place(AT.x, AT.z, 2.8, { y: ground + 0.5 }), bed = new Joiner(), pull = { value: 0 }, high = new Color(WHITE), stripe = new Color(SKY);
  bed.tube((t) => { const x = AT.x + (t - 0.5) * 3.6, z = AT.z + 0.48; return V(x, H(x, z) + 0.07, z); }, (t) => 0.21 * Math.min(1, 0.35 + Math.sqrt(Math.max(0, Math.min(t, 1 - t))) * 3.2), (t) => (Math.abs(Math.abs(t - 0.5) - 0.4) < 0.025 || Math.abs(Math.abs(t - 0.5) - 0.33) < 0.02 ? stripe : high), 40, 12);
  const cloth = puppet({ uPull: pull }, /* glsl */`{
    float px = position.x + uPull, back = 1., slope = 0.;
    for (int i = -1; i < 2; i++) { float d = (px - float(i)*${GAP.toFixed(2)})/.52, b = exp(-d*d*.9); slope = slope*(1.-b) + back*b*d*3.46; back *= 1.-b; }
    float h = 1.-back; transformed = vec3(px, .03 + position.y*h, position.z);
    vec3 up = normalize(cross(vec3(1., -position.y*slope, 0.), vec3(0., normal.z*h, -normal.y)));
    vNormal = normalize(normalMatrix*up); vWN = normalize(mat3(wm)*up); vWP = (wm*vec4(transformed, 1.)).xyz; }`);
  const pillow = new Mesh(bed.build(), MAT.prop), blanket = new Mesh(quilt(), cloth); pillow.castShadow = true; for (const m of [pillow, blanket]) m.receiveShadow = true; place.add(pillow, blanket);
  // Het gras loopt hier schuin af. De deken loopt mee, de schapen staan recht.
  blanket.matrixAutoUpdate = false; blanket.matrix.set(SIZE, 0, 0, AT.x, (H(AT.x + 1.5, AT.z) - H(AT.x - 1.5, AT.z)) / 3 * SIZE, SIZE, (ground - H(AT.x, AT.z - 1.1)) / 1.1 * SIZE, ground, 0, 0, SIZE, AT.z, 0, 0, 0, 1);
  const herd = [-1, 0, 1].map((k) => kit.life.add('schaap', { at: [AT.x + k * GAP * SIZE, AT.z - 0.06], yaw: k * -0.1, look: k ? 0 : 1, scale: SIZE, act: 'sleep' })), seen = visitor(23, -21, 6), look = new Vector3(); let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), at = (when: number) => !calm && last < when && t >= when;
    // Eerst kruipt de deken stilletjes weg, dan komt de ruk terug.
    pull.value = calm ? 0 : keys(t, [0.8, 0, 3.6, -0.78, 5.3, -0.78, 5.42, -0.86, 5.66, 0.2, 5.9, 0.12, 7.6, 0.12, 10.4, 0.8, 12.2, 0.8, 12.32, 0.88, 12.56, -0.1, 12.8, 0]);
    for (const [i, from] of [[2, 3.9], [0, 10.7]] as const) { const cold = !calm && t > from && t < from + 1.75; if (at(from)) herd[i].emote('vraag', 1.2); herd[i].act = cold ? 'idle' : 'sleep'; herd[i].watch = cold ? look.set(AT.x, ground + 0.7, AT.z) : null; }
    if (at(5.45)) { herd[2].hop(0.12); herd[1].hop(0.08); } if (at(12.35)) { herd[0].hop(0.12); herd[1].hop(0.08); } if (seen(time) < 0.05) herd[1].emote('zzz'); last = t;
  });
}
