import { audio } from '../core/audio';
import { settings } from '../core/settings';

/** Muziek en geluid voor minigames, live gesynthetiseerd. Elke game levert een eigen `Tune` en eigen effecten. */
export type Voice = 'bass' | 'sub' | 'pluck' | 'lead' | 'pad' | 'organ' | 'brass' | 'bell' | 'marimba' | 'accordion' | 'kick' | 'snare' | 'hat' | 'open' | 'clap' | 'tom' | 'shaker' | 'brush';
export interface Track {
  voice: Voice;
  /**
   * Eén teken-groep per zestiende noot, gescheiden door spaties: `C4` (noot), `C4+E4+G4` (akkoord), `.` (rust), `-` (vorige noot aanhouden),
   * `x` (slag, voor slagwerk) en `X` (hardere slag). Maatstrepen `|` mogen. Elk spoor herhaalt op zijn eigen lengte.
   */
  notes: string;
  vol?: number;
  /** Hele octaven omhoog of omlaag. */
  octave?: number;
}
export interface Tune { bpm: number; /** 0..0.4: elke tweede zestiende later. */ swing?: number; tracks: Track[] }

const NAMES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
export function midi(note: string): number {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(note);
  if (!m) throw new Error(`Onbekende noot: ${note}`);
  return NAMES[m[1]] + (m[2] === '#' ? 1 : m[2] === 'b' ? -1 : 0) + (+m[3] + 1) * 12;
}
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

interface Step { notes: number[]; hit: number; len: number }
/** Zet de notatie om in stappen; gooit bij een fout, zodat een test een kapot deuntje vindt. */
export function parseTrack(t: Track): (Step | null)[] {
  const out: (Step | null)[] = []; let last: Step | null = null;
  for (const token of t.notes.trim().split(/\s+/)) {
    if (token === '|') continue;
    if (token === '-') { if (last) last.len++; out.push(null); continue; }
    if (token === '.') { last = null; out.push(null); continue; }
    last = /^x$/i.test(token) ? { notes: [], hit: token === 'X' ? 1.35 : 1, len: 1 } : { notes: token.split('+').map((n) => midi(n) + (t.octave ?? 0) * 12), hit: 1, len: 1 };
    out.push(last);
  }
  return out;
}

export interface Tone { f: number; to?: number; len: number; vol?: number; type?: OscillatorType; at?: number; attack?: number; /** Laagdoorlaatfilter in Hz, met optioneel eindpunt. */ cut?: number; cutTo?: number; q?: number; detune?: number }
export interface Noise { len: number; vol?: number; freq?: number; to?: number; q?: number; type?: BiquadFilterType; at?: number }
type Out = 'fx' | 'music';

export class Synth {
  /** Tempo ten opzichte van de tune, bijvoorbeeld 1.15 in de laatste ronde. */
  speed = 1;
  private tune: { bpm: number; swing: number; tracks: { voice: Voice; vol: number; steps: (Step | null)[] }[] } | null = null;
  private at = 0; private next = 0; private timer = 0; private gain: GainNode | null = null; private level = 1;

  play(tune: Tune) {
    this.stop();
    this.tune = { bpm: tune.bpm, swing: tune.swing ?? 0, tracks: tune.tracks.map((t) => ({ voice: t.voice, vol: t.vol ?? 0.5, steps: parseTrack(t) })) };
    this.at = 0; this.next = 0; this.speed = 1; this.level = 1;
    this.timer = window.setInterval(() => this.schedule(), 60);
  }
  /** Muziek zachter zetten (0..1), bijvoorbeeld tijdens pauze of een spannend moment. */
  duck(level: number) { this.level = level; const b = audio.bus; if (b && this.gain) this.gain.gain.setTargetAtTime(level, b.ctx.currentTime, 0.08); }
  stop() {
    clearInterval(this.timer); this.tune = null;
    const g = this.gain, b = audio.bus; this.gain = null;
    if (g && b) { g.gain.setTargetAtTime(0, b.ctx.currentTime, 0.12); setTimeout(() => g.disconnect(), 900); }
  }

  private schedule() {
    const b = audio.bus, t = this.tune;
    if (!b || !t) return;
    if (!this.gain) { this.gain = b.ctx.createGain(); this.gain.gain.value = this.level; this.gain.connect(b.music); }
    if (this.next < b.ctx.currentTime) this.next = b.ctx.currentTime + 0.06;
    while (this.next < b.ctx.currentTime + 0.22) {
      const len = 15 / t.bpm / this.speed, when = this.next - b.ctx.currentTime + (this.at % 2 ? len * t.swing : 0);
      if (settings.music > 0) for (const tr of t.tracks) { const s = tr.steps[this.at % tr.steps.length]; if (s) this.voice(tr.voice, s, when, len, tr.vol); }
      this.at++; this.next += len;
    }
  }

  private voice(v: Voice, s: Step, at: number, step: number, vol: number) {
    const len = s.len * step, k = vol * s.hit / Math.sqrt(Math.max(1, s.notes.length));
    const each = (fn: (f: number) => void) => s.notes.forEach((n) => fn(hz(n)));
    const tone = (o: Tone) => this.tone({ at, ...o }, 'music'), hiss = (o: Noise) => this.noise({ at, ...o }, 'music');
    switch (v) {
      case 'bass': each((f) => { tone({ f, len: len * 0.95, vol: k, type: 'sawtooth', cut: f * 9, cutTo: f * 2.2, q: 3 }); tone({ f, len, vol: k * 0.6, type: 'sine' }); }); break;
      case 'sub': each((f) => tone({ f, len, vol: k, type: 'sine', attack: 0.012 })); break;
      case 'pluck': each((f) => tone({ f, len: Math.max(0.14, len * 0.9), vol: k * 0.7, type: 'sawtooth', cut: f * 7, cutTo: f * 1.4, q: 2 })); break;
      case 'lead': each((f) => { for (const d of [-7, 7]) tone({ f, len, vol: k * 0.36, type: 'sawtooth', cut: 2600, detune: d, attack: 0.015 }); }); break;
      case 'pad': each((f) => { for (const d of [-9, 9]) tone({ f, len: len * 1.05, vol: k * 0.3, type: 'sawtooth', cut: 1100, detune: d, attack: Math.min(0.3, len * 0.3) }); }); break;
      case 'organ': each((f) => { for (const [m, g] of [[1, 0.5], [2, 0.3], [3, 0.16], [4, 0.1]]) tone({ f: f * m, len, vol: k * g, type: 'sine', attack: 0.01 }); }); break;
      case 'brass': each((f) => { for (const d of [-5, 6]) tone({ f, len, vol: k * 0.42, type: 'sawtooth', cut: f * 2, cutTo: f * 5, detune: d, attack: 0.03 }); }); break;
      case 'bell': each((f) => { tone({ f, len: 0.9, vol: k * 0.6, type: 'sine' }); tone({ f: f * 2.76, len: 0.4, vol: k * 0.22, type: 'sine' }); tone({ f: f * 5.4, len: 0.16, vol: k * 0.1, type: 'sine' }); }); break;
      case 'marimba': each((f) => { tone({ f, len: 0.32, vol: k * 0.8, type: 'sine' }); tone({ f: f * 3.9, len: 0.07, vol: k * 0.3, type: 'sine' }); }); break;
      case 'accordion': each((f) => { for (const d of [-11, 0, 11]) tone({ f, len: len * 0.92, vol: k * 0.26, type: 'square', cut: 1900, detune: d, attack: 0.025 }); }); break;
      case 'kick': tone({ f: 150, to: 44, len: 0.24, vol: k * 1.5, type: 'sine', attack: 0.002 }); break;
      case 'snare': hiss({ len: 0.16, vol: k * 0.8, freq: 1900, q: 0.6 }); tone({ f: 210, to: 130, len: 0.1, vol: k * 0.5, type: 'triangle' }); break;
      case 'hat': hiss({ len: 0.035, vol: k * 0.5, freq: 9000, type: 'highpass' }); break;
      case 'open': hiss({ len: 0.2, vol: k * 0.45, freq: 8000, type: 'highpass' }); break;
      case 'clap': for (const d of [0, 0.012, 0.026]) hiss({ len: d ? 0.13 : 0.03, vol: k * 0.7, freq: 1500, q: 1.2, at: at + d }); break;
      case 'tom': if (s.notes.length) each((f) => tone({ f: f * 1.6, to: f, len: 0.26, vol: k * 1.1, type: 'sine' })); else tone({ f: 180, to: 90, len: 0.26, vol: k * 1.1, type: 'sine' }); break;
      case 'shaker': hiss({ len: 0.06, vol: k * 0.35, freq: 6000, q: 1.5 }); break;
      case 'brush': hiss({ len: 0.18, vol: k * 0.3, freq: 3500, to: 5500, q: 0.7 }); break;
    }
  }

  private sink(out: Out) { const b = audio.bus; return !b || (out === 'fx' && settings.effects === 0) ? null : { ctx: b.ctx, noise: b.noise, node: out === 'fx' ? b.fx : this.gain ?? b.music }; }

  tone({ f, to, len, vol = 0.4, type = 'sine', at = 0, attack = 0.006, cut, cutTo, q = 0.7, detune = 0 }: Tone, out: Out = 'fx') {
    const s = this.sink(out); if (!s) return;
    const { ctx } = s, t = ctx.currentTime + Math.max(0, at), o = ctx.createOscillator(), g = ctx.createGain(), end = t + Math.max(len, attack + 0.02);
    o.type = type; o.detune.value = detune; o.frequency.setValueAtTime(Math.max(1, f), t); if (to) o.frequency.exponentialRampToValueAtTime(Math.max(1, to), end);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + attack); g.gain.exponentialRampToValueAtTime(0.0001, end);
    if (cut) { const l = ctx.createBiquadFilter(); l.type = 'lowpass'; l.Q.value = q; l.frequency.setValueAtTime(Math.min(18000, cut), t); if (cutTo) l.frequency.exponentialRampToValueAtTime(Math.min(18000, Math.max(20, cutTo)), end); o.connect(l).connect(g); } else o.connect(g);
    g.connect(s.node); o.start(t); o.stop(end + 0.03);
  }
  noise({ len, vol = 0.3, freq = 2000, to, q = 0.8, type = 'bandpass', at = 0 }: Noise, out: Out = 'fx') {
    const s = this.sink(out); if (!s) return;
    const { ctx } = s, t = ctx.currentTime + Math.max(0, at), n = ctx.createBufferSource(), l = ctx.createBiquadFilter(), g = ctx.createGain();
    n.buffer = s.noise; n.loop = true; l.type = type; l.Q.value = q; l.frequency.setValueAtTime(freq, t); if (to) l.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    n.connect(l).connect(g).connect(s.node); n.start(t, Math.random() * 0.3); n.stop(t + len + 0.03);
  }

  /** Kant-en-klare effecten die elke game mag gebruiken. */
  fx(name: 'tick' | 'go' | 'good' | 'bad' | 'pop' | 'whoosh' | 'thud' | 'coin' | 'end' | 'fanfare' | 'fail' | 'reveal' | 'step', pitch = 0) {
    const k = 2 ** (pitch / 12);
    switch (name) {
      case 'tick': this.tone({ f: 740 * k, len: 0.12, vol: 0.4, type: 'triangle' }); break;
      case 'go': for (const [i, n] of [72, 76, 79, 84].entries()) this.tone({ f: hz(n), len: 0.5, vol: 0.26, type: 'triangle', at: i * 0.02 }); this.noise({ len: 0.3, vol: 0.2, freq: 3000, to: 9000 }); break;
      case 'good': [0, 4, 7].forEach((n, i) => this.tone({ f: 660 * k * 2 ** (n / 12), len: 0.22, vol: 0.28, type: 'triangle', at: i * 0.05 })); break;
      case 'bad': this.tone({ f: 220 * k, to: 98 * k, len: 0.34, vol: 0.32, type: 'square', cut: 900 }); break;
      case 'pop': this.noise({ len: 0.12, vol: 0.9, freq: 1400, q: 0.5 }); this.tone({ f: 420 * k, to: 80, len: 0.12, vol: 0.6, type: 'triangle' }); break;
      case 'whoosh': this.noise({ len: 0.4, vol: 0.3, freq: 500 * k, to: 3200 * k, q: 1.2 }); break;
      case 'thud': this.tone({ f: 130 * k, to: 46, len: 0.22, vol: 0.9 }); this.noise({ len: 0.08, vol: 0.3, freq: 420 }); break;
      case 'coin': this.tone({ f: 988 * k, len: 0.09, vol: 0.26, type: 'square', cut: 5000 }); this.tone({ f: 1319 * k, len: 0.34, vol: 0.26, type: 'square', cut: 5000, at: 0.08 }); break;
      case 'end': [79, 76, 72].forEach((n, i) => this.tone({ f: hz(n), len: 0.5, vol: 0.32, type: 'triangle', at: i * 0.11 })); this.noise({ len: 0.5, vol: 0.14, freq: 7000, type: 'highpass' }); break;
      case 'fanfare': [60, 64, 67, 72, 67, 72, 76].forEach((n, i) => { for (const d of [0, 7]) this.tone({ f: hz(n + d), len: i === 6 ? 0.9 : 0.2, vol: 0.2, type: 'sawtooth', cut: 3200, at: i * 0.11 }); }); break;
      case 'fail': [67, 66, 65, 60].forEach((n, i) => this.tone({ f: hz(n), len: i === 3 ? 0.8 : 0.24, vol: 0.26, type: 'sawtooth', cut: 1400, at: i * 0.22 })); break;
      case 'reveal': [0, 5, 9, 12, 17].forEach((n, i) => this.tone({ f: 523 * k * 2 ** (n / 12), len: 0.5, vol: 0.2, type: 'triangle', at: i * 0.045 })); break;
      case 'step': this.tone({ f: 330 * k, len: 0.05, vol: 0.1, type: 'triangle' }); break;
    }
  }
}
