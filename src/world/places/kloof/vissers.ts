import { Color, Group, Mesh, Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { barrel, BLUE, deck, GREEN, lampion, PILE, pole, RED, rope, shade, TEAL, WHITE, YELLOW } from '../../props';
import { Sculpt, TAU, V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { keys, puppet, spring, visitor } from './ritme';

/** Punt waar de steiger op de rand van het land ligt; hij wijst naar het westen, over zee. */
const AT = { x: 39.2, z: 16.5 }, FLOOR = 6.16, EVERY = 12.5;
const INK = new Color(0x202e44), CREAM = new Color(0xfcf9f5);

/** Rubberlaars, met de schacht omhoog. */
function boot(j: Joiner, hex: number) {
  j.turned([[0.17, 0.02], [0.19, 0.16], [0.17, 0.5], [0.21, 0.62], [0.21, 0.68], [0.15, 0.66], [0.13, 0.4]], [hex, hex, hex, WHITE, WHITE, shade(hex, 0.5), shade(hex, 0.5)], {}, 12);
  j.blob(V(0, 0.12, 0.2), [0.18, 0.15, 0.27], () => new Color(hex), { n: 6, m: 10 }); j.block(0.36, 0.1, 0.66, shade(hex, 0.55), { y: 0.02, z: 0.12 }, 0.04);
}
/** De vis van het jaar, hangend aan zijn staart: anderhalf keer zo lang als de visser. */
function catchOfTheYear() {
  const g = new Sculpt(), top = new Color(0xe15647), low = new Color(RED);
  g.blob(V(0, -1.35, 0), [0.62, 1.05, 0.42], (_, p) => (p.x > 0.1 + Math.sin(p.y * 2) * 0.08 ? CREAM : low.clone().lerp(top, Math.min(1, (-p.y - 0.4) / 1.4))), { n: 14, m: 20 });
  for (const s of [-1, 1]) { g.blade(V(0, -0.36, 0), V(s * 0.75, 0.9, 0), V(0, 0, 1), 0.85, 0.26, () => low, { n: 6, bend: -0.3 * s, sway: (_, t) => t }); g.blob(V(-0.12, -1.98, s * 0.33), [0.17, 0.17, 0.1], () => CREAM, { n: 6, m: 10 }); g.blob(V(-0.1, -2.02, s * 0.42), [0.085, 0.085, 0.05], () => INK, { n: 5, m: 8 }); g.blade(V(0.1, -1.4, s * 0.38), V(0.2, 0.7, s * 0.5), V(0, 0, s), 0.55, 0.2, () => low, { n: 5 }); }
  g.blade(V(-0.5, -1.0, 0), V(-0.55, 0.9, 0), V(0, 0, 1), 0.7, 0.24, () => low, { n: 5 });
  // Verbaasde mond
  g.tube((t) => V(Math.cos(t * TAU) * 0.13, -2.39 + Math.abs(Math.sin(t * TAU)) * 0.03, Math.sin(t * TAU) * 0.13), () => 0.06, () => low, 14, 7);
  return g.build();
}

/** Drie vissende pinguïns: de een vangt alleen laarzen, de ander de vis van het jaar, en de derde slaapt. */
export function buildAnglers(kit: Kit) {
  const place = kit.place(AT.x, AT.z, 6, { y: 5 }), root = new Group(); root.position.set(AT.x, FLOOR, AT.z); root.rotation.y = -0.06; place.add(root);
  const j = new Joiner(), lit = new Joiner(), edge = 0.98;
  deck(j, {}, 5, 2.1, 4.4); deck(j, { x: 2.9, y: -0.02, ry: 0.05 }, 1.3, 2.0);
  // Galg voor de grote vis
  for (const [x, rz] of [[-2.25, 0], [-1.3, 0.62]]) j.block(0.24, x < -2 ? 3.5 : 1.25, 0.24, PILE, { x: x < -2 ? x : -1.82, y: x < -2 ? 1.75 : 2.85, z: -0.62, rz }, 0.06);
  j.block(1.9, 0.26, 0.26, PILE, { x: -1.45, y: 3.38, z: -0.62 }, 0.07);
  // Mislukte vangst, netjes op een hoop
  [[1.35, 0, -0.55, 0.4, 0], [1.8, 0, -0.5, -0.9, 0], [1.55, 0.05, -0.15, 2.0, 1.3], [1.58, 0.3, -0.5, 0.9, 1.45], [1.3, 0.04, -0.98, 2.6, 0]].forEach(([x, y, z, ry, rz], i) => j.at({ x, y: y + (rz ? 0.2 : 0), z, ry, rz }, () => boot(j, [RED, GREEN, BLUE, YELLOW, TEAL][i])));
  barrel(j, { x: -0.2, z: -0.72 }, { r: 0.36, h: 0.72, hex: TEAL }); for (const [x, z] of [[-0.3, -0.7], [-0.08, -0.78]]) j.blade(V(x, 0.6, z), V(x < -0.2 ? -0.3 : 0.35, 1, 0.1), V(0, 0, 1), 0.5, 0.15, () => new Color(BLUE), { n: 5, bend: 0.4 });
  pole(j, 2.5, { x: 2.35, z: -0.85 }, 0.13); lampion(j, lit, { x: 2.35, y: 2.42, z: -0.55 }, YELLOW, 1.25); j.block(0.12, 0.12, 0.7, PILE, { x: 2.35, y: 2.42, z: -0.6 }, 0.03);

  // Hengels in een gaffel op de rand; de eerste buigt door als er iets aan hangt
  const bend = { value: 0 }, rodMat = puppet({ uBend: bend }, 'transformed.y -= uBend*sway*sway; transformed.z -= uBend*.35*sway*sway;'), bamboo = new Color(0xe6cc9c), tip = (x: number) => V(x + 0.05, 1.75, 2.75);
  const rod = (s: Sculpt, x: number) => { const a = V(x, 0.42, 0.55), b = tip(x); s.tube((t) => a.clone().lerp(b, t).add(V(0, Math.sin(t * Math.PI) * 0.12, 0)), (t) => 0.06 - t * 0.032, (t) => (Math.floor(t * 7) % 2 && t < 0.98 ? bamboo : bamboo.clone().multiplyScalar(0.86)), 14, 7, (_, t) => t); };
  const xs = [0.62, -0.72, -1.75] as const, hero = new Sculpt(); rod(hero, xs[0]);
  for (const x of xs) { j.block(0.13, 0.62, 0.13, PILE, { x: x - 0.1, y: 0.3, z: edge - 0.06, rz: 0.24 }, 0.03); j.block(0.13, 0.62, 0.13, PILE, { x: x + 0.12, y: 0.3, z: edge - 0.06, rz: -0.24 }, 0.03); }
  for (const x of [xs[1], xs[2]]) { rod(j, x); const t = tip(x); rope(j, t, V(t.x, -FLOOR + 0.1, t.z + 0.1), 0, 0.018, WHITE); j.blob(V(t.x, -FLOOR + 0.12, t.z + 0.1), [0.16, 0.2, 0.16], (k) => new Color(k > 0.5 ? RED : WHITE), { n: 6, m: 10 }); }
  const still = new Mesh(j.build(), MAT.prop), pull = new Mesh(hero.build(), rodMat), big = new Mesh(catchOfTheYear(), MAT.prop); big.position.set(-0.78, 3.28, -0.62);
  const hook = new Joiner(), line = new Joiner(); boot(hook, RED); rope(line, V(0, 0, 0), V(0, -1, 0), 0, 0.018, WHITE); const prize = new Mesh(hook.build(), MAT.prop), string = new Mesh(line.build(), MAT.prop);
  for (const m of [still, pull, big, prize]) { m.castShadow = true; m.receiveShadow = true; }
  root.add(still, big, place.detail(pull, 110), place.detail(prize, 110), place.detail(string, 90), place.detail(new Mesh(lit.build(), MAT.lamp), 120));

  const sad = kit.life.add('pinguin', { at: [xs[0], 0, edge - 0.16], on: root, yaw: 0, act: 'sit', hat: 'strohoed' }), proud = kit.life.add('pinguin', { at: [xs[1], 0, edge - 0.16], on: root, yaw: -0.3, act: 'sit', look: 1, scale: 0.85 });
  kit.life.add('pinguin', { at: [xs[2], 0, edge - 0.2], on: root, yaw: 0.15, act: 'sleep', look: 2, hat: 'strohoed', busy: true });
  const seen = visitor(45, 17, 5.5), end = new Vector3(), top = new Vector3(), heap = V(1.58, 0.75, -0.45); let last = 0;
  place.animate((_, time) => {
    const t = (time + 1) % EVERY, calm = reducedMotion(), up = t - 4.1;
    // Tikjes, dan zwaar trekken, en dan schiet er een laars over de rand.
    bend.value = calm ? 0.1 : keys(t, [0, 0.06, 0.8, 0.06, 0.95, 0.34, 1.15, 0.06, 1.5, 0.06, 1.65, 0.42, 1.9, 0.08, 2.3, 0.08, 3.0, 1.0, 3.3, 0.86, 3.9, 1.35, 4.12, -0.45, 4.35, 0.42, 4.65, 0.2, 7, 0.24, 7.5, 0.05]);
    top.copy(tip(xs[0])).add(V(0, -bend.value, -bend.value * 0.35));
    const swing = spring(up, 5.2, 0.55) * 0.75, rise = keys(up, [0, -FLOOR, 0.34, 0.55, 0.6, 0.05, 0.85, 0.2]), toss = keys(up, [2.9, 0, 3.55, 1]);
    prize.visible = !calm && up > 0 && up < 3.6; string.visible = up < 0 || up < 3.0;
    if (up < 0 || calm) end.set(top.x + Math.sin(t * 9) * bend.value * 0.06, -FLOOR, top.z + 0.1); else end.set(top.x + swing, rise - 0.15, top.z + 0.12);
    if (toss > 0) { end.lerp(heap, toss); end.y += Math.sin(toss * Math.PI) * 0.9; }
    prize.position.copy(end).y -= 0.62 * (1 - toss); prize.rotation.set(0, time * 0.7 * (1 - toss), swing * 0.7 + toss * 1.4);
    string.position.copy(top); string.scale.y = top.y - end.y; string.rotation.z = Math.atan2(end.x - top.x, top.y - end.y);
    if (last < 0.95 && t >= 0.95) sad.emote('uitroep'); if (last < 5.2 && t >= 5.2) sad.emote('druppel'); if (last < 4.12 && t >= 4.12) { sad.hop(0.2); proud.hop(0.12); } last = t;
    // De grote vis spartelt nog één keer na.
    const flap = (time + 4) % 9.5; big.rotation.z = calm ? 0 : 0.34 * spring(flap - 1, 11, 2.2); big.rotation.y = 0.5 + 0.25 * spring(flap - 1.1, 6, 1.6);
    if (seen(time) < 0.05) { sad.hop(0.12); proud.emote('ster'); }
  });
}
