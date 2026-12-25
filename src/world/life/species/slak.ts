import { CatmullRomCurve3, Color, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { STONE, WHITE } from '../../props';
import { Joiner, rounded } from '../../stationKit';
import { BONE, type Body, type P3 } from '../body';
import { chance, clip, drift, ease, P } from '../pose';
import { ROOT, type Kind } from '../rig';

const { body, head, armL, armR, legL: door, legR: smoke, extraA: home, extraB: stalks, hat } = BONE;
const SKIN = 1, ROOF = 2, TRIM = 3, EDGE = 4, GLASS = 0xecd9b4, DEEP = 0x3c434f, INK = 0x172130;
/** Van staartpunt tot nek: hoogte, plek naar voren, halve breedte en halve dikte. */
const SLUG = [[0.075, -0.95, 0, 0], [0.06, -0.8, 0.085, 0.045], [0.08, -0.48, 0.18, 0.09], [0.095, -0.12, 0.215, 0.1], [0.115, 0.14, 0.205, 0.11], [0.2, 0.31, 0.185, 0.14], [0.34, 0.36, 0.165, 0.15], [0.48, 0.355, 0.165, 0.15], [0.6, 0.35, 0, 0]] as const;
const HEEL: P3 = [0, 0, -0.3], NECK: P3 = [0, 0.13, 0.22], FACE: P3 = [0, 0.6, 0.36], STALK: P3 = [0, 0.7, 0.36];
/** Het huisje staat op zijn rug: midden van de vloer, breedte, diepte, hoogte van de muren en van het dak. */
const YARD: P3 = [0, 0.19, -0.2], W = 0.54, D = 0.52, H = 0.38, PEAK = 0.34, CROOKED = 0.06;
const HINGE: P3 = [-0.135, YARD[1] + 0.2, YARD[2] + D / 2 + 0.035], FLUE: P3 = [0.12, YARD[1] + H + PEAK + 0.24, YARD[2] - 0.1];

/** Zijn hoed staat boven op zijn ogen, of op de nok van het dak zolang hij binnen is. */
const CAP = { size: 0.2, tilt: -0.24 }, MID: P3 = [0, 0, 0], AIRED = new Float64Array(12);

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
      if (!near) continue;
      j.block(0.05, 0.22, 0.24, TRIM, { x: s * W * 0.53, y: 0.215, z: -0.02 }, 0.018); j.block(0.045, 0.17, 0.028, TRIM, { x: s * (W * 0.53 + 0.02), y: 0.215, z: -0.02 }, 0.008); j.block(0.09, 0.04, 0.28, TRIM, { x: s * (W * 0.53 + 0.02), y: 0.1, z: -0.02 }, 0.014);
      // Zolderraampjes voor en achter: ook van achteren, en met de deur dicht, zie je dat er iemand thuis is.
      for (const [to, r, thick, hex] of [[j, 0.088, 0.05, TRIM], [lit, 0.06, 0.066, GLASS]] as const) to.turned([[r, 0], [r, thick], [0, thick]], hex, { y: H + PEAK * 0.4, z: s * D * 0.535, rx: s * Math.PI / 2 }, 8);
    }
    j.block(0.13, 0.11, D + 0.25, ROOF, { y: H + PEAK + 0.1 }, 0.035);
    j.block(0.15, 0.3, 0.15, WHITE, { x: FLUE[0], y: H + PEAK * 0.86, z: FLUE[2] - YARD[2] }, 0.02); if (near) j.block(0.2, 0.075, 0.2, TRIM, { x: FLUE[0], y: H + PEAK * 0.86 + 0.16, z: FLUE[2] - YARD[2] }, 0.024);
    if (near) j.slab(rounded(0.38, 0.4, 0.13, 2), 0.05, TRIM, { y: 0.215, z: D * 0.53 }, 0.014);
    const dark = new Color(DEEP), hole = rounded(0.29, 0.35, 0.1, near ? 2 : 1).map(([x, y]) => j.vertex(new Vector3(x, y + 0.2, D * 0.53 + 0.027), new Vector3(0, 0, 1), dark)); for (let i = 2; i < hole.length; i++) j.triangle(hole[0], hole[i - 1], hole[i]);
  }));
  leaf.at({ y: HINGE[1], z: HINGE[2] }, () => { if (near) { leaf.slab(rounded(0.28, 0.34, 0.1, 2), 0.045, TRIM, {}, 0.012); leaf.block(0.05, 0.05, 0.05, WHITE, { x: 0.08, z: 0.035 }, 0.016); } else leaf.block(0.28, 0.34, 0.045, TRIM, {}, 0.02); });
  b.model(home, j.build()); b.model(home, lit.build(), -1.1); b.model(door, leaf.build());
}

/** Voet, hals en nek uit één stuk: plat over de grond en vooraan met een bocht omhoog, op een zool met een golfrandje. */
function slug(b: Body) {
  const line = new CatmullRomCurve3(SLUG.map(([y, z]) => new Vector3(0, y, z))), girth = new CatmullRomCurve3(SLUG.map(([, , w, h]) => new Vector3(w, h, 0))), d = new Vector3(), g = new Vector3();
  b.skin(body, SKIN, b.fine === 1 ? 12 : 8, 13, (t, a, v) => {
    line.getPoint(t, v); line.getTangent(t, d); girth.getPoint(t, g); const k = Math.sin(a) * Math.max(0, g.y); v.set(Math.cos(a) * Math.max(0, g.x), v.y + k * d.z, v.z - k * d.y);
  }, { weld: 0.08, hold: (p) => [head, body, ease((p.y - 0.12) / 0.2) * ease((p.z - 0.1) / 0.15)], dist: (p) => Math.hypot(p.x, p.y - clamp(p.y, 0.22, 0.5), (p.z - 0.357) * 1.1) - 0.162 });
  b.skin(body, EDGE, 2, 26, (t, a, v) => {
    const z = Math.cos(a), x = Math.sin(a), k = [0.97, 1, 0.85][Math.round(t * 2)], wide = 0.25 * (1 - Math.max(0, -z) ** 1.5 * 0.6);
    v.set(Math.sign(x) * Math.abs(x) ** 0.7 * wide * k * (1 + 0.05 * Math.cos(a * 11)), [0, 0.035, 0.065][Math.round(t * 2)], -0.22 + z * 0.67 * k);
  }, { open: 2, from: new Vector3(0, 0.03, -0.22) });
}

/** Zijn kop is breder dan zijn schouders: een arm omhoog gaat eromheen, anders zie je hem niet zwaaien. */
const clear = (up: number) => (up < 1.2 ? up : 1.2 + (up - 1.2) * 0.67);
/** Plop: meteen naar binnen, het huis ploft op de grond, een hele tijd niets, dan twee ogen om de deur, en dan pas de rest. */
const WIDE = [0, 0, 0.04, -0.3, 1.8, -0.3, 2.3, 0] as const;
const PLOP = clip(3, { fear: [0, 0, 0.05, -0.4, 0.085, 1.08, 0.13, 0.97, 0.18, 1, 0.95, 1, 1.1, 0.8, 2.1, 0.8, 2.75, 0], shutL: WIDE, shutR: WIDE, liftL: [0.03, 0, 0.1, 0.42, 0.2, 0.46, 0.34, 0, 0.4, 0.07, 0.46, 0], gazeX: [1.15, 0, 1.25, -1, 1.45, -1, 1.55, 1, 1.78, 1, 1.9, 0], gape: [0, 0, 0.05, 1, 0.1, 1, 0.2, 0], tuft: [0.06, 0, 0.085, 0.9, 0.13, -0.7, 0.2, 0.3, 0.28, 0, 1.0, 0, 1.08, -0.2, 1.2, 0] });

/**
 * Slak, de postbode met zijn huis op zijn rug. Doet alles in slow motion en is altijd bijna op tijd.
 * Alleen naar binnen gaat het snel: van schrik zit hij met een plop in zijn eigen huisje, deur dicht.
 */
export const slak: Kind = {
  tall: 1.18,
  looks: [[0xf0f4f7, 0xe65545, 0xf7efe0, 0xb1c8da], [0xf7e0de, 0x2a87d3, 0xf7efe0, 0xeb9a91], [0xb3d9bb, 0x8dadc7, 0xe15647, 0x6090b7], [0xecd7b1, 0x4a9957, 0xe65545, 0xe15647]],
  eye: { on: stalks, at: [0.145, 1.02, 0.4], r: 0.11, yaw: 0.02, pitch: 0.02, w: 0.064, h: 0.086, roam: 0.45 },
  mouth: { on: head, at: FACE, r: 0.23, pitch: -0.2, w: 0.1, roam: 0.25 },
  arm: { at: [0.16, 0.4, 0.31], hang: 0.75, hand: [0.36, 0.2, 0.39] },
  foot: null, gait: 'stap', tempo: 0.62, pace: 0.17,
  seat: 0, deep: 0.16, shade: 0.56,
  hat: { on: hat, at: [0, 1.12, 0.34], ...CAP }, front: [0, 0.34, 0.56],

  build(b) {
    slug(b); b.ball(head, SKIN, FACE, [0.25, 0.2, 0.225], { m: 13, n: 8, weld: 0.07 });
    for (const s of [1, -1] as const) {
      const arm = s > 0 ? armL : armR;
      b.limb(stalks, SKIN, [[s * 0.07, 0.48, 0.35, 0.06], [s * 0.1, 0.7, 0.35, 0.066], [s * 0.13, 0.88, 0.385, 0.054]], { n: 2, m: 7, cap: 1, loose: true }); b.ball(stalks, SKIN, [s * 0.145, 1.02, 0.4], 0.11, { m: 9, n: 6, loose: true });
      // Zware oogleden: hij is altijd net wakker.
      b.skin(stalks, EDGE, 2, 9, (t, a, v) => { const f = (1 - t) * 1.15, y = Math.cos(f), x = Math.sin(f) * Math.cos(a), z = Math.sin(f) * Math.sin(a), r = 0.11 * 1.09; v.set(s * 0.145 + x * r, 1.02 + (y * 0.96 + z * 0.28) * r, 0.4 + (z * 0.96 - y * 0.28) * r); }, { open: 1, from: new Vector3(s * 0.145, 1.02, 0.4) });
      b.limb(arm, SKIN, [[s * 0.15, 0.4, 0.31, 0.058], [s * 0.27, 0.3, 0.36, 0.052], [s * 0.34, 0.225, 0.385, 0.056]], { n: 2, m: 7, cap: 1, weld: 0.045 }); b.ball(arm, SKIN, [s * 0.365, 0.19, 0.39], [0.072, 0.076, 0.072], { m: 7, n: 5, weld: 0.04 });
      b.spot(head, 0xef9288, { at: FACE, r: 0.236, yaw: 0.76, pitch: -0.08, w: 0.052, h: 0.036 }, s, 9);
    }
    // Posttas: band schuin over de borst, op zijn heup een volle tas met een brief die eruit steekt.
    b.limb(head, TRIM, Array.from({ length: 8 }, (_, i): [number, number, number, number] => { const a = i / 7 * Math.PI * 2, x = Math.cos(a) * 0.18; return [x, 0.35 - x * 0.7, 0.35 + Math.sin(a) * 0.172, 0.032]; }), { n: 10, m: 4, cap: 1, flat: 0.5, up: [0, 1, 0], loose: true });
    const bag = new Joiner(); bag.at({ x: 0.225, y: 0.225, z: 0.42, ry: 0.6, rz: -0.1 }, () => { bag.block(0.3, 0.23, 0.13, TRIM, {}, 0.04); bag.block(0.2, 0.15, 0.03, WHITE, { x: 0.02, y: 0.12, rz: 0.16 }, 0.008); if (b.fine === 1) bag.block(0.31, 0.11, 0.15, TRIM, { y: 0.08, z: 0.004 }, 0.035); }); b.model(head, bag.build());
    house(b);
    b.ball(smoke, WHITE, FLUE, 0.09, { m: 7, n: 5, loose: true }); b.ball(smoke, WHITE, [FLUE[0] + 0.075, FLUE[1] + 0.045, FLUE[2]], 0.06, { m: 6, n: 4, loose: true });
    b.eyes(INK); b.mouth(0x5f413c, 0xea7669);
  },

  own: {
    schrik: PLOP, tik: PLOP,
    // Periscoop: zijn ogen gaan omhoog en draaien helemaal rond, over zijn eigen dak heen.
    tuur: clip(3.1, { squash: [0, 0, 0.15, -0.1, 0.36, 0.06, 0.55, 0], joy: [0.12, 0, 0.36, 2, 0.48, 1.7, 2.5, 1.7, 2.7, 0], turn: [0.4, 0, 0.65, 1.2, 1.0, 1.2, 1.3, 2.9, 1.75, 2.9, 2.3, -0.5, 2.5, -0.5, 2.8, 0], gazeX: [0.4, 0, 0.55, 0.7, 1.7, 0.7, 1.85, -0.8, 2.5, -0.8, 2.8, 0], shutL: [0.4, 0, 0.55, 0.3, 2.5, 0.3, 2.7, 0], shutR: [0.4, 0, 0.55, 0.3, 2.5, 0.3, 2.7, 0] }),
    // Krabt aan de zijkant van zijn kop: ervoor langs verdwijnt zijn arm in zijn wang.
    krab: clip(2.3, { upR: [0, 0.32, 0.14, 0.15, 0.42, 3.3, 0.56, 2.7, 0.7, 3.3, 0.84, 2.7, 0.98, 3.3, 1.12, 2.7, 1.26, 3.3, 1.5, 2.9, 1.95, 0.32], foreR: [0, 0.15, 0.4, 0.4, 1.55, 0.4, 1.95, 0.15], longR: [0.15, 0, 0.42, 0.25, 1.5, 0.25, 1.9, 0], roll: [0.1, 0, 0.42, -0.14, 1.5, -0.16, 1.95, 0.02, 2.2, 0], gazeY: [0.3, 0, 0.45, -0.9, 1.5, -0.9, 1.7, 0], gazeX: [0.3, 0, 0.45, -0.7, 1.1, -0.7, 1.25, 0.4, 1.6, 0], shutR: [0.35, 0, 0.5, 0.75, 1.15, 0.75, 1.4, 0], smile: [0, 0.3, 0.4, -0.3, 1.5, -0.3, 1.8, 0.4], sway: [0.42, 0, 0.56, 0.12, 0.7, -0.08, 0.84, 0.12, 0.98, -0.08, 1.12, 0.12, 1.4, 0] }),
    // Hijst zijn huis recht, zoals iemand met een te zware rugzak.
    voetje: clip(2.2, { squash: [0, 0, 0.3, -0.12, 0.42, 0.05, 0.8, 0, 0.95, -0.12, 1.07, 0.05, 1.4, 0], lean: [0, 0, 0.3, 0.22, 0.5, 0.05, 0.95, 0.2, 1.15, 0, 1.5, -0.08, 2, 0], tuft: [0.3, 0, 0.45, -0.7, 0.75, 0.4, 0.95, -0.2, 1.1, -0.6, 1.4, 0.5, 1.7, 0], shutL: [0.2, 0, 0.32, 1, 0.6, 0.2, 0.9, 0.2, 1.0, 1, 1.25, 1, 1.8, 1, 1.95, 0], shutR: [0.2, 0, 0.32, 1, 0.6, 0.2, 0.9, 0.2, 1.0, 1, 1.25, 1, 1.8, 1, 1.95, 0], arc: [1.2, 0, 1.35, 1, 1.85, 1, 2, 0], smile: [0, 0.2, 0.3, -0.4, 1.1, -0.4, 1.35, 1, 2.2, 0.5], upL: [0, 0.3, 0.3, 0.9, 1.1, 0.9, 1.5, 0.3], upR: [0, 0.3, 0.3, 0.9, 1.1, 0.9, 1.5, 0.3], nod: [1.3, 0, 1.45, 0.2, 1.6, 0, 1.75, 0.15, 1.95, 0] }, { hops: [[0.33, 0.12], [0.98, 0.18]] }),
    // Rekt zich uit tot boven zijn eigen schoorsteen.
    rek: clip(2.8, { neck: [0, 0, 0.35, -0.16, 1.0, 0.55, 1.75, 0.62, 2.05, -0.1, 2.4, 0], lean: [0.3, 0, 1.0, -0.12, 1.75, -0.14, 2.1, 0.1, 2.5, 0], roll: [0.9, 0, 1.1, 0.07, 1.25, -0.07, 1.4, 0.07, 1.55, -0.05, 1.75, 0], upL: [0, 0.3, 0.35, 0.1, 1.0, 1.8, 1.75, 1.9, 2.15, 0.3], upR: [0, 0.3, 0.35, 0.1, 1.05, 1.8, 1.75, 1.9, 2.15, 0.3], shutL: [0.4, 0, 0.8, 1, 1.85, 1, 2.1, 0.3, 2.6, 0], shutR: [0.4, 0, 0.8, 1, 1.85, 1, 2.1, 0.3, 2.6, 0], arc: [0.4, 0, 0.8, 0.9, 1.9, 0.9, 2.1, 0], gape: [0.5, 0, 0.95, 0.6, 1.7, 0.7, 1.95, 0], joy: [0.6, 0, 1.1, 0.8, 1.75, 0.9, 2.0, 0] }),
  },

  pose(r, p, m) {
    // Wie slaapt zit binnen; `fear` van 1 is helemaal weg met de deur dicht, op 0.8 gluren alleen zijn ogen naar buiten.
    const doze = clamp(Math.min(p[P.shutL], p[P.shutR])) * Math.max(0, -p[P.arc]), inn = clamp(Math.max(p[P.fear], doze), 0, 1.1), gone = ease(inn / 0.75), out = 1 - gone, joy = Math.max(0, p[P.joy]), wow = Math.max(0, -p[P.fear]), y = p[P.y] - m.air, twist = p[P.twist] * 0.3;
    // Lopen: hij rekt zich uit, het huis blijft achter, en dan komt het met een hup achteraan. Zijn armen denken dat het een sprint is.
    const c = m.t * 1.1 + m.seed, f = c - Math.floor(c), lag = (f < 0.6 ? ease(f / 0.6) : 1 - ease((f - 0.6) / 0.2) * (1 + 0.5 * Math.sin((f - 0.6) * 15) * (1 - f))) * m.going, haul = Math.sin(Math.PI * clamp((f - 0.58) / 0.27)) * m.going, run = Math.sin(c * Math.PI * 2) * m.going;
    p[P.foreL] += run * 1.1; p[P.foreR] -= run * 1.1; p[P.upL] += 0.35 * m.going; p[P.upR] += 0.35 * m.going; p[P.shutL] += haul * 0.45; p[P.shutR] += haul * 0.45;
    // Eten houdt hij naast zijn mond in plaats van ervoor: zo zie je hem likken en happen.
    if (m.hold === 'ijsje' || m.hold === 'friet') p[P.foreR] = Math.min(p[P.foreR], 1.3);
    // Zijn voet plakt vast: springen is bij hem alleen lang worden. Als hij naar binnen gaat, gaat de voet mee.
    r.joint(body, ROOT, HEEL, 0, twist, 0, p[P.x] * 0.3, y, lag * 0.02, 1 - lag * 0.08, (1 + p[P.squash] * 0.3) * (1 - gone * 0.35), (1 + lag * 0.18) * (1 - gone * 0.5));
    const neck = clamp(p[P.turn], -0.7, 0.7), s = 1 - gone * 0.52, tall = (1 + p[P.squash] * 1.1 + joy * 0.05 + m.air * 0.9 + p[P.neck]) * s, wide = s / Math.sqrt(Math.max(0.5, tall / s));
    r.joint(head, ROOT, NECK, p[P.lean] * 0.9 + p[P.nod] * 0.6 + m.going * 0.08 + lag * 0.2, neck * 0.8 + twist + p[P.twist] * out, p[P.tilt] * 0.6 + p[P.roll] * 1.2, p[P.x] * (0.3 + out), y - gone * 0.03, lag * 0.12 - 0.42 * gone, wide, tall, wide);
    // Ogen op steeltjes: die draaien door waar zijn nek ophoudt, en komen als eerste weer naar buiten. Dan liggen ze plat naar voren, dus kijken de ogen zelf omhoog.
    const peek = ease((inn - 0.4) / 0.25) * ease((0.94 - inn) / 0.12), sag = drift(m.t, 4.1, m.seed) * 0.05, bow = peek * 1.3; p[P.gazeY] -= bow / 0.19;
    r.joint(stalks, head, STALK, p[P.nod] * 0.4 - p[P.tuft] * 0.3 + bow, p[P.turn] - neck * 0.8 + p[P.gazeX] * peek * 0.6, (p[P.tilt] * 0.8 + sag + p[P.sway] * 0.5) * (1 - peek), 0, joy * 0.1 + wow * 0.3 - peek * 0.15 - (1 - peek) * gone * 0.2, peek * 0.45, 1 + peek * 0.7, 1 + peek * 0.7 + wow * 0.4, 1 + peek * 0.7);
    r.arm(armL, head, 1, clear(p[P.upL]), p[P.foreL], p[P.longL]); r.arm(armR, head, -1, clear(p[P.upR]), p[P.foreR], p[P.longR]);
    r.joint(home, ROOT, YARD, p[P.tuft] * 0.12 + haul * 0.14 - lag * 0.05, twist, p[P.sway] * 0.3 - p[P.roll] * 0.5 - haul * 0.04, p[P.x] * 0.3, y + haul * 0.07 + m.air * 0.8 - gone * 0.15, -lag * 0.14, 1 + p[P.tuft] * 0.03, 1 + p[P.squash] * (0.35 + gone) - p[P.tuft] * 0.05, 1);
    r.joint(door, home, HINGE, 0, -2.2 * (1 - ease((inn - 0.84) / 0.14)), 0);
    // Van schrik blijft zijn hoed in de lucht hangen en valt op het dak. Als zijn ogen weer naar buiten komen, wipt hij terug.
    const roof = ease((inn - 0.12) / 0.5), { b } = r, o = hat * 12; r.joint(hat, stalks, MID, CAP.tilt, 0, 0, 0, 1.12, 0.34, CAP.size, CAP.size, CAP.size);
    if (roof > 0) { for (let i = 0; i < 12; i++) AIRED[i] = b[o + i]; r.joint(hat, home, MID, 0, 0, CROOKED, -0.06, 1.03 + p[P.liftL] * (1 - doze), 0, CAP.size, CAP.size, CAP.size); for (let i = 0; i < 12; i++) b[o + i] = AIRED[i] + (b[o + i] - AIRED[i]) * roof; b[o + 7] += Math.sin(Math.PI * roof) * 0.2; }
    // Rook: bij elke hup een wolkje, slapend de hele nacht, en anders drie achter elkaar en dan een hele tijd niets.
    const q = m.going > 0.5 ? c + 0.35 : m.t * 0.9 + m.seed, g = q - Math.floor(q), n = Math.floor(q), on = m.going > 0.5 || doze > 0.5 || (n % 9 < 3 && chance(Math.floor(n / 9) + m.seed) < 0.8) ? 1 : 0, k = on * ease(g / 0.25) * ease((1 - g) / 0.4) * (0.7 + 0.4 * chance(n));
    r.joint(smoke, home, FLUE, 0, g * 1.5 + n, 0, -g * 0.12, g * 0.42, -g * 0.1, k, k, k);
  },
};
