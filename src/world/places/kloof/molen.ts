import { Color, Group, InstancedMesh, Matrix4, Mesh, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { ease } from '../../life/pose';
import { MAT } from '../../materials';
import { BLUE, CREAM, crate, DARK, deck, lampion, IRON, PILE, PLANK, pole, RED, rope, shade, STONE, WHITE, WOOD, YELLOW } from '../../props';
import { Sculpt, TAU, V } from '../../sculpt';
import { disc, Joiner, rounded, type Fit } from '../../stationKit';
import { keys, puppet, spring, visitor } from './ritme';
import { froth, streams } from './water';
import { CLOUD, cloudShape } from './wolk';

/** Voet van het rad op het water, en hoe het naar de brug toe gedraaid staat. Hoog genoeg om boven de touwbrug uit te komen. */
const AT = { x: 45.1, z: -2.5, ry: -0.12 }, HUB = 4.9, R = 3, BUCKETS = 12, NOTCH = TAU / BUCKETS, TURN = 1.35;
/** Mond van de wolkentoeter, en de vloer van de galerij eronder. */
const MOUTH = V(-3.35, 8.1, -1.7), FLOOR = 5.35, EVERY = 13, FLUFF = new Color(0xffffff);

/** Het rad, met zijn as langs z: twee velgen van dikke stukken hout, bakken ertussen en één gele, zodat je hem ziet draaien. */
function wheel() {
  const j = new Joiner(), arc = (r: number, a: number) => [Math.cos(a) * r, Math.sin(a) * r] as const, half = NOTCH / 2 - 0.012;
  for (const s of [-1, 1]) for (let i = 0; i < BUCKETS; i++) {
    const a = i * NOTCH, b = a + NOTCH / 2;
    j.slab([arc(2.34, a + half), arc(2.34, a - half), ...[-1, -0.33, 0.33, 1].map((k) => arc(R - 0.14, a + k * half))], 0.28, shade(PLANK, i % 3 ? 1 : 0.93), { z: s * 0.62 }, 0.06);
    j.block(0.3, 0.42, 0.12, IRON, { x: Math.cos(b) * 2.6, y: Math.sin(b) * 2.6, z: s * 0.76, rz: b }, 0.03);
    if (i % 2 === 0) j.block(1.95, 0.36, 0.24, RED, { x: Math.cos(a) * 1.45, y: Math.sin(a) * 1.45, z: s * 0.56, rz: a }, 0.07);
  }
  for (let i = 0; i < BUCKETS; i++) {
    const a = i * NOTCH, b = a + NOTCH / 2;
    // Schoep: steekt buiten de velg uit en helt terug, zodat hij water vasthoudt tot hij beneden is.
    j.block(1.0, 0.18, 1.04, i ? WOOD : YELLOW, { x: Math.cos(b) * 2.8, y: Math.sin(b) * 2.8, rz: b + 0.42 }, 0.05); j.block(0.16, 1.32, 1.04, shade(WOOD, 0.78), { x: Math.cos(a) * 2.38, y: Math.sin(a) * 2.38, rz: a }, 0.03);
  }
  j.turned([[0.56, -0.9], [0.66, -0.84], [0.66, 0.84], [0.56, 0.9], [0.32, 0.94], [0.32, 1.42], [0, 1.45]], [IRON, WOOD, WOOD, IRON, YELLOW, YELLOW], { rx: Math.PI / 2 }, 16);
  return j.build();
}

/** Molenhuis op een toren van zware keien: witte muren in een houten raam, een hoog blauw dak en een rond raam onder de nok. */
function house(j: Joiner, lit: Joiner, f: Fit) {
  const w = 4, d = 2.6, base = 3.5, h = 3.3, peak = 3.2, eave = base + h, z = d / 2, warm = 0xf4eddf;
  j.at(f, () => {
    for (let r = 0; r < 5; r++) for (let i = 0; i < 5; i++) j.block(0.94, 1, d + 0.5 - r * 0.06, shade(STONE, [1, 0.9, 1.06, 0.95][(i * 3 + r * 5) % 4]), { x: (i - 2 + (r % 2 ? 0.24 : -0.24)) * 0.9, y: base - 0.45 - r * 0.97 }, 0.17);
    j.block(w + 0.5, 0.28, d + 0.5, DARK, { y: base + 0.1 }, 0.07); j.block(w, h, d, CREAM, { y: base + h / 2 + 0.1 }, 0.1, 0.92, 1.07);
    const beam = (x: number, y: number, l: number, rz: number) => j.block(0.26, l, 0.2, DARK, { x, y, z: z + 0.06, rz }, 0.05);
    for (const s of [-1, 1]) beam(s * (w / 2 + 0.02), base + h / 2, h + 0.1, -s * 0.045);
    beam(0, eave - 0.06, w + 0.5, Math.PI / 2);
    for (const s of [-1, 1]) j.slab([[w * 0.55, 0], [0.12, peak * 0.98], [-0.12, peak * 0.98], [-w * 0.55, 0]], 0.2, CREAM, { y: eave, z: s * (z + 0.02) }, 0.04);
    // Dak: elke rij pannen valt over de rij eronder, met een zachte zak in de helling
    const run = w * 0.55 + 0.45, slope = Math.hypot(peak, run), a = Math.atan2(peak, run), rows = 5;
    for (const s of [-1, 1]) for (let r = 0; r < rows; r++) for (let i = 0; i < 4; i++) {
      const k = (r + 0.5) / rows; j.block(slope / rows + 0.16, 0.22, (d + 1) / 4 - 0.03, shade(BLUE, [1, 0.9, 1.08, 0.96][(i * 3 + r * 2 + (s > 0 ? 1 : 0)) % 4]), { x: s * (run * k + 0.02), y: eave + 0.04 + peak * (1 - k) - Math.sin(k * Math.PI) * 0.2 + (rows - r) * 0.03, z: (i - 1.5) * (d + 1) / 4, rz: -s * (a - (k - 0.5) * 0.34) }, 0.08);
    }
    j.block(0.44, 0.36, d + 1.2, shade(BLUE, 0.78), { y: eave + peak + 0.2 }, 0.12);
    // Ramen: een rond oog onder de nok en een vierkant eronder, net naast de goot
    const round = { x: -0.5, y: eave + 1.0, z: z + 0.06 };
    j.turned([[0.56, 0], [0.7, 0.06], [0.7, 0.18], [0.54, 0.24]], RED, { ...round, rx: Math.PI / 2 }, 22); lit.at(f, () => lit.slab(disc(0.56, 22), 0.12, warm, { ...round, z: z + 0.14 }, 0.02)); for (const rz of [0, Math.PI / 2]) j.block(0.1, 1.12, 0.08, WHITE, { ...round, z: z + 0.24, rz }, 0.025);
    j.block(0.96, 0.98, 0.14, WHITE, { x: -1.3, y: base + 2.35, z: z + 0.06 }, 0.06); lit.at(f, () => lit.slab(rounded(0.7, 0.72, 0.12), 0.1, warm, { x: -1.3, y: base + 2.35, z: z + 0.12 }, 0.02)); j.block(0.08, 0.76, 0.06, WHITE, { x: -1.3, y: base + 2.35, z: z + 0.18 }, 0.02);
    // Zijdeur naar de galerij
    j.at({ x: -w / 2 - 0.08, z: 0.1, ry: -Math.PI / 2 }, () => { j.block(1.16, 1.9, 0.16, DARK, { y: FLOOR + 0.92 }, 0.06); j.slab(rounded(0.9, 1.66, 0.2), 0.24, RED, { y: FLOOR + 0.86 }, 0.04); j.turned([[0.07, 0], [0.08, 0.07], [0, 0.1]], YELLOW, { x: 0.28, y: FLOOR + 0.84, z: 0.12, rx: Math.PI / 2 }, 8); });
  });
}

/** Waar de bobbel in de toeter zit (0 = bij het huis, 1 = bij de mond). */
const BULGE = { value: -1 }, BRASS = puppet({ uBulge: BULGE }, 'float bd = (sway-uBulge)*5.5; transformed += normal*.42*exp(-bd*bd);');

/** De wolkentoeter: komt met een krul uit het dak en blaast boven de galerij. */
function horn() {
  const g = new Sculpt(), at = [V(-1.0, 8.5, -3.2), V(-1.35, 9.75, -3.2), V(-2.35, 10.0, -2.9), V(-2.75, 9.0, -2.3), MOUTH], n = at.length - 1;
  const path = (t: number) => { const k = Math.min(n - 1, Math.floor(t * n)), f = t * n - k, p = (i: number) => at[Math.min(n, Math.max(0, i))], [a, b, c, d] = [p(k - 1), p(k), p(k + 1), p(k + 2)]; return V(0, 0, 0).set(...(['x', 'y', 'z'] as const).map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * f + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * f * f + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * f ** 3)) as [number, number, number]); };
  const radius = (t: number) => 0.3 + 0.12 * t + 0.62 * ease((t - 0.72) / 0.28) ** 2, red = new Color(RED), gold = new Color(YELLOW), deep = new Color(0x752b23);
  g.tube(path, radius, (t) => (Math.abs(t - 0.3) < 0.03 || Math.abs(t - 0.62) < 0.03 || t > 0.95 ? gold : red), 40, 16, (_, t) => t);
  g.tube((t) => path(1 - t * 0.2), (t) => radius(1 - t * 0.2) * 0.9, () => deep, 6, 16, (_, t) => 1 - t * 0.2);
  g.tube((t) => { const a = t * TAU, d = path(1).sub(path(0.98)).normalize(), x = V(0, 1, 0).cross(d).normalize(), y = d.clone().cross(x); return path(1).addScaledVector(x, Math.cos(a) * 1.0).addScaledVector(y, Math.sin(a) * 1.0); }, () => 0.11, () => gold, 24, 7, () => 1);
  return { geo: g.build(), aim: path(1).sub(path(0.96)).normalize() };
}

/**
 * De Wolkenmolen, het wonder van de Donderkloof: de waterval stroomt door een goot op een groot rad, en wat daar vermalen wordt
 * komt als een vette wolk uit de toeter. Soms zit er een schaap op.
 */
export function buildMill(kit: Kit) {
  const place = kit.place(AT.x, AT.z, 9, { y: 5 }), root = new Group(), calm = reducedMotion; root.position.set(AT.x, 0, AT.z); root.rotation.y = AT.ry; place.add(root);
  const j = new Joiner(), lit = new Joiner(); house(j, lit, { x: -0.25, z: -3.1, ry: 0.05 });

  // De as rust aan de voorkant op een schraag die in het water staat
  for (const s of [-1, 1]) j.block(0.42, HUB + 1.9, 0.42, PILE, { x: s * 1.0, y: HUB / 2 - 0.95, z: 1.36, rz: s * 0.29 }, 0.08);
  j.block(0.72, 0.72, 0.44, DARK, { y: HUB - 0.02, z: 1.34 }, 0.12); j.block(2.0, 0.3, 0.3, PILE, { y: 1.9, z: 1.38 }, 0.06);
  // Goot vanaf de rand van de waterval
  const from = V(2.75, 9.65, 5.0), to = V(-0.35, 8.85, 0.1), run = to.clone().sub(from), len = run.length(), ry = Math.atan2(run.x, run.z), along = (t: number) => from.clone().addScaledVector(run, t), side = V(Math.cos(ry), 0, -Math.sin(ry));
  j.at({ ...along(0.5), ry, rx: Math.asin(-run.y / len) }, () => {
    j.block(1.06, 0.18, len, WOOD, { y: -0.38 }, 0.05); for (const s of [-1, 1]) j.block(0.19, 0.6, len, shade(WOOD, 1.1), { x: s * 0.54, y: -0.12 }, 0.06);
    for (let i = 0; i < 4; i++) j.block(1.42, 0.22, 0.26, RED, { y: -0.54, z: (i / 3 - 0.5) * (len - 0.8) }, 0.06);
  });
  const leg = along(0.1); for (const s of [-1, 1]) j.block(0.42, leg.y + 1, 0.42, PILE, { x: leg.x + side.x * s * 0.74, y: (leg.y - 2) / 2, z: leg.z + side.z * s * 0.74, ry, rz: s * 0.015 }, 0.09);
  for (const [y, rz] of [[3.4, 0.42], [6.2, -0.42]]) j.block(1.9, 0.28, 0.22, shade(PILE, 1.15), { x: leg.x, y, z: leg.z, ry, rz }, 0.06);

  // Galerij van de zijdeur naar de oever, met een hek waar de wolken aan vastliggen
  j.at({ x: -4.05, y: FLOOR, z: -1.7, ry: 0.12 }, () => { deck(j, {}, 2.7, 3.2, 2.2); for (const x of [-1.2, 1.2]) pole(j, 1.05, { x, z: 1.45 }, 0.13, PILE); j.block(2.6, 0.18, 0.16, WOOD, { y: 0.84, z: 1.45 }, 0.05);
    crate(j, { x: 0.75, z: -0.95, ry: 0.2 }, { w: 1.0, h: 0.66, d: 0.8, hex: WOOD }); for (const [x, y, z, r] of [[0.55, 0.74, -0.95, 0.3], [0.9, 0.78, -0.9, 0.34], [0.74, 0.98, -1.0, 0.26]]) j.blob(V(x, y, z), r, (t) => FLUFF.clone().multiplyScalar(0.8 + 0.2 * Math.min(1, t * 2)), { n: 6, m: 9 }); });

  lampion(j, lit, { x: -5.28, y: FLOOR + 1.05, z: -0.12 }, YELLOW, 1.25); lampion(j, lit, { x: along(0.1).x - 0.95, y: 9.0, z: along(0.1).z + 0.6 }, YELLOW, 1.4);

  const spin = new Mesh(wheel(), MAT.prop), still = new Mesh(j.build(), MAT.prop), glow = place.detail(new Mesh(lit.build(), MAT.lamp), 140), pipe = horn(), toot = new Mesh(pipe.geo, BRASS); spin.position.y = HUB;
  // Water: door de goot, met een boog op de bakken, en onderaan het rad weer in de kom
  const pour = Array.from({ length: 7 }, (_, i) => { const t = (i + 1) / 7; return to.clone().add(V(-t * 0.85, -0.02 - t * t * 1.35, -t * 0.16)); });
  const spill = Array.from({ length: 9 }, (_, i) => { const t = i / 8; return V(-1.95 - t * 0.75, HUB - 2.2 - t * t * 2.9, 0.1); });
  const water = streams([{ path: [along(-0.12), along(0.5), to, ...pour], wide: 0.92 }, { path: spill, wide: 1.15, round: 0.2, side: V(0, 0, 1) }]);
  const foam = froth([[-1.1, HUB + 2.74, 0.42, 0.24], [-1.42, HUB + 2.6, 0.02, 0.3], [-1.1, HUB + 2.76, -0.42, 0.22], [-2.6, 0.1, 0.6, 0.5], [-2.95, 0.05, 0.05, 0.62], [-2.55, 0.1, -0.5, 0.5], [-3.3, 0, 0.75, 0.36]]);
  root.add(spin, still, glow, toot, water, place.detail(foam, 120)); for (const m of [spin, still, toot]) m.castShadow = m.receiveShadow = true;

  // Water in de bakken: vol onder de goot, leeg zodra hij beneden is
  const lump = new Sculpt(), wet = new Color(0x3ea5ca), white = new Color(0xf5fafc); lump.blob(V(0, 0, 0), [0.6, 0.36, 0.56], (t) => wet.clone().lerp(white, clamp(t * 4 - 2.9)), { n: 6, m: 10 });
  const load = new InstancedMesh(lump.build(), MAT.solid, BUCKETS), m4 = new Matrix4(); load.frustumCulled = false; root.add(place.detail(load, 90));

  // Wolken: één die groeit en wegdrijft, en één aan een touw waar iemand zich aan vasthoudt
  const puff = new Mesh(cloudShape(), CLOUD), kite = new Mesh(cloudShape(6), CLOUD), cord = new Joiner(), at = new Vector3(); rope(cord, V(0, 0, 0), V(0.1, -1.3, 0), 0, 0.03);
  const line = new Mesh(cord.build(), MAT.prop); kite.scale.setScalar(0.66); puff.castShadow = kite.castShadow = true; root.add(puff, kite, place.detail(line, 80));
  const rider = kit.life.add('schaap', { at: [0, 0.62, 0], on: puff, yaw: 0.3, act: 'sit' });
  const miller = kit.life.add('pinguin', { at: [-3.35, FLOOR, -1.0], on: root, yaw: -0.5, hat: 'pet', look: 1 }), lad = kit.life.add('kokko', { at: [-5.0, FLOOR, -0.75], on: root, yaw: 0.25, look: 3, hat: 'strohoed' });
  const seen = visitor(39, 1, 6.5); let last = 99, high = false;

  place.animate((_, time) => {
    const p = time / TURN, n = Math.floor(p), f = p - n, turn = (n + f - Math.sin(f * TAU) / TAU * 0.6) * NOTCH;
    // Zwaar werk: elke bak trekt het rad een tand verder, en dan houdt het even in.
    spin.rotation.z = turn;
    for (let i = 0; i < BUCKETS; i++) {
      const a = (((i + 0.5) * NOTCH + turn) % TAU + TAU) % TAU, full = keys(a, [1.55, 0, 1.95, 1, 3.5, 0.9, 4.05, 0]);
      load.setMatrixAt(i, m4.makeScale(full, full, full).setPosition(Math.cos(a) * 2.72, HUB + Math.sin(a) * 2.72, 0));
    }
    load.instanceMatrix.needsUpdate = true;

    // De toeter: een bobbel loopt van het huis naar de mond, plop, en de wolk drijft boven de galerij weg.
    const t = time % EVERY, out = t - 1.5;
    BULGE.value = calm() ? -1 : t < 1.5 ? -0.15 + 1.2 * ease(t / 1.5) : -1; toot.position.copy(pipe.aim).multiplyScalar(-0.35 * spring(out + 0.05, 9, 4));
    const size = calm() ? 1 : keys(out, [0, 0, 0.16, 1.18, 0.34, 0.92, 0.52, 1, 7.4, 1, 8.4, 0]);
    puff.visible = size > 0.01; puff.scale.setScalar(Math.max(0.001, size)); rider.visible = out > 0.1 && out < 7.6;
    at.copy(MOUTH).addScaledVector(pipe.aim, 0.9 + 0.9 * ease(out / 1.4)); at.y += keys(out, [1.2, 0, 8.6, 6.4]); at.x -= keys(out, [1.6, 0, 8.6, 2.2]); puff.position.copy(at);
    if (last < 0 && out >= 0 && !calm()) { kit.puffs.burst(root.localToWorld(at.copy(MOUTH)), { count: 7, size: 0.3, speed: 2.4, life: 0.5, ring: 0.7 }); miller.hop(0.3); }
    miller.watch = out > -1.4 && out < 5 ? root.localToWorld(at.copy(out < 0 ? MOUTH : puff.position)) : null; miller.act = (out > 1 && out < 4.5) || seen(time) < 2.4 ? 'wave' : 'idle';
    if (last < 1 && out >= 1) rider.emote('lach'); last = out;

    // Is de grote wolk weg, dan tilt de kleine zijn vasthouder op: twee rukjes, en dan hangt hij.
    const r = t - 8.2 + (t < 1 ? EVERY : 0), lift = calm() ? 0 : keys(r, [0, 0, 0.14, 0.1, 0.34, 0, 0.7, 0, 0.86, 0.17, 1.06, 0, 1.4, 0, 1.85, 1.12, 2.2, 0.92, 3.4, 1.0, 4.6, 0]);
    lad.position.y = FLOOR + lift; lad.act = lift > 0.3 ? 'cheer' : 'idle'; if (lift > 0.3 && !high) lad.emote('uitroep'); high = lift > 0.3;
    kite.position.set(-4.92, FLOOR + 2.5 + lift + Math.sin(time * 1.1) * 0.05 * (1 - lift), -0.75); line.position.copy(kite.position).y -= 0.25;
  });
}
