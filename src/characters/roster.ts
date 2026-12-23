import { Color, LatheGeometry, TorusGeometry, Vector2, type BufferGeometry } from 'three';
import { merge, part } from '../world/geo';
import { PAL } from '../world/palette';
import { blossom, bud, orb, paint, pillow, Skin, star, sweep, taper, TAU, type V3 } from './sculpt';

/** Bouwplan van een personage. Een nieuw personage toevoegen = één object in ROSTER. */
export interface CharacterDef {
  id: string; name: string; title: string; bio: string;
  /** Hoofdkleur voor UI en vakjesaccenten. */
  color: string;
  /** `body` is zachte klei, `shine` zijn de geglazuurde onderdelen. */
  build: () => { body: BufferGeometry[]; shine: BufferGeometry[] };
  /** `iris` loopt van donker (boven) naar licht (onder). Grootte 0: geen ogen, bijvoorbeeld achter een zonnebril. */
  eyes: { x: number; y: number; z: number; size: number; iris: [number, number] };
  arm: { x: number; y: number; z: number; build: () => BufferGeometry };
  feet: () => BufferGeometry[];
}

const SIDES = [-1, 1], INK = 0x5a1c44, FACE: V3 = [0, 0, 1];
const times = <T>(n: number, fn: (i: number) => T) => Array.from({ length: n }, (_, i) => fn(i));

/** Armpje met een mollig handje en een duim. */
const mitt = (deep: number, full: number, hand = [full, full]) => () => merge([
  sweep([[0, 0.04, 0], [0.02, -0.18, -0.02], [0, -0.4, 0.03]], taper(0.12, 0.1), { colors: [full, deep, hand[0]] }),
  orb([0, -0.45, 0.03], [0.155, 0.165, 0.15], hand[0], hand[1], 4), orb([0.02, -0.4, 0.15], [0.065, 0.085, 0.07], hand[0], hand[1], 2)]);
/** Ronde voetjes met drie teentjes. */
const paws = (deep: number, full: number, toe = full, x = 0.27) => () => SIDES.flatMap((s) => [
  orb([s * x, 0.12, 0.07], [0.205, 0.145, 0.275], deep, full, 4), ...[-1, 0, 1].map((t) => orb([s * x + t * 0.105, 0.085, 0.29 - Math.abs(t) * 0.03], [0.062, 0.06, 0.07], toe, toe, 2))]);
/** Lachje dat over de welving van het gezicht loopt. */
const smile = (skin: Skin, y: number, w: number, dip = 0.1) => sweep([-1, -0.55, 0, 0.55, 1].map((k) => skin.at(k * w, y - dip * (1 - k * k), 0.004)), taper(0.03, 0.03, 14), { colors: [INK], up: FACE, seg: 18, rad: 8 });
/** Open lach met tong. */
const grin = (skin: Skin, y: number, w: number, h: number) => {
  const lip = (a: number) => { const c = Math.cos(a), s = Math.sin(a); return 1 / Math.max(Math.hypot(c / w, s / (s > 0 ? h * 0.22 : h)), 1e-3); };
  return [skin.put(part(pillow(lip, 0.03, 40, 4), INK, 0x7a2450), 0, y, 0.002), skin.put(orb([0, 0, 0], [w * 0.5, h * 0.34, 0.03], PAL.rose[1], PAL.rose[1], 4), 0, y - h * 0.62, 0.012)];
};
const cheeks = (skin: Skin, x: number, y: number, c: number = PAL.rose[1]) => SIDES.map((s) => skin.put(orb([0, 0, 0], [0.105, 0.075, 0.022], c, c, 4), s * x, y, 0.002));
/** Zacht ooglid boven een oog. */
const lid = (skin: Skin, s: number, x: number, y: number, w: number, c: number, tilt = 0.1) => sweep([-1, 0, 1].map((k) => skin.at(s * x + k * w, y - Math.abs(k) * w * 0.42 + -k * s * w * tilt, 0.012)), taper(0.034, 0.034, 6), { colors: [c], up: FACE, seg: 10, rad: 8 });
/** Bloesem met een gouden hartje. */
const flower = (p: V3, r: V3, size: number, lo: number, hi: number) => [part(pillow(blossom(size), size * 0.28, 50, 4), lo, hi, { p, r }), orb([0, 0, 0], [1, 1, 1], PAL.gold[1], PAL.gold[2], 3).scale(size * 0.27, size * 0.27, size * 0.2).translate(0, 0, size * 0.24).rotateX(r[0]).rotateY(r[1]).translate(...p)];

export const ROSTER: CharacterDef[] = [
  {
    id: 'kokko', name: 'Kokko', title: 'De harde noot', bio: 'Viel uit de hoogste palm en heeft er sindsdien niet meer mee gelachen. Nou ja, tien seconden.', color: '#d9763a',
    eyes: { x: 0.215, y: 1.02, z: 0.685, size: 0.14, iris: [0x6a2a2a, 0xe08a3e] }, feet: paws(0x5c2a36, 0x9a5138, 0xe9a878),
    arm: { x: 0.7, y: 0.88, z: 0.05, build: mitt(0x9a4a40, 0xc9784a, [0xb8623f, 0xeba46a]) },
    build: () => {
      const snout = new Skin([0, 0.8, 0.33], [0.44, 0.28, 0.45]), mask: [number, number] = [0xffc896, 0xfff0d8];
      const shell = paint(orb([0, 0.9, 0], [0.74, 0.76, 0.7], 0x8c3f3e, 0xe0955a, 9), (p, c) => c.multiplyScalar(1 + 0.09 * Math.sin(Math.atan2(p.x, p.z) * 22 + Math.sin(p.y * 7) * 1.4) * Math.min(1, Math.hypot(p.x, p.z) * 2)));
      return {
        body: [shell,
          // Vruchtvleesmasker: twee lobben om de ogen en een snoetje, zodat niets de ogen nog doorsnijdt
          ...SIDES.map((s) => orb([s * 0.225, 1.02, 0.385], [0.265, 0.3, 0.35], mask[0], mask[1], 7)), orb([0, 0.8, 0.33], [0.44, 0.28, 0.45], mask[0], mask[1], 8),
          ...times(9, (i) => { const a = i * 2.4, k = i % 3, l = 0.5 + k * 0.12, c = Math.cos(a), s = Math.sin(a); return sweep([[0, 1.6, 0], [c * l * 0.45, 1.83 - k * 0.05, s * l * 0.45], [c * l, 1.68 - k * 0.12, s * l], [c * l * 1.22, 1.46 - k * 0.1, s * l * 1.22]], bud(0.13, 0.5, 0.7), { colors: [PAL.leaf[0], PAL.leaf[1], PAL.leaf[2]], h: 0.3, up: [c * 0.3, 1, s * 0.3], seg: 12, rad: 8 }); }),
          part(new TorusGeometry(0.53, 0.115, 16, 48), PAL.coral[0], PAL.coral[1], { p: [0, 0.4, 0], r: [Math.PI / 2, 0, 0], s: [1, 0.97, 1.05] }),
          orb([0.3, 0.4, 0.52], [0.12, 0.105, 0.1], PAL.coral[0], PAL.coral[1], 4),
          ...[0, 1].map((i) => sweep([[0.32, 0.38, 0.54], [0.42 + i * 0.1, 0.28 - i * 0.02, 0.62], [0.46 + i * 0.17, 0.1 + i * 0.07, 0.62]], bud(0.115, 0.68, 0.6), { colors: [PAL.coral[0], PAL.coral[1], PAL.apricot[1]], h: 0.4, up: [0.3, 0.2, 1] })),
          ...SIDES.map((s) => lid(new Skin([s * 0.225, 1.02, 0.385], [0.265, 0.3, 0.35]), s, 0.225, 1.235, 0.095, 0x9a5138, 0.2)), ...cheeks(snout, 0.34, 0.83)],
        shine: [...flower([0.3, 1.52, 0.38], [-0.55, 0.5, 0], 0.17, PAL.orchid[1], PAL.rose[2]), ...grin(snout, 0.78, 0.125, 0.125),
          orb([0, 0.885, 0.765], [0.055, 0.038, 0.04], 0x7d3c36, 0xb0643c, 4), ...times(16, (i) => { const a = i / 16 * TAU; return orb([Math.sin(a) * 0.645, 0.4 + (i % 2 ? 0.045 : -0.045), Math.cos(a) * 0.62], 0.026, PAL.shell, PAL.pearl, 1); })],
      };
    },
  },
  {
    id: 'tuka', name: 'Tuka', title: 'Snavel op scherp', bio: 'Weet altijd de kortste route, en vertelt dat ook. Aan iedereen. De hele tijd.', color: '#2f5fd0',
    eyes: { x: 0.235, y: 1.36, z: 0.42, size: 0.125, iris: [0x1b5a9c, 0x5fe6e0] },
    feet: () => SIDES.flatMap((s) => [orb([s * 0.24, 0.12, 0], [0.13, 0.12, 0.15], PAL.apricot[0], PAL.apricot[1], 4), ...[-1, 0, 1].map((t) => sweep([[s * 0.24, 0.1, 0], [s * 0.24 + t * 0.09, 0.09, 0.17], [s * 0.24 + t * 0.15, 0.06, 0.33 - Math.abs(t) * 0.05]], taper(0.075, 0.068), { colors: [PAL.apricot[0], PAL.apricot[1]] }))]),
    arm: { x: 0.54, y: 1.0, z: -0.02, build: () => merge(times(4, (i) => sweep([[0, 0.05, 0.02 - i * 0.05], [0.05, -0.24, 0.03 - i * 0.12], [0.02, -0.6 + i * 0.1, -0.02 - i * 0.17]], bud(0.15 - i * 0.012, 0.52, 0.55), { colors: [PAL.sky[1], 0x2f5fd0, i === 1 ? PAL.lagoon[1] : 0x3a3f9e], w: 1, h: 0.42, up: [1, 0, 0] }))) },
    build: () => {
      const belly = new Skin([0, 0.8, 0.06], [0.55, 0.66, 0.54]);
      return {
        body: [
          orb([0, 0.78, 0], [0.58, 0.68, 0.56], 0x2c2f86, 0x3f78e6, 7), orb([0, 1.3, 0.02], [0.48, 0.45, 0.45], 0x2f62d2, 0x6aa9ff, 7),
          orb([0, 0.84, 0.17], [0.45, 0.54, 0.45], PAL.shell, 0xffffff, 7),
          // Donsveertjes op de borst
          ...[[-0.14, 0.98], [0.02, 0.94], [0.17, 0.99], [-0.06, 0.8], [0.11, 0.78]].map(([x, y]) => sweep([new Skin([0, 0.84, 0.17], [0.45, 0.54, 0.45]).at(x - 0.045, y), new Skin([0, 0.84, 0.17], [0.45, 0.54, 0.45]).at(x, y - 0.035), new Skin([0, 0.84, 0.17], [0.45, 0.54, 0.45]).at(x + 0.045, y)], taper(0.014, 0.014), { colors: [PAL.apricot[1]], up: FACE, seg: 6, rad: 6 })),
          ...SIDES.map((s) => orb([s * 0.235, 1.355, 0.27], [0.205, 0.225, 0.19], PAL.lagoon[2], PAL.mint[2], 6)),
          ...SIDES.map((s) => lid(new Skin([s * 0.235, 1.355, 0.27], [0.205, 0.225, 0.19]), s, 0.235, 1.53, 0.1, 0x3560cc, 0.1)),
          ...times(5, (i) => { const a = (i - 2) * 0.34, l = 0.52 - Math.abs(i - 2) * 0.07; return sweep([[Math.sin(a) * 0.08, 1.66, 0.02], [Math.sin(a) * 0.28, 1.72 + l * 0.42, -0.02], [Math.sin(a) * 0.5, 1.7 + l * 0.78, -0.2]], bud(0.088, 0.62, 0.65), { colors: [PAL.coral[0], i % 2 ? PAL.apricot[1] : PAL.rose[1], PAL.gold[2]], h: 0.5 }); }),
          ...times(5, (i) => { const a = (i - 2) * 0.3; return sweep([[a * 0.25, 0.55, -0.42], [a * 0.7, 0.45, -0.72], [a * 1.25, 0.5, -1.02 + Math.abs(a) * 0.3]], bud(0.13, 0.6, 0.6), { colors: [0x2c2f86, [PAL.orchid[1], PAL.gold[1], PAL.lagoon[1]][Math.abs(i - 2)], PAL.pearl], h: 0.35, up: [0, 1, 0.2] }); }),
          ...cheeks(new Skin([0, 1.3, 0.02], [0.48, 0.45, 0.45]), 0.33, 1.15, PAL.rose[1])],
        shine: [
          sweep([[0, 1.23, 0.32], [0, 1.31, 0.62], [0, 1.27, 0.95], [0, 1.06, 1.17]], (t) => taper(0.215, 0.09, 14)(t), { colors: [0xffc02e, 0xffb01e, 0xff8f1e, 0xf0503a, 0x6a1f5c], w: 0.92, seg: 24, rad: 22, up: [0, 1, 0] }),
          sweep([[0, 1.13, 0.34], [0, 1.1, 0.66], [0, 1.05, 0.96]], taper(0.15, 0.07), { colors: [0xe8502e, 0xc22f4e], up: [0, 1, 0], h: 0.8, seg: 14, rad: 16 }),
          ...SIDES.map((s) => orb([s * 0.1, 1.38, 0.62], [0.022, 0.016, 0.034], PAL.apricot[0], PAL.apricot[0], 2)),
          part(new TorusGeometry(0.44, 0.045, 12, 44), PAL.gold[1], PAL.gold[2], { p: [0, 1.0, 0.03], r: [Math.PI / 2 + 0.12, 0, 0] }), belly.put(part(pillow(star(0.115, 0.17), 0.05, 40, 4), PAL.gold[1], PAL.gold[2]), 0, 0.93, 0.1)],
      };
    },
  },
  {
    id: 'krabbel', name: 'Krabbel', title: 'Kapitein Zijwaarts', bio: 'Loopt principieel zijwaarts, behalve als er iets te winnen valt.', color: '#ef4a3c',
    eyes: { x: 0.29, y: 1.36, z: 0.225, size: 0.135, iris: [0x15607c, 0x54e0c4] }, feet: paws(PAL.coral[0], PAL.coral[1], PAL.apricot[2], 0.3),
    arm: { x: 0.82, y: 0.74, z: 0.15, build: () => merge([
      sweep([[0, 0.06, 0], [0.03, -0.1, 0], [0, -0.24, 0.06]], taper(0.11, 0.1), { colors: [PAL.coral[1], PAL.coral[0]] }), orb([0, -0.38, 0.1], [0.25, 0.25, 0.2], PAL.coral[0], 0xff8a70, 6),
      ...SIDES.map((s) => sweep([[s * 0.1, -0.42, 0.1], [s * 0.22, -0.58, 0.13], [s * 0.18, -0.71, 0.16], [s * 0.05, -0.8, 0.18]], bud(0.13, 0.34, 0.6), { colors: [PAL.coral[1], 0xff9478, PAL.apricot[2]], seg: 14, rad: 12, h: 0.85 })),
      ...[[-0.08, -0.3], [0.05, -0.26], [0.12, -0.36]].map(([x, y]) => orb([x, y, 0.27], [0.03, 0.03, 0.016], PAL.apricot[2], PAL.apricot[2], 2))]) },
    build: () => {
      const front = new Skin([0, 0.56, 0.15], [0.7, 0.37, 0.53]), hat = [[0.0, 0.32], [0.16, 0.315], [0.27, 0.28], [0.335, 0.2], [0.33, 0.13], [0.27, 0.09]].map(([x, y]) => new Vector2(x, y)).reverse(), set = (g: BufferGeometry) => g.scale(0.72, 0.8, 0.72).rotateX(-0.12).rotateZ(-0.24).translate(0.33, 1.49, 0.07);
      return {
        body: [
          paint(orb([0, 0.68, 0], [0.87, 0.53, 0.63], PAL.coral[0], 0xff8a70, 9), (p, c) => { const e = Math.hypot(p.x / 0.87, p.z / 0.63) * 1.08, rib = Math.abs(Math.sin(Math.atan2(p.x, p.z + 0.62) * 7)); if (p.y > 0.8) c.multiplyScalar(1 + 0.12 * (1 - rib) * (1 - e * 0.4)); }),
          orb([0, 0.56, 0.15], [0.7, 0.37, 0.53], PAL.apricot[2], PAL.pearl, 8),
          ...SIDES.flatMap((s) => [
            sweep([[s * 0.22, 0.95, 0.06], [s * 0.27, 1.12, 0.1], [s * 0.29, 1.28, 0.1]], taper(0.12, 0.085), { colors: [PAL.coral[1], PAL.coral[1], PAL.coral[2]] }),
            orb([s * 0.29, 1.36, 0.1], [0.205, 0.215, 0.185], PAL.shell, 0xffffff, 6),
            s > 0 ? [] : sweep([-1, 0, 1].map((k): V3 => [s * 0.29 + k * 0.165, 1.52 - Math.abs(k) * 0.075 + k * s * 0.03, 0.17 - Math.abs(k) * 0.03]), taper(0.05, 0.05, 5), { colors: [PAL.coral[1]], up: FACE }),
            ...times(3, (i) => sweep([[s * 0.62, 0.5, 0.2 - i * 0.24], [s * (0.95 + (i === 1 ? 0.08 : 0)), 0.44, 0.24 - i * 0.29], [s * (1.02 + (i === 1 ? 0.1 : 0)), 0.03, 0.28 - i * 0.33]], taper(0.095, 0.03, 12), { colors: [PAL.coral[1], PAL.coral[0], PAL.apricot[2]] }))]).flat(),
          // Matrozenmuts, scheef op één oog
          set(part(new LatheGeometry(hat, 36), PAL.stone[2], 0xffffff)), set(orb([0, 0.33, 0], 0.075, PAL.coral[0], PAL.coral[1], 4)),
          smile(front, 0.57, 0.17, 0.115), ...cheeks(front, 0.42, 0.62)],
        shine: [set(part(new TorusGeometry(0.262, 0.052, 14, 40), 0x2f55c0, PAL.sky[0], { p: [0, 0.075, 0], r: [Math.PI / 2, 0, 0], s: [1, 1, 1.15] })), set(part(pillow(star(0.085, 0.18), 0.035, 40, 4), PAL.gold[1], PAL.gold[2], { p: [0, 0.09, 0.315] })),
          ...[[-0.5, 0.98, 0.2, 0.065], [0.52, 1.0, 0.14, 0.055], [-0.36, 1.06, 0.26, 0.04], [0.63, 0.9, 0.22, 0.04], [-0.64, 0.92, 0.08, 0.042]].map(([x, y, , r]) => { const z = 0.63 * Math.sqrt(Math.max(0.01, 1 - (x / 0.87) ** 2 - ((y - 0.68) / 0.53) ** 2)); return orb([x, y, z], [r, r * 0.7, r], PAL.apricot[1], PAL.apricot[2], 3); })],
      };
    },
  },
  {
    id: 'lavi', name: 'Lavi', title: 'Kort lontje', bio: 'Een baby-vulkaan met grote gevoelens. Warm van binnen, héél warm van buiten.', color: '#8a4fd0',
    eyes: { x: 0.21, y: 0.82, z: 0.585, size: 0.135, iris: [0x8a2a5c, 0xff9a5a] }, feet: paws(0x4a2c74, 0x7c4fc4, PAL.lilac[1]),
    arm: { x: 0.62, y: 0.76, z: 0.05, build: mitt(0x5c358f, 0x9a68d8, [PAL.coral[1], PAL.gold[1]]) },
    build: () => {
      const cone = [[0, 0.1], [0.4, 0.1], [0.66, 0.15], [0.775, 0.27], [0.765, 0.42], [0.69, 0.62], [0.595, 0.85], [0.495, 1.08], [0.42, 1.24], [0.385, 1.33], [0.33, 1.36], [0.26, 1.3], [0, 1.24]].map(([x, y]) => new Vector2(x, y));
      const at = (y: number) => { for (let i = 1; i < 10; i++) if (y <= cone[i].y && y >= cone[i - 1].y) return cone[i - 1].x + (cone[i].x - cone[i - 1].x) * (y - cone[i - 1].y) / (cone[i].y - cone[i - 1].y || 1); return 0.4; };
      const on = (x: number, y: number, lift = 0): V3 => { const r = at(y); return [x, y, Math.sqrt(Math.max(0.02, r * r - x * x)) + lift]; }, skin = { at: on } as unknown as Skin;
      const put = (g: BufferGeometry, x: number, y: number) => { const p = on(x, y, 0.004); return g.rotateX(-0.36).rotateY(Math.atan2(x, p[2])).translate(...p); };
      return {
        body: [
          paint(part(new LatheGeometry(cone, 64, 0), 0x4b2c86, 0xb07cea), (p, c) => { c.lerp(new Color(PAL.orchid[1]), Math.max(0, p.y - 0.85) * 0.75); c.multiplyScalar(1 + 0.07 * Math.sin(p.y * 13 + Math.sin(Math.atan2(p.x, p.z) * 3) * 1.6)); }),
          smile(skin, 0.64, 0.13, 0.085), ...SIDES.map((s) => put(orb([0, 0, 0], [0.1, 0.07, 0.022], PAL.orchid[1], PAL.rose[1], 4), s * 0.38, 0.68)),
          ...SIDES.map((s) => sweep([-1, 0, 1].map((k) => on(s * 0.215 + k * 0.11, 1.0 - Math.abs(k) * 0.035 - k * s * 0.03, 0.02)), taper(0.036, 0.036, 6), { colors: [0x5c358f], up: FACE, seg: 10, rad: 8 })),
          // Rond vlammenkroontje: grote tongen buiten, een klein licht hart binnenin
          ...times(6, (i) => {
            const a = i / 6 * TAU + 0.35, c = Math.sin(a), s = Math.cos(a), h = [0.5, 0.3, 0.42, 0.26, 0.54, 0.34][i], to = (r: number, y: number, twist: number): V3 => [Math.sin(a + twist) * r, y, Math.cos(a + twist) * r];
            return sweep([to(0.2, 1.22, 0), to(0.33, 1.42, 0.1), to(0.25, 1.4 + h * 0.55, 0.35), to(0.3, 1.42 + h, 0.75)], bud(0.125, 0.33, 0.8), { colors: [0xe0342e, 0xff5a2e, 0xff9a2e, PAL.gold[1], PAL.gold[2]], up: [c, 0.1, s], h: 0.85, seg: 16, rad: 12 });
          }),
          sweep([[0, 1.25, 0], [0.05, 1.5, 0], [-0.05, 1.78, 0.02], [0.05, 2.06, 0.03]], bud(0.18, 0.33, 0.8), { colors: [0xffb52e, PAL.gold[1], PAL.gold[2]], seg: 16, rad: 14 })],
        shine: [
          part(new TorusGeometry(0.375, 0.1, 18, 52), 0xf0401e, 0xff9a2a, { p: [0, 1.31, 0], r: [Math.PI / 2, 0, 0], wob: 0.025, freq: 5 }),
          // Lavadruppels: allemaal anders van lengte, met een bolle punt
          ...[[0.0, 0.2, 0.75], [0.62, 0.42, 1], [1.35, 0.26, 0.8], [2.1, 0.5, 1.05], [2.9, 0.3, 0.9], [3.7, 0.46, 1], [4.5, 0.24, 0.8], [5.15, 0.36, 0.95], [5.75, 0.44, 0.8]].map(([a, l, w]) => {
            const dir = (y: number, k: number): V3 => { const r = at(y) + k; return [Math.sin(a) * r, y, Math.cos(a) * r]; };
            return sweep([dir(1.32, 0.02), dir(1.32 - l * 0.45, 0.025), dir(1.32 - l, 0.03)], (t) => taper(0.1, 0.092, 5)(t) * w * (1 - 0.32 * Math.sin(Math.PI * Math.min(1, t * 1.15))), { colors: [0xff8a22, 0xff7a1e, 0xffb42e], up: [Math.sin(a), 0.2, Math.cos(a)], h: 0.75, seg: 16, rad: 14 });
          })],
      };
    },
  },
  {
    id: 'axel', name: 'Axel', title: 'Drijft overal op', bio: 'Zwemband aan, zorgen uit. Heeft nog nooit ergens haast mee gehad, wint toch.', color: '#f067a6',
    eyes: { x: 0.33, y: 1.13, z: 0.5, size: 0.12, iris: [0x7a2f9c, 0xff9ad8] }, feet: paws(PAL.rose[0], PAL.rose[1], PAL.rose[2]),
    arm: { x: 0.56, y: 0.78, z: 0.12, build: mitt(0xe8628f, PAL.rose[1], [PAL.rose[1], PAL.rose[2]]) },
    build: () => {
      const face = new Skin([0, 1.1, 0.04], [0.7, 0.49, 0.56]);
      return {
        body: [
          orb([0, 0.56, 0], [0.5, 0.49, 0.46], 0xe8628f, PAL.rose[1], 7), orb([0, 1.1, 0.04], [0.7, 0.49, 0.56], 0xff86b0, PAL.rose[2], 9), orb([0, 0.44, 0.1], [0.36, 0.36, 0.4], PAL.rose[2], PAL.pearl, 5),
          // Kieuwpluimen: een stengel met zachte franje
          ...SIDES.flatMap((s) => times(3, (i) => {
            const rise = (i - 0.75) * 0.33, len = 0.52 + (i === 1 ? 0.1 : 0), root: V3 = [s * 0.56, 1.14 + (i - 1) * 0.15, -0.06], end: V3 = [s * (0.6 + len), 1.2 + rise * 1.15 + (i - 1) * 0.12, -0.16], mid: V3 = [s * (0.6 + len * 0.55), 1.12 + rise * 0.72 + (i - 1) * 0.15, -0.08];
            const on = (t: number): V3 => { const a = (1 - t) ** 2, b = 2 * t * (1 - t), c = t * t; return [0, 1, 2].map((k) => a * root[k] + b * mid[k] + c * end[k]) as V3; };
            return [sweep([root, on(0.33), on(0.66), end], taper(0.085, 0.045), { colors: [PAL.rose[1], PAL.orchid[1], PAL.orchid[0]] }),
              ...times(8, (j) => { const p = on(0.24 + Math.floor(j / 2) * 0.22), up = j % 2 ? 1 : -1, l = 0.17 - Math.floor(j / 2) * 0.022; return sweep([p, [p[0] + s * 0.05, p[1] + up * l * 0.6, p[2] + 0.01], [p[0] + s * 0.13, p[1] + up * l, p[2] + 0.03]], taper(0.034, 0.026), { colors: [PAL.orchid[1], PAL.orchid[2]], seg: 6, rad: 7 }); })];
          }).flat()),
          sweep([[0, 0.36, -0.3], [0, 0.34, -0.68], [0, 0.58, -1.02], [0, 0.86, -1.12]], bud(0.24, 0.42, 0.7), { colors: [PAL.rose[1], PAL.rose[1], PAL.orchid[1]], w: 0.42, up: [0, 1, 0], seg: 18, rad: 14 }),
          smile(face, 0.99, 0.13, 0.065), ...cheeks(face, 0.47, 0.96), ...SIDES.map((s) => lid(face, s, 0.335, 1.285, 0.1, 0xe8628f, 0.15)), ...[[-0.12, 1.42], [0.05, 1.47], [0.18, 1.4]].map(([x, y], i) => face.put(orb([0, 0, 0], [0.045 - i * 0.008, 0.035 - i * 0.006, 0.012], PAL.orchid[1], PAL.orchid[1], 3), x, y))],
        shine: [
          paint(part(new TorusGeometry(0.54, 0.175, 22, 72), 0xffffff, 0xffffff, { p: [0, 0.5, 0], r: [Math.PI / 2, 0, 0] }), (p, c) => {
            const k = Math.cos(Math.atan2(p.x, p.z) * 5), w = Math.min(1, Math.max(0, k * 5 + 2.2)), y = (p.y - 0.33) / 0.34; c.set(PAL.lagoon[0]).lerp(new Color(PAL.lagoon[2]), y).lerp(new Color(PAL.shell).lerp(new Color(PAL.pearl), y), 1 - w);
          }),
          ...flower([0.3, 0.63, 0.55], [-0.5, 0.5, 0], 0.15, PAL.gold[1], PAL.gold[2])],
      };
    },
  },
  {
    id: 'ana', name: 'Ana', title: 'Zoet met stekels', bio: 'Draagt een zonnebril omdat haar toekomst zo zonnig is. En een beetje voor de show.', color: '#f2a51e',
    eyes: { x: 0, y: 0, z: 0, size: 0, iris: [0, 0] }, feet: paws(PAL.leaf[0], PAL.leaf[1], PAL.leaf[2]),
    arm: { x: 0.57, y: 0.84, z: 0.05, build: mitt(0xe08a34, PAL.gold[1], [PAL.leaf[1], PAL.leaf[2]]) },
    build: () => {
      const skin = new Skin([0, 0.86, 0], [0.585, 0.73, 0.565]), body = [orb([0, 0.86, 0], [0.585, 0.73, 0.565], PAL.coral[1], PAL.gold[1], 8)];
      // Schubben in een natuurlijke spiraal, kleiner naar boven en onder; het gezicht blijft vrij
      for (let i = 0; i < 84; i++) {
        const v = 0.93 - (i + 0.5) / 84 * 1.82, a = i * 2.39996, c = Math.sqrt(1 - v * v), x = Math.sin(a) * c, z = Math.cos(a) * c, y = 0.86 + v * 0.73;
        if (z > 0.25 && Math.abs(x) < 0.76 && y > 0.62 && y < 1.3 && (x / 0.8) ** 2 + ((y - 0.98) / 0.4) ** 2 < 1) continue;
        const s = 0.066 + 0.036 * c, warm = (v + 0.9) / 1.8;
        body.push(paint(orb([0, 0, 0], [s, s * 1.12, s * 0.62], 0xffffff, 0xffffff, 2), (p, k) => k.set(PAL.apricot[0]).lerp(new Color(PAL.gold[1]), warm).lerp(new Color(PAL.gold[2]), Math.max(0, p.z / s) * 0.9)).rotateX(-Math.asin(v) * 0.9).rotateY(a).translate(x * 0.575, y, z * 0.555));
      }
      for (let i = 0; i < 18; i++) {
        const k = i / 17, a = i * 2.4, c = Math.cos(a), s = Math.sin(a), l = 0.3 + 0.2 * Math.sin(k * 3), out = 1 - k * 0.8;
        body.push(sweep([[c * 0.07, 1.5, s * 0.07], [c * l * out * 0.7, 1.62 + k * 0.18, s * l * out * 0.7], [c * l * out * 1.15, 1.7 + k * 0.42 + l * 0.35, s * l * out * 1.15]], bud(0.095, 0.42, 0.7), { colors: [PAL.leaf[0], PAL.leaf[1], k > 0.6 ? PAL.moss[2] : PAL.leaf[2]], h: 0.4, up: [c, 0.6, s], seg: 10, rad: 8 }));
      }
      body.push(smile(skin, 0.83, 0.13, 0.085), ...cheeks(skin, 0.33, 0.86, PAL.coral[1]));
      const lens = (a: number) => 1 / Math.hypot(Math.cos(a) / 0.185, Math.sin(a) / 0.155), shine: BufferGeometry[] = [];
      for (const s of SIDES) {
        const tilt = (g: BufferGeometry) => g.rotateZ(s * 0.14).rotateY(s * 0.32).translate(s * 0.212, 1.06, 0.53);
        shine.push(tilt(part(pillow(lens, 0.06, 44, 6), 0x8a2f9c, 0x2c1a5e)), tilt(sweep(times(13, (i): V3 => { const a = i / 12 * TAU, r = lens(a) * 1.04; return [Math.cos(a) * r, Math.sin(a) * r, 0.015]; }), () => 0.036, { colors: [0xf0437e, PAL.rose[1], 0xf0437e], up: FACE, seg: 40, rad: 10 })), tilt(orb([-0.065, 0.06, 0.05], [0.045, 0.026, 0.012], 0xffffff, 0xffffff, 3)),
          sweep([[s * 0.375, 1.12, 0.45], [s * 0.52, 1.12, 0.26], [s * 0.6, 1.08, 0.0]], taper(0.03, 0.026), { colors: [0xf0437e, PAL.rose[0]] }));
      }
      shine.push(sweep([[-0.06, 1.1, 0.585], [0, 1.125, 0.6], [0.06, 1.1, 0.585]], taper(0.034, 0.034), { colors: [0xf0437e] }), ...flower([-0.33, 1.44, 0.33], [-0.6, -0.6, 0], 0.17, PAL.coral[1], PAL.rose[2]));
      return { body, shine };
    },
  },
];
export const characterById = (id: string) => ROSTER.find((c) => c.id === id) ?? ROSTER[0];
