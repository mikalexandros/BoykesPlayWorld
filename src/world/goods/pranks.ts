import { Group, type Object3D } from 'three';
import { bite, blob, brick, corners, CREAM, enamel, eye, flow, GOLD, INK, matte, melt, RED, rod, stroke, TAU, TEAL, Toy, track, WHITE, YELLOW, type Corner, type Field, type V3 } from './toy';

const ORANGE = matte(0xe15647), VIOLET = matte(0x8badca), BERRY = matte(0xd76e5e);

/** Plakkaramel: dikke karamel half uit zijn papiertje, die al een plasje maakt. `klont` is de karamel, `papier` de wikkel met de gedraaide oren. */
export function karamel(): Object3D {
  const block = new Toy(), paper = new Toy(), AMBER = enamel(0xe15647), all = new Group();
  // Druipers: [kant (0 = voor), plek, onderkant, dikte]. Ze komen over de bovenrand, lopen over het papier naar buiten, en de langste maakt het plasje.
  const drips = ([[0, -0.165, -0.04, 0.066], [0, 0, -0.2, 0.07], [0, 0.165, 0, 0.058], [1, 0.05, -0.07, 0.07], [-1, 0, -0.05, 0.068]] as const).map(([side, at, y, r]) => {
    const line = ([[0.17, 0.32], [0.238, 0.24], [0.25, 0.08], [0.32, y]] as const).map(([out, h]): V3 => (side ? [side * out, h, at] : [at, h, out])); return { r, line };
  });
  const pool = [0.17, 0.045, 0.11] as const, whole = melt(0.06, brick([0, 0.1, 0], [0.265, 0.265, 0.265], 0.09), blob([0.01, -0.23, 0.36], pool), ...drips.flatMap(({ line: [, a, b, c], r }) => [rod(a, b, r * 0.84, r * 0.9), rod(b, c, r * 0.9, r)]));
  block.press(whole, () => {
    block.at({ p: [0, 0.1, 0] }, () => block.cut(corners([[-0.265, -0.265, 0.09], [0.265, -0.265, 0.09], [0.265, 0.265, 0.09], [-0.265, 0.265, 0.09]], true, 0.4), 0.53, 0.09, AMBER, AMBER));
    for (const { line, r } of drips) block.sweep(line, (t) => r * (0.82 + 0.18 * t), AMBER, { n: 7, sides: 12, up: [0.1, 0.1, 1] });
    block.at({ p: [0.01, -0.23, 0.36] }, () => block.ball(pool, AMBER, 18, 7));
  });
  const square = (q: number) => 1 / (Math.abs(Math.cos(q)) ** 5 + Math.abs(Math.sin(q)) ** 5) ** 0.2;
  paper.skin(48, 6, (u, v, to) => {
    const [y, r] = track([[-0.21, 0], [-0.21, 0.2], [-0.185, 0.29], [-0.12, 0.305], [0.03, 0.305], [0.035, 0.285], [0, 0.25]], v), q = u * TAU, k = r * square(q);
    to.set(Math.cos(q) * k, y + (v > 0.6 ? (Math.abs((u * 24) % 1 - 0.5) - 0.25) * 0.12 : 0), Math.sin(q) * k);
  }, (u) => (Math.floor(u * 12) % 2 ? CREAM : VIOLET), -1);
  for (const s of [-1, 1]) paper.skin(28, 6, (u, v, to) => {
    const [x, r] = track([[0.28, 0.08], [0.33, 0.055], [0.41, 0.1], [0.53, 0.19], [0.545, 0.17], [0.48, 0.06], [0.45, 0]], v), q = u * TAU, pleat = 1 + 0.14 * Math.cos(q * 7);
    to.set(s * x, -0.09 + Math.cos(q) * r * pleat, Math.sin(q) * r * 0.62 * pleat);
  }, (u) => (Math.floor(u * 14) % 2 ? CREAM : VIOLET), s);
  all.add(block.mesh('klont'), paper.mesh('papier'));
  return all;
}

/**
 * Knijpkrab: blikken opwindspeelgoed. `schaar` is de losse vinger van de grote schaar en draait om z, `poten_l` en `poten_r` zijn de
 * poten per kant (heen en weer om y), `sleutel` draait om zijn eigen y.
 */
export function krab(): Object3D {
  const body = new Toy(), TIN = enamel(0xe55140), DEEP = matte(0xbc4032), all = new Group(), x0 = -0.1;
  body.at({ p: [x0, -0.1, 0], s: [1, 1, 0.82] }, () => {
    body.turn(flow([[0, -0.19], [0.17, -0.165], [0.275, -0.05], [0.285, 0]], 5), CREAM, 24);
    body.turn(corners([[0.27, -0.035], [0.32, -0.035, 0.032], [0.32, 0.035, 0.032], [0.27, 0.035]], false, 0.8), DEEP, 24);
    body.turn(flow([[0.295, 0.03], [0.275, 0.13], [0.17, 0.225], [0, 0.255]], 6), TIN, 24);
  });
  const dome: Field = blob([x0, -0.1, 0], [0.297, 0.257, 0.243]);
  for (const s of [-1, 1]) eye(body, dome, x0 + s * 0.095, -0.005, 0.047);
  stroke(body, dome, [[x0 - 0.155, 0.088], [x0 - 0.1, 0.092], [x0 - 0.045, 0.08]], 0.02); stroke(body, dome, [[x0 + 0.045, 0.07], [x0 + 0.1, 0.1], [x0 + 0.15, 0.108]], 0.02);
  stroke(body, blob([x0, -0.1, 0], [0.285, 0.19, 0.234]), [[x0 - 0.08, -0.175], [x0 + 0.01, -0.195], [x0 + 0.1, -0.16]], 0.013, 5);
  // Armen, kleine schaar links en de reuzenschaar rechts
  body.sweep([[x0 + 0.22, -0.08, 0.06], [0.28, -0.1, 0.1], [0.36, 0.0, 0.12], [0.37, 0.12, 0.12]], 0.06, DEEP, { n: 5, sides: 9, caps: 1 }); body.sweep([[x0 - 0.22, -0.08, 0.08], [-0.42, -0.06, 0.14], [-0.44, 0.02, 0.15]], 0.045, DEEP, { n: 4, sides: 8, caps: 1 });
  body.at({ p: [-0.44, 0.08, 0.15] }, () => { body.ball([0.075, 0.07, 0.06], TIN, 11, 6); for (const s of [-1, 1]) body.sweep([[s * 0.035, 0.03, 0], [s * 0.06, 0.1, 0], [s * 0.02, 0.15, 0]], (t) => 0.04 - 0.024 * t, TIN, { n: 3, sides: 7, caps: 2 }); });
  const big = (t: number) => 0.135 - 0.1 * t ** 1.6;
  body.sweep([[0.4, 0.17, 0.12], [0.51, 0.27, 0.12], [0.55, 0.42, 0.12], [0.44, 0.58, 0.12]], big, (_, v) => (v > 0.74 ? CREAM : TIN), { n: 9, sides: 13, flat: 0.8 });
  body.at({ p: [0.415, 0.2, 0.215] }, () => body.stud([0.036, 0.036, 0.02], GOLD));
  const claw = new Toy(); claw.sweep([[0, -0.02, 0], [-0.085, 0.1, 0], [-0.075, 0.24, 0], [0.04, 0.33, 0]], (t) => 0.085 - 0.055 * t ** 1.6, (_, v) => (v > 0.74 ? CREAM : TIN), { n: 8, sides: 11, flat: 0.8 });
  const pincer = claw.mesh('schaar'); pincer.position.set(0.34, 0.22, 0.12); all.add(body.mesh(), pincer);
  for (const s of [-1, 1]) {
    const legs = new Toy(); for (const z of [0.13, 0, -0.13]) legs.sweep([[0, 0, z * 0.6], [s * 0.1, 0.02, z], [s * 0.15, -0.13, z * 1.3]], (t) => 0.047 - 0.018 * t, DEEP, { n: 3, sides: 7, caps: 2 });
    const m = legs.mesh(s < 0 ? 'poten_l' : 'poten_r'); m.position.set(x0 + s * 0.22, -0.16, 0); all.add(m);
  }
  const key = new Toy(); key.turn(corners([[0, -0.1], [0.026, -0.1], [0.026, 0.1], [0, 0.1]]), GOLD, 10); key.turn(corners([[0, -0.02], [0.05, -0.02, 0.015], [0.05, 0.02, 0.015], [0, 0.02]]), GOLD, 14);
  for (const s of [-1, 1]) key.sweep([[0, 0.09, 0], [s * 0.07, 0.07, 0], [s * 0.14, 0.12, 0], [s * 0.12, 0.2, 0], [s * 0.04, 0.17, 0]], 0.03, GOLD, { n: 13, sides: 7, loop: true });
  const wind = key.mesh('sleutel'); wind.position.set(x0, 0.2, -0.1); wind.rotation.x = -0.35; all.add(wind);
  return all;
}

/** Donderwolk: chagrijnig wolkje. `bliksem` hangt met zijn bovenkant in de wolk, `label` is het kofferlabel aan zijn touwtje en slingert om z. */
export function wolk(): Object3D {
  const t = new Toy(), bolt = new Toy(), tag = new Toy(), STORM = matte(0x86aac8), all = new Group();
  const lumps: readonly (readonly [number, number, number, number])[] = [[0, 0.1, 0, 0.26], [-0.25, 0.02, 0.02, 0.185], [0.26, 0.03, 0.01, 0.19], [-0.12, 0.24, -0.03, 0.185], [0.12, 0.22, -0.04, 0.17], [0, 0.02, 0.09, 0.2], [-0.41, -0.03, 0, 0.11], [0.42, -0.02, 0, 0.115]];
  const cloud = bite(0.1, melt(0.035, ...lumps.map(([x, y, z, r]) => blob([x, y, z], r))), (_, y) => y + 0.13);
  t.press(cloud, () => { for (const [x, y, z, r] of lumps) t.at({ p: [x, y, z] }, () => t.ball(r, STORM, 16, 9)); }, 0.075);
  for (const s of [-1, 1]) { eye(t, cloud, s * 0.1, 0.07, 0.043); stroke(t, cloud, [[s * 0.045, 0.135], [s * 0.115, 0.16], [s * 0.18, 0.2]], 0.025); }
  stroke(t, cloud, [[-0.06, -0.06], [0, -0.032], [0.06, -0.06]], 0.015, 5);
  bolt.cut(corners([[-0.07, 0.06], [-0.155, -0.19, 0.05], [-0.03, -0.19, 0.02], [-0.115, -0.49, 0.05], [0.175, -0.115, 0.05], [0.055, -0.115, 0.02], [0.13, 0.06]], true), 0.16, 0.045, YELLOW, YELLOW);
  tag.sweep([[0, 0, 0], [0.01, -0.07, 0.03], [0, -0.13, 0.04]], 0.013, matte(0xaf906b), { n: 3, sides: 6, caps: 1 });
  tag.cut(corners([[-0.075, -0.36, 0.03], [0.075, -0.36, 0.03], [0.075, -0.17, 0.02], [0.03, -0.12, 0.02], [-0.03, -0.12, 0.02], [-0.075, -0.17, 0.02]], true), 0.05, 0.016, CREAM, CREAM);
  tag.at({ p: [0, -0.165, 0.022] }, () => tag.stud([0.024, 0.024, 0.014], GOLD)); tag.at({ p: [0, -0.27, 0.02] }, () => tag.cut(corners([[-0.045, -0.02, 0.018], [0.045, -0.02, 0.018], [0.045, 0.02, 0.018], [-0.045, 0.02, 0.018]], true), 0.03, 0.008, RED));
  const flash = bolt.mesh('bliksem'), label = tag.mesh('label'); flash.position.set(-0.02, -0.12, 0.02); label.position.set(0.32, -0.08, 0.05); label.rotation.z = 0.18;
  all.add(t.mesh(), flash, label);
  return all;
}

/** Brutale meeuw: boefje met masker. `vleugel_l` en `vleugel_r` klapperen om z vanaf de schouder, `buit` is het knapzakje. */
export function meeuw(): Object3D {
  const t = new Toy(), GREY = matte(0xa3c1da), TIP = matte(0x325571), MASK = matte(0x2a3e5e), SACK = matte(0xcba475), all = new Group();
  const bird = melt(0.12, blob([0, -0.13, 0], [0.275, 0.25, 0.25]), blob([0, 0.2, 0.02], [0.205, 0.2, 0.2]));
  t.press(bird, () => t.at({ p: [0, 0.01, 0] }, () => t.ball([0.26, 0.4, 0.24], WHITE, 24, 15)), 9);
  // Het masker is een kussentje om de kop dat aan de randen in de veren wegduikt.
  const mask: Field = (x, y, z) => bird(x, y, z) - 0.022 + 0.03 * Math.min(1, Math.abs((y - 0.225) / 0.078)) ** 6;
  t.press(mask, () => t.at({ p: [0, 0.225, 0.02] }, () => t.turn([-0.078, -0.066, -0.04, 0.04, 0.066, 0.078].map((y) => ({ x: 0.2, y, nx: 1, ny: 0 })), MASK, 26)), 9);
  for (const s of [-1, 1]) t.on(mask, s * 0.083, 0.228, () => { t.stud([0.054, 0.062, 0.02], WHITE, 16); t.at({ p: [0.004, -0.006, 0.014] }, () => t.stud([0.027, 0.036, 0.014], INK)); });
  stroke(t, bird, [[-0.135, 0.33], [-0.09, 0.335], [-0.045, 0.318]], 0.019); stroke(t, bird, [[0.045, 0.325], [0.09, 0.352], [0.13, 0.36]], 0.019);
  t.sweep([[0, 0.155, 0.16], [0, 0.15, 0.31], [0, 0.06, 0.4]], (u) => 0.082 - 0.055 * u * u, ORANGE, { n: 7, sides: 12 });
  t.sweep([[0, 0.1, 0.16], [0, 0.065, 0.28]], (u) => 0.05 - 0.02 * u, matte(0xc9893b), { n: 2, sides: 9, caps: 2 });
  for (const s of [-1, 1]) t.at({ p: [s * 0.11, -0.37, 0.06] }, () => t.ball([0.075, 0.035, 0.11], ORANGE, 13, 5));
  t.sweep([[0, -0.2, -0.18], [0, -0.17, -0.34]], 0.09, GREY, { n: 2, sides: 10, flat: 0.4, up: [0, 1, 0] });
  all.add(t.mesh());
  for (const s of [-1, 1]) {
    const w = new Toy(); w.sweep([[0, 0, 0], [s * 0.14, 0.03, 0.01], [s * 0.27, -0.03, 0.03], [s * 0.38, -0.17, 0.05]], (u) => 0.08 + 0.05 * Math.sin(u * 2.9) - 0.045 * u, (_, v) => (v > 0.68 ? TIP : GREY), { n: 8, sides: 11, flat: 0.42 });
    const m = w.mesh(s < 0 ? 'vleugel_l' : 'vleugel_r'); m.position.set(s * 0.21, 0.02, 0); m.rotation.z = s < 0 ? -0.75 : -0.35; all.add(m);
  }
  const loot = new Toy(); loot.turn(flow([[0, -0.3], [0.12, -0.28], [0.155, -0.17], [0.09, -0.06], [0.04, -0.03]], 8), SACK, 17); loot.turn(flow([[0.045, -0.02], [0.088, 0.05], [0.06, 0.078], [0, 0.066]], 5), SACK, 15);
  loot.at({ p: [0, -0.03, 0] }, () => loot.turn(corners([[0.03, -0.024], [0.062, -0.024, 0.022], [0.062, 0.024, 0.022], [0.03, 0.024]]), RED, 14));
  loot.at({ p: [0, -0.18, 0.142] }, () => loot.cut(corners([[0, -0.058, 0.01], [0.062, 0.012, 0.01], [0.034, 0.05, 0.01], [-0.034, 0.05, 0.01], [-0.062, 0.012, 0.01]], true), 0.03, 0.01, BERRY));
  const sack = loot.mesh('buit'); sack.position.set(0.36, -0.08, 0.22); sack.rotation.z = 0.12; all.add(sack);
  return all;
}

/** Wisselwind: molentje van twee pijlen die elkaar achternazitten. `wiel` draait om z. */
export function wissel(): Object3D {
  const stick = new Toy(), wheel = new Toy(), all = new Group();
  // Pijl langs een cirkel: [hoek, straal], eerst langs de buitenkant, dan de kop, dan terug langs de binnenkant.
  const on = (q: number, r: number): readonly [number, number] => [Math.cos(q) * r, Math.sin(q) * r], arc = (r: number) => Array.from({ length: 11 }, (_, i): Corner => on(i * 0.17 + 0.05, r)), END = 1.78;
  const blade = corners([[...on(-0.08, 0.44), 0.05], ...arc(0.44), [...on(END, 0.56), 0.045], [...on(2.66, 0.34), 0.05], [...on(END, 0.12), 0.045], ...arc(0.23).reverse(), [...on(-0.13, 0.235), 0.05]], true);
  for (const [turn, paint] of [[0, ORANGE], [Math.PI, TEAL]] as const) wheel.at({ r: [0, 0, turn] }, () => wheel.at({ r: [0, 0, 0.8] }, () => wheel.at({ r: [0.16, 0, 0] }, () => wheel.at({ r: [0, 0, -0.8] }, () => wheel.cut(blade, 0.12, 0.042, paint, paint)))));
  wheel.at({ r: [0, 0, 0.8] }, () => wheel.sweep([[-0.28, 0, 0], [0.28, 0, 0]], 0.042, WHITE, { n: 2, sides: 10 }));
  wheel.at({ p: [0, 0, 0.02] }, () => wheel.ball([0.095, 0.095, 0.09], GOLD, 18, 10));
  stick.skin(16, 10, (u, v, to) => { const [y, r] = track([[-0.8, 0], [-0.79, 0.036], [-0.76, 0.05], [-0.63, 0.05], [-0.5, 0.05], [-0.37, 0.05], [-0.25, 0.05], [-0.13, 0.05], [-0.03, 0.05], [0, 0.036], [0.01, 0]], v), q = (u + v * 1.6) * TAU; to.set(Math.cos(q) * r, y, Math.sin(q) * r); }, (u) => (Math.floor(u * 4) % 2 ? RED : WHITE), -1);
  const spin = wheel.mesh('wiel'); spin.position.set(0, 0, 0.13); all.add(stick.mesh(), spin);
  return all;
}
