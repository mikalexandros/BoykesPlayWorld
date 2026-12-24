import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BLUE, BEAM, CREAM, DARK, GREEN, IRON, lampion, ORANGE, RED, shade, TEAL, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { disc, type Fit, type Joiner } from '../../stationKit';
import { Decor, ring, Round, track, Visit } from './decor';

/** Koffer met twee riemen, sloten en een handvat aan de voorkant. Staat met zijn onderkant op y = 0. */
function koffer(j: Joiner, f: Fit, w: number, h: number, d: number, hex: number, strap = CREAM) {
  j.at(f, () => {
    j.block(w, h, d, hex, { y: h / 2 }, 0.09);
    for (const x of [-1, 1]) { j.block(0.15, h + 0.05, d + 0.05, strap, { x: x * w * 0.29, y: h / 2 }, 0.04); j.block(0.12, 0.12, 0.06, YELLOW, { x: x * w * 0.29, y: h * 0.56, z: d / 2 + 0.04 }, 0.02); }
    for (const x of [-1, 1]) j.block(0.09, 0.09, 0.14, DARK, { x: x * 0.14, y: h * 0.6, z: d / 2 + 0.05 }, 0.02);
    j.block(0.38, 0.09, 0.1, DARK, { y: h * 0.6, z: d / 2 + 0.13 }, 0.03);
  });
}
/** Hutkoffer: een kist met een bol deksel en ijzeren hoeken. */
function hutkoffer(j: Joiner, w: number, h: number, d: number, hex: number) {
  j.block(w, h * 0.68, d, hex, { y: h * 0.34 }, 0.07); j.block(w + 0.04, h * 0.32, d + 0.04, shade(hex, 1.14), { y: h * 0.84 }, 0.12);
  for (const x of [-1, 1]) for (const z of [-1, 1]) for (const y of [0.1, h * 0.6]) j.block(0.2, 0.2, 0.2, YELLOW, { x: x * (w / 2 - 0.07), y, z: z * (d / 2 - 0.07) }, 0.05);
  for (const x of [-0.27, 0.27]) j.block(0.17, h + 0.03, d + 0.08, DARK, { x: x * w, y: h / 2 }, 0.05);
  j.block(0.26, 0.24, 0.1, YELLOW, { y: h * 0.66, z: d / 2 + 0.03 }, 0.04);
}

/**
 * Aankomst: een gezin dat voor één avond feest zijn hele huis heeft meegenomen. Bovenop de koffertoren vindt de jongste het prachtig,
 * en telkens als die een vreugdesprongetje maakt, moet vader rennen.
 */
export function aankomst(kit: Kit) {
  const X = -54.9, Z = 42.3, y = kit.terrain.height(X, Z), p = kit.place(X, Z, 5, { y: y + 2 }), d = new Decor(p), round = new Round(13, 2), visit = new Visit(p.center, 9), { big } = d;

  // Lage bagagekar met vier dikke wielen
  const kar: Fit = { x: X, y, z: Z, ry: 0.12 };
  big.at(kar, () => {
    big.block(2.1, 0.2, 1.25, WOOD, { y: 0.56 }, 0.05); big.block(2.2, 0.16, 0.2, BEAM, { y: 0.46, z: 0.45 }, 0.04); big.block(2.2, 0.16, 0.2, BEAM, { y: 0.46, z: -0.45 }, 0.04);
    for (const x of [-0.68, 0.68]) for (const z of [-0.6, 0.6]) { big.slab(disc(0.32, 18), 0.2, IRON, { x, y: 0.32, z }, 0.05); big.slab(disc(0.2, 14), 0.26, RED, { x, y: 0.32, z }, 0.04); }
    big.block(0.14, 1.5, 0.14, BEAM, { x: -1.32, y: 0.98, rz: 0.36 }, 0.04); big.block(0.16, 0.16, 0.84, RED, { x: -1.6, y: 1.68 }, 0.05);
  });

  // De toren: elk stuk staat op het vorige, zodat hij buigt als een riet.
  const pile: [h: number, turn: number, dx: number, make: (j: Joiner) => void][] = [
    [0.8, 0, 0.05, (j) => hutkoffer(j, 1.62, 0.8, 1.02, 0xb8743f)],
    [0.46, 0.1, -0.08, (j) => koffer(j, {}, 1.4, 0.46, 0.9, RED)],
    [0.56, -0.14, 0.12, (j) => koffer(j, {}, 1.16, 0.56, 0.78, TEAL)],
    [0.5, 0, -0.06, (j) => { j.turned([[0.5, 0], [0.54, 0.05], [0.5, 0.1], [0.5, 0.4], [0.54, 0.45], [0.5, 0.5], [0, 0.5]], [WHITE, WHITE, YELLOW, YELLOW, WHITE, WHITE, CREAM], {}, 18); }],
    [0.4, 0.22, 0.07, (j) => koffer(j, {}, 1.0, 0.4, 0.66, ORANGE)],
    [0.36, -0.1, -0.05, (j) => { j.turned([[0.36, 0], [0.38, 0.04], [0.38, 0.22], [0.43, 0.23], [0.43, 0.34], [0.38, 0.36], [0, 0.36]], [BLUE, BLUE, BLUE, shade(BLUE, 1.2), shade(BLUE, 1.2), BLUE], {}, 16); }],
    // Zwemband waar de jongste in zit
    [0, 0, 0, (j) => j.tube((t) => V(Math.cos(t * TAU) * 0.4, 0.13, Math.sin(t * TAU) * 0.36), () => 0.16, (t) => new Color(Math.floor(t * 7.99) % 2 ? WHITE : RED), 24, 9)],
  ];
  const tower = pile.reduce<ReturnType<Decor['part']>[]>((up, [, turn, x, make], i) => { const at = i ? { x, y: pile[i - 1][0], ry: turn } : { x: X + x, y: y + 0.66, z: Z, ry: 0.12 }; up.push(d.part(make, at, up[i - 1])); return up; }, []);

  // Lantaarn aan de trekstang, en de koffer waar moeder op uitrust
  lampion(d.small, d.lit, { x: X - 1.6, y: y + 1.62, z: Z + 0.62 }, YELLOW, 0.8);
  const seat: Fit = { x: X + 2.1, y: kit.terrain.height(X + 2.1, Z + 1.9) - 0.02, z: Z + 1.9, ry: -0.3 }; koffer(big, seat, 0.92, 0.52, 0.6, GREEN);
  d.done();

  const kid = kit.life.add('kokko', { on: tower[6], at: [0, -0.02, 0], scale: 0.74, look: 1, act: 'sit', busy: true });
  const dad = kit.life.add('kokko', { at: [X - 0.1, Z + 1.5], look: 0, yaw: Math.PI });
  kit.life.add('kokko', { at: [X + 2.1, seat.y! + 0.52, Z + 1.96], look: 3, scale: 0.94, act: 'sit', hat: 'strohoed', yaw: -0.2 });
  const lean = track(0, 0, 4.7, 0, 5.05, -0.03, 5.7, 0.3, 5.95, 0.33, 6.75, -0.38, 7.05, -0.4, 7.85, 0.27, 8.1, 0.27, 8.8, -0.12, 9.4, 0.05, 9.9, 0), run = track(4.9, 0, 5.6, 1.5, 6.3, 1.6, 7.0, -1.15, 7.5, -1.15, 8.15, 1.3, 8.7, 1.2, 9.6, 0), top = new Vector3();
  p.animate((dt, time) => {
    const t = round.tick(dt, time), here = visit.tick(dt);
    // De top komt later dan de voet: elk stuk reageert een tel na het stuk eronder.
    tower.forEach((b, i) => { b.rotation.z = -(lean(t - i * 0.05) * (0.08 + i * 0.022) * 1.06) + ring(t - 4.72 - i * 0.02, 30, 9) * 0.03; });
    dad.position.x = X - 0.1 + run(t); dad.watch = t > 4.5 && t < 9.8 ? tower[6].getWorldPosition(top) : null;
    kid.act = t > 2.6 && t < 4.6 ? 'cheer' : here > 0.5 && here < 3 ? 'wave' : 'sit';
    if (round.hits(4.45)) kid.hop(0.34);
    if (round.hits(4.95)) kit.life.react('bad', top.set(X, y, Z), 2.9);
    if (round.hits(10.2)) dad.emote('druppel', 1.8);
    if (round.hits(11)) kid.emote('lach', 1.4);
  });
}
