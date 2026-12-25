import { Vector3 } from 'three';
import type { Hat, Hold } from './index';
import type { Carry } from './acts';
import type { Grip } from './rig';
import { Body, BONE, type P3 } from './body';
import { shelve, type Closet } from './skin';

/**
 * De kledingkast: hoeden en spullen die bij elke soort passen.
 * Hoeden staan op bot `hat`, in eenheden van de hoofdstraal. Spullen zitten in de hand (y = omhoog, z = naar voren, of
 * bij grip `mee`: y = dwars op de arm, z = verlengde van de arm), op de buik of voor de mond. Vak 5 krijgt een kleur per bewoner.
 */
export interface Ware extends Carry { grip: Grip; front?: 'buik' | 'mond'; /** Waar de linker- en de rechterhand hem beetpakken als hij voor de mond of op de buik zit. */ grab?: readonly [left: P3, right: P3]; /** Geeft in de schemer zo ver licht op de grond. */ shine?: number; build(b: Body): void }

const { hat, handL, handR, front } = BONE, OWN = 5, X = new Vector3(1, 0, 0), IN = new Vector3(0, 0, 0.44);
const WOOD = 0xbc976a, DARKWOOD = 0x886a46, STRAW = 0xf7efe0, PAPER = 0xfcf9f5, WHITE = 0xffffff, RED = 0xe55140, YELLOW = 0xf7efe0, GOLD = 0xf7efe0, GILT = 0xe8b13c, NAVY = 0x2f5676;
/** Maakt van een ei een blok met dikke ronde hoeken. */
const blocky = (rx: number, ry: number, rz: number, k = 0.42) => (p: Vector3) => {
  const f = (v: number, r: number) => Math.sign(v) * Math.abs(v / r) ** k * r; p.set(f(p.x, rx), f(p.y, ry), f(p.z, rz));
  const long = Math.max(Math.abs(p.x) / rx, Math.abs(p.y) / ry, Math.abs(p.z) / rz); if (long > 1) p.divideScalar(long);
};

export const HATS: Record<Exclude<Hat, 'geen'>, { /** Bedekt de kruin, dus een kuif moet eronder. */ closed: boolean; build(b: Body): void }> = {
  strohoed: { closed: false, build(b) {
    // De rand golft een beetje: met de hand gevlochten.
    const line = [[0, -0.02], [0.9, -0.1], [1.45, -0.12], [1.66, -0.06], [1.62, 0.05], [1.3, 0.05], [0.94, 0.05], [0.9, 0.16], [0.88, 0.32], [0.8, 0.5], [0.62, 0.6], [0.42, 0.6]] as const;
    b.skin(hat, STRAW, line.length - 1, 18, (t, a, v) => { const [r, y] = line[Math.round(t * (line.length - 1))], w = Math.max(0, r - 0.95); v.set(Math.cos(a) * r, y + Math.sin(a * 3 + 0.8) * w * 0.13 - w * w * 0.12, Math.sin(a) * r); }, { open: 1, paint: (t) => (t > 0.58 && t < 0.8 ? RED : STRAW) });
  } },
  pet: { closed: true, build(b) {
    b.ball(hat, OWN, [0, -0.06, -0.02], [0.95, 0.66, 0.95], { n: 7, m: 16 }); b.ball(hat, PAPER, [0, 0.6, -0.02], [0.13, 0.08, 0.13], { n: 4, m: 8 });
    b.ball(hat, PAPER, [0, -0.03, 0.88], [0.68, 0.09, 0.54], { n: 5, m: 14, rot: [0.1, 0, 0] });
  } },
  helm: { closed: true, build(b) {
    b.ball(hat, YELLOW, [0, -0.04, 0], [0.98, 0.78, 1], { n: 7, m: 16 }); b.limb(hat, 0xf7efe0, [[0, 0.1, 0.95, 0.12], [0, 0.72, 0.42, 0.13], [0, 0.78, -0.3, 0.13], [0, 0.16, -0.95, 0.12]], { n: 7, m: 6, weld: 0.06 });
    b.ball(hat, YELLOW, [0, -0.08, 0.1], [1.2, 0.1, 1.32], { n: 5, m: 18 });
  } },
  feestmuts: { closed: true, build(b) {
    const stripe = (t: number) => (Math.floor(t * 7.99) % 2 ? PAPER : OWN);
    b.skin(hat, OWN, 9, 12, (t, a, v) => { const r = t < 0.12 ? 0.74 : 0.74 * (1 - (t - 0.12) / 0.88) + 0.05; v.set(Math.cos(a) * r + t * 0.14, -0.12 + t * 1.5, Math.sin(a) * r); }, { open: 1, paint: stripe });
    b.ball(hat, YELLOW, [0.14, 1.42, 0], 0.21, { n: 6, m: 9 });
  } },
  koksmuts: { closed: true, build(b) {
    b.turn(hat, WHITE, [[0, -0.12], [0.72, -0.12], [0.76, 0.05], [0.74, 0.42], [0, 0.5]], { n: 6, m: 14 });
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3; b.ball(hat, WHITE, [Math.cos(a) * 0.48, 0.72 + (i % 2) * 0.05, Math.sin(a) * 0.48], [0.5, 0.42, 0.5], { n: 6, m: 9, weld: 0.16 }); }
    b.ball(hat, WHITE, [0, 0.92, 0], [0.5, 0.36, 0.5], { n: 5, m: 10, weld: 0.16 });
  } },
  bloem: { closed: false, build(b) {
    for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + 0.3, c = Math.cos(a) * 0.31, s = Math.sin(a) * 0.31; b.ball(hat, OWN, [-0.7 + c * 0.86, 0.12 + s, 0.68 + c * 0.42], [0.26, 0.26, 0.11], { n: 5, m: 8, rot: [0, -0.5, 0], weld: 0.05 }); }
    b.ball(hat, YELLOW, [-0.75, 0.13, 0.78], [0.17, 0.17, 0.13], { n: 5, m: 8, rot: [0, -0.5, 0] });
  } },
  kapitein: { closed: true, build(b) {
    // Witte kapiteinspet: blauwe band met een gouden bies, en een gouden anker op de voorkant
    const bend = (p: Vector3) => { p.z += p.y * 0.16; p.y += p.z * -0.1; };
    b.skin(hat, WHITE, 8, 16, (t, a, v) => { const [r, y] = [[0, -0.1], [0.86, -0.1], [0.88, 0.02], [0.87, 0.24], [0.9, 0.28], [1.17, 0.46], [1.16, 0.62], [0.92, 0.72], [0, 0.76]][Math.round(t * 8)]; v.set(Math.cos(a) * r, y, Math.sin(a) * r); bend(v); }, { paint: (t) => (t < 0.42 ? NAVY : WHITE) });
    b.ball(hat, NAVY, [0, -0.03, 0.84], [0.6, 0.08, 0.42], { n: 5, m: 14, rot: [0.24, 0, 0] });
    b.limb(hat, GILT, [[-0.5, 0.0, 0.8, 0.05], [0, -0.02, 0.99, 0.05], [0.5, 0.0, 0.8, 0.05]], { n: 6, m: 6 });
    b.limb(hat, GILT, [[0, 0.16, 1.02, 0.045], [0, 0.5, 1.2, 0.045]], { n: 2, m: 6, cap: 1 }); b.limb(hat, GILT, [[-0.17, 0.26, 1.03, 0.04], [0, 0.15, 1.04, 0.05], [0.17, 0.26, 1.03, 0.04]], { n: 6, m: 6, cap: 1 }); b.ball(hat, GILT, [0, 0.53, 1.2], [0.09, 0.09, 0.05], { n: 5, m: 9 });
  } },
};

export const HOLDS: Record<Exclude<Hold, 'geen'>, Ware> = {
  ijsje: { grip: 'recht', up: 1.15, fore: 1.15, build(b) {
    b.limb(handR, 0xd2aa78, [[0, -0.13, 0, 0.022], [0, 0.0, 0, 0.055], [0, 0.13, 0, 0.1]], { n: 4, m: 10, cap: 1, paint: (t) => (t > 0.72 ? 0xe7c69e : 0xd2aa78) });
    b.ball(handR, 0xf4e3e0, [0, 0.21, 0], [0.13, 0.115, 0.13], { n: 7, m: 11 }); b.ball(handR, PAPER, [0.01, 0.36, 0.01], [0.105, 0.1, 0.105], { n: 6, m: 10 }); b.ball(handR, RED, [0.03, 0.47, 0.02], 0.042, { n: 5, m: 8 });
  } },
  friet: { grip: 'recht', up: 1.05, fore: 1.25, build(b) {
    b.skin(handR, WHITE, 6, 12, (t, a, v) => { const y = -0.13 + t * 0.29, r = 0.055 + t * 0.075, k = 1 / Math.max(Math.abs(Math.cos(a)), Math.abs(Math.sin(a))) ** 0.5; v.set(Math.cos(a) * r * k, y + (t > 0.9 ? Math.max(0, -Math.sin(a)) * 0.07 : 0), Math.sin(a) * r * k * 0.75); }, { open: 1, paint: (t) => (Math.round(t * 6) % 2 ? WHITE : RED) });
    for (const [x, z, h, tilt] of [[-0.07, 0.01, 0.33, 0.2], [-0.025, -0.03, 0.4, 0.05], [0.03, -0.01, 0.35, -0.08], [0.075, 0.01, 0.3, -0.24], [-0.045, 0.045, 0.27, 0.12], [0.02, 0.05, 0.29, -0.04]]) b.limb(handR, YELLOW, [[x * 0.6, 0.06, z * 0.7, 0.026], [x - tilt * 0.12, h, z, 0.026]], { n: 1, m: 4, cap: 1 });
    b.ball(handR, PAPER, [0.015, 0.25, 0.075], [0.06, 0.035, 0.045], { n: 4, m: 8 });
  } },
  vlag: { grip: 'recht', up: 1.3, fore: 0.85, swing: 0.1, build(b) {
    b.limb(handR, WOOD, [[0, -0.2, 0, 0.026], [0, 0.72, 0, 0.026]], { n: 2, m: 7, cap: 1 }); b.ball(handR, GOLD, [0, 0.76, 0], 0.052, { n: 5, m: 8 });
    // Wimpel die in de wind bolt; van twee kanten dik genoeg om een schaduw te geven.
    b.skin(handR, OWN, 7, 8, (t, a, v) => { const h = 0.17 * (1 - t * 0.94), x = -0.02 - t * 0.56; v.set(x, 0.53 + Math.sin(a) * h - t * 0.05, Math.sin(t * 5.2) * 0.055 + Math.cos(a) * 0.016); }, { open: 0, paint: (t) => (t > 0.24 && t < 0.52 ? PAPER : OWN) });
  } },
  lantaarn: { grip: 'recht', up: 1.35, fore: 1.0, shine: 1.7, build(b) {
    b.limb(handR, DARKWOOD, [[0, -0.12, -0.05, 0.026], [0, 0.2, 0.05, 0.026], [0, 0.42, 0.2, 0.022], [0, 0.42, 0.3, 0.02]], { n: 6, m: 7, cap: 1 });
    const ribs = (t: number) => (t < 0.1 || t > 0.9 ? 0xae3d31 : Math.floor(t * 12) % 3 === 1 ? 0xe15647 : 0xf7efe0);
    b.ball(handR, YELLOW, [0, 0.2, 0.3], [0.16, 0.175, 0.16], { n: 12, m: 12, glow: 0.62, paint: ribs }); b.ball(handR, 0xae3d31, [0, 0.375, 0.3], [0.07, 0.035, 0.07], { n: 4, m: 8 }); b.limb(handR, 0xae3d31, [[0, 0.03, 0.3, 0.03], [0, -0.07, 0.3, 0.018]], { n: 1, m: 6, cap: 1 });
  } },
  hengel: { grip: 'recht', up: 1.05, fore: 1.35, dip: 0.1, build(b) {
    b.limb(handR, DARKWOOD, [[0, -0.16, -0.12, 0.034], [0, 0.1, 0.08, 0.03]], { n: 1, m: 7 }); b.limb(handR, STRAW, [[0, 0.08, 0.07, 0.024], [0, 0.42, 0.36, 0.02], [0, 0.78, 0.78, 0.013]], { n: 5, m: 6, cap: 1 });
    b.limb(handR, WHITE, [[0, 0.78, 0.78, 0.008], [0, 0.2, 0.83, 0.008], [0, -0.75, 0.84, 0.008]], { n: 3, m: 4, cap: 1 });
    b.ball(handR, RED, [0, -0.66, 0.84], [0.055, 0.07, 0.055], { n: 6, m: 9, paint: (t) => (t < 0.5 ? WHITE : RED) });
  } },
  hamer: { grip: 'mee', up: 0.9, fore: 1.25, build(b) {
    b.limb(handR, STRAW, [[0, -0.13, 0, 0.03], [0, 0.3, 0, 0.03]], { n: 2, m: 7, cap: 1 });
    b.skin(handR, 0x9e7543, 7, 12, (t, a, v) => { const [r, z] = [[0, -0.15], [0.085, -0.15], [0.1, -0.12], [0.1, -0.06], [0.1, 0.05], [0.115, 0.08], [0.115, 0.17], [0, 0.18]][Math.round(t * 7)]; v.set(Math.cos(a) * r, 0.31 + Math.sin(a) * r, z); }, { paint: (t) => (t > 0.36 && t < 0.62 ? RED : t > 0.62 ? 0xcdaa7f : 0x9e7543) });
  } },
  bezem: { grip: 'recht', up: 0.95, fore: 1.2, build(b) {
    b.limb(handR, WOOD, [[0, -0.2, 0.02, 0.03], [0, 0.64, -0.02, 0.03]], { n: 2, m: 7 });
    b.skin(handR, STRAW, 5, 12, (t, a, v) => { const r = 0.05 + t * 0.11 + (t > 0.7 ? 0.015 : 0); v.set(Math.cos(a) * r * 1.5, -0.1 - t * 0.3 - (t > 0.9 ? Math.abs(Math.sin(a * 2.5)) * 0.04 : 0), 0.02 + Math.sin(a) * r * 0.8); }, { paint: (t) => (t > 0.1 && t < 0.35 ? RED : STRAW) });
  } },
  maracas: { grip: 'recht', up: 1.5, fore: 0.95, both: true, build(b) {
    for (const h of [handL, handR]) { b.limb(h, WOOD, [[0, -0.09, 0, 0.026], [0, 0.08, 0, 0.026]], { n: 1, m: 7 }); b.ball(h, OWN, [0, 0.18, 0], [0.098, 0.125, 0.098], { n: 9, m: 11, paint: (t) => (t > 0.38 && t < 0.62 ? PAPER : OWN) }); }
  } },
  trommel: { grip: 'mee', front: 'buik', up: 1.9, fore: 1.9, both: true, build(b) {
    const rim = (t: number) => [PAPER, YELLOW, YELLOW, OWN, OWN, OWN, YELLOW, YELLOW, PAPER, PAPER][Math.round(t * 9)];
    b.skin(front, OWN, 9, 16, (t, a, v) => { const [r, y] = [[0, -0.12], [0.18, -0.12], [0.195, -0.07], [0.175, -0.06], [0.17, 0], [0.175, 0.06], [0.195, 0.07], [0.195, 0.12], [0.17, 0.125], [0, 0.115]][Math.round(t * 9)]; v.set(Math.cos(a) * r, y, Math.sin(a) * r).applyAxisAngle(X, 0.22); v.y -= 0.12; v.z += 0.12; }, { paint: rim });
    for (const h of [handL, handR]) { b.limb(h, WOOD, [[0, 0.01, -0.03, 0.018], [0, -0.03, 0.19, 0.016]], { n: 1, m: 6, cap: 1 }); b.ball(h, PAPER, [0, -0.032, 0.21], 0.036, { n: 5, m: 7 }); }
  } },
  trompet: { grip: 'recht', front: 'mond', grab: [[0.03, -0.17, 0.25], [-0.06, -0.16, 0.05]], up: 1.62, fore: 1.55, both: true, build(b) {
    b.limb(front, GOLD, [[0, 0, 0, 0.035], [0, 0, 0.07, 0.022], [0, 0, 0.3, 0.026]], { n: 3, m: 8, cap: 1 });
    b.skin(front, GOLD, 6, 14, (t, a, v) => { const r = [0.026, 0.034, 0.055, 0.1, 0.145, 0.135, 0][Math.round(t * 6)], z = [0.29, 0.36, 0.42, 0.46, 0.485, 0.475, 0.4][Math.round(t * 6)]; v.set(Math.cos(a) * r, Math.sin(a) * r, z); }, { open: 1, from: IN, paint: (t) => (t > 0.76 ? 0xa17033 : GOLD) });
    b.limb(front, GOLD, [[0, -0.01, 0.12, 0.018], [0, -0.1, 0.13, 0.018], [0, -0.1, 0.26, 0.018], [0, -0.01, 0.27, 0.018]], { n: 7, m: 6 });
    for (const z of [0.16, 0.205, 0.25]) b.limb(front, PAPER, [[0, 0.01, z, 0.017], [0, 0.065, z, 0.02]], { n: 1, m: 6, cap: 1 });
  } },
  koffer: { grip: 'recht', up: 1.0, fore: 0.35, build(b) {
    b.ball(handR, OWN, [0, -0.2, 0], [0.1, 0.15, 0.24], { n: 8, m: 12, shape: blocky(0.1, 0.15, 0.24) }); b.limb(handR, DARKWOOD, [[0, -0.05, -0.07, 0.024], [0, 0.015, -0.035, 0.026], [0, 0.015, 0.035, 0.026], [0, -0.05, 0.07, 0.024]], { n: 5, m: 6, cap: 1 });
    for (const z of [-0.125, 0.125]) b.ball(handR, STRAW, [0, -0.2, z], [0.108, 0.158, 0.028], { n: 5, m: 8, shape: blocky(0.108, 0.158, 0.028) });
    for (const s of [-1, 1]) b.ball(handR, PAPER, [s * 0.098, -0.19, 0], [0.014, 0.06, 0.06], { n: 3, m: 8 });
  } },
  dienblad: { grip: 'recht', up: 1.75, fore: 0.65, build(b) {
    b.turn(handR, 0xc38f4f, [[0, 0.07], [0.2, 0.07], [0.27, 0.1], [0.265, 0.13], [0.22, 0.1], [0, 0.1]], { n: 7, m: 16 });
    for (const [x, z, c] of [[-0.12, 0.05, RED], [0.1, 0.09, YELLOW], [0.02, -0.12, 0x73b3e8]] as const) {
      b.skin(handR, DARKWOOD, 5, 8, (t, a, v) => { const [r, y] = [[0, 0.09], [0.06, 0.1], [0.082, 0.16], [0.075, 0.21], [0.062, 0.2], [0, 0.195]][Math.round(t * 5)]; v.set(x + Math.cos(a) * r, y, z + Math.sin(a) * r); }, { paint: (t) => (t > 0.7 ? PAPER : DARKWOOD) });
      b.limb(handR, c, [[x + 0.02, 0.19, z, 0.013], [x + 0.05, 0.34, z, 0.013]], { n: 1, m: 5, cap: 1 });
    }
  } },
  ballon: { grip: 'recht', up: 1.0, fore: 0.6, build(b) {
    b.limb(handR, WHITE, [[0, 0, 0, 0.01], [0.03, 0.3, 0, 0.01], [0, 0.64, 0, 0.01]], { n: 5, m: 4, cap: 1 });
    b.ball(handR, OWN, [0, 0.9, 0], [0.23, 0.27, 0.23], { n: 10, m: 14, shape: (p) => { const k = 1 + Math.min(0, p.y) * 0.75; p.x *= k; p.z *= k; } }); b.ball(handR, OWN, [0, 0.635, 0], [0.045, 0.03, 0.045], { n: 4, m: 7 });
    b.ball(handR, WHITE, [-0.1, 1.0, 0.17], [0.045, 0.06, 0.02], { n: 4, m: 8, rot: [-0.35, -0.5, 0.4], glow: 0.4 });
  } },
  slinger: { grip: 'recht', up: 1.75, fore: 0.75, both: true, build(b) {
    // Hangt met een boog om de buik heen.
    const curve = (x: number) => 1 - 4 * x * x, sag = (x: number) => -0.24 * curve(x), bow = (x: number) => 0.3 * curve(x), side = Array.from({ length: 9 }, (_, i) => i / 8 - 0.5);
    b.limb(handL, PAPER, side.map((x) => [x, sag(x), bow(x), 0.014] as const), { n: 14, m: 5, cap: 1, rope: 1 });
    for (const [k, colour] of [RED, YELLOW, 0x2a87d3, PAPER, 0x73b3e8].entries()) {
      const mid = (k - 2) * 0.185;
      b.skin(handL, colour, 3, 4, (t, a, v) => { const x = mid + Math.cos(a + 0.785) * 0.112 * (1 - t); v.set(x, sag(x) - t * 0.2, bow(x) + 0.01 + Math.sin(a + 0.785) * 0.02); }, { rope: 1, loose: true });
    }
  } },
};

const made = new Map<number, Closet>();
/** Boetseert alle hoeden en spullen; `fine` zoals bij `Body`. Eén keer: de wereld en elke minigame delen dezelfde kast. */
export function closet(fine = 1): Closet {
  const kept = made.get(fine); if (kept) return kept;
  const soup: number[] = [], slots = new Map<string, readonly [start: number, size: number]>();
  for (const [name, { build }] of [...Object.entries(HATS), ...Object.entries(HOLDS)]) {
    const b = new Body(fine), start = soup.length / 12; build(b);
    const { index, attributes: { position: p, normal: n, color: c, skin: s, spec } } = b.build();
    for (const i of index!.array) soup.push(p.getX(i), p.getY(i), p.getZ(i), s.getX(i), n.getX(i), n.getY(i), n.getZ(i), s.getZ(i), c.getX(i), c.getY(i), c.getZ(i), s.getY(i) + s.getW(i) * 16 + spec.getY(i) * 0.9);
    slots.set(name, [start, soup.length / 12 - start]);
  }
  const own = shelve(soup, slots); made.set(fine, own); return own;
}
