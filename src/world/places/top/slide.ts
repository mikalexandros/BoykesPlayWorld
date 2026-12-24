import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { CREAM, pole, RED, WHITE } from '../../props';
import { V } from '../../sculpt';
import type { Joiner } from '../../stationKit';
import { bench, ease, raise } from './bench';

/** Waar de baan zich om de mast wikkelt, vlak voor de kust. */
const MAST = { x: -18.4, z: -78.2, r: 3.3, from: 11.6, to: 5.2 };
/** Van de kraterrand langs de flank, één keer rond de mast, en met een wip de zee in. */
const PATH = new CatmullRomCurve3([
  V(8.5, 46.3, -92), V(7.3, 46.1, -92), V(5.5, 43.4, -91.9), V(3.5, 40.6, -91.7), V(0.4, 36.2, -91.1), V(-3.8, 28.3, -89.4), V(-6.9, 23, -86), V(-7.9, 20.8, -81.8), V(-10, 16.6, -77.8),
  ...Array.from({ length: 12 }, (_, i) => { const a = 1 + i / 11 * (Math.PI * 2 + 0.6); return V(MAST.x + Math.cos(a) * MAST.r, MAST.from + (MAST.to - MAST.from) * i / 11, MAST.z + Math.sin(a) * MAST.r); }),
  V(-22.6, 3, -74.9), V(-25, 2, -74.8), V(-26.6, 2.35, -74.7),
], false, 'centripetal');
const SLICK = 0x2fcfd0, WIDE = 1.12, DEEP = 0.72, SEA = V(-31, 0, -74.4);

/** Plek op de baan met de richting opzij en omhoog; in een bocht helt hij naar binnen. */
function frame(u: number, p: Vector3, side: Vector3, up: Vector3) {
  PATH.getPointAt(clamp(u), p); PATH.getTangentAt(clamp(u), up); const { x, y, z } = up, ahead = PATH.getTangentAt(clamp(u + 0.012)), turn = (ahead.x * z - ahead.z * x) * -4;
  side.set(-z, 0, x).normalize(); up.set(-side.z * y, side.z * x - side.x * z, side.x * y).normalize();
  const bank = Math.max(-0.42, Math.min(0.42, turn)); side.addScaledVector(up, bank).normalize(); up.addScaledVector(side, -bank).normalize();
}

/** Halve pijp met dikke randen; blauw van binnen, zodat een vonk erin meteen opvalt. */
function chute(j: Joiner) {
  const n = 120, half = (from: number, to: number, steps: number, put: (c: number, s: number) => [x: number, y: number, nx: number, ny: number, hex: number]) => Array.from({ length: steps + 1 }, (_, i) => { const a = Math.PI * (from + (to - from) * i / steps); return put(Math.cos(a), Math.sin(a)); });
  const rim = (x: number) => half(1, 0, 6, (c, s) => [x + c * 0.2, DEEP + 0.05 + s * 0.2, c, s, WHITE]);
  // Eén keer rond de doorsnede: binnenkant, rechterrand, buitenkant, linkerrand
  const shape = [...half(1, 0, 9, (c, s) => [c * WIDE, DEEP - s * DEEP * 1.08, -c, s, SLICK]), ...rim(WIDE + 0.17), ...half(0, 1, 9, (c, s) => [c * (WIDE + 0.2), DEEP - s * (DEEP * 1.08 + 0.2), c, -s, RED]), ...rim(-WIDE - 0.17)];
  const p = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), c = new Color(); let last: number[] | null = null;
  for (let i = 0; i <= n; i++) {
    frame(i / n, p, side, up);
    const row = shape.map(([x, y, nx, ny, hex]) => j.vertex(p.clone().addScaledVector(side, x).addScaledVector(up, y), side.clone().multiplyScalar(nx).addScaledVector(up, ny).normalize(), c.setHex(hex).clone()));
    if (last) for (let k = 0; k < row.length; k++) { const q = (k + 1) % row.length; j.triangle(last[k], row[k], last[q]); j.triangle(last[q], row[k], row[q]); }
    last = row;
  }
}

/** Eén ritje: wachten, afzetten, suizen, vliegen, plons. In seconden vanaf het begin van de ronde. */
const ROUND = 18, PUSH = 1.1, RIDE = 6.4, FLY = 0.85, GAP = 0.72;

/** De glijbaan van de vulkaan: drie vonken suizen van de kraterrand naar beneden en ploffen sissend in zee. */
export function buildSlide(kit: Kit) {
  const p = kit.place(-10, -83, 27, { y: 22 }), b = bench(), { j, gold } = b, o = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), q = V(0, 0, 0); chute(j);
  // Masten onder de baan, en de grote mast waar hij omheen draait
  for (const u of [0.07, 0.17, 0.28, 0.37, 0.45, 0.53, 0.93]) { frame(u, q, side, up); const low = Math.max(-1.5, kit.terrain.height(q.x, q.z) - 0.6); if (q.y - low > 0.7) pole(j, q.y - low - 0.1, { x: q.x, y: low, z: q.z }, 0.24, WHITE); }
  for (let i = 0; i < 9; i++) { const y = -2 + i * 1.8, r = 0.72 - i * 0.025; j.turned([[r, 0], [r - 0.02, 1.8]], i % 2 ? RED : WHITE, { x: MAST.x, y, z: MAST.z }, 18); }
  gold.turned([[0.7, 14.1], [0.8, 14.2], [0.8, 14.4], [0.5, 14.5], [0.3, 14.7], [0.62, 15.1], [0.72, 15.5], [0.6, 15.95], [0.3, 16.2], [0, 16.25]], 0xffc431, { x: MAST.x, z: MAST.z }, 20);
  for (let i = 0; i < 6; i++) { const u = 0.555 + i * 0.05; frame(u, q, side, up); const d = V(MAST.x - q.x, -0.7, MAST.z - q.z), from = q.clone(); j.tube((t) => from.clone().addScaledVector(d, t).add(V(0, -0.1 - 0.35 * Math.sin(t * Math.PI), 0)), () => 0.15, () => new Color(CREAM), 5, 8); }
  // Startpoort op de kraterrand
  for (const s of [-1, 1]) { pole(j, 3.5, { x: 7.1, y: 45.2, z: -92 + s * 1.6 }, 0.2, WHITE); gold.blob(V(7.1, 49.1, -92 + s * 1.6), 0.3, () => new Color(0xffc431), { n: 7, m: 12 }); }
  j.block(0.36, 0.72, 3.7, RED, { x: 7.1, y: 48.5, z: -92 }, 0.14);
  raise(p, b, o);

  const crew = [0, 1, 2].map((i) => { const wait = V(10.6 + i * 0.5, 44.7, -92 + [0.2, 2, -1.8][i]); return { who: kit.life.add('vonk', { at: wait, yaw: -Math.PI / 2, look: i, scale: 1.6, busy: true }), wait, was: 99 }; }), hot = V(0, 0, 0);
  p.animate((_, time) => crew.forEach((c, i) => {
    const { who } = c, t = time % ROUND - i * GAP, calm = reducedMotion();
    if (t < PUSH || calm) { // Badderen in de lava, en dan met één sprong op de rand
      const k = calm ? 0 : clamp(t / PUSH); who.visible = true; who.act = k ? 'cheer' : 'idle'; who.yaw = -Math.PI / 2; who.position.lerpVectors(c.wait, PATH.getPointAt(0, q).setY(q.y + 0.12), ease(k)).y += Math.sin(k * Math.PI) * 1.5 + (k ? 0 : Math.sin(time * 2 + i * 2) * 0.08);
    }
    else if (t < PUSH + RIDE) {
      const k = (t - PUSH) / RIDE, u = 0.35 * k + 0.65 * k * k; frame(u, q, side, up); who.position.copy(q).addScaledVector(up, 0.12); PATH.getTangentAt(clamp(u), up); who.yaw = Math.atan2(up.x, up.z); who.act = 'sit';
    } else if (t < PUSH + RIDE + FLY) { const k = (t - PUSH - RIDE) / FLY; who.position.lerpVectors(PATH.getPointAt(1, q), SEA, k).y += Math.sin(k * Math.PI * 0.82) * 3.1; who.yaw = -Math.PI / 2; who.act = 'cheer'; }
    else {
      if (c.was < PUSH + RIDE + FLY) { hot.copy(SEA).setY(0.3); kit.puffs.burst(hot, { count: 9, size: 0.55 + i * 0.18, speed: 3.4, up: 3.4 + i, ring: 0.5, life: 0.7, color: 0xd8f6ff }); kit.puffs.burst(hot, { count: 4, size: 0.8, speed: 0.4, up: 1.5, ring: 0.7, life: 2.2, drag: 0.4 }); }
      who.visible = false;
    }
    c.was = t;
  }));
}
