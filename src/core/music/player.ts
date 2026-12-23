import { after, arrange, pickup, sustained, type Hit, type Stretch } from './arrange';
import type { Bank } from './bank';
import { curve, sound, type Mixer } from './mixer';
import { tuned, type Voice } from './samples';
import type { Song } from './songs';

/** Per klank: hoe hard hij in de mix ligt, zijn plek in het stereobeeld, hoeveel zaal erbij klinkt en hoe breed hij is. Bas, kick en melodie blijven in het midden. */
const DESK: Partial<Record<Voice, [level: number, pan: number, room: number, wide?: number]>> = {
  marimba: [0.62, -0.12, 0.2, 0.35], kalimba: [0.52, 0.24, 0.3, 0.5], pan: [0.6, 0.08, 0.26, 0.4], bell: [0.19, 0.36, 0.5, 0.5], uke: [0.25, -0.42, 0.14, 0.6], nylon: [0.32, 0.42, 0.16, 0.6], twang: [0.5, 0.12, 0.16], pizz: [0.5, -0.2, 0.3],
  bass: [0.44, 0, 0.02], tuba: [0.36, 0, 0.1], flute: [0.36, 0.05, 0.38, 0.3], whistler: [0.5, 0.04, 0.42], accordion: [0.36, -0.16, 0.2], strings: [0.13, 0, 0.4], violins: [0.32, 0.2, 0.36, 0.6], brass: [0.52, -0.1, 0.32, 0.3], horn: [0.54, -0.24, 0.42, 0.4], glass: [0.14, 0, 0.5], choir: [0.17, 0, 0.5], timp: [0.44, -0.1, 0.34], bubble: [0.6, -0.05, 0.36, 0.5],
  kick: [0.42, 0, 0.03], congaLow: [0.42, -0.34, 0.12], congaHigh: [0.36, -0.44, 0.14], slap: [0.16, -0.38, 0.14], bongo: [0.24, 0.5, 0.16], log: [0.42, 0.3, 0.2], taiko: [0.5, 0, 0.3], tom: [0.4, 0.2, 0.2], stomp: [0.42, 0, 0.16], block: [0.085, 0.55, 0.22], rim: [0.11, 0.34, 0.18], agogoLow: [0.18, 0.5, 0.2], agogoHigh: [0.17, 0.58, 0.2],
  shaker: [0.2, 0.55, 0.06], guiro: [0.13, -0.55, 0.1], hat: [0.13, -0.5, 0.05], tamb: [0.24, 0.44, 0.12], clap: [0.24, 0.1, 0.24, 0.6], snare: [0.24, 0.06, 0.16], brush: [0.27, -0.12, 0.12], crash: [0.15, -0.2, 0.2], swell: [0.14, 0, 0.3],
};
/** Van deze klanken verandert de helderheid mee met de aanslag, zoals bij een echt instrument. */
const TOUCH: Partial<Record<Voice, number>> = { marimba: 6400, kalimba: 7000, pan: 7000, uke: 7600, nylon: 5600, twang: 6000, pizz: 6400 };
/** Zoveel seconden vooruit wordt er gepland, en zoveel klanken klinken er hooguit tegelijk. */
const AHEAD = 0.45, MAX_VOICES = 76;
/** Zo lang moeten we ergens zijn voor het andere bandje begint: bij een vlucht over het eiland wisselt anders elke maat de muziek. */
const SETTLE = 0.6;

/** De plaatsen op het podium van één bandje: per instrument sterkte, plek en zaal, en één knop om alles weg te laten sterven. */
class Stage {
  private dry: GainNode; private room: GainNode; private channels = new Map<Voice, GainNode>(); private nodes: AudioNode[];
  constructor(private mixer: Mixer, private song: Song, at: number, fade: number) {
    ({ dry: this.dry, room: this.room } = mixer.strip()); this.nodes = [this.dry, this.room];
    const up = curve((x) => Math.sin((x + 1) * Math.PI / 4)).map((x) => x * song.gain);
    for (const { gain } of [this.dry, this.room]) if (fade) { gain.value = 0; gain.setValueCurveAtTime(up, at, fade); } else gain.value = song.gain;
  }
  channel(voice: Voice) {
    let input = this.channels.get(voice);
    if (!input) {
      const c = this.mixer.ctx, side = c.createStereoPanner(), room = c.createGain(), [level, pan, wet, wide] = DESK[voice] ?? [0.3, 0, 0.2];
      input = c.createGain(); input.gain.value = level * (this.song.mix?.[voice] ?? 1); side.pan.value = pan; room.gain.value = wet;
      input.connect(side).connect(this.dry); side.connect(room).connect(this.room); this.nodes.push(input, side, room);
      if (wide) {
        // Een fluisterzachte echo, links gewoon en rechts omgekeerd: dat maakt breed, en op één luidspreker valt hij precies weg.
        const late = c.createDelay(0.05), plus = c.createGain(), minus = c.createGain(), both = c.createChannelMerger(2);
        late.delayTime.value = 0.009 + (level * 37 % 1) * 0.008; plus.gain.value = wide; minus.gain.value = -wide;
        input.connect(late); late.connect(plus).connect(both, 0, 0); late.connect(minus).connect(both, 0, 1); both.connect(this.dry); this.nodes.push(late, plus, minus, both);
      }
      this.channels.set(voice, input);
    }
    return input;
  }
  /** Sterft weg en ruimt zichzelf op. Een overgang die nog bezig was, begint vanaf de sterkte van dat moment. */
  leave(now: number, at: number, fade: number) {
    for (const { gain } of [this.dry, this.room]) { const level = at - now < 0.05 ? gain.value : this.song.gain; gain.cancelScheduledValues(at); gain.setValueAtTime(level, at); gain.linearRampToValueAtTime(0, at + fade); }
    setTimeout(() => this.nodes.forEach((n) => n.disconnect()), (at - now + fade + 0.3) * 1000);
  }
}

const needs = (stretch: Stretch, lift = 0) => stretch.hits.map((h): [Voice, number] => [h.voice, h.midi + (tuned(h.voice) ? lift : 0)]);
/** Zo meldt een bandje zich: met een aanloopje op zijn eigen instrument. */
const hello = (song: Song, key: number) => song.sign ? pickup(song.sign, key) : [];
const openings = new Map<Song, [Voice, number][]>();
/** De opnamen waarmee een nummer kan beginnen: het eerste deel, en het deel dat daarna komt. */
export function opening(song: Song) {
  let list = openings.get(song);
  if (!list) openings.set(song, list = [0, song.loopFrom].flatMap((part) => needs(arrange(song, 0, part))));
  return list;
}

/** Speelt een nummer: schrijft deel na deel uit, plant de aanslagen vlak voordat ze klinken, en neemt op elke tel de besluiten van een dirigent. */
export class Player {
  private stage: Stage | null = null; private stretch: Stretch; private index = 0; private voices = 0;
  /** De klok: op tijdstip `at` is het stuk op seconde `t`, en het gaat `speed` keer zo snel als geschreven. */
  private clock = { at: 0, t: 0, speed: 1 };
  /** De volgende tel waarop iets besloten moet worden. */
  private beat = 0;
  private keys: { at: number; key: number }[] = [];
  /** Een ander bandje dat wacht tot het mag, en het bandje dat zich al heeft gemeld voor de maatstreep bij zestiende `turn`. */
  private coming: { song: Song; since: number; stretch: Stretch | null } | null = null; private arriving: { song: Song; stage: Stage } | null = null; private turn = -1;
  private level = 0; private heat = 0; private lift = 0;
  private held = true;

  /** Begint bij deel `part` van ronde `pass`, zodat een nummer dat vaak terugkomt niet steeds hetzelfde opent. */
  constructor(private mixer: Mixer, private bank: Bank, private song: Song, private pass = 0, private part = 0) {
    this.stretch = arrange(song, pass, part); this.fetch();
  }
  get started() { return !!this.stage; }
  /** Waar het nummer verder kan als het later terugkomt. */
  get bookmark() { return { pass: this.pass + (after(this.song, this.part) <= this.part ? 1 : 0), part: after(this.song, this.part) }; }
  /** De eerste maten zijn uitgerekend; de rest volgt ruim op tijd. */
  get ready() { return this.has(this.stretch, 0); }
  private has(stretch: Stretch, from: number) { for (const h of stretch.hits) { if (h.u >= from + 40) break; if (h.u >= from && !this.bank.has(h.voice, h.midi)) return false; } return true; }
  /** Het deel van nu eerst, daarna alvast het deel dat komt. */
  private fetch() {
    const { song, pass, part } = this, next = after(song, part);
    this.bank.want(needs(arrange(song, next <= part ? pass + 1 : pass, next)), false); this.bank.want(needs(this.stretch));
    if (song.lift) this.bank.want(needs(this.stretch, 1), false);
  }

  start(at: number, fade: number) { this.stage = new Stage(this.mixer, this.song, at, fade); this.clock = { at, t: 0, speed: 1 }; }
  stop(now: number, fade: number) { this.stage?.leave(now, now, fade); this.arriving?.stage.leave(now, now, fade); this.stage = this.arriving = null; this.turn = -1; }

  /** Vanaf nu speelt dit bandje hetzelfde lied verder, op de eerstvolgende maatstreep waarop het klaarstaat. */
  recast(song: Song, now: number) {
    const present = this.arriving?.song ?? this.song;
    if (song === (this.coming?.song ?? present)) return;
    this.coming = null; if (song === present) return;
    const stretch = arrange(song, this.pass, this.part); this.bank.want([...hello(song, song.key), ...stretch.hits].map((h) => [h.voice, h.midi]));
    // Is er nog niets te horen, dan begint het nieuwe bandje gewoon zelf.
    if (this.stage) this.coming = { song, since: now, stretch }; else { this.song = song; this.stretch = stretch; this.fetch(); }
  }
  /** Breekt af en valt op tijdstip `at` in bij het thema of bij het deel voor na afloop. */
  jump(to: 'thema' | 'rust', now: number, at: number, fade = 0) {
    const playing = this.started;
    this.stop(now, 0.16); this.held = false; this.level = this.heat = this.lift = 0; this.keys = [];
    this.part = to === 'thema' ? this.song.loopFrom : this.song.rest ?? this.part; this.stretch = arrange(this.song, this.pass, this.part); this.index = this.beat = 0; this.fetch();
    if (playing) this.start(at, fade);
  }
  /** Spanning, van 0 tot 1. */
  tension(level: number) { this.level = level; }

  /** Grondtoon van het hele nummer, wat er onderweg ook geleend wordt. */
  get home() { return this.song.key; }
  /** Ladder waarin het nummer op dit moment staat. */
  key(now: number) { while (this.keys.length > 1 && this.keys[1].at <= now + 0.02) this.keys.shift(); return this.keys[0]?.key ?? this.stretch.keys[0].key; }
  /** Het eerste moment na `now` dat op een veelvoud van `step` zestienden valt. */
  grid(now: number, step: number) {
    const { clock, stretch } = this; if (!this.stage) return now;
    return this.time(Math.ceil((clock.t + (now - clock.at) * clock.speed) / stretch.unit / step) * step * stretch.unit);
  }
  private time(t: number) { return this.clock.at + (t - this.clock.t) / this.clock.speed; }

  /** Plant alles tot `until`. Wat door een haperende of slapende pagina al voorbij is, vervalt: nooit een inhaalsalvo. */
  schedule(now: number, until = now + AHEAD) {
    while (this.stage) {
      const h = this.stretch.hits[this.index], mark = this.beat * 4;
      if (!h || h.u >= mark) { if (this.time(mark * this.stretch.unit) > until + 0.06) return; this.conduct(now, mark); continue; }
      const at = this.time(h.t);
      if (at > until) return;
      this.index++;
      // Neemt een ander bandje het over, dan is de rest van de maat van hen.
      if (this.turn >= 0 && h.u >= this.turn) continue;
      if (at >= now - 0.01 && h.from <= this.heat && (this.voices < MAX_VOICES || h.vel > 0.6)) this.hit(this.stage, h, Math.max(at, now), h.len / this.clock.speed);
    }
  }
  private hit(stage: Stage, { voice, midi, vel, attack, release }: Pick<Hit, 'voice' | 'midi' | 'vel' | 'attack' | 'release'>, at: number, len = 0, skip = 0) {
    const touch = TOUCH[voice];
    if (sound(this.mixer.ctx, this.bank, voice, { at, midi: midi + (tuned(voice) ? this.lift : 0), vel, len, attack, skip, release: release ?? (sustained(voice) ? 0.16 : 0.3), bright: touch && touch * (0.3 + vel) }, stage.channel(voice), undefined, () => this.voices--)) this.voices++;
  }

  /** Op elke tel: tempo en spanning bijstellen, een ander bandje aankondigen of binnenlaten, of door naar het volgende deel. */
  private conduct(now: number, u: number) {
    const { song, stretch, clock } = this;
    if (u >= stretch.length) {
      if (this.turn >= 0) this.turn = 0;
      const next = song.sections[this.part].hold && this.held ? this.part : after(song, this.part);
      this.clock = { at: this.time(stretch.length * stretch.unit), t: 0, speed: clock.speed };
      if (next < this.part || next === this.part) this.pass++;
      this.part = next; this.index = this.beat = 0; this.stretch = arrange(song, this.pass, next); this.fetch();
      if (this.coming) this.coming.stretch = null;
      u = 0;
    }
    this.beat++;
    const at = this.time(u * this.stretch.unit), bar = u % 16 === 0;
    if (u === this.turn) this.enter(now, at);
    for (const k of this.stretch.keys) { const from = Math.round(k.t / this.stretch.unit); if (from >= u && from < u + 4) this.keys.push({ at: this.time(k.t), key: (k.key + this.lift) % 12 }); }
    if (u % 8 === 0) this.heat = this.level;
    // Sneller gaat in kleine stapjes per tel: je merkt het pas als je hart al sneller klopt.
    const wish = 1 + (this.song.rush ?? 0) * Math.max(0, (this.level - 0.4) / 0.6) ** 1.5, step = wish - this.clock.speed;
    if (Math.abs(step) > 0.001) this.clock = { at, t: u * this.stretch.unit, speed: this.clock.speed + Math.max(-0.02, Math.min(0.008, step)) };
    if (bar && this.song.lift) {
      const lift = this.level >= this.song.lift ? 1 : this.level < this.song.lift - 0.3 ? 0 : this.lift;
      if (lift > this.lift && this.stage) this.hit(this.stage, { voice: 'crash', midi: 60, vel: 0.7 }, at);
      this.lift = lift;
    }
    if (this.coming && this.turn < 0 && u % 16 === 12 && at - this.coming.since > SETTLE) this.announce(now, u);
  }
  /** Laatste tel van de maat: het nieuwe instrument loopt vast naar de maatstreep toe, met een zwelling eronder. */
  private announce(now: number, u: number) {
    const coming = this.coming!, { unit, length } = this.stretch, last = u + 4 >= length, next = after(this.song, this.part);
    if (last && this.song.sections[this.part].hold) return;
    const stretch = coming.stretch ??= last ? arrange(coming.song, next <= this.part ? this.pass + 1 : this.pass, next) : arrange(coming.song, this.pass, this.part), from = last ? 0 : u + 4;
    if (!this.has(stretch, from)) { this.bank.want(needs({ ...stretch, hits: stretch.hits.filter((h) => h.u >= from) })); return; }
    const at = this.time(u * unit), bar = this.time((u + 4) * unit), stage = new Stage(this.mixer, coming.song, at, 0), key = this.keys.at(-1)?.key ?? 0;
    this.arriving = { song: coming.song, stage }; this.coming = null; this.turn = u + 4;
    hello(coming.song, key).forEach((h, i) => this.hit(stage, h, at + i * unit / this.clock.speed, unit * 0.9));
    const early = Math.max(now, bar - 1.5); this.hit(stage, { voice: 'swell', midi: 60, vel: 0.5 }, early, 0, 1.5 - (bar - early));
  }
  /** De maatstreep: het oude bandje klinkt uit, het nieuwe is al binnen. */
  private enter(now: number, at: number) {
    const u = this.turn, { song, stage } = this.arriving!;
    this.stage!.leave(now, at, 0.7); this.stage = stage; this.song = song; this.arriving = null; this.turn = -1;
    this.stretch = arrange(this.song, this.pass, this.part); this.index = this.stretch.hits.findIndex((h) => h.u >= u); if (this.index < 0) this.index = this.stretch.hits.length;
    this.fetch();
  }
}
