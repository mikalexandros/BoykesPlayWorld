import type { Bank } from './music/bank';
import { sound, type Mixer, type Play } from './music/mixer';
import type { Player } from './music/player';
import type { Voice } from './music/samples';
import { pentatonic } from './music/theory';
import type { Place } from './audio';

/** Een laag die altijd klinkt: een lus door een filter, die op en neer gaat als golven of vlagen wind. Harder klinkt ook helderder. */
interface Layer {
  voice: 'ruis' | 'murmur' | 'glass'; midi?: number; level: number; pan?: number;
  shape: BiquadFilterType; hz: [soft: number, loud: number]; q?: number;
  /** Hoeveel er in een dal overblijft, hoe snel hij aanzwelt en wegzakt, en hoe lang elke beweging duurt. */
  low: number; rise: number; fall: number; every: [number, number];
}
interface Moment { say: (voice: Voice, vel: number, delay?: number, p?: Partial<Play>) => void; tone: (step: number, low?: number) => number; at: number; player: Player | null }
/** Iets dat af en toe gebeurt: [minste, meeste seconden ertussen, wat]. */
type Happening = readonly [min: number, max: number, act: (m: Moment) => void];

const rnd = (a = 1, b = 0) => a + Math.random() * (b - a), pick = <T>(list: readonly T[]) => list[Math.floor(Math.random() * list.length)];
const times = (n: number, act: (i: number) => void) => { for (let i = 0; i < n; i++) act(i); };
/** Druppel in een plas, met de wanden die hem een paar keer teruggeven. */
const drip = ({ say }: Moment, vel: number, echoes: number) => { const midi = rnd(58, 74), pan = rnd(-0.8, 0.8), gap = rnd(0.16, 0.24); times(echoes, (i) => say('drop', vel * 0.5 ** i, i * gap, { midi, pan: i % 2 ? -pan * 0.7 : pan, room: 0.5 })); };
const gulls = ({ say }: Moment, far: number) => { const n = 1 + Math.floor(rnd(0, 4)), pan = rnd(-0.8, 0.8), midi = rnd(82, 87); let t = 0; times(n, (i) => { say('gull', far * (1 - i * 0.16) * rnd(0.8, 1), t, { midi: midi - i * 0.5, pan: pan + i * 0.08, room: 0.3, bright: 3400 }); t += rnd(0.28, 0.5); }); };
const cricket = (midi: number, pan: number, vel: number, min: number, max: number): Happening => [min, max, ({ say }) => say('cricket', vel * rnd(0.7, 1), 0, { midi: midi + rnd(-0.2, 0.2), pan, room: 0.1 })];

const PLACES: Record<Place, { layers: Layer[]; events: Happening[] }> = {
  // De branding rolt links en rechts om de beurt het strand op.
  strand: {
    layers: [
      { voice: 'ruis', midi: 55, level: 0.24, shape: 'lowpass', hz: [260, 420], low: 0.6, rise: 2, fall: 2, every: [4, 7] },
      { voice: 'ruis', midi: 60, level: 0.4, pan: -0.4, shape: 'bandpass', hz: [420, 1500], q: 0.45, low: 0.07, rise: 0.8, fall: 1.5, every: [2.4, 4.2] },
      { voice: 'ruis', midi: 63, level: 0.33, pan: 0.45, shape: 'bandpass', hz: [500, 1900], q: 0.45, low: 0.06, rise: 0.9, fall: 1.8, every: [2.9, 5] },
    ],
    events: [[5, 13, (m) => gulls(m, 0.24)], [9, 22, (m) => m.say('tjoe', 0.12, 0, { midi: rnd(92, 95), pan: rnd(-0.8, 0.8), room: 0.3 })]],
  },
  jungle: {
    layers: [
      { voice: 'ruis', midi: 58, level: 0.17, shape: 'lowpass', hz: [320, 520], low: 0.7, rise: 2, fall: 2, every: [4, 8] },
      { voice: 'ruis', midi: 62, level: 0.2, pan: 0.3, shape: 'bandpass', hz: [2200, 3400], q: 0.6, low: 0.25, rise: 1.2, fall: 1.8, every: [3, 6] },
    ],
    events: [
      cricket(60, -0.7, 0.34, 0.62, 0.9), cricket(58, 0.75, 0.28, 0.9, 1.4), cricket(62.5, 0.3, 0.17, 0.45, 1.8),
      [2.5, 7, (m) => m.say(pick(['tjoe', 'fiewiet', 'triller'] as const), rnd(0.2, 0.34), 0, { midi: rnd(86, 95), pan: rnd(-0.9, 0.9), room: 0.4 })],
      [6, 15, (m) => { const pan = rnd(-0.6, 0.6); times(2, (i) => m.say('duif', 0.38, i * 1.15, { midi: 66, pan, room: 0.4 })); }],
      [4, 10, (m) => { const pan = rnd(-0.8, 0.8), midi = rnd(56, 63); times(2 + Math.floor(rnd(0, 4)), (i) => m.say('frog', rnd(0.15, 0.24), i * rnd(0.3, 0.36), { midi, pan, room: 0.3 })); }],
      [7, 16, (m) => m.say('leaves', 0.2, 0, { midi: rnd(54, 62), pan: rnd(-0.7, 0.7), room: 0.2 })],
    ],
  },
  // Vlagen wind die langs de rotsen fluiten, en rechts een waterval die nooit ophoudt.
  kloof: {
    layers: [
      { voice: 'ruis', midi: 53, level: 0.4, pan: -0.2, shape: 'bandpass', hz: [240, 720], q: 0.8, low: 0.2, rise: 1.3, fall: 1.7, every: [3, 6] },
      { voice: 'ruis', midi: 60, level: 0.6, pan: -0.5, shape: 'bandpass', hz: [560, 1050], q: 9, low: 0.05, rise: 1.4, fall: 1.4, every: [3, 7] },
      { voice: 'ruis', midi: 64, level: 0.22, pan: 0.6, shape: 'lowpass', hz: [1700, 2300], low: 0.85, rise: 1, fall: 1, every: [2, 4] },
    ],
    events: [
      [9, 22, (m) => { const pan = rnd(-0.6, 0.6); times(3, (i) => m.say('gull', 0.2 * 0.5 ** i, i * 0.62, { midi: 78, pan: i % 2 ? -pan : pan, room: 0.7, bright: 2600 })); }],
      [6, 16, (m) => { let t = 0; const pan = rnd(-0.8, 0.8); times(4, (i) => { m.say('stone', 0.26 * (1 - i * 0.18), t, { midi: rnd(60, 68), pan: pan * (1 - i * 0.15), room: 0.6 }); t += rnd(0.1, 0.22) * (1 + i * 0.3); }); }],
    ],
  },
  // De kristallen neuriën een kwint; verder is er alleen water.
  grot: {
    layers: [
      { voice: 'ruis', midi: 48, level: 0.24, shape: 'lowpass', hz: [140, 230], low: 0.6, rise: 2, fall: 2, every: [4, 8] },
      { voice: 'glass', midi: 60, level: 0.15, pan: -0.4, shape: 'lowpass', hz: [900, 2600], low: 0.15, rise: 1.8, fall: 2.2, every: [4, 8] },
      { voice: 'glass', midi: 67, level: 0.13, pan: 0.45, shape: 'lowpass', hz: [900, 2600], low: 0.1, rise: 2.2, fall: 2.4, every: [5, 9] },
    ],
    events: [
      [0.7, 2.6, (m) => drip(m, rnd(0.2, 0.46), 3)], [2, 6, (m) => drip(m, rnd(0.36, 0.54), 4)],
      [5, 12, (m) => { const s = Math.floor(rnd(5, 10)), pan = rnd(-0.7, 0.7); times(3, (i) => m.say('bell', 0.15 * 0.6 ** i, i * 0.31, { midi: m.tone(s, 72), pan: i % 2 ? -pan : pan, room: 0.8 })); }],
    ],
  },
  eilanden: {
    layers: [
      { voice: 'ruis', midi: 58, level: 0.42, pan: -0.35, shape: 'bandpass', hz: [420, 980], q: 0.6, low: 0.12, rise: 0.45, fall: 0.7, every: [1.1, 2.2] },
      { voice: 'ruis', midi: 64, level: 0.36, pan: 0.4, shape: 'bandpass', hz: [520, 1300], q: 0.6, low: 0.1, rise: 0.5, fall: 0.8, every: [1.3, 2.6] },
      { voice: 'ruis', midi: 55, level: 0.3, shape: 'bandpass', hz: [300, 640], q: 0.7, low: 0.3, rise: 1.6, fall: 1.8, every: [4, 7] },
    ],
    events: [
      [3, 8, (m) => m.say('creak', rnd(0.16, 0.28), 0, { midi: rnd(54, 63), pan: rnd(-0.7, 0.7), room: 0.2 })],
      [2.4, 7, (m) => { const pan = rnd(-0.8, 0.8), midi = pick([57, 60, 62]); let t = 0; times(2 + Math.floor(rnd(0, 3)), () => { m.say('ting', rnd(0.09, 0.18), t, { midi, pan, room: 0.3 }); t += rnd(0.22, 0.5); }); }],
      [8, 18, (m) => gulls(m, 0.18)], [2, 6, (m) => m.say('drop', rnd(0.16, 0.3), 0, { midi: rnd(50, 58), pan: rnd(-0.7, 0.7) })],
    ],
  },
  // Dunne lucht. Beneden in het dorp trommelt iemand mee met het lied.
  top: {
    layers: [
      { voice: 'ruis', midi: 58, level: 0.42, pan: -0.3, shape: 'bandpass', hz: [420, 1150], q: 0.7, low: 0.2, rise: 1.1, fall: 1.6, every: [2.5, 5] },
      { voice: 'ruis', midi: 65, level: 0.26, pan: 0.4, shape: 'bandpass', hz: [1100, 2400], q: 0.6, low: 0.1, rise: 1, fall: 1.6, every: [2.5, 6] },
    ],
    events: [
      [4.5, 8, ({ say, player, at }) => { const beat = (player?.grid(at + 0.02, 16) ?? at) - at, step = player?.started ? player.grid(at + beat + 0.05, 2) - at - beat : 0.31; [[0, 1], [3, 0.6], [4, 0.8], [6, 0.7], [8, 1]].forEach(([i, g]) => say(i % 4 ? 'congaLow' : 'taiko', 0.26 * g, beat + i * step, { midi: 55 + i % 3, pan: -0.55, room: 0.8, bright: 700 })); }],
      [10, 24, (m) => times(2, (i) => m.say('gull', 0.16 * 0.5 ** i, i * 0.7, { midi: 77, pan: rnd(-0.7, 0.7), room: 0.7, bright: 2400 }))],
      [5, 12, (m) => { const pan = rnd(-0.7, 0.7); times(4, (i) => m.say('leaves', 0.05 * rnd(0.6, 1), i * 0.11, { midi: 50 + i, pan, bright: 1600 })); }],
    ],
  },
  onderwater: {
    layers: [
      { voice: 'ruis', midi: 45, level: 0.36, shape: 'lowpass', hz: [150, 330], low: 0.45, rise: 1.6, fall: 2, every: [3, 6] },
      { voice: 'ruis', midi: 55, level: 0.3, pan: 0.3, shape: 'bandpass', hz: [300, 620], q: 2.5, low: 0.1, rise: 1.2, fall: 1.6, every: [2.5, 5] },
    ],
    events: [
      // Een sliert belletjes: hoe hoger ze komen, hoe hoger ze klinken.
      [1.2, 4, (m) => { const n = 4 + Math.floor(rnd(0, 9)), pan = rnd(-0.8, 0.8), from = rnd(50, 62); let t = 0; times(n, (i) => { m.say('drop', rnd(0.2, 0.46) * Math.sin(Math.PI * (i + 1) / (n + 1)), t, { midi: from + i * 1.1 + rnd(-1, 1), pan: pan + rnd(-0.15, 0.15), room: 0.35 }); t += rnd(0.04, 0.12); }); }],
      [13, 28, (m) => m.say('whale', 0.26, 0, { midi: rnd(56, 61), pan: rnd(-0.6, 0.6), room: 0.8 })],
    ],
  },
  // Een plein vol dorpelingen, en ver weg boven zee een vuurpijl.
  feest: {
    layers: [
      { voice: 'murmur', midi: 60, level: 0.52, pan: -0.25, shape: 'lowpass', hz: [1500, 2800], low: 0.55, rise: 1, fall: 1.4, every: [2, 5] },
      { voice: 'murmur', midi: 63.4, level: 0.4, pan: 0.35, shape: 'lowpass', hz: [1300, 2600], low: 0.4, rise: 1.2, fall: 1.4, every: [3, 6] },
    ],
    events: [
      [2, 6, (m) => { const pan = rnd(-0.8, 0.8); times(1 + Math.floor(rnd(0, 4)), (i) => m.say(pick(['jee', 'woe', 'hee', 'joehoe', 'giggle'] as const), rnd(0.12, 0.24), i * rnd(0.05, 0.3), { midi: m.tone(Math.floor(rnd(1, 8)), 62) + rnd(-0.4, 0.4), pan: pan + rnd(-0.2, 0.2), room: 0.5, bright: 2600 })); }],
      [5, 13, (m) => m.say('applause', 0.18, 0, { midi: rnd(58, 62), pan: rnd(-0.5, 0.5), len: rnd(0.6, 1.4), attack: 0.2, release: 0.6, bright: 3000 })],
      [6, 15, (m) => { const pan = rnd(-0.8, 0.8); m.say('fizz', 0.1, 0, { midi: 60, pan, bright: 2600 }); m.say('boom', 0.4, 1.3, { midi: rnd(56, 63), pan, room: 0.7, bright: 1300 }); }],
    ],
  },
};

/** Alle klanken van een plek, om vooraf uit te rekenen. */
const VOICES: Record<Place, readonly Voice[]> = {
  strand: ['ruis', 'gull', 'tjoe'], jungle: ['ruis', 'cricket', 'tjoe', 'fiewiet', 'triller', 'duif', 'frog', 'leaves'], kloof: ['ruis', 'gull', 'stone'], grot: ['ruis', 'drop'],
  eilanden: ['ruis', 'creak', 'ting', 'gull', 'drop'], top: ['ruis', 'taiko', 'congaLow', 'gull', 'leaves'], onderwater: ['ruis', 'drop', 'whale'], feest: ['murmur', 'jee', 'woe', 'hee', 'joehoe', 'giggle', 'applause', 'fizz', 'boom'],
};
export const bedVoices = (place: Place): [Voice, number][] => [...VOICES[place].map((v): [Voice, number] => [v, 60]), ...(place === 'grot' ? [58, 61, 64, 67, 70, 73].flatMap((m): [Voice, number][] => [['glass', m], ['bell', m + 24]]) : [])];

const CROSS = 1.5;
/** Eén plek die klinkt, met zijn lagen en wat er af en toe gebeurt. */
class Bed {
  readonly dry: GainNode; readonly room: GainNode; private sources: AudioBufferSourceNode[] = []; private nodes: AudioNode[];
  private layers: { layer: Layer; gain: AudioParam; hz: AudioParam; up: boolean; next: number }[] = []; private events: { what: Happening; next: number }[];
  constructor(private mixer: Mixer, private bank: Bank, readonly place: Place, now: number, key: number) {
    const c = mixer.ctx; this.dry = c.createGain(); this.room = c.createGain(); this.nodes = [this.dry, this.room];
    this.dry.connect(mixer.ambience); this.room.connect(mixer.ambienceRoom);
    for (const { gain } of [this.dry, this.room]) { gain.value = 0; gain.setValueAtTime(0, now); gain.linearRampToValueAtTime(1, now + CROSS); }
    for (const layer of PLACES[place].layers) {
      const midi = layer.voice === 'glass' ? pentatonic(key, 0, layer.midi! - 5) + (layer.midi === 60 ? 0 : 7) : layer.midi ?? 60, sample = bank.get(layer.voice, midi); if (!sample) continue;
      const src = c.createBufferSource(), filter = c.createBiquadFilter(), gain = c.createGain(), side = c.createStereoPanner();
      src.buffer = sample.buffer; src.loop = true; src.playbackRate.value = 2 ** ((midi - sample.root) / 12);
      filter.type = layer.shape; filter.Q.value = layer.q ?? 0.6; filter.frequency.value = layer.hz[0]; gain.gain.value = layer.level * layer.low; side.pan.value = layer.pan ?? 0;
      src.connect(filter).connect(gain).connect(side).connect(this.dry); src.start(now, Math.random() * sample.buffer.duration);
      this.sources.push(src); this.nodes.push(src, filter, gain, side); this.layers.push({ layer, gain: gain.gain, hz: filter.frequency, up: Math.random() < 0.5, next: now });
    }
    this.events = PLACES[place].events.map((what) => ({ what, next: now + CROSS * 0.5 + Math.random() * what[1] * 0.6 }));
  }
  tick(now: number, key: number, player: Player | null) {
    for (const l of this.layers) if (l.next < now + 0.2) {
      const { layer } = l, at = Math.max(now, l.next), force = l.up ? rnd(0.65, 1) : layer.low * rnd(0.6, 1.4), tau = l.up ? layer.rise : layer.fall;
      l.gain.setTargetAtTime(layer.level * force, at, tau); l.hz.setTargetAtTime(layer.hz[0] + (layer.hz[1] - layer.hz[0]) * force, at, tau);
      l.next = at + rnd(...layer.every); l.up = !l.up;
    }
    for (const e of this.events) if (e.next < now + 0.2) {
      const at = Math.max(now, e.next);
      e.what[2]({ at, player, tone: (step, low = 60) => pentatonic(key, step, low), say: (voice, vel, delay = 0, p = {}) => { sound(this.mixer.ctx, this.bank, voice, { at: at + delay, vel, room: 0.2, ...p, pan: Math.max(-1, Math.min(1, p.pan ?? 0)) }, this.dry, this.room); } });
      e.next = at + rnd(e.what[0], e.what[1]);
    }
  }
  leave(now: number) {
    for (const { gain } of [this.dry, this.room]) { const level = gain.value; gain.cancelScheduledValues(0); gain.setValueAtTime(level, now); gain.linearRampToValueAtTime(0, now + CROSS); }
    this.sources.forEach((s) => s.stop(now + CROSS + 0.05)); setTimeout(() => this.nodes.forEach((n) => n.disconnect()), (CROSS + 4) * 1000);
  }
}

/** Het omgevingsgeluid. Een nieuwe plek begint zodra zijn klanken er zijn; tot dan blijft de oude klinken. */
export class Ambience {
  private bed: Bed | null = null;
  constructor(private mixer: Mixer, private bank: Bank) {}
  tick(want: Place | null, now: number, key: number, player: Player | null) {
    if (want !== (this.bed?.place ?? null)) {
      const voices = want ? bedVoices(want) : [];
      if (voices.every(([v, m]) => this.bank.has(v, m))) { this.bed?.leave(now); this.bed = want ? new Bed(this.mixer, this.bank, want, now, player?.home ?? key) : null; } else this.bank.want(voices);
    }
    this.bed?.tick(now, key, player);
  }
}
