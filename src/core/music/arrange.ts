import type { Drum, Voice } from './samples';
import type { BassStyle, Song } from './songs';
import { below, chord, melody, random, scaleFor, voicing, type Chord } from './theory';

/** Eén aanslag: tijd en duur in seconden vanaf het begin van de ronde. `len` 0 = laten uitklinken. */
export interface Hit { t: number; voice: Voice; midi: number; vel: number; len: number }
export interface Round { hits: Hit[]; seconds: number; keys: { t: number; key: number }[] }

/** Baslijnen: [zestiende, toon, lengte]. R = grondtoon, 5 = kwint, o = octaaf, n = halve of hele stap onder de volgende grondtoon. */
const BASS: Record<BassStyle, [number, 'R' | '5' | 'o' | 'n', number, number][]> = {
  calypso: [[0, 'R', 5, 0.9], [6, '5', 2, 0.7], [8, 'R', 5, 0.8], [14, 'n', 2, 0.65]],
  bossa: [[0, 'R', 6, 0.9], [6, 'R', 2, 0.55], [8, '5', 6, 0.8], [14, 'n', 2, 0.55]],
  half: [[0, 'R', 7, 0.9], [8, '5', 5, 0.7], [14, 'n', 2, 0.6]],
  drive: [[0, 'R', 3, 0.95], [3, 'R', 2, 0.6], [6, 'o', 2, 0.75], [8, 'R', 2, 0.85], [11, '5', 2, 0.65], [14, 'n', 2, 0.75]],
  pedal: [[0, 'R', 3, 0.95], [3, 'R', 3, 0.6], [6, 'R', 2, 0.7], [10, 'R', 2, 0.6], [12, 'o', 2, 0.7]],
  long: [[0, 'R', 14, 0.85]],
};
/** Zoveel zestienden klinkt een slagakkoord maximaal door. */
const RING = 5;
/** Losse handjes: zoveel seconden (standaardafwijking) wijkt een speler af van de maat. */
const LOOSE: Partial<Record<Voice, number>> = { kick: 0.002, bass: 0.004, flute: 0.009, strings: 0 };

/** Schrijft één ronde van een nummer helemaal uit. `pass` telt de rondes: elke ronde wisselen de solisten en vallen de toevalligheden anders. Alleen de eerste keer hoort het intro erbij. */
export function arrange(song: Song, pass: number, intro = false): Round {
  const rnd = random(1000 + pass * 77), unit = 60 / song.bpm / 4, hits: Hit[] = [], keys: Round['keys'] = [];
  const gauss = () => rnd() + rnd() + rnd() - 1.5;
  let start = 0, voiced: number[] | null = null;
  const put = (at: number, voice: Voice, midi: number, vel: number, len = 0, late = 0) => {
    const swung = at + (Math.round(at) % 2 && Number.isInteger(at) ? song.swing : 0);
    hits.push({ t: Math.max(0, swung * unit + late + gauss() * (LOOSE[voice] ?? 0.005)), voice, midi, vel: Math.min(1, vel * (1 + gauss() * 0.14)), len: len * unit });
  };
  for (const s of song.sections.slice(intro ? 0 : song.loopFrom)) {
    const up = s.up ?? 0, bars = s.chords.split('|').map((b) => b.trim().split(/\s+/).map(chord)), end = bars.length * 16;
    const at = (u: number): Chord => { const bar = bars[Math.min(bars.length - 1, Math.floor(u / 16))]; return bar[Math.floor((u % 16) / 16 * bar.length)]; };
    /** Akkoordwisselingen: [begin, lengte, akkoord, ligging]. */
    const changes: [number, number, Chord, number[]][] = [];
    bars.forEach((bar, b) => bar.forEach((c, i) => { voiced = voicing(c, 60, voiced); changes.push([b * 16 + i * 16 / bar.length, 16 / bar.length, c, voiced]); }));
    for (const [u, , c] of changes) keys.push({ t: (start + u) * unit, key: (scaleFor(c, s.key ?? song.key) + up) % 12 });
    const shape = (u: number) => { let v = changes[0][3]; for (const c of changes) if (c[0] <= u) v = c[3]; return v; };
    const each = (pattern: string, fn: (u: number, force: number) => void) => { for (let u = 0; u < end; u++) { const c = pattern[u % pattern.length]; if (c !== '.') fn(u, +c / 9); } };
    const next = (u: number) => changes.find((c) => c[0] > u)?.[0] ?? end;

    if (s.lead) {
      const { on, notes, second, level = 1 } = s.lead, solo = Array.isArray(on) ? on[pass % on.length] : on, partner = second === solo ? 'kalimba' : second;
      for (const n of melody(notes)) {
        // Een klokkenspel klinkt pas een octaaf hoger als een klokkenspel.
        if (solo === 'bell') n.midi += 12;
        // Zinnen ademen: zware tellen iets sterker, korte tussennoten zachter.
        const force = (n.at % 8 === 0 ? 0.92 : n.at % 4 === 0 ? 0.84 : 0.76) * (n.len < 3 ? 0.92 : 1) * level;
        put(start + n.at, solo, n.midi + up, force, sustained(solo) ? n.len * 0.94 : Math.max(n.len + 1, 5), 0.006);
        if (partner) put(start + n.at, partner, below(n.midi, at(n.at)) + up, force * 0.5, sustained(partner) ? n.len * 0.9 : Math.max(n.len, 4), 0.014);
      }
    }
    if (s.answer) for (const n of melody(s.answer.notes)) put(start + n.at, s.answer.on, n.midi + up, 0.6, sustained(s.answer.on) ? n.len : n.len + 4, 0.008);
    if (s.strum) {
      const [voice, pattern] = s.strum;
      each(pattern, (u, force) => {
        const v = shape(u), upstroke = u % 4 === 2 || u % 2 === 1, order = upstroke ? [...v].reverse() : v, len = Math.min(RING, next(u) - u), gap = 0.011 + rnd() * 0.006;
        // Opslagen raken alleen de bovenste snaren.
        order.slice(0, upstroke ? 3 : 4).forEach((m, i) => put(start + u, voice, (voice === 'uke' && m < 60 ? m + 12 : m) + up, force * (1 - i * 0.08), len, i * gap));
      });
    }
    if (s.picking) { const [voice, pattern] = s.picking, high = voice === 'nylon' ? 0 : 12; each(pattern, (u, digit) => { const v = shape(u), i = Math.round(digit * 9) - 1; put(start + u, voice, v[i % v.length] + high + up, u % 4 === 0 ? 0.55 : 0.4, 6); }); }
    if (s.stabs) { const [voice, pattern] = s.stabs; each(pattern, (u, force) => shape(u).slice(1).forEach((m) => put(start + u, voice, m + 12 + up, force * 0.75, 1.6))); }
    if (s.pad) for (const [u, len, , v] of changes) v.forEach((m) => put(start + u, 'strings', m + up, s.pad!, len, -0.03));
    if (s.bass) {
      for (const [u, tone, len, force] of Array.from({ length: bars.length }, (_, b) => BASS[s.bass!].map(([p, ...rest]) => [b * 16 + p, ...rest] as const)).flat()) {
        const c = at(u), here = low(c.bass), fifth = c.tones.includes(7) ? 7 : 6, after = low((at((u + 2) % end)).bass);
        // De kwint ligt onder de grondtoon als dat past, zodat de lijn niet springt.
        const midi = tone === 'R' ? here : tone === 'o' ? here + 12 : tone === '5' ? low(c.root) + (low(c.root) + fifth > 45 ? fifth - 12 : fifth) : after === here ? here + (low(c.root) + fifth > 45 ? fifth - 12 : fifth) : after + (after < here ? 2 : -1);
        // Een bas onder f1 hoor je op een telefoon niet meer.
        put(start + u, 'bass', (midi < 29 ? midi + 12 : midi) + up, force, len * 0.95);
      }
    }
    const groove = song.grooves[s.groove ?? ''] ?? {}, fillFrom = s.fill ? end - 8 : end;
    for (const [drum, pattern] of Object.entries(groove) as [Drum, string][]) each(pattern, (u, force) => {
      // Tijdens de roffel zwijgen de trommels; zachte tussenslagen vallen er af en toe tussenuit.
      if ((u >= fillFrom && drum !== 'shaker' && drum !== 'kick') || (force < 0.4 && drum !== 'shaker' && rnd() < 0.25)) return;
      put(start + u, drum, 60 + gauss() * 0.3, force ** 1.3);
    });
    if (s.fill) [...'4.5.6678'].forEach((c, i) => { if (c !== '.') { put(start + end - 8 + i, (['bongo', 'bongo', 'congaHigh', 'congaHigh', 'congaHigh', 'bongo', 'congaLow', 'congaLow'] as const)[i], 60, +c / 9); } });
    if (s.crash) put(start, 'crash', 60, 0.7);
    if (s.swell) put(start + end, 'swell', 60, 0.7, 0, -1.5);
    start += end;
  }
  hits.sort((a, b) => a.t - b.t);
  return { hits, seconds: start * unit, keys };
}

const low = (pc: number) => 31 + ((pc - 31) % 12 + 12) % 12;
export const sustained = (v: Voice) => v === 'flute' || v === 'brass' || v === 'strings';
