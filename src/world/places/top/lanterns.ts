import { Color, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { crate, CREAM, deck, IRON, ORANGE, PLANK, pole, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner, type Fit } from '../../stationKit';
import { bench, Cycle, nook, raise, sign, track, wobble } from './bench';

/** De vier gewone lampionnen: plek langs de balk en kleur. Daarnaast hangt de grote. */
const ROW = [[-1.5, YELLOW], [-0.86, RED], [-0.22, WHITE], [0.42, ORANGE]] as const, BIG = 1.3, BEAM = 3.3, NIGHT = 0x427baa, LIT = 0xf0c878, OFF = 0xa0834f;
/** Eén ronde: vier keer raak, de grote weigert, met een aanloop valt alles uit, en pas als de mol het opgeeft springt alles aan. */
const ROUND = 14, FIRST = 1.3, NEXT = 1.05, DUD = 5.6, OUT = 7.3, GIVES_UP = 8.4, DAWN = 10.6, HOME = 12.4;
const knock = (i: number) => FIRST + i * NEXT;
const STEPS = [[0, ROW[0][0] - 0.5], ...ROW.flatMap(([x], i) => [[knock(i) - 0.4, x], [knock(i) + 0.15, x]] as const), [DUD - 0.4, BIG], [DUD + 0.2, BIG], [DUD + 0.75, -0.25], [OUT - 0.65, -0.4], [OUT - 0.2, BIG - 0.1], [OUT + 0.35, BIG - 0.1], [GIVES_UP + 0.1, -0.1], [HOME, -0.1], [ROUND, ROW[0][0] - 0.5]] as const;

/** Lampion aan een kort touwtje; de oorsprong is waar hij hangt. */
function paper() {
  const j = new Joiner(); j.block(0.05, 0.42, 0.05, IRON, { y: -0.21 }, 0.015); for (const y of [-0.43, -1.02]) j.turned([[0.13, -0.05], [0.17, -0.03], [0.17, 0.04], [0, 0.05]], IRON, { y }, 12);
  j.turned([[0.15, -1.02], [0.27, -0.94], [0.32, -0.84], [0.3, -0.79], [0.35, -0.72], [0.31, -0.66], [0.32, -0.6], [0.26, -0.51], [0.15, -0.44]], [CREAM, 0xfcf9f5, CREAM], {}, 18);
  return j.build();
}
/** De grote lampion: de beker zelf, van papier, en hij kijkt verbaasd. */
function face() {
  const j = new Joiner(), skin = 0x58403c, dark = new Color(0xd9a84a), light = new Color(0xfff3d2);
  j.block(0.08, 0.2, 0.08, IRON, { y: -0.08 }, 0.02);
  j.turned([[0, -0.2], [0.62, -0.18], [0.7, -0.24], [0.68, -0.33], [0.62, -0.38], [0.6, -0.6], [0.5, -0.86], [0.28, -1.04], [0.13, -1.12], [0.14, -1.24], [0.34, -1.3], [0.36, -1.38], [0, -1.4]].reverse() as [number, number][], [0xd9a84a, 0xd9a84a, 0xe9c06a, 0xe9c06a, 0xf2d692, 0xfbe9bd, 0xfff3d2, 0xfff3d2, 0xfff3d2, 0xf2d692, 0xf2d692, 0xfff3d2, 0xfff3d2], {}, 26);
  for (const s of [-1, 1]) j.tube((t) => { const a = 1.6 - t * 3.3; return V(s * (0.62 - t * 0.12 + Math.cos(a) * 0.34), -0.6 + Math.sin(a) * 0.26, 0); }, () => 0.085, (t) => light.clone().lerp(dark, t), 16, 9);
  for (const [x, y, r] of [[-0.21, -0.55, 0.095], [0.21, -0.55, 0.095], [0, -0.8, 0.12]]) j.slab(disc(r, 16), 0.08, skin, { x, y, z: y < -0.7 ? 0.52 : 0.565, ry: x * 1.5, rx: y < -0.7 ? 0.36 : 0.06 }, 0.03);
  return j.build();
}

/** Mollige ster, plat in het xy-vlak: vijf vliegers rond één punt. */
function star(j: Joiner, f: Fit, r: number) {
  const tip = (a: number, k: number) => [Math.sin(a) * r * k, Math.cos(a) * r * k] as const;
  j.at(f, () => { for (let i = 0; i < 5; i++) j.at({ rz: i * Math.PI * 0.4 }, () => j.slab([tip(0.628, 0.55), tip(0.1, 0.96), tip(-0.1, 0.96), tip(-0.628, 0.55), [0, 0]], 0.09, YELLOW, {}, 0.02)); });
}

/** De lampionnenkraam: een mol loopt over de toonbank en kopt elke lampion aan. De grootste laat zich niet kennen. */
export function buildLanterns(kit: Kit) {
  const o = V(-28.7, 6.45, -45.2), p = kit.place(o.x, o.z, 4.5, { y: 8 }), set = nook(p), b = bench(), { j, gold } = b;
  deck(j, { y: 0.3, z: -0.1 }, 3.9, 1.9, 1.3); j.block(3.7, 0.14, 0.62, shade(WOOD, 1.1), { y: 0.86, z: 0.6 }, 0.05); j.block(3.6, 0.86, 0.12, RED, { y: 0.4, z: 0.74 }, 0.04);
  for (const s of [-1, 1]) for (const z of [0.55, -0.85]) { pole(j, BEAM + (z > 0 ? 0.3 : 0.75), { x: s * 1.92, z }, 0.13, WHITE); if (z > 0) gold.blob(V(s * 1.92, BEAM + 0.42, z), 0.2, () => new Color(0xf7efe0), { n: 7, m: 12 }); }
  j.block(4, 0.2, 0.2, shade(RED, 0.92), { y: BEAM, z: 0.55 }, 0.05);
  // Een dak als een nachthemel, en hetzelfde doek achterlangs: daartegen spreken de lampionnen ook overdag
  j.at({ y: BEAM + 0.52, z: -0.32, rx: 0.42 }, () => {
    j.block(4.3, 0.12, 1.8, NIGHT, {}, 0.05, 0.94); for (const [w, d, x, z] of [[4.46, 0.17, 0, 0.92], [4.46, 0.17, 0, -0.92], [0.17, 1.9, -2.15, 0], [0.17, 1.9, 2.15, 0]]) j.block(w, 0.18, d, CREAM, { x, z }, 0.05);
    for (const [x, z, r, a] of [[-1.3, 0.12, 0.44, 0.25], [0.12, -0.26, 0.3, -0.3], [1.32, 0.14, 0.38, 0.5]]) star(j, { x, y: 0.09, z, rx: -Math.PI / 2, rz: a }, r);
  });
  for (let i = 0; i < 9; i++) j.block(0.44, BEAM - 0.75, 0.12, shade(NIGHT, i % 2 ? 0.8 : 0.9), { x: (i - 4) * 0.425, y: BEAM / 2, z: -0.8 + (i % 2) * 0.05 }, 0.05);
  crate(j, { x: -1.35, y: -0.12, z: 1.62, ry: 0.2 }, { w: 0.95, h: 0.62, d: 0.72, hex: PLANK }); raise(set, b, o); sign(set, 'LAMPIONNEN', 2.7, 0.46, { y: 0.53, z: 0.81 }, '#e65545', o);

  const small = new InstancedMesh(paper(), MAT.glow, ROW.length), big = new InstancedMesh(face(), MAT.glow, 1); for (const mesh of [small, big]) { mesh.position.copy(o); mesh.castShadow = true; set.add(mesh); }
  const { life, puffs } = kit, floor = 0.93, mol = life.add('mol', { at: V(ROW[0][0], floor, 0.62).add(o), hat: 'helm', look: 1, scale: 0.92, busy: true }), kid = life.add('kokko', { at: V(1.75, 0.2, 1.75).add(o), yaw: -0.5, look: 2, scale: 0.85 }), seed = life.add('zaadje', { at: V(-1.35, 0.5, 1.62).add(o), yaw: 0.45, act: 'sit', look: 2, scale: 0.95 });
  const clock = new Cycle(ROUND, 3), m = new Matrix4(), q = new Quaternion(), axis = V(0, 0, 1), one = V(1, 1, 1), at = V(0, 0, 0), tint = new Color(), dim = new Color(0x798996), eye = new Vector3();
  /** Hoe hard een lampion brandt: 0 = uit, 1 = aan, en even feller op het moment dat hij aanspringt. */
  const glow = (t: number, on: number, off: number) => t < on || t >= off ? 0 : 1 + 0.9 * Math.exp(-(t - on) * 6);
  const paint = (mesh: InstancedMesh, i: number, x: number, hex: number, power: number, tilt: number) => { mesh.setMatrixAt(i, m.compose(at.set(x, BEAM - 0.08, 0.6), q.setFromAxisAngle(axis, tilt), one)); mesh.setColorAt(i, power ? tint.setHex(hex).multiplyScalar(0.8 + 0.8 * power) : mesh === big ? tint.setHex(OFF) : tint.setHex(hex).lerp(dim, 0.5).multiplyScalar(0.62)); };
  p.animate((_, time) => {
    const t = clock.tick(time), calm = reducedMotion(), x = track(t, STEPS), done = (i: number) => HOME + 0.25 + (4 - i) * 0.3;
    ROW.forEach(([px, hex], i) => { const hit = knock(i), first = t < OUT ? glow(t, hit, OUT) : glow(t, DAWN + i * 0.05, done(i)); paint(small, i, px, hex, first, calm ? 0 : wobble(t - hit) * 0.5 + wobble(t - OUT, 9) * 0.12); });
    const blink = t > 9.5 && t < 9.62 || t > 10 && t < 10.16 ? 1 : 0; paint(big, 0, BIG, LIT, blink * 0.5 || glow(t, DAWN, done(4)), calm ? 0 : wobble(t - DUD) * 0.12 + wobble(t - OUT, 9) * 0.3 + wobble(t - DAWN, 13) * 0.1);
    for (const mesh of [small, big]) { mesh.instanceMatrix.needsUpdate = true; mesh.instanceColor!.needsUpdate = true; }

    mol.position.x = o.x + x; mol.yaw = t > DUD + 0.6 && t < OUT ? 0.9 : t < GIVES_UP ? 0.15 : t < HOME ? -0.1 : -0.3; mol.watch = t > DUD + 0.2 && t < OUT ? eye.set(BIG, BEAM - 0.4, 1).add(o) : null; mol.act = t > GIVES_UP && t < DAWN ? 'sit' : t >= DAWN && t < HOME ? 'cheer' : 'idle';
    for (let i = 0; i < 4; i++) if (clock.at(knock(i) - 0.24)) mol.hop(0.3);
    if (clock.at(DUD - 0.24)) mol.hop(0.24); if (clock.at(DUD + 0.55)) mol.emote('vraag', 0.75); if (clock.at(OUT - 0.29)) mol.hop(0.46); if (clock.at(OUT + 0.12)) mol.emote('uitroep', 0.8); if (clock.at(GIVES_UP + 0.15)) mol.emote('druppel', 1.7);
    if (clock.at(DAWN)) { mol.hop(0.5); mol.emote('ster', 1.5); puffs.burst(at.set(BIG, BEAM - 1.2, 0.9).add(o), { count: 6, size: 0.17, speed: 2.4, up: 1.6, ring: 0.5, life: 0.5, color: 0xecd7b1 }); }
    if (clock.at(DAWN + 0.35)) { seed.emote('lach', 1.4); kid.emote('hart', 1.4); } kid.act = t > DAWN + 0.2 && t < HOME ? 'clap' : 'idle';
    for (const w of [kid, seed]) w.watch = t > 0.8 && t < HOME ? mol.position : null;
  });
}
