import { Color, Quaternion } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { BLUE, bowl, cart, crate, CREAM, DARK, deck, GREEN, IRON, ladder, lampion, ORANGE, pole, RED, ROPE, shade, TEAL, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner, type Fit } from '../../stationKit';
import { bench, Cycle, during, ease, nook, part, raise, track, wobble } from './bench';

const GOLD = 0xf7efe0;
/** Eén ronde: springen op de knop, de vonk loopt langs het lont, trillen, omhoog, gesputter, en de proefpijl komt terug waar niemand hem wil. */
const ROUND = 14, PRESS = 2.6, LIFT = 6.4, PEAK = 7.5, CRASH = 8.7, BACK = 11, HOME = 11.8;

/** Vuurpijl op zijn vinnen: `h` is de hoogte van de romp. */
function rocket(j: Joiner, tip: Joiner, h: number, r: number, hex: number, band: number, fin: number, nose: number, f: Fit = {}) {
  j.turned([[r * 0.5, 0], [r * 0.62, 0.02 * h], [r * 0.96, 0.18 * h], [r, 0.3 * h]], [DARK, band, band], f, 22); j.turned([[r, 0.3 * h], [r * 1.06, 0.31 * h], [r * 1.06, 0.36 * h], [r, 0.37 * h], [r * 0.99, 0.84 * h]], [band, band, WHITE, hex], f, 22);
  j.turned([[r * 0.99, 0.84 * h], [r * 1.07, 0.85 * h], [r * 1.07, 0.9 * h], [r * 0.98, 0.91 * h]], band, f, 22); tip.turned([[r * 0.98, 0.9 * h], [r * 1.02, 0.98 * h], [r * 0.86, 1.1 * h], [r * 0.5, 1.24 * h], [r * 0.16, 1.33 * h], [0, 1.34 * h]], nose, f, 22);
  j.at(f, () => { for (let i = 0; i < 3; i++) j.at({ ry: Math.PI / 2 + i * Math.PI * 2 / 3 }, () => j.slab([[r * 0.7, 0.34 * h], [r * 0.7, 0.06 * h], [r * 1.55, -0.1 * h], [r * 1.9, -0.04 * h], [r * 1.72, 0.16 * h]].reverse() as [number, number][], r * 0.34, fin, {}, r * 0.1)); });
}

/** De vuurwerkploeg naast de finish: de grote pijl voor vanavond staat klaar, en een mol test vast een kleintje. */
export function buildCrew(kit: Kit) {
  const o = V(13, 12.6, -50.2), p = kit.place(o.x, o.z, 5.5, { y: 14.5 }), set = nook(p), b = bench(), { j, gold, lit } = b, floor = (x: number, z: number) => kit.terrain.height(o.x + x, o.z + z) - o.y, on = (x: number, z: number, lift = 0) => V(x, floor(x, z) + lift, z);
  // De grote pijl op zijn lanceerplatform, met een kokosnoot als embleem
  const pad = V(1.5, 0.35, -0.7); deck(j, { x: pad.x, y: pad.y, z: pad.z }, 2.7, 2.5, 2.6); j.turned([[0.95, 0], [0.95, 0.16], [0.7, 0.24], [0.66, 0.42]], [IRON, shade(IRON, 1.2), IRON], { x: pad.x, y: pad.y, z: pad.z }, 20);
  const big: Fit = { x: pad.x, y: pad.y + 0.55, z: pad.z }; rocket(j, gold, 2.75, 0.68, CREAM, RED, BLUE, GOLD, big);
  j.at({ ...big, y: big.y! + 1.72, z: pad.z + 0.66 }, () => { j.slab(disc(0.42, 24), 0.12, RED, {}, 0.04); j.slab(disc(0.33, 24), 0.18, 0xab7d45, {}, 0.05); for (const [x, y, r] of [[-0.12, 0.07, 0.055], [0.12, 0.07, 0.055], [0, -0.1, 0.075]]) j.slab(disc(r, 12), 0.05, 0x2c323d, { x, y, z: 0.09 }, 0.015); });
  ladder(j, { x: pad.x - 1.02, y: pad.y, z: pad.z + 0.1, rz: -0.13 }, 2.5, 0.5);
  pole(j, 2.5, { x: pad.x + 1.2, y: pad.y, z: pad.z + 1.05 }, 0.1, WHITE); j.block(0.5, 0.1, 0.1, WHITE, { x: pad.x + 1, y: pad.y + 2.36, z: pad.z + 1.05 }, 0.03); lampion(j, lit, { x: pad.x + 0.82, y: pad.y + 2.32, z: pad.z + 1.05 }, YELLOW, 1.1);
  // Kar vol kleintjes
  const load = on(-2.5, -1.5); j.at({ x: load.x, y: load.y, z: load.z, ry: 0.35 }, () => { cart(j, {}, 1.7, GREEN); [[-0.52, RED, YELLOW], [-0.16, YELLOW, RED], [0.2, TEAL, WHITE], [0.54, ORANGE, BLUE]].forEach(([x, hex, nose], i) => rocket(j, j, 0.72, 0.15, hex, WHITE, shade(nose, 0.94), nose, { x, y: 0.7, z: (i % 2) * 0.26 - 0.13, rz: (i - 1.5) * -0.09 })); });
  // Doos met de grote rode knop, en een emmer voor de proefpijl
  const box = on(-1.75, 1.05), pot = on(0.95, 1.55), hole = on(-0.35, 2.15); j.at({ x: box.x, y: box.y, z: box.z, ry: 0.25 }, () => { j.block(0.98, 0.52, 0.8, YELLOW, { y: 0.24 }, 0.08); j.block(1.06, 0.12, 0.88, IRON, { y: 0.5 }, 0.05); for (const x of [-0.34, 0, 0.34]) j.slab([[-0.09, -0.2], [0.05, -0.2], [0.13, 0.12], [-0.01, 0.12]], 0.03, IRON, { x, y: 0.26, z: 0.41 }, 0.01); });
  bowl(j, { x: pot.x, y: pot.y - 0.05, z: pot.z }, 0.42, TEAL, 0xe2d2b5); const shelter = on(-3.1, 0.35); crate(j, { x: shelter.x, y: shelter.y - 0.06, z: shelter.z, ry: 0.3 }, { w: 1.05, h: 0.72, d: 0.6 });
  const fuse = (t: number) => { const x = box.x + 0.5 + (pot.x - box.x - 0.72) * t, z = box.z + 0.1 + (pot.z - box.z) * t + 0.42 * Math.sin(t * Math.PI * 2) * (1 - t * 0.3); return on(x, z, 0.06 + Math.max(0, t - 0.9) * 2.6); };
  j.tube(fuse, () => 0.055, (t) => new Color(Math.floor(t * 22) % 2 ? ROPE : RED), 44, 7); raise(set, b, o);

  const red = new Joiner(); red.turned([[0.26, -0.1], [0.27, 0.06], [0.2, 0.14], [0, 0.17]], RED, {}, 18); const button = part(set, red.build()), top = box.clone().add(o).add(V(0, 0.6, 0));
  const shot = new Joiner(); shot.at({ y: -0.1 }, () => rocket(shot, shot, 0.76, 0.19, RED, YELLOW, TEAL, YELLOW)); const pijl = part(set, shot.build()), nest = pot.clone().add(o).add(V(0, 0.42, 0)), down = hole.clone().add(o).add(V(0, 0.62, 0)), high = nest.clone().add(V(-1.7, 3.9, -0.3));
  const spark = part(set, sparkle(), MAT.glow), { life, puffs } = kit; spark.castShadow = false;
  const boss = life.add('mol', { at: V(box.x - 0.05, box.y + 0.02, box.z - 0.78).add(o), yaw: 0.3, hat: 'helm', look: 0, busy: true }), mate = life.add('mol', { at: hole.clone().add(o), yaw: 0.5, hat: 'helm', look: 2, scale: 0.94, busy: true }), timid = life.add('kokko', { at: V(shelter.x - 0.12, shelter.y, shelter.z - 0.72).add(o), yaw: 0.35, look: 3, busy: true });
  const clock = new Cycle(ROUND, 9), at = V(0, 0, 0), ground = timid.position.y, axis = V(0, 0, 1), turn = new Quaternion(), stand = boss.position.clone(), perch = V(box.x, box.y + 0.62, box.z - 0.1).add(o); let trail = 0;
  p.animate((dt, time) => {
    const t = clock.tick(time), calm = reducedMotion(), land = PRESS + 0.42, burn = during(t, land + 0.1, LIFT - 1.1), shake = during(t, LIFT - 1.1, LIFT);
    // De baas neemt een aanloop en springt met zijn hele gewicht op de knop
    const jump = during(t, PRESS, land), off = during(t, 4.3, 4.7); boss.position.lerpVectors(stand, perch, ease(jump) * (1 - ease(off))).y += (Math.sin(Math.PI * jump) * 0.55 + Math.sin(Math.PI * off) * 0.25) * (calm ? 0 : 1);
    button.position.copy(top); button.position.y -= 0.11 * (during(t, land - 0.03, land + 0.02) - during(t, 4.35, 4.6));
    if (clock.at(1.4)) { boss.emote('uitroep', 1); boss.act = 'wave'; } if (clock.at(PRESS - 0.05)) boss.act = 'cheer'; if (clock.at(land + 0.3)) boss.act = 'idle'; if (clock.at(land)) puffs.burst(top, { count: 5, size: 0.14, speed: 1.8, up: 0.4, ring: 0.3, life: 0.4 });

    spark.visible = burn > 0 && burn < 1; if (spark.visible) { spark.position.copy(fuse(burn)).add(o); spark.scale.setScalar(0.85 + 0.35 * Math.sin(time * 31)); spark.rotation.z = time * 7; if ((trail -= dt) < 0) { trail = 0.16; puffs.burst(spark.position, { count: 1, size: 0.11, speed: 0.3, up: 0.8, ring: 0.02, life: 0.5, color: 0xecd7b1 }); } }
    // Omhoog, sputteren, en met zijn neus naar beneden terug: precies op de plek van de tweede mol
    const up = during(t, LIFT, PEAK), fall = during(t, PEAK + 0.15, CRASH), toss = during(t, BACK, HOME), tremble = shake > 0 && shake < 1 && !calm ? Math.sin(time * 58) * 0.035 * shake : 0;
    if (t < CRASH) pijl.position.lerpVectors(nest, high, 1 - (1 - up) ** 2.4); if (fall) pijl.position.lerpVectors(high, down, fall).setY(high.y + (down.y - high.y) * fall * fall); if (toss) pijl.position.lerpVectors(down, nest, ease(toss)).y += Math.sin(Math.PI * toss) * 1.5;
    if (t >= HOME || t < LIFT) pijl.position.copy(nest); pijl.position.x += tremble; pijl.position.y += Math.abs(tremble) * 0.6; if (calm) pijl.position.copy(nest);
    const lean = calm ? 0 : t < PEAK ? 0 : t < CRASH ? ease(during(t, PEAK - 0.1, PEAK + 0.55)) * (Math.PI + 0.25) : t < BACK ? Math.PI + 0.25 + wobble(t - CRASH, 26, 5) * 0.3 : (Math.PI + 0.25) * (1 - toss) + wobble(t - HOME, 15, 4) * 0.2; pijl.quaternion.copy(turn.setFromAxisAngle(axis, lean));
    if (shake > 0 && t < PEAK && (trail -= dt) < 0) { trail = t < LIFT ? 0.3 : 0.07; puffs.burst(at.copy(pijl.position).setY(pijl.position.y - 0.15), { count: t < LIFT ? 3 : 2, size: t < LIFT ? 0.14 : 0.2, speed: t < LIFT ? 1.5 : 0.4, up: 0.2, ring: 0.12, life: 0.7, drag: 2 }); }
    if (clock.at(LIFT)) puffs.burst(nest, { count: 8, size: 0.26, speed: 2.8, up: 0.5, ring: 0.3, life: 0.6 }); if (clock.at(PEAK) || clock.at(PEAK + 0.25)) puffs.burst(high, { count: 3, size: 0.16, speed: 0.7, up: 0.3, ring: 0.1, life: 0.7, color: 0xb7c6d3, drag: 2 }); if (clock.at(CRASH)) puffs.burst(at.copy(hole).add(o), { count: 7, size: 0.22, speed: 2.4, up: 0.8, ring: 0.3, life: 0.5, color: 0xf2ece2 });

    mate.visible = calm || t < CRASH - 0.45 || t > BACK - 0.12; if (clock.at(PEAK + 0.1)) mate.emote('uitroep', 0.7); if (clock.at(BACK + 0.1)) mate.act = 'cheer'; if (clock.at(HOME + 0.2)) mate.act = 'idle'; if (clock.at(HOME + 0.35)) mate.emote('druppel', 1.3);
    if (clock.at(CRASH + 0.7)) boss.emote('druppel', 1.3); if (clock.at(CRASH + 1)) timid.emote('lach', 1.4);
    const duck = track(t, [[1.7, 0], [2.1, 1], [LIFT - 1.5, 1], [LIFT - 1.2, 0.55], [LIFT - 0.1, 0.55], [LIFT, 1], [CRASH + 0.3, 1], [CRASH + 0.7, 0]]); timid.act = duck > 0.3 ? 'sit' : 'idle'; timid.position.y = ground - duck * 0.12;
    for (const w of [boss, mate, timid]) w.watch = spark.visible ? spark.position : t > LIFT - 1.1 && t < CRASH + 0.4 ? pijl.position : null;
  });
}
/** Het vonkje aan het lont: een ster van drie dikke ruiten. */
function sparkle() { const j = new Joiner(); for (let i = 0; i < 3; i++) j.slab([[0.32, 0], [0, 0.1], [-0.32, 0], [0, -0.1]], 0.08, i ? ORANGE : 0xf2eadb, { rz: i * Math.PI / 3, z: i ? 0 : 0.03 }, 0.015); return j.build(); }
