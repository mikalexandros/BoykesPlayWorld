import { Mesh } from 'three';
import { clamp } from '../../../core/noise';
import { BANDS } from '../../../core/music/bands';
import { melody } from '../../../core/music/theory';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { BEAM, CREAM, DARK, PILE, shade, stool, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { visitor } from '../kloof/ritme';
import { Crystals, CRYSTAL, CYAN, MAGENTA, PIPES, SONG, VIOLET, WAVE } from './kristal';

/** Rij pijpen van laag (lang, links) naar hoog. De kist waar ze in staan ligt op `BASE` en draait een stukje mee met de wand. */
const MID = { x: 24.1, z: -10.55 }, TURN = -0.17, GAP = 0.52, BASE = 6.15, WIDE = GAP * (PIPES - 1);
/** De eerste vier maten van het grotlied in zestienden, dan het slotakkoord, en dan wordt het stil. */
const { bpm, sections } = BANDS.grot, BEAT = 60 / bpm / 4, PHRASE = 64 * BEAT, EVERY = PHRASE + 4.6;
const SCALE = [62, 64, 65, 67, 69, 71, 72, 74, 76, 77], pipeOf = (midi: number) => SCALE.reduce((best, m, i) => (Math.abs(m - midi) < Math.abs(SCALE[best] - midi) ? i : best), 0);
const NOTES = melody(sections[1].tune ?? '').filter((n) => n.at < 64).map((n) => ({ at: n.at * BEAT, len: Math.max(0.42, n.len * BEAT), pipe: pipeOf(n.midi) }));

/** Kristalorgel: elke pijp licht op bij zijn eigen noot uit het grotlied, en bij het slotakkoord antwoordt de hele grot. */
export function buildOrgan(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), on = (u: number, back = 0) => ({ x: MID.x + u * Math.cos(TURN) + back * Math.sin(TURN), z: MID.z - u * Math.sin(TURN) + back * Math.cos(TURN) });
  const place = kit.place(MID.x + 0.6, -10.2, 5, { y: 7 }), pipes = new Crystals(), j = new Joiner(), gold = new Joiner(); WAVE.value.x = MID.x;
  for (let i = 0; i < PIPES; i++) {
    const { x, z } = on(i * GAP - WIDE / 2, -0.25 * Math.sin(i / (PIPES - 1) * Math.PI));
    pipes.shard(V(x, BASE + 0.1, z), V((i - 4.5) * 0.008, 1, 0.03), 5.1 - i * 0.33, 0.31, i < 3 ? VIOLET : i < 7 ? CYAN : MAGENTA, i + 3, i + 1);
    gold.turned([[0.36, -0.05], [0.42, 0.02], [0.42, 0.2], [0.35, 0.28], [0.3, 0.28]], YELLOW, { x, y: BASE + 0.12, z }, 14);
  }
  j.block(WIDE + 1.0, 0.62, 1.15, BEAM, { ...on(0), y: BASE - 0.12, ry: TURN }, 0.12); j.block(WIDE + 1.2, 0.16, 1.3, shade(WOOD, 1.05), { ...on(0), y: BASE + 0.2, ry: TURN }, 0.05);
  for (const u of [-WIDE / 2, 0, WIDE / 2]) { const { x, z } = on(u, 0.3), y = H(x, z) - 0.3; j.block(0.42, BASE - y, 0.42, PILE, { x, y: (BASE + y) / 2 - 0.1, z, ry: TURN }, 0.09); }

  // Speeltafel met twee rijen toetsen; de organist zit er opzij achter, zodat je zijn gezicht ziet
  const desk = { x: 22.95, z: -9.75 }, floor = H(desk.x, desk.z);
  j.at({ ...desk, y: floor, ry: Math.PI / 2 + 0.35 }, () => {
    j.block(1.5, 1.0, 0.75, BEAM, { y: 0.48 }, 0.1, 0.94); j.block(1.66, 0.14, 0.9, WOOD, { y: 1.0 }, 0.05); j.block(1.5, 0.62, 0.2, BEAM, { y: 1.32, z: 0.3 }, 0.07);
    for (const [y, z] of [[1.1, -0.26], [1.24, -0.02]]) for (let i = 0; i < 8; i++) j.block(0.155, 0.09, 0.3, i % 3 === 1 ? shade(DARK, 0.7) : CREAM, { x: (i - 3.5) * 0.17, y, z }, 0.025);
  });
  stool(j, { x: desk.x - 1.15, y: floor, z: desk.z + 0.35 }, shade(WOOD, 0.9), 0.42);
  // Trapje voor het koor: de kleinste staat het hoogst
  const steps = [[24.7, -9.35, 0], [25.6, -9.3, 0.34], [26.45, -9.05, 0.66]] as const; for (const [x, z, y] of steps) if (y) j.block(0.95, y + 0.3, 0.9, y > 0.4 ? WOOD : shade(WOOD, 0.86), { x, y: H(x, z) + y / 2 - 0.15, z }, 0.07);
  const wood = new Mesh(j.build(), MAT.prop), rings = new Mesh(gold.build(), MAT.gold), glass = new Mesh(pipes.build(), CRYSTAL); wood.castShadow = wood.receiveShadow = true; place.add(wood, glass, place.detail(rings, 90));

  const player = kit.life.add('mol', { at: [desk.x - 1.15, floor + 0.44, desk.z + 0.35], yaw: Math.PI / 2 - 0.25, look: 3, act: 'work', hat: 'conducteur' });
  const choir = steps.map(([x, z, y], i) => kit.life.add('mol', { at: [x, H(x, z) + y, z], yaw: -0.25 - i * 0.12, look: i, scale: 1 - i * 0.09, act: 'music' }));
  const seen = visitor(26, -6.5, 5), song = SONG.value; let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), hello = seen(time), end = t - PHRASE;
    song.fill(0);
    for (const n of NOTES) { const k = t - n.at; if (k > 0 && k < n.len + 0.5) song[n.pipe + 1] = Math.max(song[n.pipe + 1], clamp(k / 0.05) * clamp((n.len + 0.5 - k) / 0.55)); }
    // Slotakkoord: eerst om en om, dan allemaal, en de golf loopt de grot in.
    for (let i = 0; i < PIPES; i++) {
      if (end > 0 && end < 2.6) song[i + 1] = Math.max(song[i + 1], clamp((end - (i % 3 === 0 ? 0 : 0.18)) / 0.06) * clamp((2.6 - end) / 1.7) * 1.2);
      // Komt er een speler binnen, dan trekt de organist één keer over alle toetsen.
      const k = hello - i * 0.055; if (k > 0 && k < 0.5) song[i + 1] = Math.max(song[i + 1], clamp(k / 0.04) * (1 - k / 0.5));
    }
    if (calm) for (let i = 1; i <= PIPES; i++) song[i] *= 0.45;
    WAVE.value.y = Math.max(0, end - 0.15) * 13; WAVE.value.z = end > 0.15 && end < 3 ? clamp((3 - end) / 2.2) * (calm ? 0.3 : 1) : 0;
    const singing = end < 1.3; for (const c of choir) c.act = singing ? 'music' : 'idle'; player.act = singing ? 'work' : end < 3.4 ? 'cheer' : 'idle';
    if (last < PHRASE && t >= PHRASE) for (const c of choir) c.hop(0.22); if (last < PHRASE + 2.2 && t >= PHRASE + 2.2) choir[1].emote('hart'); last = t;
  });
}
