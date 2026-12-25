import { Bone, Color, Mesh } from 'three';
import { clamp, lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import type { Resident, Species } from '../../life';
import { clay, MAT } from '../../materials';
import { BLUE, board, boat, deck, enamel, IRON, post, RED, shade, TEAL, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { Print, rounded, spot, type Fit, type Joiner, type Label } from '../../joiner';
import { assemble, frame, Works } from '../../motion/works';
import type { Foam } from './schuim';

const AT = [-7.5, 23.4] as const, N = 8, R = 5.7, HUB = V(0, 8.35, 0), GROUND = 0.42, STEP = TAU / N;
/** Diepte van het rad: voorste en achterste velg. */
const RIM = 1.42, FLOOR = -1.72;
const SIGN = { x: 0, y: 0, w: 512, h: 160, draw: enamel('Rondje?', '#e55140') } satisfies Label;

/** Parasol met acht banen en een dikke rand; de punt zit op `f`. */
export function parasol(w: Joiner, f: Fit, r: number, h: number, hex: number) {
  const ink = [new Color(hex), new Color(WHITE)], low = [new Color(shade(hex, 0.62)), new Color(shade(WHITE, 0.72))];
  w.at(f, () => {
    for (let i = 0; i < 8; i++) {
      const at = (u: number, t: number, drop = 0) => { const a = (i + u) / 8 * TAU, k = r * Math.sin(t * 1.35) / Math.sin(1.35) * (1 - 0.07 * Math.sin(u * Math.PI) * t); return V(Math.cos(a) * k, h * (Math.cos(t * 1.35) - 1) / (1 - Math.cos(1.35)) - drop, Math.sin(a) * k); };
      for (const s of [1, -1]) {
        const ids: number[][] = [];
        for (let y = 0; y <= 5; y++) ids.push([0, 0.5, 1].map((u) => { const p = at(u, y / 5, s > 0 ? 0 : 0.09), n = V(p.x * h * 1.7, r * 0.9, p.z * h * 1.7).normalize().multiplyScalar(s); return w.vertex(p, n, (s > 0 ? ink : low)[i % 2]); }));
        for (let y = 0; y < 5; y++) for (let x = 0; x < 2; x++) { const [a, b, c, d] = [ids[y][x], ids[y][x + 1], ids[y + 1][x], ids[y + 1][x + 1]]; if (s > 0) { w.triangle(a, b, c); w.triangle(b, d, c); } else { w.triangle(a, c, b); w.triangle(b, c, d); } }
      }
      const edge = [0, 0.5, 1].flatMap((u) => { const a = (i + u) / 8 * TAU, n = V(Math.cos(a), 0.1, Math.sin(a)); return [w.vertex(at(u, 1), n, ink[i % 2]), w.vertex(at(u, 1, 0.09), n, ink[i % 2])]; });
      for (const k of [0, 2]) { w.triangle(edge[k], edge[k + 2], edge[k + 1]); w.triangle(edge[k + 1], edge[k + 2], edge[k + 3]); }
    }
    w.turned([[0.1, -0.06], [0.16, 0], [0.16, 0.1], [0.08, 0.18], [0, 0.2]], YELLOW, {}, 12);
  });
}
/** Een kuipje onder een parasol; y = 0 is het scharnier waaraan hij hangt. */
function gondola(w: Works, bone: Bone, hex: number) {
  w.on(bone); parasol(w, { y: 0.34 }, 1.3, 0.62, hex);
  w.turned([[0.09, FLOOR], [0.09, 0.3]], WHITE, {}, 10);
  w.turned([[0, FLOOR - 0.14], [0.62, FLOOR - 0.12], [0.84, FLOOR + 0.06], [0.98, FLOOR + 0.62]], [shade(hex, 0.8), shade(hex, 0.86), hex, hex], {}, 22);
  w.turned([[0.96, FLOOR + 0.58], [1.06, FLOOR + 0.62], [1.06, FLOOR + 0.74], [0.96, FLOOR + 0.78], [0.86, FLOOR + 0.72]], WHITE, {}, 22);
  w.turned([[0.88, FLOOR + 0.74], [0.78, FLOOR + 0.1], [0, FLOOR + 0.08]], [shade(hex, 0.66), shade(hex, 0.6), shade(hex, 0.7)], {}, 18);
}

/** Alles wat stilstaat: zandbank, schragen, vlonder, hendel en bord. */
function shore(w: Works, lit: Works, root: Bone) {
  const bank = (a: number, b: number) => Array.from({ length: 36 }, (_, i) => { const q = i / 36 * TAU, k = 1 + 0.05 * Math.sin(q * 3 + 1) + 0.03 * Math.sin(q * 5); return [Math.cos(q) * a * k, Math.sin(q) * b * k] as const; });
  w.on(root); lit.on(root);
  w.slab(bank(5.7, 3.5), 1.4, 0xdcbf9c, { y: -0.56, rx: -Math.PI / 2 }, 0.22); w.slab(bank(5.3, 3.1), 0.7, 0xf3ebdc, { y: GROUND - 0.35, rx: -Math.PI / 2 }, 0.2);
  // Eén stevige schraag achter het rad: zo blijft de voorkant vrij voor de bakjes
  const back = -2.3, lean = Math.atan2(3.2, HUB.y), long = Math.hypot(3.2, HUB.y);
  for (const s of [-1, 1]) { w.block(0.52, long, 0.5, BLUE, { x: s * 1.62, y: HUB.y / 2 + 0.2, z: back, rz: s * lean }, 0.1); w.block(1.1, 0.44, 1.1, IRON, { x: s * 3.24, y: GROUND + 0.18, z: back }, 0.1); w.block(0.3, 3.3, 0.3, BLUE, { x: s * 2.6, y: GROUND + 1.5, z: back - 0.62, rx: 0.36, rz: s * 0.16 }, 0.06); }
  w.block(4.3, 0.36, 0.34, BLUE, { y: 3.3, z: back }, 0.08);
  w.turned([[0.5, -0.3], [0.62, -0.2], [0.62, 0.4], [0.34, 0.5], [0.34, 3.9]], [IRON, IRON, IRON, WHITE], { y: HUB.y, z: back, rx: Math.PI / 2 }, 18);
  deck(w, { y: GROUND + 0.2, z: 2.05 }, 4.2, 1.7);
  // Hendel in een blauw kastje, voor de krab
  w.block(0.6, 0.62, 0.5, BLUE, { x: -1.7, y: GROUND + 0.5, z: 2.5 }, 0.07); w.block(0.7, 0.1, 0.6, WHITE, { x: -1.7, y: GROUND + 0.84, z: 2.5 }, 0.03);
  post(w, 2.3, { x: 3.1, y: GROUND, z: 2.3 }, 0.1); post(w, 2.3, { x: 5.1 - 0.3, y: GROUND, z: 1.9 }, 0.1); board(w, { x: 3.95, y: GROUND + 1.72, z: 2.1, ry: 0.23 }, 2, 0.7, RED);
  for (const [x, z] of [[-2.7, 2.3], [2.2, 2.7]]) { post(w, 1.5, { x, y: GROUND, z }, 0.09); lit.blob(V(x, GROUND + 1.72, z), 0.22, () => new Color(0xf2eadb), { n: 7, m: 12 }); w.turned([[0.16, 0], [0.14, 0.05], [0, 0.14]], IRON, { x, y: GROUND + 1.9, z }, 10); }
  boat(w, { x: -5.3, y: 0.12, z: 1.5, ry: 0.7, rz: 0.06 }, { hex: TEAL, l: 3, w: 1.35 });
}

/** Het draaiende deel: twee velgen, spaken alleen achterop, een zon als naaf. */
function ring(w: Works, lit: Works, wheel: Bone) {
  w.on(wheel); lit.on(wheel);
  for (const z of [RIM, -RIM]) w.turned([[R - 0.2, -0.07], [R - 0.13, -0.14], [R + 0.13, -0.14], [R + 0.2, -0.07], [R + 0.2, 0.07], [R + 0.13, 0.14], [R - 0.13, 0.14], [R - 0.2, 0.07], [R - 0.2, -0.07]], z > 0 ? RED : shade(RED, 0.86), { z, rx: Math.PI / 2 }, 48);
  for (let i = 0; i < N; i++) {
    const a = i * STEP, x = Math.sin(a), y = -Math.cos(a);
    w.block(0.34, R - 0.5, 0.24, WHITE, { x: x * R / 2, y: y * R / 2, z: -RIM, rz: a }, 0.07); w.turned([[0.13, -RIM - 0.2], [0.13, RIM + 0.24]], IRON, { x: x * R, y: y * R, rx: Math.PI / 2 }, 10);
    w.turned([[0.26, 0], [0.26, 0.08], [0.16, 0.14], [0, 0.15]], WHITE, { x: x * R, y: y * R, z: RIM + 0.14, rx: Math.PI / 2 }, 14);
    for (const k of [1, 2, 3]) { const b = a + k * STEP / 4; lit.blob(V(Math.sin(b) * R, -Math.cos(b) * R, RIM + 0.18), 0.13, () => LIGHTS[k % 2], { n: 6, m: 9 }); }
    w.slab([[0.36, 0.74], [0, 1.42], [-0.36, 0.74]], 0.16, YELLOW, { z: RIM - 0.1, rz: a + STEP / 2 }, 0.05);
  }
  w.turned([[0.9, -0.12], [0.98, -0.04], [0.98, 0.08], [0.86, 0.18], [0.4, 0.26], [0, 0.28]], [YELLOW, YELLOW, YELLOW, YELLOW, 0xf7efe0], { z: RIM - 0.06, rx: Math.PI / 2 }, 26); w.turned([[0.4, 0.2], [0.36, 0.32], [0, 0.36]], RED, { z: RIM - 0.06, rx: Math.PI / 2 }, 18);
}
const LIGHTS = [new Color(0xfbf8f3), new Color(0xf7efe0)];

/** Wie er in welk bakje zit, en wie boven juicht. De pinguïn heeft spijt, de zeehond is zwaar, en de toekan durft niet te vliegen. */
const RIDERS: readonly (readonly [box: number, who: Species, look: number, joy: 'cheer' | 'wave' | 'idle', lean: number])[] = [[0, 'kokko', 0, 'cheer', 0], [1, 'pinguin', 2, 'idle', 0], [3, 'zeehond', 2, 'wave', 0.13], [4, 'zaadje', 1, 'cheer', 0], [6, 'toekan', 1, 'idle', 0], [7, 'schaap', 3, 'cheer', 0]];

/**
 * Het parasolrad: draait een paar bakjes door, remt af, laat alles uitzwaaien en wacht even bij de vlonder. De slak staat elke keer
 * nét niet op tijd bij de instap.
 */
export function buildWheel(kit: Kit, foam: Foam) {
  const place = kit.place(...AT, 9, { y: 7, far: 260 }), bones: Bone[] = [], root = new Bone(), wheel = new Bone(), boxes = Array.from({ length: N }, () => new Bone()), w = new Works(bones), lit = new Works(bones), p = new Print(512, [SIGN]);
  root.position.set(AT[0], 0, AT[1]); wheel.position.copy(HUB); root.add(wheel, ...boxes);
  shore(w, lit, root); ring(w, lit, wheel); boxes.forEach((b, i) => gondola(w, b, [YELLOW, TEAL, RED, BLUE][i % 4]));
  const lever = new Bone(); lever.position.set(-1.7, GROUND + 0.88, 2.5); root.add(lever); w.on(lever).turned([[0.06, 0], [0.06, 0.56]], IRON, {}, 8); w.blob(V(0, 0.62, 0), 0.15, () => new Color(RED), { n: 6, m: 10 });
  p.put(SIGN, rounded(1.84, 0.56, 0.1), spot({ x: AT[0], z: AT[1] }, { x: 3.95, y: GROUND + 1.72, z: 2.1, ry: 0.23 }, { z: 0.082 }));
  const s = frame(bones), wood = assemble(w.build(), MAT.solid, s), lamps = assemble(lit.build(), MAT.lamp, s), ink = clay({ textured: true, rim: 0.2, colorGLSL: '' }); ink.map = p.texture; wood.castShadow = wood.receiveShadow = true;
  place.add(root, wood); place.detail(lamps, 160); place.detail(new Mesh(p.build(), ink), 80);
  const rim = foam.rim(10.6, 6.2, 0.62); rim.x = AT[0]; rim.z = AT[1]; rim.wide = 0.16;

  const { life } = kit, on = (x: number, z: number): [number, number, number] => [AT[0] + x, GROUND, AT[1] + z];
  const crew = life.add('krab', { at: [AT[0] - 2.35, GROUND + 0.2, AT[1] + 2.3], yaw: 0.4, look: 1, hat: 'kapitein' });
  life.add('kokko', { at: on(-3.5, 2), yaw: 0.6, look: 3, hold: 'ballon' }); life.add('mol', { at: on(-4.2, 1.1), yaw: 0.9, look: 1, hat: 'geen' });
  const snail = life.add('slak', { at: on(3, 0.9), yaw: -Math.PI / 2, look: 2 }), slow = snail.position.clone();
  const riders = RIDERS.map(([box, who, look, joy, lean]): { box: number; lean: number; joy: typeof joy; who: Resident; up: boolean } => ({ box, lean, joy, up: false, who: life.add(who, { on: boxes[box], at: [0, FLOOR + 0.42, 0.2], look, act: 'idle' }) }));

  const swing = boxes.map(() => ({ a: 0, v: 0 })), tilt = boxes.map((_, i) => RIDERS.find(([b]) => b === i)?.[4] ?? 0);
  let angle = 0, goal = 0, spin = 0, wait = 2.5, pull = 0, tick = 0;
  place.animate((dt) => {
    const step = Math.min(dt, 0.05), calm = reducedMotion() ? 0.35 : 1;
    if (step) {
      // Rustig op gang, en precies bij een bakje stil: de rest zwaait dan nog na
      const left = goal - angle, want = left > 0.001 ? Math.min(0.42, Math.sqrt(2 * 0.2 * left) + 0.004) : 0, before = spin;
      if ((wait -= step) > 0) spin = 0; else if (left <= 0.001) { wait = lerp(3.6, 5.2, Math.random()); goal = Math.round(angle / STEP) * STEP + STEP * (2 + Math.floor(Math.random() * 4)); angle = Math.round(angle / STEP) * STEP; crew.hop(0.16); snail.emote('druppel', 1.6); } else spin = clamp(want, before - 0.6 * step, before + 0.16 * step);
      angle += Math.min(spin * step, Math.max(0, left)); const gain = (spin - before) / step;
      swing.forEach((g, i) => { const a = angle + i * STEP, push = (gain * Math.cos(a) - spin * spin * Math.sin(a)) * R; g.v += (-g.a * 9 - g.v * 0.7 - push * 0.9) * step; g.a = clamp(g.a + g.v * step, -0.3, 0.3); });
      // De hendel gaat om vlak voor hij draait en veert terug als hij staat
      pull += ((wait < 0.5 && wait > -1 || spin > 0.02 ? 1 : 0) - pull) * (1 - Math.exp(-step * 9));
      for (const r of riders) { const up = Math.cos(angle + r.box * STEP) < -0.8; if (up !== r.up) { r.up = up; r.who.act = up ? r.joy : 'idle'; if (up && r.joy === 'idle') r.who.emote(r.box === 1 ? 'druppel' : 'uitroep', 1.8); } }
      // Zodra het rad staat, haast de slak zich erheen; draait het weer, dan sjokt hij terug
      tick = clamp(tick + (wait > 0 ? 0.3 : -0.16) * step); snail.position.copy(slow); snail.position.x -= tick * 1.15; snail.act = wait > 0 && tick < 1 || wait <= 0 && tick > 0 ? 'walk' : 'idle'; snail.yaw = wait > 0 || tick === 0 ? -Math.PI / 2 : Math.PI / 2;
    }
    wheel.rotation.z = angle; lever.rotation.z = lerp(0.5, -0.5, pull);
    boxes.forEach((b, i) => { const a = angle + i * STEP; b.position.set(HUB.x + Math.sin(a) * R, HUB.y - Math.cos(a) * R, 0); b.rotation.z = swing[i].a * calm + tilt[i]; });
  });
}
