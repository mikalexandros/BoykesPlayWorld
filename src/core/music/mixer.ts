import type { Bank } from './bank';
import type { Voice } from './samples';

/** Tooncorrectie, warmte en ruimte, gedeeld door muziek, effecten en omgeving. Werkt op elke context, dus ook om een opname te maken. */
export class Mixer {
  readonly music: GainNode; readonly musicRoom: GainNode; readonly effects: GainNode; readonly effectsRoom: GainNode;
  /** Omgevingsgeluid: ligt onder de effecten en zakt mee als er iets groots klinkt. */
  readonly ambience: GainNode; readonly ambienceRoom: GainNode;
  /** Zakt even weg als een effect alle aandacht vraagt. */
  private ducks: GainNode[]; private low = { until: -1, to: 1 };
  /** Alles wat in de zaal moet klinken, wat eruit komt, en hoeveel daarvan de grot in gaat. */
  private room: GainNode; private damp: BiquadFilterNode; private cave: GainNode; private built = false;

  constructor(readonly ctx: BaseAudioContext) {
    const c = ctx, gain = (v = 1) => { const g = c.createGain(); g.gain.value = v; return g; };
    this.music = gain(); this.musicRoom = gain(); this.effects = gain(); this.effectsRoom = gain(); this.ambience = gain(); this.ambienceRoom = gain();
    this.ducks = [gain(), gain(), gain()]; this.room = gain(); this.cave = gain(0);
    const [duck, duckRoom, duckPlace] = this.ducks;
    // Zachte bandverzadiging: rondt pieken af in plaats van ze af te knippen.
    const glue = c.createDynamicsCompressor(), warm = c.createWaveShaper(), air = c.createBiquadFilter(), body = c.createBiquadFilter(), rumble = c.createBiquadFilter();
    glue.threshold.value = -20; glue.knee.value = 14; glue.ratio.value = 2.2; glue.attack.value = 0.012; glue.release.value = 0.2;
    warm.curve = curve((x) => Math.tanh(x * 1.25) / 1.25);
    air.type = 'highshelf'; air.frequency.value = 3600; air.gain.value = 3.5; body.type = 'peaking'; body.frequency.value = 260; body.Q.value = 0.7; body.gain.value = -1.5; rumble.type = 'highpass'; rumble.frequency.value = 34;
    duck.connect(rumble).connect(body).connect(air).connect(warm).connect(glue).connect(this.music);
    duckRoom.connect(this.musicRoom); this.ambience.connect(duckPlace);
    const limit = c.createDynamicsCompressor(), safe = c.createWaveShaper(); this.damp = c.createBiquadFilter(); this.damp.type = 'highpass'; this.damp.frequency.value = 180;
    limit.threshold.value = -8; limit.knee.value = 6; limit.ratio.value = 12; limit.attack.value = 0.002; limit.release.value = 0.12;
    // Laatste vangnet: tot 0,7 onhoorbaar, daarboven buigt het af zodat het nooit kraakt.
    safe.curve = curve((x) => { const a = Math.abs(x); return a < 0.7 ? x : Math.sign(x) * (0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26)); });
    for (const send of [this.musicRoom, this.effectsRoom, this.ambienceRoom]) send.connect(this.room);
    for (const n of [this.damp, this.music, this.effects, duckPlace]) n.connect(limit);
    limit.connect(safe).connect(c.destination);
  }
  volume(music: number, effects: number, ambience: number) {
    for (const [node, v] of [[this.music, music], [this.musicRoom, music], [this.effects, effects], [this.effectsRoom, effects], [this.ambience, ambience], [this.ambienceRoom, ambience]] as const) node.gain.setTargetAtTime(v, this.ctx.currentTime, 0.03);
  }
  /** Muziek en omgeving maken plaats. Twee keer achter elkaar: de diepste en de langste gelden. */
  dip(at: number, seconds: number, to = 0.35) {
    const busy = at < this.low.until, low = this.low = { until: Math.max(at + seconds, this.low.until), to: busy ? Math.min(to, this.low.to) : to };
    for (const { gain } of this.ducks) { gain.cancelScheduledValues(at); gain.setTargetAtTime(low.to, at, 0.05); gain.setTargetAtTime(1, low.until, 0.35); }
  }
  /** Hangt de galm op zodra hij is uitgerekend. Tot dan klinkt alles nog even droog. */
  build(bank: Bank) {
    const c = this.ctx, data = this.built ? null : bank.hall(c.sampleRate); if (!data) return;
    const echo = c.createConvolver(), sum = c.createGain(), sides = c.createChannelMerger(2); this.built = true;
    echo.buffer = stereo(data, c.sampleRate); this.room.connect(echo).connect(this.damp); echo.connect(this.cave); sum.gain.value = -0.5;
    // De grot: wat uit de zaal komt gaat rond door vier tunnels die elkaar bij elke ronde weer voeden. Zo'n staart van seconden kost bijna niets.
    for (const [i, t] of [0.0613, 0.0797, 0.0971, 0.1139].entries()) {
      const tunnel = c.createDelay(0.2), stone = c.createBiquadFilter(), keep = c.createGain();
      tunnel.delayTime.value = t; stone.frequency.value = 3400; stone.Q.value = -3; keep.gain.value = 10 ** (-3 * t / 4.2);
      this.cave.connect(tunnel).connect(stone).connect(keep).connect(tunnel); keep.connect(sum).connect(tunnel); keep.connect(sides, 0, i % 2);
    }
    sides.connect(this.damp);
  }
  /** Loopt de grot in of uit. De staart die er nog hangt sterft vanzelf weg. */
  enter(cave: boolean, seconds = 1.5) { this.cave.gain.setTargetAtTime(cave ? 0.8 : 0, this.ctx.currentTime, seconds / 4); }
  /** Ingang voor één bezetting: droog en zaal samen, zodat een overgang ook de galm meeneemt. */
  strip() {
    const dry = this.ctx.createGain(), room = this.ctx.createGain();
    dry.connect(this.ducks[0]); room.connect(this.ducks[1]);
    return { dry, room };
  }
}
export function curve(f: (x: number) => number) { const n = 2049, c = new Float32Array(n); for (let i = 0; i < n; i++) c[i] = f(i / (n - 1) * 2 - 1); return c; }
export function stereo(data: Float32Array[], rate: number) {
  const b = new AudioBuffer({ length: data[0].length, numberOfChannels: data.length, sampleRate: rate });
  data.forEach((o, i) => b.copyToChannel(o as Float32Array<ArrayBuffer>, i));
  return b;
}

export interface Play { at: number; midi?: number; vel: number; len?: number; release?: number; attack?: number; pan?: number; room?: number; bright?: number; bend?: number; /** Begin zoveel seconden verderop in de opname. */ skip?: number }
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
  src.start(p.at, sample.loop ? (midi * 0.37) % sample.buffer.duration : p.skip ?? 0);
  if (p.len) { const release = p.release ?? 0.12; gain.gain.setTargetAtTime(0, p.at + p.len, release / 4); src.stop(p.at + p.len + release * 2.2); }
  src.onended = () => { nodes.forEach((n) => n.disconnect()); ended?.(); };
  return src;
}
