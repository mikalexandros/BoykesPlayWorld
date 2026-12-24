import { CatmullRomCurve3, Color, Mesh, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { FLORA_SOLID } from '../../flora/leaf';
import type { Act } from '../../life';
import { BEAM, CREAM, DARK, deck, enamel, IRON, lampions, ORANGE, PILE, pole, RED, rope, ROPE, shade, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { disc, rounded, type Fit, type Joiner } from '../../stationKit';
import { arch, Decor, near, part, ring, Round, track } from '../strand/decor';
import { core, kroon, stam } from './reus';

const GLOW = 0xffd36b, MAGENTA = 0xe0489f, LEAF: readonly number[] = [0xff9a2e, 0xffc23c, 0xf0702c, 0xb9dc4e];
/** Hoogte van het grote plankier, en van het terras aan de oostkant. */
const HIGH = 10, EAST = 9.7;

/** Rond raam in een dik kozijn; het glas brandt 's avonds. */
function eye(j: Joiner, lit: Joiner, f: Fit, r: number) {
  j.at(f, () => { j.turned([[r * 0.84, 0], [r * 1.24, 0], [r * 1.28, 0.08], [r * 1.12, 0.17], [r * 0.86, 0.14]], [DARK, WOOD, WOOD, shade(WOOD, 1.12), DARK], { rx: Math.PI / 2 }, 18); for (const s of [0, 1]) j.block(s ? 0.07 : r * 1.7, s ? r * 1.7 : 0.07, 0.06, WOOD, { z: 0.11 }, 0.015); });
  lit.at(f, () => lit.slab(disc(r * 0.9, 18), 0.07, GLOW, { z: 0.05 }, 0.01));
}

interface Acorn { r: number; h: number; cap: number; /** Richting van de deur en van de ramen, vanaf het zuiden gerekend. */ door?: number; eyes: readonly number[]; stem?: number }
/** Eikel om in te wonen: bolle houten kom, kalken muur en een hoed van drie lagen dakspaan. */
function acorn({ big, small, lit }: Decor, f: Fit, { r, h, cap, door, eyes, stem = 0.3 }: Acorn) {
  big.at(f, () => {
    big.turned([[r * 0.12, -0.7], [r * 0.56, -0.56], [r * 0.87, -0.2], [r, 0.2], [r * 1.03, 0.22], [r * 1.03, 0.4], [r, 0.42], [r, h * 0.5], [r * 0.98, h * 0.78], [r * 0.92, h]], [DARK, DARK, shade(WOOD, 0.8), WOOD, BEAM, BEAM, CREAM, CREAM, CREAM, shade(CREAM, 0.9)], {}, 24);
    const tier = (out: number, y: number, into: number, top: number, k: number) => big.turned([[r * out * 0.84, y - 0.05], [r * out, y - 0.04], [r * out * 1.02, y + 0.07], [r * (out * 0.6 + into * 0.4), y + (top - y) * 0.52], [r * into, top]], [shade(cap, 0.62), shade(cap, 0.78), shade(cap, k), shade(cap, k), shade(cap, k * 1.06)], {}, 24);
    tier(1.3, h - 0.1, 0.98, h + r * 0.44, 0.94); tier(1.1, h + r * 0.34, 0.68, h + r * 0.76, 1); tier(0.78, h + r * 0.68, 0.06, h + r * 1.02, 1.07);
    big.tube((t) => V(Math.sin(t * 1.5) * stem, h + r * 0.96 + t * r * 0.42, 0), (t) => r * (0.12 - 0.03 * t + (t > 0.85 ? 0.03 : 0)), () => new Color(DARK), 5, 8);
  });
  // Glas zit in een eigen model met een eigen stelsel, dus dat schuift overal mee
  const wall = r * 0.975, both = (at: Fit, make: () => void) => small.at(at, () => lit.at(at, make));
  both(f, () => {
    for (const a of eyes) both({ ry: a }, () => {
      const R = r * 0.27, y = h * 0.62; eye(small, lit, { z: wall, y }, R);
      small.block(R * 2.7, 0.2, 0.24, WOOD, { z: wall + 0.13, y: y - R - 0.17 }, 0.04);
      for (let i = 0; i < 4; i++) small.blob(V((i - 1.5) * R * 0.62, y - R - 0.01 + (i % 2) * 0.04, wall + 0.15), 0.12, () => new Color([ORANGE, MAGENTA][i % 2]), { n: 4, m: 7 });
    });
    if (door !== undefined) both({ ry: door }, () => {
      const arc = (w: number, k: number) => [[-w, 0], [w, 0], [w, k * 0.72], [w * 0.7, k * 0.92], [0, k], [-w * 0.7, k * 0.92], [-w, k * 0.72]] as const;
      small.slab(arc(r * 0.36, h * 0.68), 0.2, BEAM, { z: wall, y: 0.02 }, 0.04); small.slab(arc(r * 0.28, h * 0.6), 0.24, cap, { z: wall, y: 0.03 }, 0.02); small.blob(V(r * 0.17, h * 0.28, wall + 0.15), 0.06, () => new Color(YELLOW), { n: 4, m: 7 });
      eye(small, lit, { z: wall + 0.1, y: h * 0.42 }, r * 0.1);
    });
  });
}

/** Leuning van dikke paaltjes met touw, en op elk eind een lampje. */
function rail(j: Joiner, lit: Joiner, y: number, ...at: (readonly [x: number, z: number])[]) {
  const top = at.map(([x, z]) => V(x, y + 0.68, z)); for (const [x, z] of at) pole(j, 0.86, { x, y: y - 0.06, z, ry: x }, 0.1, PILE);
  for (let i = 1; i < top.length; i++) rope(j, top[i - 1], top[i], 0.12, 0.05);
  for (const [x, z] of [at[0], at[at.length - 1]]) lamp(j, lit, { x, y: y + 0.8, z });
}
/** Bol lampje met een houten hoedje. */
function lamp(j: Joiner, lit: Joiner, f: Fit, r = 0.17) {
  lit.at(f, () => lit.turned([[r * 0.6, 0], [r, r * 0.55], [r * 1.02, r * 1.1], [r * 0.7, r * 1.75]], [shade(YELLOW, 0.9), YELLOW, YELLOW, YELLOW], {}, 12)); j.at(f, () => { j.turned([[r * 0.72, -0.03], [r * 0.72, 0.03]], [DARK], {}, 10); j.turned([[r * 1.05, r * 1.68], [r * 1.1, r * 1.85], [r * 0.4, r * 2.3], [0, r * 2.35]], [DARK, WOOD, WOOD, WOOD], {}, 12); });
}

const RUN = new CatmullRomCurve3([[17.1, 10.62, 16.35], [15.7, 10.1, 16.25], [14.3, 9.1, 15.4], [13.1, 8.2, 15.7], [13, 7.4, 17.2], [14.5, 6.75, 18.7], [16.6, 6.45, 19.9], [18.5, 6.3, 21.4], [19.6, 6.25, 23.1]].map(([x, y, z]) => V(x, y, z)), false, 'centripetal');
/** Uitgeholde boomstam die om de rots heen onder de hangbrug door duikt. `RUN` is het midden van de goot. */
function slide(j: Joiner) {
  const r = 0.52, N = 46, d = V(0, 0, 0), side = V(0, 0, 0), up = V(0, 0, 0), rims: [Vector3[], Vector3[]] = [[], []], skin = [[r + 0.13, 0xc9691c, 1], [r, YELLOW, -1]] as const, last = [-1, -1];
  for (let i = 0; i <= N; i++) {
    const t = i / N, p = RUN.getPointAt(t); RUN.getTangentAt(t, d); side.crossVectors(d, V(0, 1, 0)).normalize(); up.crossVectors(side, d);
    // In de bocht hangt de goot naar binnen, zoals een bobbaan
    const bank = -0.5 * Math.sin(Math.PI * Math.min(1, t / 0.72)) ** 2, s = side.clone().multiplyScalar(Math.cos(bank)).addScaledVector(up, Math.sin(bank)), u = up.clone().multiplyScalar(Math.cos(bank)).addScaledVector(side, -Math.sin(bank));
    skin.forEach(([rad, hex, face], k) => {
      let first = -1; const c = new Color(hex);
      for (let q = 0; q < 9; q++) { const a = (q / 8 - 0.5) * 3.3, out = s.clone().multiplyScalar(Math.sin(a)).addScaledVector(u, -Math.cos(a)), v = j.vertex(p.clone().addScaledVector(out, rad), out.clone().multiplyScalar(face), c.clone().multiplyScalar(face > 0 ? 0.8 + 0.2 * Math.abs(Math.sin(a)) : 0.9 + 0.12 * Math.cos(a))); if (first < 0) first = v; }
      if (last[k] >= 0) j.strip(last[k], first, 9); last[k] = first;
    });
    [-1, 1].forEach((w, k) => rims[k].push(p.clone().addScaledVector(s, w * (r + 0.06)).addScaledVector(u, 0.05)));
  }
  for (const pts of rims) { const c = new CatmullRomCurve3(pts); j.tube((t) => c.getPoint(t), () => 0.1, () => new Color(ORANGE), N, 6); }
  // Schragen: twee palen op de rots, en een lus aan de brugkant
  for (const [t, foot] of [[0.3, -2.2], [0.5, -0.6]] as const) { const p = RUN.getPointAt(t); for (const s of [-1, 1]) j.turned([[0.17, 0], [0.13, p.y - r - foot]], [PILE, PILE], { x: p.x + s * 0.42, y: foot, z: p.z, rz: s * 0.05 }, 9); j.block(1.3, 0.2, 0.24, BEAM, { x: p.x, y: p.y - r - 0.16, z: p.z }, 0.05); }
}

/** Bladerhoop waar iedereen in belandt. */
function leaves(j: Joiner) {
  j.blob(V(0, 0, 0), [1.25, 0.72, 1.1], (t) => new Color(LEAF[0]).lerp(new Color(LEAF[1]), t), { n: 7, m: 16, wob: 0.16, seed: 3 });
  for (let i = 0; i < 26; i++) { const a = i * 2.4, f = 0.25 + (i % 7) * 0.17, p = V(Math.sin(f) * Math.cos(a) * 1.24, Math.cos(f) * 0.72, Math.sin(f) * Math.sin(a) * 1.1); j.blade(p, V(Math.cos(a), 0.55 - f * 0.3, Math.sin(a)), V(-Math.cos(a) * 0.3, 1, -Math.sin(a) * 0.3), 0.5, 0.2, () => new Color(LEAF[i % 4]), { n: 2, bend: -0.7, flat: true, taper: 0.1 }); }
}

/** Eén ronde door de boom. Het tweede kind is precies een halve ronde later, en de lift gaat dus twee keer. */
const TOUR = 20, LIFT = TOUR / 2, BOARD = 11, DOWN = V(22.9, 0, 17.55), LEFT = 21.3, WHEEL = V(22.1, 14.5, 17.55);

/**
 * Het wonder van de jungle: een boom zo groot dat je vanaf het pad alleen zijn voeten ziet. Er woont een heel dorp in.
 * De lift werkt op taart: een zeehond in de andere bak neemt een hap en is dan net wat zwaarder dan de passagier.
 */
export function boomhut(kit: Kit) {
  const ground = (x: number, z: number) => kit.terrain.height(x, z), p = kit.place(23, 17, 13, { y: 11 }), d = new Decor(p, 74), round = new Round(TOUR, 5.4), { big, small, lit } = d;
  d.letters(256, { lift: { w: 256, h: 112, draw: (g, w, h) => { enamel('', '#ff8a1f', '#fffaf0')(g, w, h); for (const [text, px, y] of [['LIFT', 58, -0.13], ['max. 1 slak', 31, 0.27]] as const) { g.font = `${px}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; g.fillText(text, 0, h * y); } } } });

  const foliage = new Mesh(kroon(big), FLORA_SOLID); foliage.castShadow = foliage.receiveShadow = true; p.add(foliage);
  stam(big, ground, [[6.6, V(17.6, 9.35, 14.4), 0.62], [6.4, V(31.4, 9.05, 15.2), 0.56], [11, V(28.4, 12.35, 15.9), 0.34], [12.6, V(21.4, 15.1, 17.4), 0.36]]);

  // Drie eikels: het grote huis, het terras in het oosten en een logeerkamer in de stam
  deck(big, { x: 20.3, y: HIGH, z: 15.2 }, 7, 3.5); deck(big, { x: 26.3, y: HIGH, z: 17.55 }, 5.4, 1.3); deck(big, { x: 30.4, y: EAST, z: 15.9 }, 3.8, 3.3);
  acorn(d, { x: 18.9, y: HIGH, z: 14.1 }, { r: 1.62, h: 2.05, cap: ORANGE, door: 0.62, eyes: [-0.42] });
  acorn(d, { x: 30.6, y: EAST, z: 15.2 }, { r: 1.3, h: 1.75, cap: MAGENTA, door: -0.6, eyes: [0.42], stem: -0.3 });
  acorn(d, { x: 28.5, y: 12.75, z: 15.9 }, { r: 0.86, h: 1.15, cap: YELLOW, eyes: [0.1] });
  rail(small, lit, HIGH, [17.9, 16.8], [19.3, 16.85], [20.6, 16.85]); rail(small, lit, HIGH, [23.9, 18.1], [25.4, 18.15], [26.9, 18.15], [28.6, 18.05]); rail(small, lit, EAST, [29.1, 17.4], [30.6, 17.45], [32.2, 17.4], [32.25, 15.9]);
  // Deur in de stam met een warm raampje
  const trunk = core(HIGH + 1); small.at({ x: trunk.x + 0.1, y: HIGH, z: trunk.z + 1.36 }, () => { const o = (w: number, h: number) => [[-w, 0], [w, 0], [w, h * 0.7], [w * 0.7, h * 0.92], [0, h], [-w * 0.7, h * 0.92], [-w, h * 0.7]] as const; small.slab(o(0.66, 1.78), 0.34, BEAM, {}, 0.05); small.slab(o(0.52, 1.6), 0.4, 0x17a39b, {}, 0.03); }); eye(small, lit, { x: trunk.x + 0.1, y: HIGH + 1.08, z: trunk.z + 1.56 }, 0.22);

  // Eén lijn lampionnen, van de stam naar het terras; de rest van het licht komt van de paaltjes
  lampions(small, lit, V(26.6, 13.1, 17.1), V(32.3, EAST + 2.6, 17.2), { sag: 0.6, n: 5, colors: [YELLOW, YELLOW, ORANGE] }); pole(small, 2.7, { x: 32.3, y: EAST - 0.05, z: 17.3 }, 0.12);
  // Schoren onder de plankieren, zodat je ziet waar ze op rusten
  for (const [x, z, to, y] of [[18, 16.4, 19.2, 8.9], [22.6, 16.4, 22.8, 7.7], [31.6, 17, 30.4, 8.6], [28.2, 17.8, 27.4, 7.9]]) big.tube((t) => V(x + (to - x) * t, HIGH - 0.35 + (y - HIGH + 0.35) * t, z + (14.9 - z) * t), () => 0.14, () => new Color(PILE), 1, 8);
  for (const s of [-1, 1]) pole(big, 2.2, { x: 17.1, y: HIGH - 0.05, z: 16.35 + s * 0.68, rx: s * 0.03 }, 0.12); big.block(0.26, 0.26, 1.9, ORANGE, { x: 17.1, y: HIGH + 1.95, z: 16.35, rx: 0.04 }, 0.07);
  slide(big);
  d.text('lift', rounded(1.86, 0.82, 0.14), { x: 24.55, y: 12.5, z: 17.36, rz: 0.03 }); small.slab(rounded(2, 0.94, 0.17), 0.12, WHITE, { x: 24.55, y: 12.5, z: 17.28, rz: 0.03 }, 0.04); for (const s of [-1, 1]) rope(small, V(24.55 + s * 0.75, 12.9, 17.28), V(24.4 + s * 0.6, 14.2, 17.1), 0, 0.04);

  // Uitkijk boven op de kroon: die zie je op de kaart
  big.tube((t) => V(24.7 + t * 0.15, 21 + t * 4.1, 15.4), (t) => 0.17 - 0.05 * t, () => new Color(PILE), 3, 8); big.turned([[0.5, 23.05], [0.72, 23.1], [0.8, 23.7], [0.86, 23.72], [0.86, 23.82], [0.66, 23.8], [0.62, 23.25], [0, 23.25]], [DARK, WOOD, WOOD, YELLOW, YELLOW, DARK, DARK, DARK], { x: 24.78, z: 15.4 }, 16); big.slab([[0, 0], [1.7, -0.42], [0, -0.84]], 0.07, RED, { x: 24.95, y: 25, z: 15.4 }, 0.03, 0.12);

  // Lift: wiel aan de tak, twee touwen, twee bakken
  const wheel = d.part((j) => {
    j.turned([[0.64, -0.16], [0.86, -0.17], [0.88, -0.1], [0.8, -0.05], [0.8, 0.05], [0.88, 0.1], [0.86, 0.17], [0.64, 0.16], [0.64, -0.16]], [WOOD, WOOD, WOOD, DARK, DARK, WOOD, WOOD, WOOD, DARK], { rx: Math.PI / 2 }, 28);
    for (let i = 0; i < 4; i++) j.block(0.17, 1.36, 0.16, i ? BEAM : ORANGE, { rz: i / 4 * Math.PI }, 0.04); j.slab(disc(0.24, 14), 0.46, ORANGE, {}, 0.05);
  }, { x: WHEEL.x, y: WHEEL.y, z: WHEEL.z });
  const cords = [LEFT, DOWN.x].map((x) => d.part((j) => j.turned([[0.055, -1], [0.055, 0]], [ROPE, ROPE], {}, 7), { x, y: WHEEL.y, z: WHEEL.z }));
  const sling = (j: Joiner, w: number, deep: number) => { for (const x of [-1, 1]) for (const z of [-1, 1]) j.tube((t) => V(x * w * (1 - t), 0.42 + t * 1.42, z * deep * (1 - t)), () => 0.045, () => new Color(ROPE), 1, 5); j.turned([[0.07, 1.78], [0.13, 1.84], [0.07, 1.92]], YELLOW, {}, 10); };
  const cabin = d.part((j) => { j.turned([[0.4, -0.02], [0.52, 0.04], [0.62, 0.48], [0.67, 0.5], [0.67, 0.6], [0.54, 0.58], [0.46, 0.1], [0, 0.1]], [DARK, WOOD, WOOD, ORANGE, ORANGE, DARK, DARK, DARK], {}, 18); j.turned([[0.585, 0.24], [0.62, 0.25], [0.635, 0.34], [0.6, 0.35]], IRON, {}, 18); sling(j, 0.44, 0.44); }), tray = d.part((j) => { j.block(1.5, 0.16, 1.05, WOOD, { y: 0.06 }, 0.05); for (const z of [-0.5, 0.5]) j.block(1.5, 0.16, 0.1, MAGENTA, { y: 0.2, z }, 0.03); for (const x of [-0.72, 0.72]) j.block(0.1, 0.16, 1, MAGENTA, { x, y: 0.2 }, 0.03); sling(j, 0.68, 0.46); });
  // Taart van drie punten; er gaat telkens één hap af
  const cake = [0, 1, 2].map((i) => d.part((j) => { const wedge = (r: number) => [[0, 0], ...Array.from({ length: 6 }, (_, k) => { const a = (i + k / 5) / 3 * TAU; return [Math.cos(a) * r, Math.sin(a) * r] as const; })] as const; j.slab(wedge(0.34), 0.2, 0xf6b26b, { y: 0.1, rx: -Math.PI / 2 }, 0.01); j.slab(wedge(0.35), 0.12, WHITE, { y: 0.26, rx: -Math.PI / 2 }, 0.03); const a = (i + 0.5) / 3 * TAU; j.blob(V(Math.cos(a) * 0.2, 0.36, -Math.sin(a) * 0.2), 0.075, () => new Color(RED), { n: 4, m: 7 }); }, { x: -0.42, y: 0.15, z: 0.1 }, tray));
  const heap = d.part(leaves, { x: 20.5, y: ground(20.5, 25.5) - 0.06, z: 25.5 });
  d.done();

  // --- bewoners ---
  const kids = [kit.life.add('kokko', { at: V(17, HIGH, 16.4), look: 2, busy: true, scale: 0.94 }), kit.life.add('zaadje', { at: V(17, HIGH, 16.4), look: 0, busy: true })];
  const seal = kit.life.add('zeehond', { on: tray, at: [0.22, 0.14, 0], yaw: -0.75, look: 1, busy: true, scale: 0.86, hold: 'geen' });
  const snail = kit.life.add('slak', { at: [24.35, 19.1], yaw: -1.9, look: 1, busy: true }), sweeper = kit.life.add('kokko', { at: V(26.8, HIGH, 17.6), look: 1, hold: 'bezem', act: 'work', yaw: 0.3 }), host = kit.life.add('zaadje', { at: V(31.4, EAST, 16.7), look: 2, yaw: -0.2 });
  const guard = kit.life.add('toekan', { at: V(18.95, HIGH + 2.05 + 1.62 * 1.36, 14.1), look: 0, yaw: 0.2 });

  const climb = track(0, 0, 1.2, 0, 1.5, -0.03, 3.5, 1.03, 3.9, 0.99, 4.2, 1, 5.8, 1, 6.1, 1.02, 7.8, -0.02, 8.2, 0), low = ground(DOWN.x, DOWN.z) + 0.16, span = HIGH - low, pile = V(20.5, ground(20.5, 25.5), 25.5), burp = new Vector3(), seat = new Vector3();
  const walk = new CatmullRomCurve3([[21.3, 26], [22.4, 24], [23.3, 21.6], [23.2, 19.4], [DOWN.x, 18.4]].map(([x, z]) => V(x, 0, z)));
  /** Zijn plek, houding en kijkrichting op tijdstip `t` van zijn ronde. */
  const tour = (t: number, at: Vector3): [act: Act, yaw: number | null] => {
    if (t < 1.2) { at.set(17.05, HIGH + 0.12, 16.35); return ['sit', -Math.PI / 2]; }
    if (t < 3.4) { const f = ((t - 1.2) / 2.2) ** 1.7; RUN.getPointAt(f, at); RUN.getTangentAt(f, burp); at.y -= 0.42; return ['sit', Math.atan2(burp.x, burp.z)]; }
    if (t < 3.8) { const f = part(t, 3.4, 3.8); RUN.getPointAt(1, at).lerp(pile, f); at.y += arch(f) * 0.55 - (1 - f) * 0.42 - f * 0.1; return ['sit', 0.5]; }
    if (t < 5) { at.copy(pile); at.y -= 1.1; return ['sit', 0.2]; }
    if (t < 5.9) { at.copy(pile); at.y += 0.42; at.z += 0.2; return ['cheer', 0.1]; }
    if (t < BOARD) { const f = part(t, 5.9, BOARD); walk.getPointAt(f, at); at.y = ground(at.x, at.z); if (f < 0.1) at.lerp(burp.copy(pile).setY(pile.y + 0.42), 1 - f * 10); return ['idle', null]; }
    const u = t - BOARD; seat.set(DOWN.x, low + climb(u) * span, DOWN.z);
    if (u < 0.6) { const f = part(u, 0, 0.6); at.set(DOWN.x, 0, 18.4).setY(ground(DOWN.x, 18.4)).lerp(seat, f); at.y += arch(f) * 0.5; return [f < 0.5 ? 'idle' : 'sit', Math.PI]; }
    if (u < 4.2) { at.copy(seat); at.y += 0.1; return ['sit', 0]; }
    if (u < 4.8) { const f = part(u, 4.2, 4.8); at.copy(seat).lerp(burp.set(DOWN.x, HIGH, 16.35), f); at.y += arch(f) * 0.5; return [f < 0.6 ? 'sit' : 'idle', Math.PI]; }
    if (u < 8.2) { at.set(DOWN.x + (17.4 - DOWN.x) * part(u, 4.8, 8.2), HIGH, 16.38); return ['idle', -Math.PI / 2]; }
    at.set(17.4 - part(u, 8.2, 9) * 0.35, HIGH + part(u, 8.2, 9) * 0.12, 16.36); return [u < 8.6 ? 'idle' : 'sit', -Math.PI / 2];
  };
  const munch = (n: number) => { cake.forEach((c, i) => c.scale.setScalar(i < n ? 1 : 0)); };
  p.animate((dt, time) => {
    const t = round.tick(dt, time), u = (t - BOARD + TOUR) % LIFT, up = climb(u), cabinY = low + up * span, trayY = low + (1 - up) * span;
    kids.forEach((k, i) => {
      const own = (t + i * LIFT) % TOUR, [act, yaw] = tour(own, k.position); k.act = act; if (yaw !== null) k.yaw = yaw; else { walk.getTangentAt(part(own, 5.9, BOARD), burp); k.yaw = Math.atan2(burp.x, burp.z); }
      const hit = (at: number) => round.hits((at - i * LIFT + TOUR) % TOUR);
      if (hit(3.8)) { kit.puffs.burst(burp.copy(pile).setY(pile.y + 0.5), { count: 9, size: 0.3, speed: 3, up: 1.6, life: 0.7, color: 0xffb53c }); snail.hop(0.05); }
      if (hit(5)) { kit.puffs.burst(burp.copy(pile).setY(pile.y + 0.6), { count: 6, size: 0.24, speed: 2.2, up: 1.6, life: 0.6, color: 0xffd05a }); k.hop(0.45); k.emote(i ? 'lach' : 'ster', 1.3); }
      if (hit(0.35)) k.hop(0.12);
    });
    const own = t % LIFT; heap.scale.set(1 + ring(own - 3.8, 20, 6) * 0.2 + ring(own - 5, 24, 7) * 0.12, 1 - ring(own - 3.8, 20, 6) * 0.42 + ring(own - 5, 24, 7) * 0.25, 1 + ring(own - 3.8, 20, 6) * 0.2);
    cabin.position.set(DOWN.x, cabinY, DOWN.z); tray.position.set(LEFT, trayY + ring(u - 0.75, 18, 5) * 0.06, DOWN.z); cabin.rotation.z = Math.sin(time * 1.7) * 0.025 + ring(u - 3.9, 9, 2.4) * 0.05; tray.rotation.z = Math.sin(time * 1.5 + 2) * 0.02 + ring(u - 0.6, 14, 4) * 0.07;
    cords[0].scale.y = WHEEL.y - tray.position.y - 1.85; cords[1].scale.y = WHEEL.y - cabinY - 1.85; wheel.rotation.z = up * span / 0.8;
    // Drie liften op één taart; daarna staat er weer een nieuwe
    munch(3 - (Math.floor((time + 5) / LIFT) % 3) - (u > 0.6 ? 1 : 0)); if (u > 9.6) munch(3);
    seal.act = u > 0.2 && u < 1 ? 'clap' : 'idle';
    if (round.hits((BOARD + 0.6) % LIFT) || round.hits((BOARD + 0.6) % LIFT + LIFT)) { seal.hop(0.1); seal.emote('hart', 1.2); }
    for (const base of [BOARD % LIFT, BOARD % LIFT + LIFT]) {
      if (round.hits((base + 5.3) % TOUR)) { seal.hop(0.16); seal.emote('druppel', 1.1); kit.puffs.burst(burp.set(LEFT - 0.35, trayY + 1.1, DOWN.z + 0.4), { count: 3, size: 0.26, speed: 0.8, up: 1.4, life: 0.9, drag: 1.2 }); }
      if (round.hits((base + 0.9) % TOUR)) snail.emote('druppel', 1.6);
    }
    snail.watch = guard.watch = kids[Math.floor(t / LIFT + 0.45) % 2].position; host.act = near(host.position, 12) ? 'wave' : 'idle'; sweeper.act = u > 7 ? 'idle' : 'work';
  });
}
