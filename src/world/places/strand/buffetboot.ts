import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BEAM, BLUE, boat, crate, enamel, GREEN, IRON, ORANGE, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { rounded, type Joiner } from '../../stationKit';
import { arch, Decor, Round, track } from './decor';

/** Het hele buffet van vanavond op één stapel: taart, ananas, meloen en kratten. */
function lading(j: Joiner) {
  crate(j, { x: -0.55, y: 0.42, z: -0.05, ry: 0.1 }, { w: 1.1, h: 0.76, d: 0.95 }); crate(j, { x: 0.5, y: 0.42, z: 0.05, ry: -0.14 }, { w: 0.9, h: 0.62, d: 0.9, hex: 0xf0bd7d });
  // Taart met drie lagen
  for (const [r, y, h, hex] of [[0.62, 1.18, 0.42, WHITE], [0.45, 1.6, 0.36, ORANGE], [0.28, 1.96, 0.3, WHITE]]) j.turned([[r, 0], [r * 1.03, 0.05], [r, h - 0.06], [r * 0.92, h], [0, h]], [hex, hex, hex, shade(hex, 1.1)], { x: -0.52, y }, 20);
  for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; j.blob(V(-0.52 + Math.cos(a) * 0.52, 1.62, Math.sin(a) * 0.52), 0.09, () => new Color(RED), { n: 5, m: 8 }); } j.blob(V(-0.52, 2.32, 0), 0.13, () => new Color(RED), { n: 6, m: 9 });
  // Ananas met een dikke kuif
  j.turned([[0.16, 0], [0.31, 0.1], [0.35, 0.34], [0.28, 0.6], [0.12, 0.7], [0, 0.7]], [shade(YELLOW, 0.86), YELLOW, YELLOW, shade(YELLOW, 1.1)], { x: 0.5, y: 1.04, rz: -0.12 }, 14);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; j.blade(V(0.58, 1.7, 0.02), V(Math.cos(a) * 0.6, 1, Math.sin(a) * 0.6), V(-Math.cos(a), 0.6, -Math.sin(a)), 0.44, 0.13, () => new Color(GREEN), { bend: -0.8, n: 3 }); }
  j.blob(V(0.1, 1.2, 0.36), [0.3, 0.27, 0.27], (_, q) => new Color(Math.sin(q.x * 26) > 0.2 ? 0x2c8f43 : 0x55c455), { n: 9, m: 18 });
}

/** De bevoorrading van het feest, veel te zwaar geladen. De naam op de boeg klopt zolang er iemand blijft hozen. */
export function buffetboot(kit: Kit) {
  const X = -29.4, Z = 47.7, p = kit.place(X, Z, 5, { y: 1 }), d = new Decor(p), round = new Round(11.6, 1, 7);
  const hull = d.part((j) => { boat(j, {}, { l: 4.6, w: 2.0, h: 1.1, hex: BLUE, trim: WHITE, seats: 0 }); j.block(3.4, 0.12, 1.3, WOOD, { y: 0.36 }, 0.03); lading(j); j.block(2.36, 0.42, 0.1, WHITE, { x: 0.02, y: 0.5, z: 1.0, rx: -0.16 }, 0.04); j.block(0.12, 1.2, 0.12, BEAM, { x: 1.85, y: 1.2 }, 0.03); }, { x: X, z: Z, ry: -0.16 });
  const pail = d.part((j) => { j.turned([[0.15, 0], [0.2, 0.3], [0.23, 0.31], [0.23, 0.35], [0.17, 0.34], [0.13, 0.1], [0, 0.1]], [YELLOW, YELLOW, WHITE, WHITE, IRON, IRON], {}, 12); }, {}, hull);
  const slosh = d.part((j) => { for (const [x, y, r] of [[0, 0, 0.17], [0.2, 0.07, 0.12], [-0.16, 0.1, 0.1]]) j.blob(V(x, y, 0), r, () => new Color(0x8fe4f7), { n: 6, m: 10 }); }, {}, hull);
  d.part((j, lit) => { lit.turned([[0.1, 0], [0.19, 0.08], [0.19, 0.3], [0.1, 0.38]], YELLOW, {}, 12); j.turned([[0.2, 0.37], [0.13, 0.44], [0, 0.48]], IRON, {}, 12); }, { x: 1.85, y: 1.78 }, hull);
  d.letters(256, { naam: { w: 256, h: 46, draw: enamel('ZINKT NOOIT', '#fffaf0', '#1789e6', '#fffaf0') } }); d.text('naam', rounded(2.26, 0.36, 0.05), { x: 0.02, y: 0.5, z: 1.055, rx: -0.16 }, hull);
  d.done();

  const mate = kit.life.add('kokko', { on: hull, at: [-1.55, 0.44, 0.12], yaw: 0.35, look: 0, busy: true, hat: 'pet', scale: 0.95 }), thief = kit.life.add('zeehond', { on: hull, at: [1.2, 0.44, 0.1], yaw: -0.9, look: 2, scale: 0.86 });
  // Zakt langzaam weg, en komt met vier emmers tegelijk weer omhoog.
  const sink = track(0, -0.12, 1, -0.12, 5.2, -0.46, 5.4, -0.46, 7.9, -0.02, 8.4, -0.16, 9.0, -0.12), list = track(0, 0, 1.2, 0, 5.2, 0.13, 6.4, 0.06, 7.9, -0.05, 8.6, 0.02, 9.2, 0), spill = new Vector3();
  p.animate((dt, time) => {
    const t = round.tick(dt, time), n = (t - 5.5) / 0.62, busy = n > 0 && n < 4, f = busy ? n % 1 : 0, dip = busy ? arch(Math.min(1, f / 0.5)) : 0, throwing = busy && f > 0.5 ? (f - 0.5) / 0.5 : 0;
    hull.position.y = sink(t) + Math.sin(time * 1.2) * 0.025; hull.rotation.x = list(t) + Math.sin(time * 0.8) * 0.02; hull.rotation.z = -list(t) * 0.35;
    pail.position.set(-1.35, 0.95 - dip * 0.42 + throwing * 0.2, 0.46 + throwing * 0.36); pail.rotation.x = throwing * 1.9;
    slosh.scale.setScalar(throwing > 0 && throwing < 1 ? 1 - throwing * 0.35 : 0); slosh.position.set(-1.35, 1.2 + arch(throwing) * 0.5 - throwing * 0.7, 0.8 + throwing * 1.1);
    mate.act = busy ? 'work' : 'idle';
    if (round.hits(4.9)) mate.emote('uitroep', 1);
    for (let i = 0; i < 4; i++) if (round.hits(5.5 + 0.62 * (i + 0.98))) kit.puffs.burst(spill.set(-1.35, 0.25, 1.95).applyMatrix4(hull.matrixWorld).setY(0.1), { count: 4, size: 0.2, speed: 1.2, up: 0.9, color: 0xd9f6ff });
    if (round.hits(9)) mate.emote('druppel', 1.6);
    if (round.hits(2.4)) thief.emote('hart', 1.6);
  });
}
