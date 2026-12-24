import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BPM } from '../../life/acts';
import { BEAM, deck, IRON, lampions, ORANGE, pole, RED, shade, TEAL, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { rounded } from '../../stationKit';
import { arch, Decor, part, ring, Round, track } from './decor';

const STEEL = 0xa9c6ea, STRAW = 0xf4cf74, BEAT = 60 / BPM;

/**
 * Repetitie van strandband De Valse Noot. Steelpan en sambaballen spelen netjes samen uit, en dan komt de trompet:
 * precies te laat, en zo hard dat de hoed van de enige toehoorder eraf vliegt.
 */
export function band(kit: Kit) {
  const X = -23.9, Z = 31.5, y = 1.86, p = kit.place(X, Z, 6, { y: y + 2 }), d = new Decor(p), round = new Round(24 * BEAT, 2), { big, small, lit } = d;
  d.letters(512, { naam: { w: 512, h: 150, draw: (g, w, h) => {
    const face = '"Cherry Bomb One", "Arial Rounded MT Bold", sans-serif'; let px = h * 0.86; g.font = `${px}px ${face}`; px *= Math.min(1, w * 0.95 / g.measureText('De Valse Noot').width); g.font = `${px}px ${face}`;
    g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#ef4a3c'; g.fillText('De Valse Noot', 0, h * 0.03);
  } } });

  // Podium van sloophout, met een oud zeil als achterdoek
  deck(big, { x: X, y, z: Z }, 5.6, 2.7, 1.6); big.block(5.6, 0.42, 0.14, shade(TEAL, 0.94), { x: X, y: y - 0.24, z: Z + 1.34 }, 0.04);
  for (const s of [-1, 1]) pole(big, 3.5, { x: X + s * 2.62, y: y - 0.2, z: Z - 1.05, rz: s * -0.03 }, 0.14); big.block(5.5, 0.15, 0.15, BEAM, { x: X, y: y + 3.02, z: Z - 1.05 }, 0.05);
  lampions(small, lit, V(X - 2.62, y + 3.2, Z - 0.9), V(X + 2.62, y + 3.2, Z - 0.9), { sag: 0.34, n: 4, colors: [YELLOW, ORANGE, YELLOW, RED] });
  const sail = d.part((j) => { j.slab(rounded(4.7, 2.36, 0.12), 0.09, WHITE, { y: -1.22 }, 0.03, 0); j.block(4.7, 0.2, 0.12, RED, { y: -2.26 }, 0.04); for (const x of [-2, -1, 0, 1, 2]) j.block(0.12, 0.26, 0.24, YELLOW, { x: x * 1.05, y: -0.02 }, 0.04); }, { x: X, y: y + 2.98, z: Z - 0.98 });
  d.text('naam', rounded(4.1, 1.2, 0.1), { x: X, y: y + 2.12, z: Z - 0.92 });

  // Steelpan: een oliedrum met geklopte noten, wijd genoeg om een kokosnoot in te verstoppen
  const pan = { x: X - 0.55, y, z: Z + 0.2, rx: 0.2 }; big.at(pan, () => {
    big.turned([[0.62, 0.34], [0.72, 0.4], [0.74, 0.82], [0.8, 0.84], [0.8, 0.92], [0.71, 0.93], [0.58, 0.84], [0.3, 0.76], [0, 0.74]], [TEAL, TEAL, TEAL, YELLOW, YELLOW, STEEL, STEEL, shade(STEEL, 1.1), shade(STEEL, 1.1)], {}, 22);
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; big.blob(V(Math.cos(a) * 0.48, 0.83, Math.sin(a) * 0.48), [0.15, 0.03, 0.12], () => new Color(shade(STEEL, 0.8)), { n: 4, m: 10 }); } big.blob(V(0, 0.75, 0), [0.17, 0.03, 0.17], () => new Color(shade(STEEL, 0.8)), { n: 4, m: 10 });
  });
  for (const s of [-1, 1]) big.block(0.13, 0.95, 0.13, IRON, { x: pan.x + s * 0.62, y: y + 0.4, z: pan.z, rz: s * 0.22 }, 0.03);
  // Kratten: zo kijkt de een over zijn pan heen, en voelt de ander zich een solist
  big.block(1.0, 0.44, 0.7, BEAM, { x: pan.x, y: y + 0.22, z: Z - 0.62 }, 0.05); big.block(0.96, 0.34, 0.8, YELLOW, { x: X + 1.75, y: y + 0.17, z: Z - 0.1 }, 0.05); big.block(0.7, 0.36, 0.1, shade(YELLOW, 1.12), { x: X + 1.75, y: y + 0.17, z: Z + 0.32 }, 0.03);

  const hat = d.part((j) => { j.turned([[0, -0.02], [0.4, -0.05], [0.66, -0.07], [0.74, -0.02], [0.62, 0.03], [0.42, 0.03], [0.4, 0.14], [0.38, 0.27], [0.24, 0.34], [0, 0.35]], [STRAW, STRAW, STRAW, STRAW, STRAW, RED, RED, STRAW, STRAW, STRAW], {}, 18); });
  d.done();

  const drum = kit.life.add('kokko', { at: [pan.x, y + 0.44, Z - 0.6], hold: 'trommel', act: 'music', look: 0, busy: true }), maracas = kit.life.add('zaadje', { at: [X - 1.95, y, Z + 0.35], hold: 'maracas', act: 'music', yaw: 0.25, look: 1, busy: true, scale: 1.05 });
  const horn = kit.life.add('pinguin', { at: [X + 1.75, y + 0.34, Z - 0.12], hold: 'trompet', yaw: -0.45, busy: true }), fan = kit.life.add('kokko', { at: [X + 1.05, Z + 2.02], yaw: 2.6, act: 'sit', look: 3 });
  const bell = new Vector3(X + 1.35, y + 1.05, Z + 0.62), sour = new Vector3(X + 1.75, y + 0.5, Z), head = new Vector3(X + 1.05, kit.terrain.height(X + 1.05, Z + 2.02) + 0.94, Z + 2.02);
  const flap = track(0, 0, 17.2 * BEAT, 0, 17.5 * BEAT, -0.32, 18.1 * BEAT, 0.16, 18.8 * BEAT, -0.1, 19.6 * BEAT, 0.04, 20.4 * BEAT, 0);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), b = t / BEAT, plays = b < 15.6, late = b > 17.2 && b < 19.2, hush = b > 19.2 && b < 22.4, f = part(b, 17.35, 20.6), k = arch(f);
    drum.act = plays ? 'music' : b < 17.2 ? 'cheer' : 'idle'; maracas.act = drum.act; horn.act = late ? 'music' : 'idle';
    drum.watch = maracas.watch = fan.watch = b > 17.4 && b < 22 ? sour : null; horn.watch = hush ? head : null;
    sail.rotation.x = flap(t); hat.position.set(head.x - k * 0.35, head.y + k * 1.9, head.z + k * 0.25); hat.rotation.set(k * 0.3, f * Math.PI * 4 + 0.3, -0.1 - ring(b - 20.6, 9, 2) * 0.14);
    if (round.hits(17.3 * BEAT)) { kit.puffs.burst(bell, { count: 6, size: 0.3, speed: 2.6, ring: 0.2, up: 0.8, upright: true }); horn.emote('noot', 1.1); fan.hop(0.2); }
    if (round.hits(20.2 * BEAT)) horn.emote('druppel', 1.6);
    if (round.hits(22.5 * BEAT)) drum.emote('lach', 1);
  });
}
