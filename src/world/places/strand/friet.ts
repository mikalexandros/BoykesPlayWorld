import { Vector3 } from 'three';
import type { Kit } from '../../kit';
import { bunting, CREAM, deck, IRON, lampions, pole, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { rounded, type Joiner } from '../../stationKit';
import { arch, Decor, part, Round, track } from './decor';

const FRY = 0xffdc5e, STEEL = 0xb4cbe4;
/** Zakje friet, zo groot als een huis: voorkant lager dan achterkant, en van boven wijder. */
function zak(j: Joiner) {
  const W = 1.22, D = 0.62, H = 2.35, wide = 1.34;
  j.block(W * 2, H, D * 2, RED, { y: H / 2 }, 0.07, 0.84, wide);
  // Witte rand, en een voering die je tussen de frieten door ziet
  j.block(W * 2 * wide + 0.1, 0.26, 0.14, WHITE, { y: H - 0.06, z: D * wide - 0.02 }, 0.05); for (const x of [-1, 1]) j.block(0.14, 0.26, D * 2 * wide, WHITE, { x: x * W * wide, y: H + 0.02 }, 0.05);
  j.block(W * 2 * wide + 0.1, 0.62, 0.14, WHITE, { y: H + 0.14, z: -D * wide }, 0.05); j.block(W * 2 * wide - 0.16, 0.1, D * 2 * wide - 0.16, shade(RED, 0.62), { y: H + 0.01 }, 0.02);
  const sticks = [[-1.32, 0.1, 1.15, 0.3], [-0.98, -0.45, 1.75, 0.2], [-0.72, 0.42, 1.2, 0.14], [-0.5, -0.1, 1.95, 0.08], [-0.12, 0.4, 1.35, -0.03], [0.02, -0.5, 2.25, 0.05], [0.36, 0.02, 1.7, -0.07], [0.62, 0.48, 1.1, -0.17], [0.76, -0.42, 1.95, -0.14], [1.1, 0.18, 1.4, -0.26], [1.36, -0.3, 1.2, -0.36]];
  sticks.forEach(([x, z, h, tilt], i) => j.block(0.3, h, 0.3, i % 3 ? FRY : 0xffea94, { x, y: H + h / 2 - 0.1, z, rz: tilt, rx: z * -0.24, ry: i * 0.7 }, 0.06, 0.86));
}

/** Frietkraam: de krab bakt voor drie, maar één zeehond eet met iedereen mee. */
export function friet(kit: Kit) {
  const X = -31.5, Z = 31.1, y = 1.44, p = kit.place(X, Z, 6, { y: y + 2 }), d = new Decor(p), round = new Round(10.4, 1), { big, small, lit } = d;
  d.letters(512, { naam: { w: 512, h: 190, draw: (g, w, h) => { let px = h * 0.98; g.font = `${px}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; px *= Math.min(1, w * 0.96 / g.measureText('FRIET').width); g.font = `${px}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; g.fillStyle = '#ef4a3c'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#fffaf0'; g.fillText('FRIET', 0, h * 0.03); } } });

  deck(big, { x: X, y, z: Z }, 5.4, 3, 2.7);
  big.at({ x: X - 0.1, y, z: Z - 0.72, rz: 0.02 }, () => zak(big)); d.text('naam', rounded(2.5, 0.86, 0.1), [{ x: X - 0.1, y, z: Z - 0.72, rz: 0.02 }, { y: 1.62, z: 0.795, rx: 0.09 }]);
  // Toonbank met een frituurbak; de sauzen staan aan de andere kant.
  const front = Z + 0.98;
  for (let i = 0; i < 6; i++) big.block(0.5, 0.86, 0.6, i % 2 ? CREAM : WHITE, { x: X - 1.5 + i * 0.52, y: y + 0.43, z: front }, 0.05); big.block(3.3, 0.16, 0.86, WOOD, { x: X - 0.2, y: y + 0.92, z: front }, 0.06);
  big.block(1.3, 0.56, 0.8, WOOD, { x: X - 0.1, y: y + 0.28, z: Z + 0.22 }, 0.05);
  const pan = { x: X + 0.82, z: front - 0.06 }; big.block(1.02, 0.4, 0.74, STEEL, { ...pan, y: y + 1.16 }, 0.07); big.block(0.84, 0.05, 0.56, 0xffb52e, { ...pan, y: y + 1.36 }, 0.02);
  for (const [x, hex, h] of [[-1.5, RED, 0.62], [-1.16, CREAM, 0.7]]) small.turned([[0.13, 0], [0.16, 0.06], [0.16, h * 0.62], [0.06, h * 0.78], [0.05, h], [0, h + 0.02]], hex, { x: X + x, y: y + 1, z: front + 0.08 }, 12);
  // Lampionnen van de hoeken van de zak naar twee palen
  for (const s of [-1, 1]) { pole(big, 3, { x: X + s * 2.55, y: y - 0.3, z: Z + 0.1, rz: s * -0.05 }, 0.12); lampions(small, lit, V(X + s * 1.75, y + 2.72, Z - 0.1), V(X + s * 2.63, y + 2.6, Z + 0.1), { n: 1, sag: 0.12, colors: [s > 0 ? YELLOW : RED] }); }
  // Het geld van wie achteraan staat: drie munten op een kistje, en het blijven er drie.
  const purse = { x: X - 2.0, z: Z + 2.5 }, floor = kit.terrain.height(purse.x, purse.z); small.block(0.62, 0.4, 0.5, WOOD, { ...purse, y: floor + 0.2, ry: 0.3 }, 0.05);
  for (const [x, z, h] of [[-0.14, 0.05, 0], [0.12, -0.06, 0], [0.13, -0.05, 0.07]]) small.turned([[0.12, 0], [0.13, 0.03], [0.12, 0.06], [0, 0.06]], YELLOW, { x: purse.x + x, y: floor + 0.4 + h, z: purse.z + z }, 12);

  const basket = d.part((j) => { j.block(0.62, 0.3, 0.42, IRON, { y: -0.02 }, 0.05); j.block(0.5, 0.1, 0.32, FRY, { y: 0.14 }, 0.03); for (const [x, z, r] of [[-0.14, 0.05, 0.5], [0.1, -0.06, -0.4], [0.02, 0.07, 1.2], [0.17, 0.04, 0.9]]) j.block(0.08, 0.34, 0.08, FRY, { x, y: 0.2, z, rz: r, ry: r }, 0.02); j.block(0.09, 0.09, 0.62, WOOD, { y: 0.16, z: -0.5, rx: 0.3 }, 0.03); }, { x: pan.x, y: y + 1.36, z: pan.z });
  const fry = d.part((j) => j.block(0.13, 0.62, 0.13, FRY, {}, 0.03));
  d.done();

  const cook = kit.life.add('krab', { at: [X - 0.22, y + 0.56, Z + 0.3], hat: 'koksmuts', act: 'work', yaw: 0.05 });
  const seal = kit.life.add('zeehond', { at: [X + 2.2, y, Z + 1.05], yaw: -0.7, look: 0 }), first = kit.life.add('kokko', { at: [X - 0.55, Z + 2.25], yaw: 2.9, look: 2 });
  const poor = kit.life.add('kokko', { at: [X - 2.65, Z + 2.2], yaw: 0.9, look: 1 }), coins = new Vector3(purse.x, floor + 0.3, purse.z);
  const lift = track(0, 0, 2.3, 0, 2.5, -0.06, 2.85, 0.66, 3.0, 0.58, 3.95, 0.58, 4.12, 0.4, 4.3, 0.86, 4.5, 0.7, 5.6, 0.7, 6.2, 0), tip = track(3.1, 0, 3.2, 0.25, 3.32, -0.25, 3.44, 0.22, 3.56, -0.2, 3.7, 0, 3.95, 0, 4.12, 0.35, 4.28, -0.75, 4.9, -0.6, 5.4, 0);
  const from = new Vector3(pan.x, y + 2.2, pan.z), to = new Vector3(X + 1.98, y + 0.9, Z + 1.32), steam = new Vector3(pan.x, y + 1.5, pan.z);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), f = part(t, 4.24, 5.3), fly = f > 0 && f < 1;
    basket.position.y = y + 1.36 + lift(t); basket.rotation.z = tip(t);
    // Voor de worp en na de hap is er geen friet te zien.
    fry.scale.setScalar(fly ? 1 : 0); fry.position.lerpVectors(from, to, f).setY(from.y + (to.y - from.y) * f + arch(f) * 1.7); fry.rotation.set(f * 9, 0, f * 14);
    cook.act = t > 4.1 && t < 5.4 ? 'cheer' : t > 2.2 && t < 4.1 ? 'idle' : 'work';
    seal.act = t > 5.35 && t < 8 ? 'clap' : 'idle'; seal.watch = t > 2.6 && t < 5.3 ? (fly ? fry.position : basket.position) : null; first.watch = fly ? fry.position : t > 5.3 && t < 7.2 ? seal.position : null; poor.watch = t < 4.2 || t > 7 ? coins : fly ? fry.position : null;
    for (const at of [0.5, 1.2, 1.9, 6.3, 7.1, 8.4, 9.3]) if (round.hits(at)) kit.puffs.burst(steam, { count: at === 6.3 ? 5 : 2, size: at === 6.3 ? 0.3 : 0.2, speed: at === 6.3 ? 1.1 : 0.3, up: 1, life: 0.8, ring: 0.2, drag: 1.4 });
    if (round.hits(5.0)) seal.hop(0.3);
    if (round.hits(5.9)) first.emote('vraag', 1.5);
    if (round.hits(8.6)) poor.emote('vraag', 1.4);
  });
  // Vlaggetjes naar de buren van de band: samen één drukke hoek.
  bunting(small, V(X + 2.62, y + 2.5, Z + 0.1), V(X + 5.3, y + 2.9, Z - 0.1), { sag: 0.35 });
}
