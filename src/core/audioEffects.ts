import type { Bank } from './music/bank';
import type { Voice } from './music/samples';
import { sound, type Mixer, type Play } from './music/player';
import { pentatonic } from './music/theory';
import type { Sound } from './audio';

/** Kleinste tijd tussen twee dezelfde effecten: bij snel tikken of vier klimmers blijft het een ritme in plaats van een ratel. */
const GAP: Partial<Record<Sound, number>> = { hover: 0.05, tick: 0.028, climb: 0.045, dice: 0.07 };
const MAX_VOICES = 36;

/** Alle klanken die de effecten nodig hebben, om vooraf uit te rekenen. */
export const EFFECT_VOICES: [Voice, number][] = [
  ...(['shell', 'knock', 'drop', 'block', 'coconut', 'congaLow', 'congaHigh', 'whoosh', 'splash', 'shaker', 'clap', 'shimmer', 'crash', 'swell', 'applause'] as const).map((v): [Voice, number] => [v, 60]),
  ...(['marimba', 'kalimba', 'pan'] as const).flatMap((v) => Array.from({ length: 12 }, (_, i): [Voice, number] => [v, 60 + i * 3])),
  ...[84, 87, 90, 93, 96, 99, 102, 105].map((m): [Voice, number] => ['bell', m]), ...[72, 75, 78, 81, 84].map((m): [Voice, number] => ['flute', m]),
  ...[60, 63, 66, 69, 72, 75, 78, 81, 84].map((m): [Voice, number] => ['brass', m]),
];

/** Korte effecten van hout, schelp, water en bel. Alle tonen komen uit de ladder van de muziek die op dat moment speelt. */
export class Effects {
  private last = new Map<Sound, number>(); private voices = 0; private alternate = 0;
  constructor(private mixer: Mixer, private bank: Bank) {}

  play(name: Sound, pitch: number, now: number, key: number) {
    if (now - (this.last.get(name) ?? -1) < (GAP[name] ?? 0.02) || this.voices > MAX_VOICES) return;
    this.last.set(name, now); this.alternate++;
    const { mixer, bank } = this, tone = (step: number, low = 60) => pentatonic(key, step, low), sway = Math.sin(this.alternate * 2.4);
    const hit = (voice: Voice, vel: number, delay = 0, p: Partial<Play> = {}) => { if (sound(mixer.ctx, bank, voice, { at: now + delay, vel, room: 0.15, ...p }, mixer.effects, mixer.effectsRoom, () => this.voices--)) this.voices++; };
    switch (name) {
      case 'hover': hit('shell', 0.1, 0, { midi: 63 + sway, room: 0.05, bright: 3000 }); break;
      case 'click': hit('shell', 0.3, 0, { bright: 3800 }); hit('drop', 0.4, 0.004, { midi: 62 }); hit('marimba', 0.5, 0.008, { midi: tone(3) }); break;
      // Voetstap op het pad: een marimbatoon met een holle tik eronder.
      case 'hop': hit('marimba', 0.62, 0, { midi: tone(((Math.round(pitch) % 6) + 6) % 6), pan: sway * 0.15 }); hit('congaHigh', 0.26, 0, { midi: 62 + sway }); hit('shell', 0.1); break;
      case 'dice': hit('knock', 0.3, 0, { midi: 72 + sway * 3, pan: sway * 0.3 }); hit('shell', 0.2, 0.01, { midi: 58 + sway * 2 }); break;
      case 'hit': hit('knock', 0.85); hit('clap', 0.3); [5, 7, 9].forEach((s, i) => hit('kalimba', 0.55, 0.05 + i * 0.055, { midi: tone(s), room: 0.35 })); hit('shimmer', 0.22, 0.12, { room: 0.4 }); break;
      case 'boost': hit('whoosh', 0.3, 0, { midi: 65 }); [0, 1, 2, 3, 4, 5, 7].forEach((s, i) => hit('pan', 0.42 + i * 0.03, i * 0.062, { midi: tone(s), pan: -0.3 + i * 0.1, room: 0.25 })); hit('bell', 0.2, 0.46, { midi: tone(10, 72), room: 0.5 }); break;
      // Glijfluit omlaag, met bellen eronder.
      case 'slip': hit('flute', 0.5, 0, { midi: tone(5), len: 0.42, bend: 0.5, release: 0.12, room: 0.25 }); [0.1, 0.2, 0.29, 0.4].forEach((d, i) => hit('drop', 0.32, d, { midi: 66 - i * 4, pan: 0.3 - i * 0.2 })); hit('knock', 0.35, 0.47); break;
      // Een letterballon: de huid plopt en veert na.
      case 'letter': hit('drop', 0.5, 0, { midi: 57 + pitch % 5 * 2 }); hit('kalimba', 0.6, 0.012, { midi: tone(((Math.round(pitch) % 5) + 5) % 5 + 1), room: 0.3 }); break;
      case 'turn': hit('kalimba', 0.55, 0, { midi: tone(3), room: 0.35 }); hit('kalimba', 0.62, 0.11, { midi: tone(5), room: 0.4 }); hit('pan', 0.26, 0.11, { midi: tone(3), room: 0.3 }); hit('shell', 0.12); break;
      case 'whoosh': hit('whoosh', 0.6, 0, { room: 0.12 }); hit('shaker', 0.3, 0.02, { midi: 55 }); break;
      // Harder draaien geeft een lichtere, hogere tik; bij het uitlopen wordt hij houtiger.
      case 'tick': { const f = Math.min(1, Math.max(0, pitch)); hit('shell', 0.14 + 0.16 * f, 0, { midi: 57 + f * 7 + sway * 0.4, room: 0.06, bright: 2800 + 1400 * f }); hit('block', 0.2 - 0.08 * f, 0, { midi: 58 + f * 5, room: 0.06 }); break; }
      case 'land': hit('knock', 0.8, 0, { midi: 57 }); hit('congaLow', 0.4); [0, 2, 3, 5].forEach((s, i) => hit('pan', 0.36, 0.03 + i * 0.022, { midi: tone(s), pan: -0.24 + i * 0.16, room: 0.35 })); hit('bell', 0.16, 0.12, { midi: tone(7, 72), room: 0.5 }); break;
      case 'count': hit('block', 0.42); hit('marimba', 0.75, 0, { midi: tone(0) }); hit('marimba', 0.3, 0, { midi: tone(0) - 12 }); break;
      case 'go': hit('clap', 0.5); hit('crash', 0.26, 0, { room: 0.1 }); [0, 2, 3, 5].forEach((s, i) => hit('brass', 0.3, i * 0.004, { midi: tone(s, 55), len: 0.3, release: 0.25, pan: -0.3 + i * 0.2, room: 0.3 })); hit('pan', 0.6, 0, { midi: tone(5) }); hit('congaLow', 0.5); break;
      case 'jump': hit('drop', 0.42, 0, { midi: 53 + sway, bend: 1.5, room: 0.08 }); hit('marimba', 0.3, 0.02, { midi: tone(((Math.round(pitch) % 4) + 4) % 4 + 2) }); break;
      case 'splash': hit('splash', 0.85, 0, { midi: 59, pan: sway * 0.2, room: 0.2 }); break;
      // Handen en voeten op de stam: hoe hoger, hoe hoger de toon.
      case 'climb': hit('congaHigh', 0.16, 0, { midi: 67 + pitch * 8 }); hit('marimba', 0.34, 0, { midi: tone(Math.floor(Math.min(1, Math.max(0, pitch)) * 9)), len: 0.09, release: 0.1, pan: sway * 0.35, room: 0.1 }); break;
      case 'bonk': hit('coconut', 0.85); hit('drop', 0.22, 0.09, { midi: 55 }); [0, 1, 2].forEach((i) => hit('bell', 0.1, 0.12 + i * 0.09, { midi: tone(7 + i % 2, 72), pan: i * 0.4 - 0.4, room: 0.4 })); break;
      case 'aim': {
        const points = Math.max(0, Math.min(3, Math.round(pitch)));
        hit('knock', points ? 0.4 : 0.7, 0, { midi: points ? 62 : 53 });
        for (let i = 0; i < points; i++) hit(i === 2 ? 'pan' : 'kalimba', 0.6, 0.03 + i * 0.085, { midi: tone([3, 5, 7][i]), room: 0.35 });
        if (points === 3) hit('shimmer', 0.28, 0.2, { room: 0.4 });
        break;
      }
      case 'catch': hit('shell', 0.24, 0, { midi: 57 }); hit('drop', 0.3); hit('kalimba', 0.55, 0.015, { midi: tone(3 + ((Math.round(pitch) % 4) + 4) % 4), room: 0.25 }); break;
      case 'gold': hit('shell', 0.2); hit('bell', 0.3, 0, { midi: tone(5, 72), room: 0.45 }); hit('bell', 0.34, 0.075, { midi: tone(7, 72), room: 0.45 }); hit('kalimba', 0.45, 0.075, { midi: tone(5) }); hit('shimmer', 0.32, 0.1, { room: 0.4 }); break;
      case 'fanfare': {
        // De muziek maakt plaats: het motief so-la-so-mi-SO, met een vol akkoord op het eind.
        mixer.dip(now, 1.9);
        hit('swell', 0.16, 0, { midi: 84 });
        [[3, 0], [4, 0.18], [3, 0.36], [5, 0.56]].forEach(([s, d]) => { const end = s === 5; hit('brass', 0.36, d, { midi: tone(s, 55), len: end ? 0.9 : 0.15, release: end ? 0.4 : 0.1, room: 0.3 }); hit('pan', 0.45, d, { midi: tone(s) }); });
        [0, 2, 3].forEach((s, i) => { hit('brass', 0.24, 0.56, { midi: tone(s, 55), len: 0.9, release: 0.4, pan: i * 0.4 - 0.4, room: 0.3 }); });
        hit('crash', 0.3, 0.56, { room: 0.15 }); hit('congaLow', 0.55, 0.56); hit('clap', 0.4, 0.56); hit('shimmer', 0.3, 0.7, { room: 0.4 });
        break;
      }
      case 'chest': hit('knock', 0.5, 0, { midi: 53 }); hit('shell', 0.24, 0.05, { midi: 52 }); hit('whoosh', 0.16, 0.04, { midi: 69 }); [0, 1, 2, 3, 4, 5, 6, 7, 8].forEach((s, i) => hit('kalimba', 0.32 + i * 0.03, 0.1 + i * 0.048, { midi: tone(s), pan: i * 0.09 - 0.36, room: 0.4 })); hit('shimmer', 0.42, 0.5, { room: 0.5 }); break;
      case 'join': hit('drop', 0.4); hit('marimba', 0.6, 0.03, { midi: tone(2) }); hit('marimba', 0.66, 0.13, { midi: tone(5), room: 0.25 }); break;
      case 'leave': hit('marimba', 0.55, 0, { midi: tone(3) }); hit('marimba', 0.5, 0.13, { midi: tone(0), room: 0.25 }); hit('drop', 0.26, 0.24, { midi: 52 }); break;
      // Het winlied zelf komt van de muziek; hier klinkt het publiek.
      case 'win': hit('applause', 0.55, 0.15, { room: 0.2 }); hit('crash', 0.34, 0, { room: 0.2 }); hit('shimmer', 0.4, 0.1, { room: 0.5 }); [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].forEach((s, i) => hit('bell', 0.12 + i * 0.012, 0.1 + i * 0.04, { midi: tone(s, 72), pan: i * 0.1 - 0.5, room: 0.45 })); break;
    }
  }
}
