import type { Drum, Tonal, Voice } from './samples';
import type { BassStyle, Song } from './songs';
import { below, chord, melody, pentatonic, random, scaleFor, voicing, type Chord } from './theory';

/** Eén aanslag. `u` = plek in zestienden, `t` en `len` in seconden vanaf het begin van het stuk op gewoon tempo. `len` 0 = laten uitklinken. */
export interface Hit { u: number; t: number; voice: Voice; midi: number; vel: number; len: number; /** Vanaf welke spanning (0-1) hij klinkt. */ from: number; attack?: number; release?: number }
/** Een uitgeschreven stuk van het nummer. */
export interface Stretch { hits: Hit[]; /** Lengte in zestienden, en hoeveel seconden er één duurt. */ length: number; unit: number; keys: { t: number; key: number }[] }

/** Baslijnen: [zestiende, toon, lengte, sterkte]. R = grondtoon, 5 = kwint, o = octaaf, n = halve of hele stap onder de volgende grondtoon. */
const BASS: Record<BassStyle, readonly (readonly [number, 'R' | '5' | 'o' | 'n', number, number])[]> = {
  calypso: [[0, 'R', 5, 0.9], [6, '5', 2, 0.7], [8, 'R', 5, 0.8], [14, 'n', 2, 0.65]],
  bossa: [[0, 'R', 6, 0.9], [6, 'R', 2, 0.55], [8, '5', 6, 0.8], [14, 'n', 2, 0.55]],
  half: [[0, 'R', 7, 0.9], [8, '5', 5, 0.7], [14, 'n', 2, 0.6]],
  drive: [[0, 'R', 3, 0.95], [3, 'R', 2, 0.6], [6, 'o', 2, 0.75], [8, 'R', 2, 0.85], [11, '5', 2, 0.65], [14, 'n', 2, 0.75]],
  pedal: [[0, 'R', 3, 0.95], [3, 'R', 3, 0.6], [6, 'R', 2, 0.7], [10, 'R', 2, 0.6], [12, 'o', 2, 0.7]],
  // Om en om grondtoon en kwint, zoals bij een loopje, een trein of een hoempaorkest.
  stap: [[0, 'R', 3, 0.95], [4, '5', 3, 0.72], [8, 'R', 3, 0.88], [12, '5', 2, 0.7], [14, 'n', 2, 0.6]],
  hoempa: [[0, 'R', 4, 0.95], [8, '5', 4, 0.82], [14, 'n', 2, 0.55]],
  surf: [[0, 'R', 2, 0.95], [2, 'R', 2, 0.7], [4, 'R', 2, 0.85], [6, '5', 2, 0.7], [8, 'o', 2, 0.9], [10, '5', 2, 0.7], [12, 'R', 2, 0.85], [14, 'n', 2, 0.75]],
  samba: [[0, 'R', 3, 0.8], [3, '5', 1, 0.5], [4, '5', 4, 0.95], [8, 'R', 3, 0.8], [11, '5', 1, 0.5], [12, '5', 3, 0.95], [15, 'n', 1, 0.6]],
  long: [[0, 'R', 14, 0.85]],
};
/** Zoveel zestienden klinkt een slagakkoord maximaal door. */
const RING = 5;
/** Losse handjes: zoveel seconden (standaardafwijking) wijkt een speler af van de maat. */
const LOOSE: Partial<Record<Voice, number>> = { kick: 0.002, bass: 0.004, tuba: 0.004, flute: 0.009, whistler: 0.009, strings: 0, glass: 0, choir: 0.006 };
/** Zoveel halve tonen hoger of lager speelt een instrument de melodie, om in zijn beste register te zitten. */
const SOLO: Partial<Record<Tonal, number>> = { bell: 12, whistler: 12, twang: -12, glass: 12, bubble: 12 };
/** Hetzelfde voor de begeleiding; de rest ligt een octaaf boven de akkoordligging. */
const SIDE: Partial<Record<Tonal, number>> = { nylon: 0, twang: 0, pizz: 0, strings: 0, horn: 0, choir: 0, accordion: 0, bell: 24 };
/** Een lange noot op een staaf, pan of snaar sterft uit; wie erop speelt houdt hem met een tremolo in leven: [vanaf welke lengte, stap, sterkte]. */
const TREMOLO: Partial<Record<Voice, readonly [vanaf: number, stap: number, sterkte: number]>> = { pan: [6, 0.5, 0.26], marimba: [8, 0.5, 0.24], twang: [6, 1, 0.5] };
/** Trommels van de roffel aan het eind van een stuk, en waar ze vallen. */
const ROLL: NonNullable<Song['roll']> = ['4.5.6678', [['bongo', 60], ['bongo', 60], ['congaHigh', 60], ['congaHigh', 60], ['congaHigh', 60], ['bongo', 60], ['congaLow', 60], ['congaLow', 60]]];

const low = (pc: number) => 31 + ((pc - 31) % 12 + 12) % 12;
const LONG = new Set<Voice>(['flute', 'whistler', 'brass', 'horn', 'strings', 'violins', 'accordion', 'glass', 'choir', 'tuba']);
/** Houdt dit instrument een toon aan zolang de noot duurt? */
export const sustained = (v: Voice) => LONG.has(v);

/** Welk deel er na dit deel komt. Het slotdeel blijft bij zichzelf. */
export const after = (song: Song, part: number) => part === song.rest ? part : part + 1 >= (song.rest ?? song.sections.length) ? song.loopFrom : part + 1;

/** Schrijft deel `part` van een nummer uit. `pass` telt de rondes: elke ronde wisselen de solisten en vallen de toevalligheden anders. */
export function arrange(song: Song, pass: number, part: number): Stretch {
  const s = song.sections[part], rnd = random(1000 + pass * 77 + part * 13), unit = 60 / song.bpm / 4, hits: Hit[] = [];
  const gauss = () => rnd() + rnd() + rnd() - 1.5, up = s.up ?? 0;
  const parse = (chords: string) => chords.split('|').map((b) => b.trim().split(/\s+/).map(chord));
  const bars = parse(s.chords), end = bars.length * 16, count = song.sections.length, coming = parse(song.sections[after(song, part)].chords)[0][0];
  const at = (u: number): Chord => { if (u >= end) return s.hold ? bars[0][0] : coming; const bar = bars[Math.floor(u / 16)]; return bar[Math.floor((u % 16) / 16 * bar.length)]; };
  const put = (u: number, voice: Voice, midi: number, vel: number, len = 0, late = 0, more: Partial<Hit> = {}) => {
    const swung = u + (Math.round(u) % 2 && Number.isInteger(u) ? song.swing : 0);
    // Een paar honderdste van een toon verschil per aanslag: anders klinkt snel herhalen als een machine.
    hits.push({ u, t: swung * unit + late + gauss() * (LOOSE[voice] ?? 0.005), voice, midi: midi + (LONG.has(voice) ? 0 : gauss() * 0.04), vel: Math.min(1, vel * (1 + gauss() * 0.14)), len: len * unit, from: 0, ...more });
  };
  /** Akkoordwisselingen: [begin, lengte, akkoord, ligging]. De eerste ligging sluit aan op het laatste akkoord van het vorige deel. */
  const changes: [number, number, Chord, number[]][] = [], before = parse(song.sections[(part + count - 1) % count].chords).at(-1)!.at(-1)!;
  let voiced = voicing(before, 60, null);
  bars.forEach((bar, b) => bar.forEach((c, i) => { voiced = voicing(c, 60, voiced); changes.push([b * 16 + i * 16 / bar.length, 16 / bar.length, c, voiced]); }));
  const keys = changes.map(([u, , c]) => ({ t: u * unit, key: (scaleFor(c, s.key ?? song.key) + up) % 12 }));
  const shape = (u: number) => { let v = changes[0][3]; for (const c of changes) if (c[0] <= u) v = c[3]; return v; };
  const each = (pattern: string, fn: (u: number, force: number) => void) => { for (let u = 0; u < end; u++) { const c = pattern[u % pattern.length]; if (c !== '.') fn(u, +c / 9); } };
  const next = (u: number) => changes.find((c) => c[0] > u)?.[0] ?? end;

  if (s.lead && s.tune) {
    const solo = typeof s.lead === 'string' ? s.lead : s.lead[pass % s.lead.length], second = s.second === solo ? undefined : s.second, high = SOLO[solo] ?? 0, long = sustained(solo), roll = TREMOLO[solo];
    for (const n of melody(s.tune)) {
      // Zinnen ademen: zware tellen iets sterker, korte tussennoten zachter.
      const force = (n.at % 8 === 0 ? 0.92 : n.at % 4 === 0 ? 0.84 : 0.76) * (n.len < 3 ? 0.92 : 1) * (s.level ?? 1), len = long ? n.len * 0.94 : Math.max(n.len + 1, 5);
      put(n.at, solo, n.midi + high + up, force, len, 0.006, long ? { attack: solo === 'violins' || solo === 'choir' || solo === 'glass' ? 0.07 : solo === 'accordion' ? 0.03 : 0 } : {});
      if (roll && n.len >= roll[0]) for (let k = 2; k < n.len - 0.5; k += roll[1]) put(n.at + k, solo, n.midi + high + up, force * roll[2] * (0.7 + 0.6 * Math.sin(Math.PI * k / n.len)), 0.6, 0.006, { release: 0.3 });
      if (s.echo) for (let k = 1; k < 3; k++) put(n.at + s.echo[0] * k, solo, n.midi + high + up, force * s.echo[1] ** k, long ? Math.min(n.len, 3) : 4, 0.006);
      if (second) put(n.at, second, below(n.midi, at(n.at)) + (SOLO[second] ?? 0) + up, force * 0.5, sustained(second) ? n.len * 0.9 : Math.max(n.len, 4), 0.014, sustained(second) ? { attack: 0.03 } : {});
      if (s.double) put(n.at, s.double[0], n.midi + s.double[1] + up, force * s.double[2], sustained(s.double[0]) ? n.len * 0.94 : Math.max(n.len, 4), 0.01, sustained(s.double[0]) ? { attack: 0.05 } : {});
    }
  }
  if (s.answer && s.reply) for (const n of melody(s.reply)) put(n.at, s.answer, n.midi + (SOLO[s.answer] ?? 0) + up, 0.6, sustained(s.answer) ? n.len : n.len + 4, 0.008, sustained(s.answer) ? { attack: 0.03 } : {});

  for (const [how, voice, pattern, from = 0] of s.comp ?? []) {
    const high = (SIDE[voice] ?? 12) + up, more = { from, ...(sustained(voice) ? { attack: 0.012, release: 0.14 } : {}) };
    each(pattern, (u, force) => {
      const v = shape(u);
      if (how === 'slag') {
        const upstroke = u % 4 === 2 || u % 2 === 1, order = upstroke ? [...v].reverse() : v, len = Math.min(RING, next(u) - u), gap = 0.011 + rnd() * 0.006;
        // Opslagen raken alleen de bovenste snaren.
        order.slice(0, upstroke ? 3 : 4).forEach((m, i) => put(u, voice, (voice === 'uke' ? (m < 60 ? m + 12 : m) : m) + up, force * (1 - i * 0.08), len, i * gap, more));
      } else if (how === 'pluk') { const i = Math.round(force * 9) - 1; put(u, voice, v[i % v.length] + (i >= v.length ? 12 : 0) + high, u % 4 === 0 ? 0.44 : 0.32, sustained(voice) ? 1.2 : 6, 0, more); }
      else if (how === 'stoot') v.slice(-3).forEach((m) => put(u, voice, m + high, force * 0.75, sustained(voice) ? 1.4 : 3, 0, more));
      else put(u, voice, low(at(u).bass) + (voice === 'timp' ? 0 : 12) + up, force, 5, 0, more);
    });
  }
  if (s.pad) { const [voice, force] = s.pad; for (const [u, len, , v] of changes) v.forEach((m) => put(u, voice, m + up + (voice === 'glass' ? 12 : 0), force, len, -0.03, { attack: 0.35, release: 0.7 })); }
  if (s.bass) {
    const [voice, style] = s.bass;
    for (let b = 0; b < bars.length; b++) for (const [p, tone, len, force] of BASS[style]) {
      const u = b * 16 + p, c = at(u), here = low(c.bass), fifth = c.tones.includes(7) ? 7 : 6, after = low(at(u + 16 - p).bass);
      // De kwint ligt onder de grondtoon als dat past, zodat de lijn niet springt.
      const under = low(c.root) + (low(c.root) + fifth > 45 ? fifth - 12 : fifth), midi = tone === 'R' ? here : tone === 'o' ? here + 12 : tone === '5' ? under : after === here ? under : after + (after < here ? 2 : -1);
      // Een bas onder f1 hoor je op een telefoon niet meer.
      put(u, voice, (midi < 29 ? midi + 12 : midi) + up, force, len * 0.95, 0, { release: 0.08 });
    }
  }

  const groove = song.grooves[s.groove ?? ''] ?? {}, fillFrom = s.fill ? end - 8 : end, [rollPattern, rollOn] = song.roll ?? ROLL;
  for (const [drum, part] of Object.entries(groove) as [Drum, string | [string, number]][]) {
    const [pattern, from] = typeof part === 'string' ? [part, 0] : part;
    each(pattern, (u, force) => {
      // Tijdens de roffel zwijgen de trommels; zachte tussenslagen vallen er af en toe tussenuit.
      if ((u >= fillFrom && !/shaker|kick|tamb/.test(drum)) || (force < 0.4 && drum !== 'shaker' && drum !== 'brush' && rnd() < 0.25)) return;
      put(u, drum, 60 + gauss() * 0.3, force ** 1.3, 0, 0, { from });
    });
  }
  if (s.fill) [...rollPattern].forEach((c, i) => { if (c !== '.') put(end - 8 + i, rollOn[i][0], rollOn[i][1], +c / 9); });
  // Halverwege een lang stuk een kort zetje, zodat acht maten niet twee keer dezelfde vier zijn.
  if (s.groove && end >= 128 && rnd() < 0.7) [...rollPattern].slice(4).forEach((c, i) => { if (c !== '.') put(end / 2 - 4 + i, rollOn[i + 4][0], rollOn[i + 4][1], +c / 9 * 0.55); });
  if (s.crash) put(0, 'crash', 60, 0.7);
  if (s.swell) put(end - 1.5 / unit, 'swell', 60, 0.7);
  return { hits: hits.sort((a, b) => a.t - b.t), length: end, unit, keys };
}

/** Aanloopje van vier zestienden waarmee een nieuwe bezetting zich meldt, uitkomend op de maatstreep. */
export const pickup = (voice: Tonal, key: number): Pick<Hit, 'voice' | 'midi' | 'vel' | 'attack'>[] => [0, 1, 2, 4].map((step, i) => ({ voice, midi: pentatonic(key, step, (voice === 'twang' || voice === 'horn' ? 48 : 60)) + (SOLO[voice] ?? 0) + (voice === 'twang' ? 12 : 0), vel: 0.34 + i * 0.1, attack: sustained(voice) ? 0.012 : 0 }));
