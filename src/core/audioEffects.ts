import type { Bank } from './music/bank';
import { sound, type Mixer, type Play } from './music/mixer';
import { loops, tuned, type Tonal, type Voice } from './music/samples';
import { pentatonic } from './music/theory';
import type { Sound } from './audio';

/** Kleinste tijd tussen twee dezelfde effecten: bij snel tikken of vier klimmers blijft het een ritme in plaats van een ratel. */
const GAP: Partial<Record<Sound, number>> = { hover: 0.05, tick: 0.028, climb: 0.045, dice: 0.07, step: 0.05, chirp: 0.06, crowd: 0.25, aww: 0.25, gasp: 0.25, whistle: 0.4, chug: 0.06, firework: 0.05, rocket: 0.05 };
const MAX_VOICES = 72;
const CHIRPS = ['kokko', 'krab', 'pinguin', 'zeehond', 'zaadje', 'slak', 'schaap', 'mol', 'vonk', 'toekan'] as const;
/** De eigen toonhoogte van elk stemmetje. */
const PITCH: Record<typeof CHIRPS[number], number> = { kokko: 69, krab: 76, pinguin: 65, zeehond: 60, zaadje: 84, slak: 62, schaap: 67, mol: 57, vonk: 81, toekan: 59 };
const GROUND = ['sand', 'grass', 'plank', 'stone'] as const;
const CHEERS = ['jee', 'jee', 'hoera', 'hoera', 'woe', 'joehoe', 'hee'] as const;

/** Wat er meteen moet zijn bij de allereerste tik, en alles wat de effecten verder nodig hebben. */
export const FIRST_VOICES: [Voice, number][] = [['shell', 60], ['drop', 60], ...[60, 63, 66, 69, 72, 75].map((m): [Voice, number] => ['marimba', m])];
export const EFFECT_VOICES: [Voice, number][] = [
  ...(['shell', 'knock', 'drop', 'block', 'coconut', 'congaLow', 'congaHigh', 'whoosh', 'splash', 'shaker', 'clap', 'shimmer', 'crash', 'swell', 'applause', 'taiko', 'tom', 'rim', 'snare', 'leaves', 'steam', 'sign', 'puff', 'punch', 'plop', 'fizz', 'boom', 'roffel', 'hap', 'oh', 'ach', 'och', 'giggle', ...CHIRPS, ...GROUND, ...new Set(CHEERS)] as const).map((v): [Voice, number] => [v, 60]),
  ...(['marimba', 'kalimba', 'pan'] as const).flatMap((v) => Array.from({ length: 12 }, (_, i): [Voice, number] => [v, 60 + i * 3])),
  ...[84, 87, 90, 93, 96, 99, 102, 105].map((m): [Voice, number] => ['bell', m]), ...[72, 75, 78, 81, 84].map((m): [Voice, number] => ['flute', m]),
  ...[55, 58, 61, 64, 67, 70, 73, 76, 79, 82].map((m): [Voice, number] => ['brass', m]), ...[60, 63, 66, 69, 72, 75, 78, 81].map((m): [Voice, number] => ['toot', m]), ...[36, 39, 42, 45].map((m): [Voice, number] => ['timp', m]),
];

const rnd = (a: number, b: number) => a + Math.random() * (b - a), pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const unit = (x: number) => Math.min(1, Math.max(0, x)), wheel = (x: number, n: number) => ((Math.round(x) % n) + n) % n;

/** Korte effecten van hout, schelp, water, bel, koper en stemmetjes. Alle tonen komen uit de ladder van de muziek die op dat moment speelt. */
export class Effects {
  private last = new Map<Sound, number>(); private voices = 0; private alternate = 0;
  constructor(private mixer: Mixer, private bank: Bank) {}

  /** `key` = ladder van de muziek van nu, `sign` = het instrument dat bij deze plek hoort. */
  play(name: Sound, pitch: number, now: number, key: number, sign: Tonal) {
    if (now - (this.last.get(name) ?? -1) < (GAP[name] ?? 0.02) || this.voices > MAX_VOICES) return;
    this.last.set(name, now); this.alternate++;
    const { mixer, bank } = this, tone = (step: number, low = 60) => pentatonic(key, step, low), sway = Math.sin(this.alternate * 2.4);
    // Geen twee keer precies hetzelfde: hout en water verschillen elke keer een beetje van toon, instrumenten alleen van aanslag.
    const hit = (voice: Voice, vel: number, delay = 0, p: Partial<Play> = {}) => {
      const loose = tuned(voice) || voice === 'toot' ? rnd(-0.04, 0.04) : rnd(-0.35, 0.35);
      if (sound(mixer.ctx, bank, voice, { at: now + delay, vel: vel * rnd(0.92, 1.08), room: 0.15, ...p, midi: (p.midi ?? 60) + loose }, mixer.effects, mixer.effectsRoom, () => this.voices--)) this.voices++;
    };
    const run = (steps: readonly number[], act: (step: number, i: number) => void) => steps.forEach(act);
    /** Een groepje stemmetjes door elkaar, over de hele breedte. Elk roept net op zijn eigen moment en zijn eigen toon. */
    const voices = (list: readonly Voice[], n: number, vel: number, late: number, low: number, from = 0, bright = 5200) => {
      for (let i = 0; i < n; i++) hit(pick(list), vel * rnd(0.55, 1) / Math.sqrt(n), from + late * (i / n) ** 1.4 + rnd(0, 0.04), { midi: tone(Math.floor(rnd(0, 9)), low) + rnd(-0.45, 0.45), pan: ((i * 0.618) % 1) * 1.7 - 0.85, room: rnd(0.12, 0.4), bright: bright * rnd(0.6, 1.2) });
    };
    const chord = (voice: Voice, steps: readonly number[], vel: number, delay: number, low: number, p: Partial<Play> = {}) => run(steps, (s, i) => hit(voice, vel, delay + i * 0.004, { midi: tone(s, low), pan: steps.length > 1 ? (i / (steps.length - 1) - 0.5) * 0.7 : 0, room: 0.3, ...p }));
    switch (name) {
      case 'hover': hit('shell', 0.1, 0, { midi: 63 + sway, room: 0.05, bright: 3000 }); break;
      case 'click': hit('shell', 0.3, 0, { bright: 3800 }); hit('drop', 0.4, 0.004, { midi: 62 }); hit('marimba', 0.5, 0.008, { midi: tone(3) }); break;
      // Dezelfde klik, maar dan een stapje terug.
      case 'back': hit('shell', 0.26, 0, { midi: 57, bright: 3200 }); hit('marimba', 0.44, 0.004, { midi: tone(3) }); hit('marimba', 0.4, 0.07, { midi: tone(1) }); hit('drop', 0.24, 0.07, { midi: 54 }); break;
      // Voetstap op het pad: een marimbatoon met een holle tik eronder.
      case 'hop': hit('marimba', 0.62, 0, { midi: tone(wheel(pitch, 6)), pan: sway * 0.15 }); hit('congaHigh', 0.26, 0, { midi: 62 + sway }); hit('shell', 0.1); break;
      case 'dice': hit('knock', 0.3, 0, { midi: 72 + sway * 3, pan: sway * 0.3 }); hit('shell', 0.2, 0.01, { midi: 58 + sway * 2 }); break;
      case 'hit': hit('knock', 0.85); hit('clap', 0.3); run([5, 7, 9], (s, i) => hit('kalimba', 0.55, 0.05 + i * 0.055, { midi: tone(s), room: 0.35 })); hit('shimmer', 0.22, 0.12, { room: 0.4 }); break;
      case 'boost': hit('whoosh', 0.3, 0, { midi: 65 }); run([0, 1, 2, 3, 4, 5, 7], (s, i) => hit('pan', 0.42 + i * 0.03, i * 0.062, { midi: tone(s), pan: -0.3 + i * 0.1, room: 0.25 })); hit('bell', 0.2, 0.46, { midi: tone(10, 72), room: 0.5 }); break;
      // Glijfluit omlaag, met bellen eronder.
      case 'slip': hit('flute', 0.5, 0, { midi: tone(5), len: 0.42, bend: 0.5, release: 0.12, room: 0.25 }); run([0.1, 0.2, 0.29, 0.4], (d, i) => hit('drop', 0.32, d, { midi: 66 - i * 4, pan: 0.3 - i * 0.2 })); hit('knock', 0.35, 0.47); break;
      // Een letterballon: de huid plopt en veert na.
      case 'letter': hit('drop', 0.5, 0, { midi: 57 + pitch % 5 * 2 }); hit('kalimba', 0.6, 0.012, { midi: tone(wheel(pitch, 5) + 1), room: 0.3 }); break;
      case 'turn': hit('kalimba', 0.55, 0, { midi: tone(3), room: 0.35 }); hit('kalimba', 0.62, 0.11, { midi: tone(5), room: 0.4 }); hit('pan', 0.26, 0.11, { midi: tone(3), room: 0.3 }); hit('shell', 0.12); break;
      case 'whoosh': hit('whoosh', 0.6, 0, { room: 0.12 }); hit('shaker', 0.3, 0.02, { midi: 55 }); break;
      // Harder draaien geeft een lichtere, hogere tik; bij het uitlopen wordt hij houtiger.
      case 'tick': { const f = unit(pitch); hit('shell', 0.14 + 0.16 * f, 0, { midi: 57 + f * 7 + sway * 0.4, room: 0.06, bright: 2800 + 1400 * f }); hit('block', 0.2 - 0.08 * f, 0, { midi: 58 + f * 5, room: 0.06 }); break; }
      case 'land': hit('knock', 0.8, 0, { midi: 57 }); hit('congaLow', 0.4); run([0, 2, 3, 5], (s, i) => hit('pan', 0.36, 0.03 + i * 0.022, { midi: tone(s), pan: -0.24 + i * 0.16, room: 0.35 })); hit('bell', 0.16, 0.12, { midi: tone(7, 72), room: 0.5 }); break;
      case 'count': mixer.dip(now, 0.5, 0.5); hit('block', 0.42); hit('marimba', 0.75, 0, { midi: tone(0) }); hit('marimba', 0.3, 0, { midi: tone(0) - 12 }); hit('taiko', 0.3, 0, { midi: 64 }); break;
      case 'go': hit('clap', 0.5); hit('crash', 0.26, 0, { room: 0.1 }); chord('brass', [0, 2, 3, 5], 0.3, 0, 55, { len: 0.3, release: 0.25 }); hit('pan', 0.6, 0, { midi: tone(5) }); hit('congaLow', 0.5); hit('taiko', 0.5); break;
      case 'jump': hit('drop', 0.42, 0, { midi: 53 + sway, bend: 1.5, room: 0.08 }); hit('marimba', 0.3, 0.02, { midi: tone(wheel(pitch, 4) + 2) }); break;
      case 'splash': hit('splash', 0.85, 0, { midi: 59, pan: sway * 0.2, room: 0.2 }); break;
      // Handen en voeten op de stam: hoe hoger, hoe hoger de toon.
      case 'climb': hit('congaHigh', 0.16, 0, { midi: 67 + pitch * 8 }); hit('marimba', 0.34, 0, { midi: tone(Math.floor(unit(pitch) * 9)), len: 0.09, release: 0.1, pan: sway * 0.35, room: 0.1 }); break;
      case 'bonk': hit('coconut', 0.85); hit('drop', 0.22, 0.09, { midi: 55 }); run([7, 8, 7], (s, i) => hit('bell', 0.1, 0.12 + i * 0.09, { midi: tone(s, 72), pan: i * 0.4 - 0.4, room: 0.4 })); break;
      case 'aim': {
        const points = Math.max(0, Math.min(3, Math.round(pitch)));
        hit('knock', points ? 0.4 : 0.7, 0, { midi: points ? 62 : 53 });
        for (let i = 0; i < points; i++) hit(i === 2 ? 'pan' : 'kalimba', 0.6, 0.03 + i * 0.085, { midi: tone([3, 5, 7][i]), room: 0.35 });
        if (points === 3) hit('shimmer', 0.28, 0.2, { room: 0.4 });
        break;
      }
      case 'catch': hit('shell', 0.24, 0, { midi: 57 }); hit('drop', 0.3); hit('kalimba', 0.55, 0.015, { midi: tone(3 + wheel(pitch, 4)), room: 0.25 }); break;
      case 'gold': hit('shell', 0.2); hit('bell', 0.3, 0, { midi: tone(5, 72), room: 0.45 }); hit('bell', 0.34, 0.075, { midi: tone(7, 72), room: 0.45 }); hit('kalimba', 0.45, 0.075, { midi: tone(5) }); hit('shimmer', 0.32, 0.1, { room: 0.4 }); break;
      case 'fanfare': {
        // De muziek maakt plaats: het motief so-la-so-mi-SO, met een vol akkoord op het eind.
        mixer.dip(now, 1.9);
        hit('swell', 0.16, 0, { midi: 84 });
        ([[3, 0], [4, 0.18], [3, 0.36], [5, 0.56]] as const).forEach(([s, d]) => { const end = s === 5; hit('brass', 0.36, d, { midi: tone(s, 55), len: end ? 0.9 : 0.15, release: end ? 0.4 : 0.1, room: 0.3 }); hit('pan', 0.45, d, { midi: tone(s) }); });
        chord('brass', [0, 2, 3], 0.24, 0.56, 55, { len: 0.9, release: 0.4 });
        hit('crash', 0.3, 0.56, { room: 0.15 }); hit('congaLow', 0.55, 0.56); hit('timp', 0.5, 0.56, { midi: tone(0, 36) }); hit('clap', 0.4, 0.56); hit('shimmer', 0.3, 0.7, { room: 0.4 });
        break;
      }
      case 'chest': hit('knock', 0.5, 0, { midi: 53 }); hit('shell', 0.24, 0.05, { midi: 52 }); hit('whoosh', 0.16, 0.04, { midi: 69 }); run([0, 1, 2, 3, 4, 5, 6, 7, 8], (s, i) => hit('kalimba', 0.32 + i * 0.03, 0.1 + i * 0.048, { midi: tone(s), pan: i * 0.09 - 0.36, room: 0.4 })); hit('shimmer', 0.42, 0.5, { room: 0.5 }); break;
      case 'join': hit('drop', 0.4); hit('marimba', 0.6, 0.03, { midi: tone(2) }); hit('marimba', 0.66, 0.13, { midi: tone(5), room: 0.25 }); break;
      case 'leave': hit('marimba', 0.55, 0, { midi: tone(3) }); hit('marimba', 0.5, 0.13, { midi: tone(0), room: 0.25 }); hit('drop', 0.26, 0.24, { midi: 52 }); break;
      // Het winlied zelf komt van de muziek; hier klinkt het publiek.
      case 'win': hit('applause', 0.55, 0.15, { room: 0.2 }); hit('crash', 0.34, 0, { room: 0.2 }); hit('shimmer', 0.4, 0.1, { room: 0.5 }); voices(CHEERS, 14, 0.9, 0.6, 62, 0.1); run([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10], (s, i) => hit('bell', 0.12 + i * 0.012, 0.1 + i * 0.04, { midi: tone(s, 72), pan: i * 0.1 - 0.5, room: 0.45 })); break;

      // Overgang: het beeld loopt dicht met een klank die omhoog wil en niet afmaakt; pas bij het openen valt hij op zijn plek.
      case 'wipe': case 'unwipe': {
        const open = name === 'unwipe', kind = wheel(pitch, 4);
        if (kind === 1) { hit('whoosh', open ? 0.24 : 0.38, 0, { midi: open ? 53 : 57 }); hit('splash', open ? 0.2 : 0.32, open ? 0.05 : 0.14, { midi: open ? 63 : 55 }); run([0, 1, 2, 3], (_, i) => hit('drop', 0.2, 0.12 + i * 0.07, { midi: open ? 66 - i * 3 : 54 + i * 4, pan: i * 0.4 - 0.6, room: 0.3 })); }
        else if (kind === 2) { run([-0.6, 0.6, 0], (pan, i) => hit('leaves', (open ? 0.27 : 0.34) - i * 0.06, i * 0.09, { midi: (open ? 64 : 58) - i * 2, pan })); hit('whoosh', 0.22, 0.02, { midi: open ? 58 : 63 }); }
        else if (kind === 3) { hit('steam', open ? 0.3 : 0.4, 0, { midi: open ? 63 : 57 }); hit('puff', 0.4, 0, { midi: open ? 63 : 59 }); if (!open) hit('puff', 0.3, 0.2, { midi: 61 }); }
        else hit('whoosh', open ? 0.28 : 0.38, 0, { midi: open ? 56 : 63 });
        run(open ? [5, 3, 2, 0] : [0, 1, 2, 4], (s, i) => hit('kalimba', 0.17 + i * 0.03, 0.06 + i * 0.065, { midi: tone(s), pan: (open ? -1 : 1) * (i * 0.2 - 0.3), room: 0.4 }));
        break;
      }
      // De titel valt op zijn plek: aanloop, klap, en het motief van het hele spel.
      case 'title': {
        mixer.dip(now, 1.7, 0.4);
        hit('whoosh', 0.4, 0, { midi: 58 }); hit('taiko', 0.7, 0.3); hit('knock', 0.5, 0.3, { midi: 55 }); hit('crash', 0.26, 0.3, { room: 0.2 }); chord('brass', [0, 2, 3], 0.2, 0.3, 55, { len: 0.7, release: 0.5 });
        ([[3, 0.3], [4, 0.5], [3, 0.7], [2, 0.84], [5, 1.12]] as const).forEach(([s, d]) => { hit('pan', 0.46, d, { midi: tone(s), room: 0.3 }); hit('marimba', 0.32, d, { midi: tone(s) - 12 }); });
        chord('bell', [5, 7, 8], 0.16, 1.12, 72, { room: 0.5 }); hit('shimmer', 0.42, 1.14, { room: 0.5 });
        break;
      }
      // Twee tellen aanloop op het tempo van het bordlied; op de derde valt de muziek in.
      case 'start': {
        const beat = 60 / 96, s16 = beat / 4;
        mixer.dip(now, beat * 1.6, 0.3); hit('swell', 0.3, 0, { midi: 60, skip: 1.5 - beat * 2 });
        run([0, 2, 3, 4, 5, 6, 6.5, 7, 7.5], (u, i) => { hit('snare', 0.24 + i * 0.045, u * s16); hit(i % 2 ? 'congaHigh' : 'taiko', 0.26 + i * 0.045, u * s16, { midi: 58 + i * 0.6 }); });
        ([[3, 0, 2], [3, 3, 1], [4, 4, 2], [3, 6, 2]] as const).forEach(([s, u, n]) => { hit('brass', 0.34, u * s16, { midi: tone(s, 55), len: n * s16 * 0.85, release: 0.08, room: 0.3 }); hit('brass', 0.22, u * s16, { midi: tone(s - 1, 55), len: n * s16 * 0.85, release: 0.08, pan: 0.3, room: 0.3 }); });
        chord('brass', [0, 2, 3, 5], 0.26, beat * 2, 55, { len: 0.5, release: 0.3 }); hit('crash', 0.36, beat * 2, { room: 0.2 }); hit('taiko', 0.7, beat * 2); hit('clap', 0.42, beat * 2); hit('pan', 0.46, beat * 2, { midi: tone(5), room: 0.3 }); voices(CHEERS, 10, 0.7, 0.35, 62, beat * 2);
        break;
      }
      // Een naambord valt aan zijn kettingen, en het instrument van deze streek stelt zich voor met het motief.
      case 'region': {
        mixer.dip(now, 1.2, 0.5); hit('sign', 0.5); hit('whoosh', 0.16, 0, { midi: 62 });
        const low = sign === 'twang' || sign === 'horn' ? 48 : sign === 'bell' ? 72 : 60, g = sign === 'bell' ? 0.26 : sign === 'twang' || sign === 'horn' ? 0.36 : 0.5;
        ([[3, 0.12], [4, 0.33], [3, 0.54], [5, 0.68]] as const).forEach(([s, d]) => { const last = d > 0.6; hit(sign, g, d, { midi: tone(s, low), len: sign === 'accordion' || sign === 'horn' || sign === 'brass' ? (last ? 0.7 : 0.17) : 0, release: last ? 0.4 : 0.1, attack: loops(sign) ? 0.012 : 0, room: 0.4 }); });
        chord('kalimba', [2, 3, 5], 0.24, 0.68, 60, { room: 0.45 }); hit('shimmer', 0.18, 0.72, { room: 0.5 });
        break;
      }

      // Drie pijpen tegelijk: een korte stoot en een lange die wegzakt. Pitch = hoe ver weg (0-1).
      case 'whistle': {
        const far = unit(pitch), g = 0.36 * (1 - far * 0.7), p = { room: 0.2 + far * 0.6, bright: 5200 - far * 3400 };
        if (far < 0.5) mixer.dip(now, 1, 0.6);
        run([0, 2, 3, 5], (s, i) => { const pan = i * 0.24 - 0.36; hit('toot', g * (1 - i * 0.12), 0, { midi: tone(s), len: 0.16, release: 0.12, pan, ...p }); hit('toot', g * (1 - i * 0.12), 0.3, { midi: tone(s), len: 0.72, release: 0.3, bend: 0.965, pan, ...p }); });
        break;
      }
      // Om de vier een zware slag: tsjoeke-tsjoeke. Pitch = snelheid (0-1).
      case 'chug': { const heavy = this.alternate % 4 === 0; hit('puff', heavy ? 0.42 : 0.26, 0, { midi: 58 + unit(pitch) * 6 + (heavy ? -2 : 0), pan: sway * 0.1, room: 0.1 }); hit('rim', 0.06, 0.03, { midi: 54, room: 0.05 }); break; }
      case 'punch': hit('punch', 0.42, 0, { room: 0.08 }); hit('marimba', 0.28, 0.05, { midi: tone(3 + wheel(pitch, 4)), len: 0.12 }); break;

      // Hoe groter de pitch, hoe voller het plein. Handgeklap en een enkele fluiter doen pas mee als het echt feest is.
      case 'crowd': { const size = unit(pitch); voices(CHEERS, 7 + Math.round(size * 13), 0.72 + size * 0.5, 0.35 + size * 0.35, 62); if (size > 0.3) hit('applause', 0.18 + size * 0.24, 0.06, { len: 0.7 + size * 1.3, release: 0.7, room: 0.25, bright: 4200 }); if (size > 0.7) hit('giggle', 0.16, 0.7, { midi: 74, pan: -0.5, room: 0.3 }); break; }
      case 'aww': { const size = unit(pitch); voices(['ach', 'och', 'och'], 6 + Math.round(size * 9), 0.66 + size * 0.3, 0.16, 60, 0, 3800); run([2, 0], (s, i) => hit('kalimba', 0.2, 0.1 + i * 0.26, { midi: tone(s), room: 0.45 })); break; }
      // Eerst zuigt iedereen lucht naar binnen, dan pas komt het geluid.
      case 'gasp': { const n = 6 + Math.round(unit(pitch) * 7); voices(['hap'], n, 0.56, 0.05, 63, 0, 4200); voices(['oh'], n, 0.9, 0.07, 65, 0.16, 4600); break; }
      case 'chirp': { const who = CHIRPS[wheel(pitch, 10)], midi = PITCH[who] + rnd(-1.3, 1.3), pan = sway * 0.35; hit(who, 0.42, 0, { midi, pan, room: 0.16 }); if (Math.random() < 0.3) hit(who, 0.3, rnd(0.36, 0.5), { midi: midi + rnd(0.6, 2), pan, room: 0.2 }); break; }

      case 'step': { const on = wheel(pitch, 4), left = this.alternate % 2 ? 1 : -1; hit(GROUND[on], [0.15, 0.13, 0.17, 0.15][on], 0, { midi: 60 + left * 1.2 + rnd(-1, 1), pan: left * 0.12, room: on === 3 ? 0.2 : 0.06 }); break; }
      case 'pop': hit('plop', 0.4, 0, { midi: 60 + wheel(pitch, 5) * 2, room: 0.1 }); hit('kalimba', 0.24, 0.01, { midi: tone(3 + wheel(pitch, 5)), room: 0.25 }); break;
      // Pitch = hoe ver weg (0-1): dan zachter, doffer en met meer galm.
      case 'rocket': { const near = 1 - unit(pitch); hit('fizz', 0.1 + near * 0.16, 0, { midi: 60 + sway * 2, pan: sway * 0.5, room: 0.3, bright: 1800 + near * 3600 }); break; }
      case 'firework': {
        const near = 1 - unit(pitch), pan = sway * 0.6; if (near > 0.6) mixer.dip(now, 0.25, 0.7);
        hit('boom', 0.32 + near * 0.5, 0, { midi: 60 + sway * 2, pan: pan * 0.6, room: 0.5 - near * 0.2, bright: 1200 + near * 5000 }); hit('tom', 0.12 + near * 0.3, 0, { midi: 57 + sway * 2, pan: pan * 0.6, room: 0.5, bright: 900 + near * 2600 }); if (near > 0.3) hit('shimmer', near * 0.26, 0.16, { pan, room: 0.5 });
        const first = Math.floor(rnd(5, 9)); run([0, 2, 1, 4, 3, 5], (s, i) => hit('bell', (0.05 + near * 0.08) * (1 - i * 0.1), 0.05 + i * 0.06 + rnd(0, 0.03), { midi: tone(first + s, 72), pan: unit((pan + rnd(-0.4, 0.4) + 1) / 2) * 2 - 1, room: 0.6 }));
        break;
      }
      // Pitch = hoeveel seconden de roffel duurt. Hij zwelt aan en breekt af; de klap erna is voor wie hem aanvroeg.
      case 'roll': { const seconds = pitch > 0 ? Math.min(6, pitch) : 1.5; mixer.dip(now, seconds, 0.5); hit('roffel', 0.54, 0, { attack: seconds * 0.95, len: seconds, release: 0.06, room: 0.2 }); hit('roffel', 0.08, 0, { len: seconds, release: 0.06 }); hit('timp', 0.2, 0, { midi: tone(0, 36), room: 0.3 }); break; }
      // Treden van het podium: 0 = derde, 1 = tweede, 2 = winnaar.
      case 'podium': {
        const place = Math.max(0, Math.min(2, Math.round(pitch))), low = 55; mixer.dip(now, place === 2 ? 1.9 : 0.8, 0.4);
        hit('taiko', 0.5 + place * 0.15); hit('timp', 0.5, 0, { midi: tone([0, 3, 0][place], 36), room: 0.3 }); hit('snare', 0.4); chord('brass', [[0, 2], [0, 2, 3], [0, 2, 3, 5]][place], 0.3, 0, low, { len: place === 2 ? 1.1 : 0.32, release: 0.35 });
        run([[2], [2, 3], [3, 4, 3, 5]][place], (s, i) => hit('pan', 0.5, i * 0.13, { midi: tone(s + 5 - (place === 2 ? 0 : 3)), room: 0.3 }));
        if (place === 2) { hit('crash', 0.42, 0, { room: 0.2 }); hit('clap', 0.5); hit('shimmer', 0.4, 0.4, { room: 0.5 }); voices(CHEERS, 14, 0.9, 0.5, 62, 0.12); hit('applause', 0.32, 0.2, { len: 1.6, release: 0.8, room: 0.25 }); }
        break;
      }
      // Pitch 0 = nog maar even; 5 tot 1 = de laatste seconden, en elke tel klinkt hoger.
      case 'hurry': {
        const left = Math.round(pitch);
        if (left <= 0) { mixer.dip(now, 0.5, 0.55); run([0, 1, 2, 3, 4, 5], (_, i) => { hit('bell', 0.2 + i * 0.02, i * 0.09, { midi: tone(i % 2 ? 5 : 3, 72), room: 0.25 }); hit('block', 0.22, i * 0.09, { midi: i % 2 ? 65 : 60 }); }); }
        else { const s = Math.max(0, 5 - left); hit('block', 0.6, 0, { midi: 60 + s }); hit('block', 0.24, 0.5 * (left === 1 ? 0.5 : 1), { midi: 58 + s }); hit('marimba', 0.76, 0, { midi: tone(s + 2) }); hit('bell', 0.13, 0, { midi: tone(s + 2, 72), room: 0.3 }); }
        break;
      }
      // Fluitje, klap, en het hele plein roept. De muziek stopt hier.
      case 'finish': {
        run([0, 0.09, 0.18], (d, i) => hit('toot', 0.3, d, { midi: 82 + (i % 2 ? 0.7 : 0), len: i === 2 ? 0.42 : 0.07, release: 0.08, room: 0.2 }));
        hit('taiko', 0.85); hit('timp', 0.6, 0, { midi: tone(0, 36), room: 0.3 }); hit('crash', 0.42, 0, { room: 0.2 }); hit('clap', 0.5); chord('brass', [0, 2, 3, 5], 0.32, 0, 55, { len: 0.42, release: 0.35 }); chord('marimba', [0, 3, 5], 0.4, 0, 60); voices(CHEERS, 12, 0.85, 0.5, 62, 0.2); hit('applause', 0.26, 0.3, { len: 1.2, release: 0.8, room: 0.25 });
        break;
      }
    }
  }
}
