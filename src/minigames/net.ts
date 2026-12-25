import type { Link, SyncMessage } from '../net/link';
import { NO_INPUT, STEP, type PlayerInput, type Sim, type SimEvent } from './sim';

/**
 * Laat een simulatie lopen: op één apparaat, of online met een host en gasten.
 *
 * Online rekent de host het echte spel uit. Gasten sturen hun invoer met het nummer van de tijdstap waarvoor die geldt, en krijgen
 * tien keer per seconde de hele stand. Een gast wacht daar niet op: hij rekent zelf vast vooruit met zijn eigen invoer, zodat zijn
 * knoppen meteen werken. Komt er een stand binnen, dan zet hij die terug en rekent opnieuw tot waar hij gebleven was. De klok van
 * een gast loopt net zo ver voor op de host dat zijn invoer precies op tijd aankomt (zie `Pace`).
 */
export interface Play {
  readonly finished: boolean;
  /** Alleen bij een gast: zoveel seconden is de host al stil, en of het spel daar al bezig is voordat het hier begint. */
  readonly quiet: number; readonly late: boolean;
  /** Rekent `dt` seconden verder en geeft de gebeurtenissen voor beeld en geluid. */
  advance(dt: number, read: () => PlayerInput[]): SimEvent[];
  /** Tekent met de zachte correcties erin; de simulatie zelf merkt daar niets van. */
  draw(paint: () => void): void;
  dispose(): void;
}
export interface Online { link: Link; key: string; /** Spelernummer per seat. */ players: number[] }

const SEND_STATE = 0.1, SEND_INPUT = 1 / 30;
/** Zo kort na de vorige stand mag er al een nieuwe weg, als er iets gebeurde wat een gast snel moet weten (zie `Sim.urgent`). */
const SEND_SOON = 0.03;
/** Zoveel tijdstappen speling hoort de invoer van een gast te hebben als die bij de host aankomt. Een gast raadt nooit verder dan `AHEAD` vooruit: blijft het langer stil, dan staat zijn beeld stil. */
const MARGIN = 2, AHEAD = 150;
/** Een druk die nog later aankomt telt niet meer: op een heel ander moment pompen of loslaten is erger dan niets doen. */
const LATE = 18;
/** Zolang mag een gast niets laten horen voordat zijn knoppen als losgelaten gelden. */
const SILENT = 1.5 / STEP;
/** Binnen dit aantal tijdstappen is een voorspelde gebeurtenis dezelfde als die van de host. */
const SAME = 48;
/** Wat langer geleden gebeurde is na een lange hapering niet meer te zien; de stand zelf klopt al. */
const OLD = 1 / STEP;

/** Wijziging in de invoer van een speler, met een oplopend nummer. */
type Change = [n: number, tick: number, x: number, y: number, buttons: number, yaw: number, pitch: number];
/** Alle invoer vanaf tijdstap `from`; wat daarvoor gebeurde is al verstuurd. */
interface FromGuest { from: number; c: Change[] }
interface FromHost { n: number; s: Record<string, unknown>; e: [number, SimEvent][]; /** Per seat: de laatste wijziging die verwerkt is, en hoe ruim de invoer op tijd was. */ a: number[]; m: (number | null)[]; end: boolean }

/** Beweegbare delen met leesbare getallen. */
const moving = (sim: Sim) => sim.movers().map(({ id, at, keys, leap }) => ({ id, keys, leap, at: at as Record<string, number> }));
const buttons = (i: PlayerInput) => +i.a + 2 * +i.b;
/** De host en de gast rekenen met precies dezelfde getallen; `x` en `y` zijn samen nooit langer dan 1. */
const toInput = ([, , x, y, b, yaw, pitch]: Change): PlayerInput => { const d = Math.max(1, Math.hypot(x, y)); return { x: x / d, y: y / d, a: !!(b & 1), b: !!(b & 2), yaw, pitch: clamp(pitch, -1.5, 1.5) }; };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Wijzigingen in de invoer van één speler. Wat iets te laat komt telt alsnog, één wijziging per tijdstap, zodat een korte druk niet verdwijnt. */
export class Feed {
  private queue: Change[] = []; private got: number;
  /** `used` is het nummer van de laatste wijziging die verwerkt is. */
  constructor(private now: PlayerInput = NO_INPUT, public used = 0) { this.got = used; }
  push(list: Change[]) {
    for (const c of list) if (c[0] > this.got) { this.got = c[0]; this.queue.push(c); }
    if (this.queue.length > 300) this.queue.splice(0, this.queue.length - 300);
  }
  at(tick: number): PlayerInput {
    const { queue } = this;
    // Oude stukjes stuurbeweging mogen wel overgeslagen worden.
    while (queue.length > 1 && queue[1][1] <= tick && queue[0][4] === buttons(this.now) && queue[1][4] === queue[0][4]) this.used = queue.shift()![0];
    if (queue.length && queue[0][1] <= tick) {
      const c = queue.shift()!, i = toInput(c), late = tick - c[1] > LATE, { now } = this;
      this.used = c[0]; this.now = late ? { ...i, a: i.a && now.a, b: i.b && now.b } : i;
    }
    return this.now;
  }
}

/** De echte simulatie, met of zonder gasten. */
export class HostPlay implements Play {
  readonly quiet = 0; readonly late = false;
  private acc = 0; private wait = SEND_STATE; private told = false; private rush = false;
  private feeds = new Map<number, { feed: Feed; margin: number | null; heard: number }>(); private log: [number, SimEvent][] = [];
  constructor(private sim: Sim, private net?: Online) {
    if (!net) return;
    net.players.forEach((p, seat) => { if (net.link.human(p) && !net.link.owns(p)) this.feeds.set(seat, { feed: new Feed(), margin: null, heard: 0 }); });
    net.link.onSync = (m) => this.receive(m);
  }
  get finished() { return this.sim.done; }

  advance(dt: number, read: () => PlayerInput[]) {
    const { sim, net } = this, out: SimEvent[] = [];
    this.acc += dt;
    if (this.acc >= STEP) {
      const inputs = [...read()];
      while (this.acc >= STEP && !sim.done) {
        for (const [seat, f] of this.feeds) { const i = f.feed.at(sim.ticks + 1); inputs[seat] = sim.ticks - f.heard > SILENT ? NO_INPUT : i; }
        sim.step(inputs); this.acc -= STEP;
        for (const e of sim.events) { out.push(e); if (net) { this.log.push([sim.ticks, e]); this.rush ||= sim.urgent(e); } }
        sim.events.length = 0;
      }
    }
    this.wait += dt;
    if (net && !this.told && (this.wait >= (this.rush ? SEND_SOON : SEND_STATE) || sim.done)) { this.wait = 0; this.rush = false; this.told = sim.done; this.tell(net); }
    return out;
  }
  draw(paint: () => void) { paint(); }
  dispose() { if (this.net) this.net.link.onSync = () => {}; }

  private tell({ link, key, players }: Online) {
    const { sim, feeds } = this, seats = players.map((_, i) => feeds.get(i));
    link.sync({ key, player: 0, data: { n: sim.ticks, s: sim.snapshot(), e: this.log, a: seats.map((f) => f?.feed.used ?? 0), m: seats.map((f) => f?.margin ?? null), end: sim.done } satisfies FromHost }, !sim.done);
    this.log = []; feeds.forEach((f) => { f.margin = null; });
  }
  /** Invoer van een ander apparaat: niets daarvan is zeker, dus alles wordt nagekeken. */
  private receive({ key, player, data }: SyncMessage) {
    const { net, sim } = this, f = this.feeds.get(net!.players.indexOf(player)), { from, c } = (data ?? {}) as FromGuest;
    if (key !== net!.key || !f || !Number.isFinite(from) || !Array.isArray(c)) return;
    f.feed.push(c.filter((v) => Array.isArray(v) && v.length === 7 && v.every(Number.isFinite))); f.heard = sim.ticks; f.margin = Math.min(f.margin ?? Infinity, from - sim.ticks);
  }
}

/** Zorgt dat een voorspelde gebeurtenis niet nog eens te zien is als de host hem bevestigt, of als hij opnieuw wordt uitgerekend. */
export class Once {
  private open: { key: string; tick: number; pass: number }[] = []; private pass = 0;
  private find(key: string, tick: number, fresh: boolean) {
    let best = -1, d = SAME + 1;
    this.open.forEach((o, i) => { const k = Math.abs(o.tick - tick); if (o.key === key && k < d && !(fresh && o.pass === this.pass)) { best = i; d = k; } });
    return best;
  }
  private key = (e: SimEvent) => `${e.type}|${e.seat ?? ''}`;
  /** De host zegt dat dit gebeurde. Geeft true als het nog niet te zien was. */
  confirm(e: SimEvent, tick: number) { const i = this.find(this.key(e), tick, false); if (i >= 0) this.open.splice(i, 1); return i < 0; }
  /** Hier uitgerekend. Geeft true als het nieuw is. */
  predict(e: SimEvent, tick: number) {
    const key = this.key(e), i = this.find(key, tick, true);
    if (i >= 0) { this.open[i].pass = this.pass; return false; }
    this.open.push({ key, tick, pass: this.pass }); return true;
  }
  /** Er wordt opnieuw gerekend vanaf `tick`. */
  rewind(tick: number) { this.pass++; this.open = this.open.filter((o) => o.tick >= tick - SAME); }
}

/**
 * De klok van een gast. Die loopt zo ver voor op de host dat eigen invoer daar op tijd aankomt. Te laat, en je eigen personage verspringt;
 * te vroeg, en er valt onnodig veel te raden over de anderen. Alle tijden zijn in tijdstappen.
 */
export class Pace {
  /** Hoe snel de eigen tijd nu moet lopen. Kleine fouten verdwijnen zo zonder dat je het ziet. */
  speed = 1;
  /** Voorsprong op de stand die het snelst binnenkwam. De eerste keer een gok, daarna gemeten. */
  private lead: number;
  private heard: [at: number, shift: number][] = []; private rooms: number[] = []; private started = false; private measured = false;
  constructor(plays: boolean) { this.lead = plays ? MARGIN + 18 : 0; }

  /** Op eigen tijd `now` kwam stand `n` binnen, en eigen invoer was `room` tijdstappen op tijd (null als er niets was). Geeft waar een gast die nu op `at` staat hoort te zijn. */
  hear(now: number, n: number, room: number | null, at: number) {
    // De snelste stand van de laatste seconde telt: een bericht dat onderweg bleef hangen zegt niets over de klok van de host.
    this.heard = this.heard.filter(([t]) => now - t < 1 / STEP); this.heard.push([now, n - now]);
    let goal = now + Math.max(...this.heard.map(([, shift]) => shift)) + this.lead;
    const first = !this.measured && room !== null;
    if (room !== null) {
      // Omgerekend alsof de klok al goed stond. Eén uitschieter telt niet; meer vertraging telt meteen, minder pas als dat zo blijft.
      this.rooms.push(room + goal - at); if (this.rooms.length > 16) this.rooms.shift();
      const spare = [...this.rooms].sort((a, b) => a - b)[Math.min(1, this.rooms.length - 1)] - MARGIN;
      const by = first || spare < -2 ? -spare : spare > 4 && this.rooms.length === 16 ? -spare * 0.1 : 0, was = this.lead;
      this.lead = clamp(was + by, 0, AHEAD - 24); goal += this.lead - was; this.rooms = this.rooms.map((r) => r + this.lead - was); this.measured = true;
    }
    const off = goal - at, jump = !this.started || first || Math.abs(off) > 48;
    this.started = true; this.speed = jump ? 1 : 1 + clamp(off * 0.015, -0.12, 0.12);
    return jump ? goal : at;
  }
}

/** De voorspelling op het apparaat van een gast. */
export class GuestPlay implements Play {
  finished = false; quiet = 0;
  private acc = 0; private time = 0; private wait = 0; private urgent = false;
  /** Eigen plek, of -1 voor wie alleen kijkt. */
  private seat: number;
  private last: Change = [0, 0, 0, 0, 0, 0, 0]; private mine: Change[] = []; private post: Change[] = []; private sent = 0;
  /** Tot hier mag hij vooruit rekenen; zonder stand van de host dus nog helemaal niet. */
  private limit = 0;
  private inbox: FromHost[] = []; private pace: Pace; private once = new Once();
  private slack = new Map<string, number[]>();

  constructor(private sim: Sim, private net: Online) {
    this.seat = net.players.findIndex((p) => net.link.owns(p)); this.pace = new Pace(this.seat >= 0); sim.follow = true;
    // Wat bij het klaarzetten gebeurde vertelt de host ook.
    sim.events.length = 0;
    net.link.onSync = ({ key, data }) => { if (key === net.key) this.inbox.push(data as FromHost); };
  }

  get late() { return (this.inbox.at(-1)?.n ?? 0) > 0.5 / STEP; }

  advance(dt: number, read: () => PlayerInput[]) {
    const { sim, seat } = this, out: SimEvent[] = [], decay = Math.exp(-dt * 7);
    for (const off of this.slack.values()) off.forEach((v, i) => { off[i] = v * decay; });
    this.time += dt; this.quiet += dt; this.wait += dt; this.acc += dt * this.pace.speed;
    if (this.inbox.length) this.sync(this.inbox.splice(0), out);
    if (this.finished || this.acc < STEP) return out;
    const steps = Math.floor(this.acc / STEP), end = Math.min(sim.ticks + steps, this.limit), now = read()[seat] ?? NO_INPUT;
    this.acc -= steps * STEP;
    // Staat het beeld stil, dan telt er ook geen invoer.
    if (sim.ticks >= end) return out;
    if (seat >= 0) {
      const { last } = this, c: Change = [last[0] + 1, sim.ticks + 1, Math.round(now.x * 50) / 50, Math.round(now.y * 50) / 50, buttons(now), Math.round((now.yaw ?? 0) * 1000) / 1000, Math.round((now.pitch ?? 0) * 1000) / 1000];
      if (c.some((v, i) => i > 1 && v !== last[i])) { this.urgent ||= c[4] !== last[4]; this.last = c; this.mine.push(c); this.post.push(c); }
    }
    while (sim.ticks < end && !sim.done) this.step(toInput(this.last), out);
    // Een knop gaat meteen de deur uit; lopen mag gebundeld.
    if (seat >= 0 && (this.urgent || this.wait >= SEND_INPUT)) { this.wait = 0; this.urgent = false; this.net.link.sync({ key: this.net.key, player: this.net.players[seat], data: { from: this.sent + 1, c: this.post } satisfies FromGuest }); this.post = []; this.sent = sim.ticks; }
    return out;
  }

  /** Eén voorspelde tijdstap: eigen invoer telt, de rest doet nog even wat hij deed. */
  private step(own: PlayerInput, out: SimEvent[]) {
    const { sim, seat } = this;
    sim.step(this.net.players.map((_, i) => (i === seat ? own : sim.input(i))));
    // Wat anderen overkomt weet alleen de host zeker.
    for (const e of sim.events) if ((e.seat === undefined || e.seat === seat) && this.once.predict(e, sim.ticks)) out.push(e);
    sim.events.length = 0;
  }

  private sync(list: FromHost[], out: SimEvent[]) {
    const { sim, seat } = this, snap = list.at(-1)!, shown = this.positions(), done = snap.a[seat] ?? 0, spare = this.acc / STEP;
    for (const s of list) for (const [tick, e] of s.e) if (this.once.confirm(e, tick) && tick > snap.n - OLD) out.push(e);
    const goal = Math.round(this.pace.hear(this.time / STEP, snap.n, snap.m[seat] ?? null, sim.ticks + spare) - spare);
    // Na een sprong zijn de overgeslagen tijdstappen niet te laat: daar heeft nooit iemand invoer voor gehad.
    if (goal !== sim.ticks) this.sent = goal;
    this.quiet = 0; this.limit = snap.n + AHEAD;
    sim.restore(snap.s); this.once.rewind(snap.n);
    if (snap.end) { this.finished = true; this.slack.clear(); return; }
    this.mine = this.mine.filter((c) => c[0] > done);
    const feed = new Feed(seat < 0 ? NO_INPUT : sim.input(seat), done); feed.push(this.mine);
    while (sim.ticks < Math.min(goal, this.limit) && !sim.done) this.step(feed.at(sim.ticks + 1), out);
    // Het verschil met wat er in beeld stond loopt in een paar beelden weg.
    this.slack.clear();
    for (const m of moving(sim)) {
      const was = shown.get(m.id); if (!was) continue;
      const off = m.keys.map((k, i) => was[i] - m.at[k]), size = Math.hypot(...off);
      if (size > 1e-4 && size < m.leap) this.slack.set(m.id, off);
    }
  }
  private positions() { return new Map(moving(this.sim).map((m) => { const off = this.slack.get(m.id); return [m.id, m.keys.map((k, i) => m.at[k] + (off?.[i] ?? 0))]; })); }

  draw(paint: () => void) {
    const undo: (() => void)[] = [];
    for (const m of this.slack.size ? moving(this.sim) : []) this.slack.get(m.id)?.forEach((off, i) => { const k = m.keys[i], v = m.at[k]; m.at[k] = v + off; undo.push(() => { m.at[k] = v; }); });
    paint(); undo.forEach((f) => f());
  }
  dispose() { this.net.link.onSync = () => {}; }
}

export const startPlay = (sim: Sim, net?: Online): Play => { sim.baseline(); return net && !net.link.host ? new GuestPlay(sim, net) : new HostPlay(sim, net); };
