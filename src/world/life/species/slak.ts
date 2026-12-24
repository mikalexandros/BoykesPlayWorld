import { clamp } from '../../../core/noise';
import { STONE, WHITE, YELLOW } from '../../props';
import { Joiner, rounded } from '../../stationKit';
import { BONE, type Body, type P3 } from '../body';
import { chance, clip, drift, ease, P } from '../pose';
import type { Kind } from '../rig';

const { body, head, armL, armR, legL: door, legR: smoke, extraA: home, extraB: stalks } = BONE;
const SKIN = 1, ROOF = 2, TRIM = 3, BAG = 4, GLASS = 0xffdf8e, DEEP = 0x4a2f52, INK = 0x141a33;
const ROOT: P3 = [0, 0.13, 0.22], FACE: P3 = [0, 0.6, 0.36], STALK: P3 = [0, 0.7, 0.36];
/** Het huisje staat op zijn rug: midden van de vloer, breedte, diepte, hoogte van de muren en van het dak. */
const YARD: P3 = [0, 0.19, -0.2], W = 0.54, D = 0.52, H = 0.38, PEAK = 0.34, CROOKED = 0.045;
const HINGE: P3 = [-0.135, YARD[1] + 0.2, YARD[2] + D / 2 + 0.035], FLUE: P3 = [0.14, YARD[1] + H + PEAK + 0.24, YARD[2] - 0.1];

/** Een echt huisje: stenen vloer, scheve muren, een dak met dikke pannen, verlichte ramen, een schoorsteen, en voor een deur waar hijzelf in past. */
function house(b: Body) {
  const j = new Joiner(), lit = new Joiner(), leaf = new Joiner(), near = b.fine === 1, half = W / 2 + 0.08, a = Math.atan2(PEAK, half), slope = Math.hypot(PEAK, half), yard = { x: YARD[0], y: YARD[1], z: YARD[2], rz: CROOKED };
  j.at(yard, () => lit.at(yard, () => {
    j.block(W + 0.09, 0.075, D + 0.09, STONE, { y: 0.015 }, 0.028); j.block(W, H, D, WHITE, { y: H / 2 }, 0.04, 0.9, 1.07);
    for (const s of [-1, 1]) {
      j.slab([[W * 0.535, H - 0.03], [W * 0.53, H], [0, H + PEAK * 0.95], [-W * 0.53, H], [-W * 0.535, H - 0.03]], 0.06, WHITE, { z: s * (D * 0.535 - 0.028) }, 0.014);
      // Twee rijen dikke pannen die over elkaar vallen, met de hand gelegd.
      const rows = near ? 2 : 1, tiles = near ? 3 : 1, deep = (D + 0.2) / tiles;
      for (let r = 0; r < rows; r++) for (let i = 0; i < tiles; i++) { const k = (r + 0.5) / rows; j.block(slope / rows + 0.07, 0.075, deep - 0.012, ROOF, { x: s * half * k, y: H + 0.055 + PEAK * (1 - k) + (rows - 1 - r) * 0.026 + (tiles > 1 ? ((i * 2 + r) % 3 - 1) * 0.006 : 0), z: (i - (tiles - 1) / 2) * deep, rz: -s * a }, 0.03); }
      lit.block(0.05, 0.15, 0.17, GLASS, { x: s * (W * 0.53 + 0.012), y: 0.215, z: -0.02 }, 0.012);
      if (near) { j.block(0.05, 0.22, 0.24, TRIM, { x: s * W * 0.53, y: 0.215, z: -0.02 }, 0.018); j.block(0.045, 0.17, 0.028, TRIM, { x: s * (W * 0.53 + 0.02), y: 0.215, z: -0.02 }, 0.008); j.block(0.09, 0.04, 0.28, TRIM, { x: s * (W * 0.53 + 0.02), y: 0.1, z: -0.02 }, 0.014); }
    }
    j.block(0.13, 0.11, D + 0.25, ROOF, { y: H + PEAK + 0.1 }, 0.035);
    j.block(0.15, 0.3, 0.15, WHITE, { x: FLUE[0], y: H + PEAK * 0.86, z: FLUE[2] - YARD[2] }, 0.02); if (near) j.block(0.2, 0.075, 0.2, TRIM, { x: FLUE[0], y: H + PEAK * 0.86 + 0.16, z: FLUE[2] - YARD[2] }, 0.024);
    // Rond raampje achterin, want wie langzaam is wordt vaak van achteren gezien.
    if (near) for (const [to, r, thick, hex] of [[j, 0.092, 0.05, TRIM], [lit, 0.064, 0.066, GLASS]] as const) to.turned([[r, 0], [r, thick], [0, thick]], hex, { y: H + PEAK * 0.36, z: -D * 0.535, rx: -Math.PI / 2 }, 10);
    if (near) j.slab(rounded(0.38, 0.4, 0.13, 2), 0.05, TRIM, { y: 0.215, z: D * 0.53 }, 0.014);
    j.block(0.28, 0.34, 0.06, DEEP, { y: 0.2, z: D * 0.53 }, 0.02);
  }));
  leaf.at({ y: HINGE[1], z: HINGE[2] }, () => { if (near) { leaf.slab(rounded(0.28, 0.34, 0.1, 2), 0.045, TRIM, {}, 0.012); leaf.block(0.05, 0.05, 0.05, YELLOW, { x: 0.08, z: 0.035 }, 0.016); } else leaf.block(0.28, 0.34, 0.045, TRIM, {}, 0.02); });
  b.model(home, j.build()); b.model(home, lit.build(), -1.1); b.model(door, leaf.build());
}

/**
 * Slak, de postbode met zijn huis op zijn rug. Doet alles in slow motion en is altijd bijna op tijd.
 * Alleen naar binnen gaat het snel: van schrik zit hij met een plop in zijn eigen huisje, deur dicht.
 */
export const slak: Kind = {
  tall: 1.18,
  looks: [[0xd3c0f7, 0xef4a3c, 0x1789e6, 0xffb02e], [0xffbfc4, 0x1789e6, 0xffc61a, 0xef4a3c], [0xa6e6cd, 0x7a5be0, 0xff8a1f, 0xef4a3c], [0xffdf8a, 0x2fb457, 0xef4a3c, 0x1789e6]],
  eye: { on: stalks, at: [0.14, 0.99, 0.4], r: 0.1, yaw: 0.02, pitch: 0.06, w: 0.058, h: 0.08, roam: 0.45 },
  mouth: { on: head, at: FACE, r: 0.23, pitch: -0.2, w: 0.1, roam: 0.25 },
  arm: { at: [0.16, 0.4, 0.31], hang: 0.75, hand: [0.36, 0.2, 0.39] },
  foot: null, gait: 'stap', tempo: 0.62, pace: 0.17,
  seat: 0, deep: 0.16, shade: 0.56,
  hat: { on: head, at: [0, 0.76, 0.34], tilt: -0.1, size: 0.19 }, front: [0, 0.34, 0.56],

  build(b) {
    // Voet met een lichte zoom, dikke hals en een brede kop.
    b.limb(body, SKIN, [[0, 0.05, -0.82, 0.03], [0, 0.055, -0.6, 0.13], [0, 0.07, -0.25, 0.22], [0, 0.075, 0.1, 0.23], [0, 0.07, 0.34, 0.18]], { n: 7, m: 12, flat: 0.55, up: [0, 1, 0], weld: 0.09 });
    b.limb(head, SKIN, [[0, 0.12, 0.2, 0.17], [0, 0.32, 0.32, 0.155], [0, 0.5, 0.35, 0.17]], { n: 3, m: 12, weld: 0.09 });
    b.ball(head, SKIN, FACE, [0.25, 0.2, 0.225], { m: 14, n: 9, weld: 0.07 });
    for (const s of [1, -1] as const) {
      const arm = s > 0 ? armL : armR;
      b.limb(stalks, SKIN, [[s * 0.1, 0.7, 0.35, 0.062], [s * 0.125, 0.86, 0.385, 0.05]], { n: 2, m: 7, cap: 1, loose: true }); b.ball(stalks, SKIN, [s * 0.14, 0.99, 0.4], 0.1, { m: 9, n: 7, loose: true });
      b.limb(arm, SKIN, [[s * 0.15, 0.4, 0.31, 0.056], [s * 0.27, 0.3, 0.36, 0.05], [s * 0.34, 0.225, 0.385, 0.054]], { n: 2, m: 7, cap: 1, weld: 0.045 }); b.ball(arm, SKIN, [s * 0.365, 0.19, 0.39], [0.07, 0.074, 0.07], { m: 7, n: 5, weld: 0.04 });
      b.spot(head, 0xff8f78, { at: FACE, r: 0.236, yaw: 0.76, pitch: -0.08, w: 0.052, h: 0.036 }, s, 9);
    }
    // Posttas: band schuin over de borst, op zijn heup een tas met een brief die eruit steekt.
    b.limb(head, BAG, Array.from({ length: 8 }, (_, i): [number, number, number, number] => { const a = i / 7 * Math.PI * 2, x = Math.cos(a) * 0.178; return [x, 0.35 - x * 0.7, 0.325 + Math.sin(a) * 0.172, 0.03]; }), { n: 10, m: 4, cap: 1, flat: 0.5, up: [0, 1, 0], loose: true });
    const bag = new Joiner(); bag.at({ x: 0.215, y: 0.215, z: 0.4, ry: 0.65, rz: -0.12 }, () => { bag.block(0.23, 0.18, 0.1, BAG, {}, 0.03); bag.block(0.16, 0.12, 0.03, WHITE, { x: 0.01, y: 0.09, z: -0.01, rz: 0.18 }, 0.008); if (b.fine === 1) bag.block(0.24, 0.09, 0.115, BAG, { y: 0.062, z: 0.004 }, 0.03); }); b.model(head, bag.build());
    house(b);
    b.ball(smoke, WHITE, FLUE, 0.09, { m: 8, n: 6, loose: true }); b.ball(smoke, WHITE, [FLUE[0] + 0.075, FLUE[1] + 0.045, FLUE[2]], 0.06, { m: 7, n: 5, loose: true });
    b.eyes(INK); b.mouth(0x5c2f55, 0xf4715f);
  },

  own: {
    // Plop: meteen naar binnen, een hele tijd niets, eerst alleen de ogen, en dan de rest.
    schrik: clip(2.3, { fear: [0, 0, 0.05, -0.3, 0.09, 1.08, 0.15, 0.97, 0.21, 1, 1.0, 1, 1.2, 0.62, 1.75, 0.62, 2.3, 0], shutL: [0, 0, 0.04, -0.3, 0.1, -0.3, 0.2, 1, 1.0, 1, 1.12, -0.25, 1.9, 0], shutR: [0, 0, 0.04, -0.3, 0.1, -0.3, 0.2, 1, 1.0, 1, 1.12, -0.25, 1.9, 0], gazeX: [1.15, 0, 1.25, -0.9, 1.42, -0.9, 1.5, 0.9, 1.68, 0.9, 1.78, 0], gape: [0, 0, 0.05, 1, 0.1, 1, 0.2, 0], tuft: [0.06, 0, 0.1, 0.9, 0.17, -0.45, 0.25, 0.2, 0.35, 0] }),
  },

  pose(r, p, m) {
    const asleep = m.act === 'sleep', inn = clamp(asleep ? 1 : p[P.fear], 0, 1.1), out = 1 - Math.min(1, inn), joy = Math.max(0, p[P.joy]), wow = Math.max(0, -p[P.fear]), shut = Math.max(0, p[P.shutL] + p[P.shutR]) / 2, y = p[P.y] - m.air;
    // Lopen: de kop schiet vooruit, wacht, en dan komt het huis erachteraan gehobbeld. Zijn armen denken dat het een sprint is.
    const c = m.t * 1.1 + m.seed, f = c - Math.floor(c), reach = (ease(f / 0.3) * ease((1 - f) / 0.45)) * m.going, haul = Math.sin(Math.PI * clamp((f - 0.5) / 0.45)) * m.going, run = Math.sin(c * Math.PI * 2) * m.going;
    p[P.foreL] += run * 1.1; p[P.foreR] -= run * 1.1; p[P.upL] += 0.35 * m.going; p[P.upR] += 0.35 * m.going;
    // Zijn voet plakt vast: springen is bij hem alleen lang worden.
    r.joint(body, 15, [0, 0, -0.3], 0, p[P.twist] * 0.3, 0, p[P.x] * 0.3, y, -reach * 0.05, 1 - reach * 0.05, 1 + p[P.squash] * 0.3, (1 + reach * 0.17) * (1 - Math.min(1, inn) * 0.14));
    const s = 1 - inn * 0.52, tall = (1 + p[P.squash] * 1.1 + joy * 0.05 + m.air * 0.9 + p[P.neck]) * s, wide = s / Math.sqrt(Math.max(0.5, tall / s));
    r.joint(head, body, ROOT, p[P.lean] * 0.9 + p[P.nod] * 0.6 + m.going * 0.16, p[P.turn] * 0.8 + p[P.twist] * out, p[P.tilt] * 0.6 + p[P.roll] * 1.2, p[P.x] * out, inn * 0.12, -0.42 * inn, wide, tall, wide);
    // Ogen op steeltjes: het eerste wat weer naar buiten komt, en het laatste wat blij is.
    const peek = ease((inn - 0.4) / 0.15) * ease((0.85 - inn) / 0.15), sag = drift(m.t, 4.1, m.seed) * 0.05;
    r.joint(stalks, head, STALK, p[P.nod] * 0.4 - p[P.tuft] * 0.3 + peek * 0.9, p[P.turn] * 0.15, p[P.tilt] * 0.8 + sag + p[P.sway] * 0.5, 0, joy * 0.07 + wow * 0.3 - shut * 0.05 - (inn > 0.85 ? 0.2 : 0), peek * 0.35, 1 + peek * 0.7, 1 + peek * 0.7, 1 + peek * 0.7);
    r.arm(armL, head, 1, p[P.upL], p[P.foreL], p[P.longL]); r.arm(armR, head, -1, p[P.upR], p[P.foreR], p[P.longR]);
    r.joint(home, body, YARD, p[P.tuft] * 0.14 + haul * 0.09 - reach * 0.05, 0, p[P.sway] * 0.3 - p[P.roll] * 0.5 - haul * 0.03, 0, haul * 0.035 + m.air * 0.55 - Math.min(1, inn) * 0.05, -reach * 0.06, 1 + p[P.tuft] * 0.03, 1 + p[P.squash] * 0.35 - p[P.tuft] * 0.05, 1);
    r.joint(door, home, HINGE, 0, -2.2 * (1 - ease((inn - 0.72) / 0.24)), 0);
    // Rook: drie wolkjes achter elkaar en dan een hele tijd niets. Slaapt hij, dan brandt de kachel de hele nacht.
    const q = m.t * 0.9 + m.seed, g = q - Math.floor(q), n = Math.floor(q), on = asleep || (n % 9 < 3 && chance(Math.floor(n / 9) + m.seed) < 0.8) ? 1 : 0, k = on * ease(g / 0.25) * ease((1 - g) / 0.4) * (0.7 + 0.4 * chance(n));
    r.joint(smoke, home, FLUE, 0, g * 1.5 + n, 0, -g * 0.12, g * 0.42, -g * 0.1, k, k, k);
  },
};
