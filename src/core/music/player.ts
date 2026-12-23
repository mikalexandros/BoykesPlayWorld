import { arrange, sustained, type Hit, type Round } from './arrange';
import type { Bank } from './bank';
import type { Drum, Tonal, Voice } from './samples';
import { SONGS, type Song } from './songs';

export type SongName = keyof typeof SONGS;

/** Plek in het stereobeeld en hoeveel zaal erbij klinkt. Bas, kick en melodie blijven in het midden. */
const PLACE: Partial<Record<Tonal | Drum, [pan: number, room: number]>> = {
  marimba: [-0.12, 0.2], kalimba: [0.22, 0.32], pan: [0.08, 0.26], bell: [0.4, 0.5], uke: [-0.42, 0.14], nylon: [0.38, 0.16], bass: [0, 0.02], flute: [0.05, 0.38], strings: [0, 0.4], brass: [-0.1, 0.32],
  kick: [0, 0.03], congaLow: [-0.3, 0.12], congaHigh: [-0.38, 0.14], slap: [-0.34, 0.14], bongo: [0.46, 0.16], block: [0.55, 0.22], rim: [0.3, 0.18], shaker: [0.5, 0.06], hat: [-0.5, 0.05], clap: [0.1, 0.24], snare: [0.06, 0.16], crash: [-0.2, 0.2], swell: [0, 0.3],
};
/** Van deze klanken verandert de helderheid mee met de aanslag, zoals bij een echt instrument. */
const TOUCH: Partial<Record<Voice, number>> = { marimba: 4600, kalimba: 5200, pan: 5000, uke: 5600, nylon: 4200 };
const MAX_VOICES = 56, AHEAD = 0.45;

/** Tooncorrectie, warmte en ruimte, gedeeld door muziek en effecten. Werkt op elke context, dus ook om een opname te maken. */
export class Mixer {
  readonly music: GainNode; readonly musicRoom: GainNode; readonly effects: GainNode; readonly effectsRoom: GainNode;
  /** Zakt even weg als een effect alle aandacht vraagt. */
  private duck: GainNode; private duckRoom: GainNode;

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx, gain = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.music = gain(); this.musicRoom = gain(); this.effects = gain(); this.effectsRoom = gain(); this.duck = gain(); this.duckRoom = gain();
    // Zachte bandverzadiging: rondt pieken af in plaats van ze af te knippen.
    const glue = c.createDynamicsCompressor(), warm = c.createWaveShaper(), air = c.createBiquadFilter(), rumble = c.createBiquadFilter();
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.2; glue.attack.value = 0.012; glue.release.value = 0.2;
    warm.curve = curve((x) => Math.tanh(x * 1.25) / 1.25);
    air.type = 'highshelf'; air.frequency.value = 5200; air.gain.value = -1.5; rumble.type = 'highpass'; rumble.frequency.value = 34;
    this.duck.connect(rumble).connect(air).connect(warm).connect(glue).connect(this.music);
    this.duckRoom.connect(this.musicRoom);
    const room = c.createConvolver(), dark = c.createBiquadFilter(), limit = c.createDynamicsCompressor(), safe = c.createWaveShaper();
    room.buffer = hall(c.sampleRate); dark.type = 'highpass'; dark.frequency.value = 180;
    limit.threshold.value = -8; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.12;
    // Laatste vangnet: tot 0,7 onhoorbaar, daarboven buigt het af zodat het nooit kraakt.
    safe.curve = curve((x) => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); });
    this.musicRoom.connect(room); this.effectsRoom.connect(room); room.connect(dark).connect(limit);
    this.music.connect(limit); this.effects.connect(limit); limit.connect(safe).connect(c.destination);
  }
  volume(music: number, effects: number) {
    for (const [node, v] of [[this.music, music], [this.musicRoom, music], [this.effects, effects], [this.effectsRoom, effects]] as const) node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }
  dip(at: number, seconds: number, to = 0.3) {
    for (const { gain } of [this.duck, this.duckRoom]) { gain.cancelScheduledValues(at); gain.setTargetAtTime(to, at, 0.05); gain.setTargetAtTime(1, at + seconds, 0.35); }
  }
  /** Ingang voor één nummer: droog en zaal samen, zodat een overgang ook de galm meeneemt. */
  strip() {
    const dry = this.ctx.createGain(), room = this.ctx.createGain();
    dry.connect(this.duck); room.connect(this.duckRoom);
    return { dry, room };
  }
}
function curve(f: (x: number) => number) { const n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = f(i / (n - 1) * 2 - 1); return c; }
/** Galm van een open strandpaviljoen: korte houten weerkaatsingen en een staart die steeds doffer wordt. */
function hall(rate: number) {
  const n = Math.ceil(rate * 1.4), buffer = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: rate });
  let seed = 7; const noise = () => { seed = (seed * 16807) % 2147483647; return seed / 1073741823.5 - 1; };
  for (let ch = 0; ch < 2; ch++) {
    const o = buffer.getChannelData(ch); let y = 0;
    for (let i = Math.floor(rate * 0.014); i < n; i++) { const t = i / rate, open = 0.5 * Math.exp(-t / 0.35) + 0.06; y += (noise() - y) * open; o[i] = y * Math.exp(-t / 0.27) * Math.min(1, (t - 0.014) * 60) * Math.min(1, (1.4 - t) * 8) / Math.sqrt(open); }
    for (const [t, g] of [[0.011, 0.5], [0.019, -0.4], [0.027, 0.34], [0.041, 0.26]]) o[Math.floor(rate * (t + ch * 0.0023))] += g * 1.6;
  }
  return buffer;
}

export interface Play { at: number; midi?: number; vel: number; len?: number; release?: number; attack?: number; pan?: number; room?: number; bright?: number; bend?: number }
/** Speelt één opname af. Alles wat het toevoegt ruimt zichzelf op zodra de klank voorbij is. */
export function sound(ctx: BaseAudioContext, bank: Bank, voice: Voice, p: Play, dry: AudioNode, room?: AudioNode, ended?: () => void): AudioBufferSourceNode | null {
  const midi = p.midi ?? 60, sample = bank.get(voice, midi);
  if (!sample) return null;
  const src = ctx.createBufferSource(), gain = ctx.createGain(), nodes: AudioNode[] = [src, gain], rate = 2 ** ((midi - sample.root) / 12);
  src.buffer = sample.buffer; src.loop = sample.loop; src.playbackRate.value = rate;
  if (p.bend) { src.playbackRate.setValueAtTime(rate, p.at); src.playbackRate.exponentialRampToValueAtTime(rate * p.bend, p.at + (p.len || sample.buffer.duration)); }
  if (p.attack) { gain.gain.value = 0; gain.gain.setValueAtTime(0, p.at); gain.gain.linearRampToValueAtTime(p.vel, p.at + p.attack); } else gain.gain.value = p.vel;
  let last: AudioNode = src.connect(gain);
  if (p.bright) { const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = p.bright; f.Q.value = 0.4; last = last.connect(f); nodes.push(f); }
  if (p.pan) { const s = ctx.createStereoPanner(); s.pan.value = p.pan; last = last.connect(s); nodes.push(s); }
  last.connect(dry);
  if (room) { if (p.room === undefined) last.connect(room); else if (p.room) { const g = ctx.createGain(); g.gain.value = p.room; last.connect(g).connect(room); nodes.push(g); } }
  // Een lus begint op een willekeurige plek, anders zweven alle akkoordtonen gelijk op.
  src.start(p.at, sample.loop ? (midi * 0.37) % 2 : 0);
  if (p.len) { const release = p.release ?? 0.12; gain.gain.setTargetAtTime(0, p.at + p.len, release / 4); src.stop(p.at + p.len + release * 2.2); }
  src.onended = () => { nodes.forEach((n) => n.disconnect()); ended?.(); };
  return src;
}

function* needs(round: Round): Generator<[Voice, number]> { for (const h of round.hits) yield [h.voice, h.midi]; }
/** Alle opnamen voor de eerste ronde van een nummer. */
export const songVoices = (name: SongName) => needs(arrange(SONGS[name], 0, true));

/** Speelt een nummer: schrijft ronde na ronde uit en plant de aanslagen vlak voordat ze klinken. */
export class Player {
  private song: Song; private dry: GainNode; private room: GainNode;
  private channels = new Map<Voice, { dry: GainNode; room: GainNode; nodes: AudioNode[] }>();
  private round: Round; private next: Round | null = null; private index = 0; private origin = 0; private voices = 0;
  started = false;

  /** `pass`: bij welke ronde te beginnen, zodat een nummer dat vaak terugkomt niet steeds hetzelfde opent. */
  constructor(private mixer: Mixer, private bank: Bank, readonly name: SongName, private pass = 0) {
    this.song = SONGS[name]; this.round = arrange(this.song, pass, true);
    ({ dry: this.dry, room: this.room } = mixer.strip());
    bank.want(needs(this.round));
  }
  /** De eerste seconden zijn uitgerekend; de rest volgt ruim op tijd. */
  get ready() { for (const h of this.round.hits) { if (h.t > 8) break; if (!this.bank.get(h.voice, h.midi)) return false; } return true; }

  start(at: number, fade: number) {
    this.started = true; this.origin = at; this.prepare();
    const up = curve((x) => Math.sin((x + 1) * Math.PI / 4)).map((x) => x * this.song.gain);
    for (const { gain } of [this.dry, this.room]) { gain.value = 0; if (fade) gain.setValueCurveAtTime(up, at, fade); else gain.setValueAtTime(this.song.gain, at); }
  }
  /** De volgende ronde heeft andere solisten: hun opnamen worden een ronde vooruit berekend. */
  private prepare() { this.next = arrange(this.song, this.pass + 1); this.bank.want(needs(this.next)); }
  /** Sterft weg en ruimt zichzelf op. Een overgang die nog bezig was, begint vanaf de sterkte van dat moment. */
  stop(at: number, fade: number) {
    for (const { gain } of [this.dry, this.room]) { const now = gain.value; gain.cancelScheduledValues(0); gain.setValueAtTime(now, at); gain.linearRampToValueAtTime(0, at + fade); }
    setTimeout(() => this.free(), (fade + 0.3) * 1000);
  }
  private free() { for (const { nodes } of this.channels.values()) nodes.forEach((n) => n.disconnect()); this.channels.clear(); this.dry.disconnect(); this.room.disconnect(); }

  /** Plant alles tot `until`. Wat door een haperende of slapende pagina al voorbij is, vervalt: nooit een inhaalsalvo. */
  schedule(now: number, until = now + AHEAD) {
    for (;;) {
      if (this.index >= this.round.hits.length) {
        if (this.origin + this.round.seconds > until) return;
        this.origin += this.round.seconds; this.pass++; this.index = 0; this.round = this.next!; this.prepare();
        continue;
      }
      const h = this.round.hits[this.index], at = this.origin + h.t;
      if (at > until) return;
      this.index++;
      if (at >= now - 0.01 && (this.voices < MAX_VOICES || h.vel > 0.6)) this.hit(h, Math.max(at, now));
    }
  }
  /** Ladder waarin het nummer op dit moment staat. */
  key(now: number) { const t = now - this.origin; let key = this.round.keys[0].key; for (const k of this.round.keys) if (k.t <= t) key = k.key; return key; }

  private hit(h: Hit, at: number) {
    const { dry } = this.channel(h.voice), pad = h.voice === 'strings', touch = TOUCH[h.voice];
    const src = sound(this.mixer.ctx, this.bank, h.voice, { at, midi: h.midi, vel: h.vel, len: h.len, attack: pad ? 0.35 : 0, release: pad ? 0.7 : sustained(h.voice) ? 0.16 : h.voice === 'bass' ? 0.08 : 0.3, bright: touch && touch * (0.3 + h.vel) }, dry, undefined, () => this.voices--);
    if (src) this.voices++;
  }
  private channel(voice: Voice) {
    let ch = this.channels.get(voice);
    if (!ch) {
      const c = this.mixer.ctx, dry = c.createGain(), side = c.createStereoPanner(), room = c.createGain(), [pan, wet] = PLACE[voice as Tonal] ?? [0, 0.2];
      dry.gain.value = this.song.mix[voice as Tonal] ?? 0; side.pan.value = pan; room.gain.value = wet;
      dry.connect(side).connect(this.dry); side.connect(room).connect(this.room);
      ch = { dry, room, nodes: [dry, side, room] }; this.channels.set(voice, ch);
    }
    return ch;
  }
}
