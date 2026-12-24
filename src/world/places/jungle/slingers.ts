import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { crate, GREEN, lampion, ORANGE, pole, ROPE, shade, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { Decor, part, ring, Round } from '../strand/decor';

const FLAGS = [ORANGE, WHITE, 0xe0489f, YELLOW, WHITE, GREEN] as const, N = 14;

/**
 * De slingerploeg. Eén van de drie zit met zijn voeten in de lijn en hangt ondersteboven. Zijn maat springt om hem eruit te tikken,
 * maar geeft hem telkens alleen een zwieper: twee keer rond de lijn, en hij hangt weer.
 */
export function slingers(kit: Kit) {
  const X = 25.3, Z = 28.2, ground = (x: number, z: number) => kit.terrain.height(x, z), y = ground(X, Z), p = kit.place(X, Z, 6, { y: y + 2 }), d = new Decor(p), round = new Round(12, 1, 3), { big, small, lit } = d;
  const from = V(X - 2.75, ground(X - 2.75, Z) + 3.1, Z), to = V(X + 2.6, ground(X + 2.6, Z) + 3.15, Z - 0.1);
  for (const [q, lean] of [[from, 0.05], [to, -0.04]] as const) { const g = ground(q.x, q.z); pole(big, q.y - g + 0.35, { x: q.x, y: g - 0.1, z: q.z, rz: lean }, 0.16); big.blob(V(q.x - Math.sin(lean) * 3.3, q.y + 0.34, q.z), 0.24, () => new Color(q === from ? ORANGE : 0xe0489f), { n: 7, m: 12 }); }
  // Trapladder bij de rechterpaal
  const lx = to.x - 0.62, lg = ground(lx, Z + 0.35), H = 1.72;
  big.at({ x: lx, y: lg, z: Z + 0.35 }, () => { for (const s of [-1, 1]) { big.block(0.14, H + 0.1, 0.14, YELLOW, { x: s * 0.4, y: H / 2, z: 0.42, rx: -0.2 }, 0.03); big.block(0.13, H + 0.1, 0.13, shade(YELLOW, 0.8), { x: s * 0.4, y: H / 2, z: -0.34, rx: 0.22 }, 0.03); } for (const k of [0.4, 0.82, 1.24]) big.block(0.86, 0.12, 0.2, WOOD, { y: k, z: 0.76 - k * 0.2 }, 0.03); big.block(1, 0.14, 0.66, WOOD, { y: H, z: 0.05 }, 0.04); });
  // Kist waar de rest van de slinger uit puilt, en drie lampionnen die nog moeten
  const kx = X - 1.35, kz = Z + 1.35, kg = ground(kx, kz); crate(small, { x: kx, y: kg, z: kz, ry: 0.25 }, { w: 1.1, h: 0.66, d: 0.8 });
  for (let i = 0; i < 9; i++) { const a = i * 2.4, r = 0.12 + (i % 4) * 0.12; small.slab([[0.24, 0], [-0.24, 0], [0, -0.5]], 0.05, FLAGS[i % 6], { x: kx + Math.cos(a) * r * 1.5, y: kg + 0.86 + (i % 3) * 0.06, z: kz + Math.sin(a) * r, rx: -0.5 + i % 3 * 0.4, ry: a, rz: i % 2 ? 2.4 : 0.8 }, 0.015); }
  for (const [i, [x, z]] of [[X + 0.55, Z + 1.75], [X + 1.2, Z + 1.5], [X + 1.05, Z + 2.15]].entries()) lampion(small, lit, { x, y: ground(x, z) + 0.66, z }, [YELLOW, ORANGE, YELLOW][i], 1.15);

  // De lijn: elk vlaggetje met zijn eigen stuk touw, zodat hij echt kan doorzakken en zwiepen
  const long = from.distanceTo(to) / N * 1.06, flags = Array.from({ length: N }, (_, i) => d.part((j) => { j.tube((t) => V((t - 0.5) * long, 0, 0), () => 0.055, () => new Color(ROPE), 1, 6); j.slab([[0.21, 0], [-0.21, 0], [0, -0.5]], 0.06, FLAGS[i % 6], { y: -0.02 }, 0.015); }));
  const knot = d.part((j) => { for (const [k, r] of [[0.1, 0.24], [0.2, 0.27], [0.3, 0.24]]) j.turned([[r - 0.06, k - 0.05], [r, k - 0.03], [r, k + 0.03], [r - 0.06, k + 0.05]], ROPE, { rz: k - 0.2 }, 12); });
  d.done();

  const stuck = kit.life.add('zaadje', { on: knot, at: [0, 0.06, 0], yaw: Math.PI, look: 1, busy: true, act: 'cheer' }), top = kit.life.add('zaadje', { at: V(lx, lg + H + 0.07, Z + 0.38), look: 3, hold: 'slinger', act: 'work', yaw: -0.35, busy: true });
  const mate = kit.life.add('kokko', { at: [X - 0.15, Z + 0.72], look: 1, yaw: Math.PI * 0.86, busy: true }), hang = new Vector3(), at = new Vector3(), next = new Vector3();
  const line = (t: number, out: Vector3) => { const left = t < 0.5, f = left ? t * 2 : t * 2 - 1; return (left ? out.lerpVectors(from, hang, f) : out.lerpVectors(hang, to, f)).setY(out.y - 0.6 * f * (1 - f)); };
  p.animate((dt, time) => {
    const t = round.tick(dt, time), whirl = part(t, 6.42, 8.5), spin = (1 - (1 - whirl) ** 2.6) * TAU * 2, tug = ring(t - 6.42, 13, 1.5), swing = Math.sin(time * 1.9) * 0.16 + ring(t - 8.3, 5.2, 0.9) * 0.4;
    hang.lerpVectors(from, to, 0.47).add(at.set(Math.sin(time * 1.9) * 0.05, -0.72 - tug * 0.42, 0));
    for (let i = 0; i < N; i++) { const b = flags[i]; line(i / N, at); line((i + 1) / N, next); b.position.lerpVectors(at, next, 0.5); b.rotation.set(Math.sin(time * 2.3 + i * 0.7) * 0.1 + tug * 0.9 * Math.sin(i * 1.7 + t * 9), 0, Math.atan2(next.y - at.y, next.x - at.x)); }
    knot.position.copy(hang); knot.rotation.set(Math.PI + spin, 0, swing);
    top.watch = mate.watch = knot.position; mate.act = t > 9.4 && t < 11 ? 'sit' : 'idle';
    for (const [when, height] of [[3.4, 0.4], [4.6, 0.7], [6, 1.25]] as const) if (round.hits(when)) mate.hop(height);
    if (round.hits(6.42)) { kit.puffs.burst(next.copy(hang).setY(hang.y - 0.9), { count: 5, size: 0.24, speed: 2, upright: true }); top.emote('uitroep', 1); }
    if (round.hits(8.6)) stuck.emote('ster', 1.5);
    if (round.hits(9.4)) mate.emote('druppel', 1.5);
    if (round.hits(10.4)) top.emote('lach', 1.3);
  });
}
