import { CatmullRomCurve3, Color, Mesh, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { arc, BARK, crown, FLORA_SOLID, JUNGLE, type Pad } from '../../flora/leaf';
import { board, CREAM, DARK, enamel, ORANGE, pole, RED, ROPE, shade, WHITE, wheel, WOOD } from '../../props';
import { Sculpt, TAU, tone, V } from '../../sculpt';
import { disc, rounded, type Joiner } from '../../stationKit';
import { Decor, lamp, near, part, passer, ring, Round, track } from '../strand/decor';

const SHELL = 0xffab45, SEAM = 0xd4572a, TURNS = 2.3, OUT = 1.08, FAT = 0.47;

/** Slakkenhuis zo groot als een kantoor. Elke winding is ruim twee keer zo dik als die erbinnen; onderaan komt hij naar buiten, en dat is het loket. */
function huis(j: Joiner, lit: Joiner) {
  const R = (t: number) => OUT * Math.exp((t - 1) * TURNS * 0.88), turn = (t: number) => -Math.PI / 2 - 0.1 + (1 - t) * TURNS * TAU, at = (t: number, k = 1, z = 0) => V(Math.cos(turn(t)) * R(t) * k, Math.sin(turn(t)) * R(t) * k, (1 - t) * 0.42 + R(t) * z);
  j.tube(at, (t) => R(t) * FAT * (1 + 0.16 * Math.max(0, t - 0.9) * 10) + 0.03, (t) => new Color(SHELL).multiplyScalar(1.08 - t * 0.1), 70, 16);
  // Naad in de groef tussen twee windingen: daaraan zie je van ver dat het een slakkenhuis is
  j.tube((t) => at(0.12 + t * 0.8, 1 - FAT * 0.98, FAT * 0.62), (t) => 0.035 + t * 0.075, () => new Color(SEAM), 60, 7);
  const m = at(1), rim = { x: m.x - 0.02, y: m.y, z: m.z, ry: -Math.PI / 2, rx: 0.1 };
  j.at(rim, () => { j.turned([[0.46, -0.1], [0.62, -0.08], [0.67, 0.02], [0.6, 0.1], [0.5, 0.08]], [SEAM, CREAM, CREAM, CREAM, SEAM], { rx: Math.PI / 2 }, 22); j.slab(disc(0.52, 20), 0.06, DARK, { z: -0.04 }, 0.01); }); lit.at(rim, () => lit.slab(disc(0.36, 18), 0.05, 0xffd36b, { z: 0.02, y: 0.06 }, 0.01));
}

/** SNELPOST: de bezorger is een slak met een pakket van twee keer zijn eigen maat. Hij komt net zo ver als het elastiek lang is. */
export function snelpost(kit: Kit) {
  const X = 45.7, Z = 28, ground = (x: number, z: number) => kit.terrain.height(x, z), y = ground(X, Z), p = kit.place(X, Z, 6, { y: y + 2 }), d = new Decor(p), round = new Round(13, 0.5, 6), { big, small, lit } = d;
  d.letters(256, { naam: { w: 256, h: 70, draw: enamel('SNELPOST', '#ef4a3c') }, spoed: { w: 256, h: 92, draw: (g, w, h) => { g.fillStyle = '#e8b878'; g.fillRect(-w / 2, -h / 2, w, h); g.rotate(-0.06); g.font = `${h * 0.74}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`; g.fillStyle = '#ef4a3c'; g.fillText('SPOED!', 0, h * 0.03); } } });

  // Kantoor met een luik in de mond van het huis
  const post = { x: X + 0.75, y: y + 1.58, z: Z - 0.75, ry: -0.2 }; big.at(post, () => lit.at(post, () => huis(big, lit)));
  small.at({ ...post, y: y + 1.05 }, () => { small.block(1.5, 0.14, 0.5, WOOD, { x: -0.78, y: -0.52, z: 0.72, ry: 0.1 }, 0.04); for (const [w, h, x, yy, c] of [[0.46, 0.34, -1.2, -0.28, 0xe8b878], [0.36, 0.28, -0.72, -0.31, 0xd99a5c], [0.3, 0.22, -1.16, 0, 0xf4d09c]]) small.block(w, h, 0.34, c, { x, y: yy, z: 0.74, ry: x }, 0.03); });
  const sign = { x: X + 1.25, y: y + 0.98, z: Z + 0.62, ry: -0.2, rz: 0.03 }; board(small, sign, 2.1, 0.62, RED, 0.14); d.text('naam', rounded(1.98, 0.5, 0.08), [sign, { z: 0.085 }]); for (const s of [-1, 1]) pole(small, 0.95, { x: X + 1.25 + s * 0.8, y, z: Z + 0.52 + s * 0.16 }, 0.09);
  // Boom met één tak op de juiste hoogte voor publiek, en een brievenbus die maar anderhalve meter verderop staat
  const spine = new CatmullRomCurve3([[4.7, -0.7, -2.7], [4.75, 1.4, -2.75], [4.2, 3.0, -2.6], [2.9, 3.62, -2.4], [1.4, 3.5, -2.2], [-0.2, 3.72, -2.05]].map(([x, yy, z]) => V(X + x, y + yy, Z + z))), bough = (t: number) => spine.getPoint(1 - t * 0.56);
  big.tube((t) => spine.getPoint(t), (t) => 0.42 - 0.26 * t + 0.4 * Math.exp(-t * 13), (t) => tone(BARK, 0.26 + t * 0.4), 20, 10); lamp(small, lit, V(X + 3.1, y + 3.2, Z - 2.2));
  const leaf = new Sculpt(), tuft: Pad[] = [[V(X + 5.1, y + 3.9, Z - 2.9), [1.35, 0.9, 1.15]], [V(X + 6.2, y + 3.1, Z - 2.6), [0.8, 0.6, 0.8]]]; big.tube(arc(V(X + 4.6, y + 2.4, Z - 2.7), V(X + 5, y + 3, Z - 2.8), tuft[0][0]), () => 0.22, () => tone(BARK, 0.44), 4, 8);
  tuft.forEach((pad, i) => crown(leaf, pad, JUNGLE, { seed: 5 + i * 4, span: [y + 2.4, y + 4.9], beside: tuft, rows: [[0, 1, 0.68], [1.1, 5, 0.56], [1.8, 5, 0.48]] })); for (const a of [2.4, 3.3, 4]) leaf.blade(V(X - 0.2, y + 3.74, Z - 2.05), V(Math.cos(a), 0.5 - (a % 1) * 0.6, 0.3), V(0, 1, 0.3), 0.62, 0.24, (t) => tone(JUNGLE, 0.5 + t * 0.4), { n: 3, bend: -0.5, flat: true, sway: 0.16 });
  const canopy = new Mesh(leaf.build(), FLORA_SOLID); canopy.castShadow = canopy.receiveShadow = true; p.detail(canopy, 62);
  const bus = V(X - 3.1, ground(X - 3.1, Z + 0.7), Z + 0.7); pole(big, 0.72, { x: bus.x, y: bus.y - 0.05, z: bus.z }, 0.11); big.block(0.52, 0.5, 0.42, RED, { x: bus.x, y: bus.y + 0.88, z: bus.z }, 0.06, 0.88, 1.06); big.block(0.6, 0.12, 0.5, WHITE, { x: bus.x, y: bus.y + 1.17, z: bus.z }, 0.04); small.block(0.3, 0.06, 0.04, DARK, { x: bus.x, y: bus.y + 0.98, z: bus.z + 0.21 }, 0.01);

  const cy = ground(X - 0.55, Z + 1.15), load = d.part((j) => {
    j.block(1.36, 0.16, 0.95, WOOD, { y: 0.38 }, 0.04); for (const x of [-0.42, 0.42]) for (const z of [-0.5, 0.5]) wheel(j, { x, y: 0.26, z }, 0.26, ORANGE);
    j.block(1.16, 0.98, 0.84, 0xe8b878, { y: 0.96 }, 0.05); for (const [w, h, dd, x] of [[0.16, 1.0, 0.87, 0], [1.19, 0.16, 0.87, 0]]) j.block(w, h, dd, RED, { x, y: 0.96 }, 0.02); for (const s of [-1, 1]) j.blob(V(s * 0.21, 1.56, 0), [0.24, 0.15, 0.13], () => new Color(RED), { n: 6, m: 10 }); j.blob(V(0, 1.53, 0), 0.1, () => new Color(shade(RED, 0.8)), { n: 4, m: 8 });
  }, { x: X - 0.55, y: cy, z: Z + 1.15, ry: 0.06 });
  d.text('spoed', rounded(1.1, 0.34, 0.03), { y: 1.22, z: 0.445, rz: 0.03 }, load);
  const cord = d.part((j) => j.turned([[0.05, 0], [0.05, 1]], [ROPE, ROPE], {}, 7));
  d.done();

  const sx = X - 1.92, snail = kit.life.add('slak', { at: [sx, Z + 1.2], yaw: -Math.PI / 2 + 0.25, look: 0, busy: true, hat: 'pet' }), clerk = kit.life.add('kokko', { at: [X - 0.85, Z - 0.35], look: 3, yaw: -0.5, scale: 0.92, hat: 'conducteur' });
  const birds = [0.12, 0.37, 0.61, 0.85].map((t, i) => { const b = bough(t); return kit.life.add('toekan', { at: V(b.x, b.y + 0.2 - i * 0.015, b.z), yaw: -0.35, look: i, scale: 0.86, busy: true }); });
  const pull = track(0, 0, 1, 0, 2.4, 0.5, 3, 0.5, 4.4, 1, 5, 1, 6.2, 1.28, 7.05, 1.3), eyes = new Vector3(), tail = new Vector3(), hook = new Vector3();
  p.animate((dt, time) => {
    const t = round.tick(dt, time), back = part(t, 7.05, 7.3), gone = t < 7.05 ? pull(t) : 1.3 * (1 - back) - ring(t - 7.3, 15, 4) * 0.12, strain = t > 5.2 && t < 7.05 ? Math.sin(t * 46) * 0.018 : 0, bump = ring(t - 7.3, 20, 5);
    snail.position.x = sx - gone + strain; load.position.y = cy + Math.max(0, bump) * 0.22; load.rotation.z = -bump * 0.12 - part(t, 4.4, 6.8) * (1 - back) * 0.05;
    hook.set(X - 1.22, load.position.y + 0.46, Z + 1.15); tail.set(snail.position.x + 0.34, snail.position.y + 0.3, snail.position.z); cord.position.copy(hook); cord.scale.set(1.35 - gone * 0.3, hook.distanceTo(tail), 1.35 - gone * 0.3); cord.rotation.z = Math.atan2(hook.x - tail.x, tail.y - hook.y);
    // Het publiek kijkt als één vogel mee, behalve als er een speler langskomt. Dan is die interessanter.
    const player = near(p.center, 9); eyes.copy(player ? passer : snail.position); birds.forEach((b, i) => { b.watch = i === 3 && !player && t < 9.4 ? null : eyes; });
    clerk.watch = t > 7 && t < 9.5 ? snail.position : null; snail.act = t > 9.5 && t < 12 ? 'sleep' : 'idle';
    if (round.hits(5.3)) snail.emote('druppel', 1.5);
    if (round.hits(7.3)) { kit.puffs.burst(tail.setY(tail.y + 0.3), { count: 6, size: 0.28, speed: 2.2, upright: true }); clerk.hop(0.12); }
    birds.forEach((b, i) => { if (round.hits(7.5 + i * 0.09)) b.hop(0.16); });
    if (round.hits(8)) birds[1].emote('lach', 1.4);
    if (round.hits(10)) snail.emote('zzz', 1.8);
  });
}
