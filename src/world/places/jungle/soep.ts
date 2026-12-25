import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { bowl, campfire, crate, DARK, GREEN, ladder, ORANGE, RED, shade, STONE, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import type { Joiner } from '../../stationKit';
import { arch, Decor, part, ring, Round, track, Visit } from '../strand/decor';

const SOUP = 0xe15647, POT = 0x477ba6, STEAM = 0xe8eef3;

/** Dikke rode peper met een groen steeltje. */
const pepper = (j: Joiner, size = 1) => { j.tube((t) => V(Math.sin(t * 1.5) * 0.16 * size, (0.5 - t) * 0.74 * size, 0), (t) => 0.17 * size * (1 - t) ** 0.55 * (0.72 + 0.28 * Math.min(1, t * 6)) + 0.015, (t) => new Color(RED).multiplyScalar(1.05 - t * 0.2), 9, 10); j.turned([[0.12 * size, 0.33 * size], [0.1 * size, 0.39 * size], [0.035 * size, 0.42 * size], [0.05 * size, 0.6 * size], [0, 0.6 * size]], GREEN, {}, 8); };

/**
 * Soep voor honderd man, in één ketel. De kok vindt telkens dat er nog één peper bij kan; de proever is het daar vurig mee eens.
 */
export function soep(kit: Kit) {
  const X = 8.75, Z = 26.4, ground = (x: number, z: number) => kit.terrain.height(x, z), y = ground(X, Z - 0.4) + 0.16, p = kit.place(X, Z, 6, { y: y + 2 }), d = new Decor(p), round = new Round(12.6, 1.5, 9), visit = new Visit(p.center, 7), { big, small, lit } = d;
  // Terras van platte stenen; aan de padkant houdt een randje de helling tegen
  big.turned([[2.36, -1.5], [2.32, -0.12], [2.22, 0], [0, 0.01]], [shade(STONE, 0.7), shade(STONE, 0.94), shade(STONE, 1.06), shade(STONE, 1.06)], { x: X, y, z: Z }, 30);
  for (let i = 0; i < 15; i++) { const a = i / 15 * TAU; big.block(0.86, 0.42, 0.44, shade(STONE, [0.92, 1.06, 0.99][i % 3]), { x: X + Math.cos(a) * 2.18, y: y - 0.06 - (i % 2) * 0.04, z: Z + Math.sin(a) * 2.18, ry: -a + Math.PI / 2 }, 0.09); }

  // Ketel op drie keien, vuur ertussen
  const K = { x: X - 0.05, y: y + 0.56, z: Z - 0.55 }; campfire(small, lit, { x: K.x, y, z: K.z }, 1.1); for (const a of [0.5, 2.64, 4.71]) big.blob(V(K.x + Math.cos(a) * 0.86, y + 0.3, K.z + Math.sin(a) * 0.86), [0.42, 0.46, 0.38], (_, q) => new Color(STONE).multiplyScalar(0.72 + q.y * 0.2), { n: 8, m: 14 });
  const pot = d.part((j, glow) => {
    j.turned([[0, 0], [0.62, 0.04], [1.0, 0.3], [1.17, 0.72], [1.1, 1.08], [1.22, 1.13], [1.24, 1.26], [1.1, 1.28], [1.0, 1.1], [0, 1.1]], [shade(POT, 0.6), shade(POT, 0.7), shade(POT, 0.9), POT, POT, YELLOW, YELLOW, YELLOW, DARK, DARK], {}, 26); for (const s of [-1, 1]) j.tube((t) => V(s * (1.17 + Math.sin(t * Math.PI) * 0.24), 0.98, (t - 0.5) * 0.52), () => 0.075, () => new Color(YELLOW), 8, 7);
    glow.turned([[1.02, 1.12], [0.7, 1.17], [0, 1.18]], [shade(SOUP, 0.92), SOUP, shade(SOUP, 1.08)], {}, 22); for (const [a, r, hex] of [[0.4, 0.62, GREEN], [2.1, 0.5, RED], [3.6, 0.7, WHITE], [5.1, 0.44, GREEN]]) glow.blob(V(Math.cos(a) * r, 1.19, Math.sin(a) * r), [0.15, 0.05, 0.12], () => new Color(hex), { n: 4, m: 8 });
  }, K);
  // Kok op zijn trapje, tafel met kommen en een kist pepers
  big.block(0.98, 0.9, 0.9, WOOD, { x: X - 1.62, y: y + 0.45, z: Z - 0.05, ry: 0.12 }, 0.05); ladder(small, { x: X - 1.95, y, z: Z + 0.6, rx: -0.34, ry: 0.12 }, 0.95, 0.5);
  crate(small, { x: X + 1.62, y, z: Z - 0.5, ry: -0.2 }, { w: 1, h: 0.6, d: 0.8 }); for (let i = 0; i < 7; i++) small.at({ x: X + 1.62 + ((i % 3) - 1) * 0.27, y: y + 0.66 + (i % 2) * 0.09, z: Z - 0.57 + Math.floor(i / 3) * 0.2, rz: 1.2 + i * 0.7, ry: i }, () => pepper(small, 0.62));
  small.block(1.3, 0.13, 0.62, WOOD, { x: X + 0.15, y: y + 0.5, z: Z + 1.62 }, 0.04); for (const s of [-1, 1]) small.block(0.16, 0.46, 0.46, DARK, { x: X + 0.15 + s * 0.45, y: y + 0.22, z: Z + 1.62 }, 0.03); for (const [x, hex] of [[-0.3, ORANGE], [0.15, WHITE], [0.58, ORANGE]]) bowl(small, { x: X + 0.15 + x, y: y + 0.56, z: Z + 1.62 }, 0.2, hex, SOUP);

  const spoon = d.part((j) => { j.block(0.12, 2.1, 0.12, WOOD, { y: 0.85 }, 0.04); j.blob(V(0, -0.24, 0), [0.24, 0.17, 0.2], () => new Color(shade(WOOD, 1.1)), { n: 6, m: 10 }); }), extra = d.part((j) => pepper(j)), flame = d.part((_, glow) => { for (const [r, h, c] of [[0.34, 1.75, ORANGE], [0.24, 1.2, YELLOW]]) for (const [bend, k] of [[0, 1], [0.42, 0.72], [-0.38, 0.62]]) glow.turned([[0.04, 0], [r * k, h * k * 0.42], [r * k * 0.8, h * k * 0.66], [0, h * k]], c, { z: c === YELLOW ? 0.12 : 0, rz: bend }, 10); });
  const tower = d.part((j) => { for (let i = 0; i < 15; i++) bowl(j, { x: Math.sin(i * 0.9) * 0.035 + i * i * 0.0011, y: i * 0.135, z: Math.cos(i * 1.3) * 0.03, ry: i }, 0.31, [ORANGE, WHITE, 0x2a87d3][i % 3]); }, { x: X + 1.62, y, z: Z - 1.35 });
  const bubbles = [0, 1, 2].map((i) => d.part((_, glow) => glow.blob(V(0, 0, 0), 0.17 - i * 0.02, () => new Color(shade(SOUP, 1.12)), { n: 6, m: 10 }), {}, pot));
  flame.rotation.set(0.5, 0, 0.95, 'YXZ'); d.done();

  const cook = kit.life.add('kokko', { at: V(X - 1.58, y + 0.9, Z - 0.02), hat: 'koksmuts', look: 0, yaw: 0.85, busy: true }), taster = kit.life.add('toekan', { at: V(X + 0.98, y, Z + 0.98), look: 1, yaw: -0.3, busy: true, scale: 0.98 }), hand = kit.life.add('zaadje', { at: V(X + 1.62, y, Z + 0.12), look: 2, yaw: -0.7, busy: true });
  const mouth = new Vector3(X + 0.81, y + 0.86, Z + 1.35), soup = V(K.x, K.y + 1.2, K.z), reach = V(X + 1.5, y + 1.05, Z + 0.2), steam = new Vector3(), dip = track(3.7, 0, 4.2, 1, 5.2, 1, 5.9, 0);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), here = visit.tick(dt), stir = time * 2.1, taste = dip(t), boil = part(t, 2.8, 3.6) * (1 - part(t, 3.6, 5)), throwing = part(t, 1.9, 2.75), fire = part(t, 6.55, 6.75) * (1 - part(t, 7.6, 7.85)), shiver = t > 5.7 && t < 6.55 ? Math.sin(t * 60) * 0.025 : 0;
    // De lepel roert in een kring, en zwenkt dan naar de proever
    spoon.position.set(K.x + Math.cos(stir) * 0.5 * (1 - taste) + taste * 0.95, K.y + 1.12 + taste * 0.15, K.z + Math.sin(stir) * 0.4 * (1 - taste) + taste * 1.62); spoon.rotation.set(-0.12 + Math.sin(stir) * 0.1 - taste * 0.72, 0, 0.5 - Math.cos(stir) * 0.12 * (1 - taste) + taste * 0.62, 'YXZ');
    pot.scale.set(1 + boil * 0.05 + ring(t - 3.6, 22, 5) * 0.05, 1 - boil * 0.04 + ring(t - 3.6, 22, 5) * 0.07, 1 + boil * 0.05); pot.rotation.z = Math.sin(time * 31) * 0.016 * boil;
    tower.rotation.z = -0.02 + Math.sin(time * 1.7) * 0.008 - ring(t - 3.6, 9, 1.3) * 0.05 - ring(t - 6.6, 9, 1.1) * 0.06;
    bubbles.forEach((b, i) => { const f = (time * (0.55 + i * 0.13) + i * 0.37) % 1; b.position.set(Math.cos(i * 2.2 + Math.floor(time * (0.55 + i * 0.13) + i * 0.37) * 1.7) * 0.55, 1.14 + f * 0.1, Math.sin(i * 2.9 + Math.floor(time * (0.55 + i * 0.13) + i * 0.37)) * 0.45); b.scale.setScalar(f < 0.86 ? f * (1 + boil * 0.8) : 0); });
    extra.position.lerpVectors(reach, soup, throwing); extra.position.y += arch(throwing) * 1.3; extra.rotation.z = throwing * 7; extra.scale.setScalar(t > 0.7 && throwing < 1 ? Math.min(1, (t - 0.7) * 5) : 0);
    flame.position.copy(mouth); flame.scale.set(fire * (1 + Math.sin(time * 38) * 0.14), fire * (1 + Math.sin(time * 47) * 0.12), fire); taster.position.x = X + 0.98 + shiver;
    cook.act = here > 0.3 && here < 2.2 ? 'wave' : t > 7.9 && t < 9.4 ? 'cheer' : 'work'; hand.act = t < 1.9 && t > 0.7 ? 'cheer' : 'idle'; cook.watch = taste > 0.3 || t > 5.7 && t < 9 ? taster.position : t > 1.6 && t < 3.4 ? extra.position : null; hand.watch = t > 5.7 && t < 9 ? taster.position : null; taster.watch = t > 1.8 && t < 5.2 ? spoon.position : null;
    if (round.hits(1.9)) hand.hop(0.14);
    if (round.hits(2.75)) kit.puffs.burst(soup, { count: 5, size: 0.24, speed: 1.8, up: 1.3, color: 0xe7c8a1 });
    if (round.hits(3.6)) kit.puffs.burst(steam.copy(soup), { count: 9, size: 0.52, speed: 1.6, up: 1.7, life: 1.3, drag: 0.9, color: STEAM });
    if (round.hits(5.1)) taster.emote('vraag', 0.9);
    if (round.hits(6.55)) taster.hop(0.24);
    if (round.hits(8)) { kit.puffs.burst(steam.copy(mouth), { count: 3, size: 0.24, speed: 0.5, up: 1.3, life: 1.1, drag: 0.6, color: STEAM }); taster.emote('hart', 1.8); }
    if (Math.floor(time / 1.7) !== Math.floor((time - dt) / 1.7)) kit.puffs.burst(steam.copy(soup), { count: 2, size: 0.4, speed: 0.4, up: 1.6, life: 1.5, drag: 0.4, color: STEAM });
  });
}
