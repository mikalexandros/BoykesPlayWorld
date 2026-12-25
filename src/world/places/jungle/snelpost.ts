import { CatmullRomCurve3, Color, Mesh, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { arc, BARK, crown, FLORA_SOLID, JUNGLE, type Pad } from '../../flora/leaf';
import { board, CREAM, DARK, enamel, ORANGE, pole, RED, ROPE, shade, wheel, WOOD, YELLOW } from '../../props';
import { Sculpt, tone, V } from '../../sculpt';
import { rounded, type Joiner } from '../../stationKit';
import { Decor, lamp, part, passer, ring, Round, track, Visit } from '../strand/decor';

const CARD = 0xdcbb92, UP = new Vector3(0, 1, 0);
/** Omtrek van een brievenbus: rechte wanden met een halfronde kap erop. */
const gate = (w: number, h: number, n = 12): [number, number][] => [[w, 0], ...Array.from({ length: n + 1 }, (_, i): [number, number] => [Math.cos(i / n * Math.PI) * w, h + Math.sin(i / n * Math.PI) * w]), [-w, 0]];

/** Een brievenbus om in te werken: rode duigen over een ronde kap, en de klep ligt als glijbaan naar buiten. Vloer op y = 0, opening naar +z. */
function kantoor(big: Joiner, small: Joiner, lit: Joiner, w: number, h: number, d: number) {
  const long = 2 * h + Math.PI * w, wall = (l: number): [x: number, y: number, turn: number] => { const a = (l - h) / w; return l < h ? [w, l, 0] : a < Math.PI ? [Math.cos(a) * w, h + Math.sin(a) * w, a] : [-w, long - l, Math.PI]; };
  for (let i = 0, n = 13; i < n; i++) { const [x, y, rz] = wall((i + 0.5) / n * long); big.block(0.15, long / n + 0.03, d, shade(RED, i % 2 ? 1 : 0.93), { x, y, rz }, 0.045, 1); }
  big.tube((t) => { const [x, y] = wall(t * long); return V(x, y, d / 2); }, () => 0.13, () => new Color(CREAM), 34, 9);
  big.slab(gate(w, h), 0.12, shade(RED, 0.6), { z: 0.08 - d / 2 }, 0.02); big.block(w * 2.16, 0.18, d + 0.1, WOOD, { y: -0.07 }, 0.05); lit.slab(gate(w * 0.9, h), 0.04, 0xe1b988, { z: 0.18 - d / 2 }, 0.01);
  big.at({ y: -0.1, z: d / 2 + 0.08, rx: Math.PI / 2 + 0.4 }, () => { big.slab(gate(w * 0.94, h * 0.9), 0.13, RED, {}, 0.05); big.slab(gate(w * 0.74, h * 0.84), 0.05, CREAM, { y: 0.08, z: -0.075 }, 0.02); });
  big.turned([[1.02, -0.9], [0.8, -0.6], [0.72, -0.12]], [tone(BARK, 0.1).getHex(), tone(BARK, 0.35).getHex(), tone(BARK, 0.6).getHex()], { z: -0.1 }, 16);
  for (const [x, y, z, bw, bh, hex] of [[-0.5, 0.24, -0.4, 0.6, 0.48, CARD], [-0.44, 0.64, -0.42, 0.44, 0.32, shade(CARD, 0.86)], [0.5, 0.18, -0.46, 0.56, 0.36, shade(CARD, 1.08)]]) small.block(bw, bh, 0.5, hex, { x, y, z, ry: x * 0.3 }, 0.04);
}

/**
 * SNELPOST. Het postkantoor is een brievenbus, en de bus waar het pakket in moet staat vier meter verderop. De bezorger is een slak:
 * hij komt net zo ver als het elastiek van zijn kar lang is. Op de tak erboven zit publiek.
 */
export function snelpost(kit: Kit) {
  const X = 46.4, Z = 27.6, ground = (x: number, z: number) => kit.terrain.height(x, z), y = ground(X, Z), p = kit.place(X, Z, 6.5, { y: y + 2 }), d = new Decor(p), round = new Round(13, 0.5, 6), visit = new Visit(p.center, 9), { big, small, lit } = d;
  d.letters(256, { naam: { w: 256, h: 66, draw: enamel('SNELPOST', '#fcf9f5', '#e65545') }, spoed: { w: 256, h: 92, draw: (g, w, h) => { g.fillStyle = '#dcbb92'; g.fillRect(-w / 2, -h / 2, w, h); g.rotate(-0.06); g.font = `${h * 0.74}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; g.fillStyle = '#e65545'; g.fillText('SPOED!', 0, h * 0.03); } } });

  const W = 0.92, H = 0.74, D = 1.9, office = { x: 47.95, y: ground(47.95, 25.4) + 0.6, z: 25.4, ry: -0.45 }, sign = { y: H + W - 0.14, z: D / 2 + 0.16, rz: 0.045 };
  big.at(office, () => small.at(office, () => lit.at(office, () => { kantoor(big, small, lit, W, H, D); board(small, sign, 2.02, 0.54, RED, 0.12); })));
  d.text('naam', rounded(1.9, 0.44, 0.08), [office, sign, { z: 0.075 }]);
  const frame = d.part(() => {}, office), flag = d.part((j) => { j.block(0.14, 1.62, 0.14, YELLOW, { y: 0.74 }, 0.03); j.slab([[-0.64, -0.24], [0.06, -0.3], [0.06, 0.3], [-0.64, 0.24]], 0.12, YELLOW, { x: -0.02, y: 1.42 }, 0.03); j.turned([[0.15, -0.12], [0.15, 0.12], [0, 0.13]], CREAM, { rx: Math.PI / 2 }, 10); }, { x: -W - 0.24, y: 0.7, z: D / 2 - 0.16 }, frame);

  // Dezelfde bus, maar dan zo groot als hij hoort
  const bus = V(43.15, ground(43.15, 29.4), 29.4);
  big.at({ x: bus.x, y: bus.y, z: bus.z, ry: 0.42 }, () => { pole(big, 0.7, { y: -0.06 }, 0.12); big.slab(gate(0.27, 0.22), 0.6, RED, { y: 0.6 }, 0.05); big.slab(gate(0.24, 0.22), 0.07, CREAM, { y: 0.62, z: 0.3 }, 0.02); big.block(0.3, 0.07, 0.04, DARK, { y: 0.86, z: 0.34 }, 0.01); big.block(0.05, 0.36, 0.06, YELLOW, { x: 0.31, y: 0.98, z: 0.06 }, 0.01); big.block(0.05, 0.15, 0.22, YELLOW, { x: 0.31, y: 1.1, z: -0.03 }, 0.01); });

  // Boom met één tak op de juiste hoogte voor publiek
  const spine = new CatmullRomCurve3([[4, -0.7, -2.3], [4.05, 1.5, -2.5], [3.6, 3.1, -2.6], [2.3, 3.86, -2.7], [0.8, 3.74, -2.6], [-0.9, 3.96, -2.4]].map(([x, yy, z]) => V(X + x, y + yy, Z + z))), bough = (t: number) => spine.getPoint(1 - t * 0.56);
  big.tube((t) => spine.getPoint(t), (t) => 0.42 - 0.26 * t + 0.4 * Math.exp(-t * 13), (t) => tone(BARK, 0.26 + t * 0.4), 20, 10); lamp(small, lit, V(X + 2.75, y + 3.26, Z - 2.62), 0.2);
  const leaf = new Sculpt(), tuft: Pad[] = [[V(X + 4.4, y + 4.1, Z - 2.8), [1.35, 0.9, 1.15]], [V(X + 5.5, y + 3.3, Z - 2.5), [0.8, 0.6, 0.8]]]; big.tube(arc(V(X + 3.9, y + 2.5, Z - 2.6), V(X + 4.3, y + 3.2, Z - 2.7), tuft[0][0]), () => 0.22, () => tone(BARK, 0.44), 4, 8);
  tuft.forEach((pad, i) => crown(leaf, pad, JUNGLE, { seed: 5 + i * 4, span: [y + 2.6, y + 5.1], beside: tuft, rows: [[0, 1, 0.68], [1.1, 5, 0.56], [1.8, 5, 0.48]] })); for (const a of [2.4, 3.3, 4]) leaf.blade(V(X - 0.9, y + 3.98, Z - 2.4), V(Math.cos(a), 0.5 - (a % 1) * 0.6, 0.3), V(0, 1, 0.3), 0.62, 0.24, (t) => tone(JUNGLE, 0.5 + t * 0.4), { n: 3, bend: -0.5, flat: true, sway: 0.16 });
  const canopy = new Mesh(leaf.build(), FLORA_SOLID); canopy.castShadow = canopy.receiveShadow = true; p.detail(canopy, 62);

  // Kar met het pakket; de route loopt van de kar naar de kleine bus
  const from = V(46.85, 0, 28.1), way = V(bus.x - from.x, 0, bus.z - from.z).normalize(), cy = ground(from.x, from.z), yaw = Math.atan2(way.x, way.z), load = d.part((j) => {
    j.block(1.36, 0.16, 0.95, WOOD, { y: 0.38 }, 0.04); for (const x of [-0.42, 0.42]) for (const z of [-0.5, 0.5]) wheel(j, { x, y: 0.26, z }, 0.26, ORANGE);
    j.block(1.16, 0.98, 0.84, CARD, { y: 0.96 }, 0.05); for (const [w, h, dd] of [[0.16, 1.0, 0.87], [1.19, 0.16, 0.87]]) j.block(w, h, dd, RED, { y: 0.96 }, 0.02); for (const s of [-1, 1]) j.blob(V(s * 0.21, 1.56, 0), [0.24, 0.15, 0.13], () => new Color(RED), { n: 6, m: 10 }); j.blob(V(0, 1.53, 0), 0.1, () => new Color(shade(RED, 0.8)), { n: 4, m: 8 });
  }, { x: from.x, y: cy, z: from.z, ry: Math.atan2(way.z, -way.x) });
  d.text('spoed', rounded(1.1, 0.34, 0.03), { y: 1.22, z: 0.445, rz: 0.03 }, load);
  const cord = d.part((j) => j.turned([[0.05, 0], [0.05, 1]], [ROPE, ROPE], {}, 7));
  d.done();

  const start = from.clone().addScaledVector(way, 1.42), snail = kit.life.add('slak', { at: [start.x, start.z], yaw, look: 0, busy: true, hat: 'pet' }), clerk = kit.life.add('kokko', { on: frame, at: [0.12, 0.03, 0.5], look: 3, scale: 0.9, hat: 'conducteur', yaw: -0.25 });
  const birds = [0.12, 0.37, 0.61, 0.85].map((t, i) => { const b = bough(t); return kit.life.add('toekan', { at: V(b.x, b.y + 0.2 - i * 0.015, b.z), yaw: -0.35, look: i, scale: 0.86, busy: true }); });
  const pull = track(0, 0, 1, 0, 2.4, 0.4, 3, 0.4, 4.4, 0.82, 5, 0.82, 6.2, 1.02, 7.05, 1.04), eyes = new Vector3(), tail = new Vector3(), hook = new Vector3();
  p.animate((dt, time) => {
    const t = round.tick(dt, time), here = visit.tick(dt), back = part(t, 7.05, 7.3), gone = (t < 7.05 ? pull(t) : 1.04 * (1 - back) - ring(t - 7.3, 15, 4) * 0.12) + (t > 5.2 && t < 7.05 ? Math.sin(t * 46) * 0.018 : 0), bump = ring(t - 7.3, 20, 5);
    snail.position.x = start.x + way.x * gone; snail.position.z = start.z + way.z * gone; load.position.y = cy + Math.max(0, bump) * 0.22; load.rotation.z = -bump * 0.12 - part(t, 4.4, 6.8) * (1 - back) * 0.05;
    hook.copy(from).addScaledVector(way, 0.7).setY(load.position.y + 0.42); tail.copy(snail.position).addScaledVector(way, -0.34).setY(snail.position.y + 0.3); cord.position.copy(hook); cord.scale.set(1.35 - gone * 0.4, hook.distanceTo(tail), 1.35 - gone * 0.4); cord.quaternion.setFromUnitVectors(UP, tail.sub(hook).normalize());
    // Vlag omhoog: er is post onderweg. Van de klap valt hij weer om.
    flag.rotation.x = t < 7.45 ? -1.5 * (1 - part(t, 0.7, 0.92)) + ring(t - 0.92, 24, 6) * 0.25 : -1.5 * part(t, 7.45, 7.8) ** 2 + ring(t - 7.8, 19, 7) * 0.2;
    // Het publiek kijkt als één vogel mee, behalve als er een speler langskomt. Dan is die interessanter.
    eyes.copy(here ? passer : snail.position); birds.forEach((b, i) => { b.watch = i === 3 && !here && t < 9.4 ? null : eyes; });
    clerk.act = here > 0.3 && here < 2.2 ? 'wave' : 'idle'; clerk.watch = t > 1.5 && t < 9.5 ? snail.position : null; snail.act = t > 9.5 && t < 12 ? 'sleep' : 'idle';
    if (round.hits(0.7)) clerk.hop(0.12);
    if (round.hits(5.3)) snail.emote('druppel', 1.5);
    if (round.hits(7.3)) { kit.puffs.burst(eyes.copy(hook), { count: 6, size: 0.28, speed: 2.2, upright: true }); clerk.hop(0.16); }
    birds.forEach((b, i) => { if (round.hits(7.5 + i * 0.09)) b.hop(0.16); });
    if (round.hits(8)) birds[1].emote('lach', 1.4);
    if (round.hits(10)) snail.emote('zzz', 1.8);
  });
}
