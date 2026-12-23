import { onSettings, settings } from './settings';

/** Alle geluid wordt live gesynthetiseerd: een steelpan-deuntje plus korte effecten. Geen audiobestanden nodig. */
const BEAT = 60 / 112 / 2;
const _ = null;
const MELODY: (number | null)[] = [
  76, _, 79, 76, _, 72, 74, _, 77, _, 81, 77, _, 72, 74, 76, 79, _, 74, 71, _, 74, 77, _, 76, _, 72, _, 67, _, _, _,
  72, _, 76, 81, _, 79, 76, _, 77, _, 81, 84, _, 81, 79, 77, 79, 77, 74, _, 71, _, 74, _, 72, _, 76, _, 72, _, _, _,
];
const CHORDS = [[48, 64, 67], [53, 65, 69], [55, 62, 71], [48, 64, 67], [57, 64, 72], [53, 65, 69], [55, 65, 71], [48, 64, 67]];
const hz = (n: number) => 440 * 2 ** ((n - 69) / 12);

export type Track = 'menu' | 'board' | 'mini' | 'win';
export type Sound = 'hover' | 'click' | 'hop' | 'dice' | 'hit' | 'boost' | 'slip' | 'win' | 'letter' | 'turn'
  /** Rad: aanzwengelen, een pin die langs de wijzer tikt, stilvallen op een vak. */
  | 'whoosh' | 'tick' | 'land'
  /** Minigames: aftellen, start, sprong, plons, klimtik (pitch 0-1 = hoogte), dreun, gemikt (pitch 0-3 = punten), gevangen, goud, uitslag. */
  | 'count' | 'go' | 'jump' | 'splash' | 'climb' | 'bonk' | 'aim' | 'catch' | 'gold' | 'fanfare'
  /** Schatschelp open, iemand komt de kamer binnen, iemand valt weg. */
  | 'chest' | 'join' | 'leave';

class Audio {
  private ctx: AudioContext | null = null;
  private music!: GainNode; private fx!: GainNode; private noise!: AudioBuffer;
  private step = 0; private next = 0;

  /** Browsers staan geluid pas toe na een aanraking of toets. */
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended' && !document.hidden) void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor();
    comp.connect(c.destination);
    this.music = c.createGain(); this.fx = c.createGain(); this.music.connect(comp); this.fx.connect(comp);
    this.noise = c.createBuffer(1, c.sampleRate / 2, c.sampleRate);
    const d = this.noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const vol = () => { this.music.gain.value = settings.music * 0.32; this.fx.gain.value = settings.effects * 0.6; };
    vol(); onSettings(vol);
    this.next = c.currentTime + 0.1;
    setInterval(() => this.schedule(), 90);
    document.addEventListener('visibilitychange', () => void (document.hidden ? c.suspend() : c.resume()));
  }

  private schedule() {
    const c = this.ctx!;
    if (c.state !== 'running') return;
    if (this.next < c.currentTime) this.next = c.currentTime + 0.05;
    while (this.next < c.currentTime + 0.3) {
      const s = this.step % 64, t = this.next + (s % 2 ? BEAT * 0.12 : 0), chord = CHORDS[Math.floor(s / 8)], b = s % 8, m = MELODY[s];
      if (settings.music > 0) {
        if (m !== null) this.pan(hz(m), t, 0.5, 0.55, this.music);
        if (b === 0 || b === 3 || b === 6) this.tone(hz(chord[0] - 12), t, 0.3, 0.55, 'triangle', this.music);
        if (b === 2 || b === 5) for (const n of chord.slice(1)) this.tone(hz(n), t, 0.14, 0.12, 'triangle', this.music);
        this.hiss(t, 0.035, b % 4 === 2 ? 0.16 : 0.06, 6500, this.music);
      }
      this.step++; this.next += BEAT;
    }
  }

  private pan(f: number, t: number, len: number, vol: number, out: AudioNode) {
    this.tone(f, t, len, vol, 'sine', out); this.tone(f * 2.003, t, len * 0.6, vol * 0.42, 'sine', out); this.tone(f * 3.01, t, len * 0.25, vol * 0.16, 'sine', out);
  }
  private tone(f: number, t: number, len: number, vol: number, type: OscillatorType, out: AudioNode, to = f) {
    const c = this.ctx!, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (to !== f) o.frequency.exponentialRampToValueAtTime(to, t + len);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    o.connect(g).connect(out); o.start(t); o.stop(t + len + 0.02);
  }
  private hiss(t: number, len: number, vol: number, freq: number, out: AudioNode) {
    const c = this.ctx!, s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; f.type = 'bandpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    s.connect(f).connect(g).connect(out); s.start(t, Math.random() * 0.2, len + 0.02);
  }

  /** Welke muziek er speelt. */
  scene(_track: Track) {}

  play(name: Sound, pitch = 0) {
    if (!this.ctx || this.ctx.state !== 'running' || settings.effects === 0) return;
    const t = this.ctx.currentTime, o = this.fx;
    switch (name) {
      case 'hover': this.tone(620, t, 0.05, 0.12, 'triangle', o); break;
      case 'click': this.hiss(t, 0.05, 0.5, 1400, o); this.pan(hz(76), t, 0.22, 0.4, o); break;
      case 'hop': this.pan(hz(67 + [0, 2, 4, 7, 9, 12][pitch % 6]), t, 0.25, 0.45, o); this.hiss(t, 0.05, 0.3, 700, o); break;
      case 'dice': this.hiss(t, 0.03, 0.22, 2600, o); break;
      case 'hit': this.tone(160, t, 0.2, 0.8, 'square', o, 60); this.pan(hz(84), t + 0.05, 0.5, 0.5, o); this.pan(hz(88), t + 0.12, 0.5, 0.4, o); break;
      case 'boost': [0, 4, 7, 12, 16].forEach((n, i) => this.pan(hz(67 + n), t + i * 0.07, 0.3, 0.4, o)); break;
      case 'slip': this.tone(520, t, 0.5, 0.4, 'sawtooth', o, 90); break;
      case 'letter': this.pan(hz(72 + [0, 2, 4, 7, 9][pitch % 5]), t, 0.4, 0.4, o); break;
      case 'turn': this.pan(hz(72), t, 0.2, 0.3, o); this.pan(hz(79), t + 0.1, 0.35, 0.35, o); break;
      case 'win': [0, 0, 0, 4, 7, 4, 7, 12, 16, 19, 24].forEach((n, i) => { this.pan(hz(60 + n), t + i * 0.13, 0.6, 0.5, o); this.pan(hz(67 + n), t + i * 0.13, 0.6, 0.3, o); }); break;
    }
  }
}
export const audio = new Audio();
