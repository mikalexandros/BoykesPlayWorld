import type { Link, SyncMessage } from '../net/link';
import { NO_INPUT, STEP, type PlayerInput, type Sim, type SimEvent } from './sim';

/**
 * Laat een simulatie lopen: op één apparaat, of online met een host en gasten.
 *
 * Online rekent de host het echte spel uit. Gasten sturen hun invoer met het nummer van de tijdstap waarvoor die geldt, en krijgen
 * tien keer per seconde de hele stand. Een gast wacht daar niet op: hij rekent zelf vast vooruit met zijn eigen invoer, zodat zijn
 * knoppen meteen werken. Komt er een stand binnen, dan zet hij die terug en rekent opnieuw tot waar hij gebleven was. De klok van
 * een gast loopt net zo ver voor op de host dat zijn invoer precies op tijd aankomt.
 */
export interface Play {
  readonly finished: boolean;
  /** Rekent `dt` seconden verder en geeft de gebeurtenissen voor beeld en geluid. */
  advance(dt: number, read: () => PlayerInput[]): SimEvent[];
  /** Tekent met de zachte correcties erin; de simulatie zelf merkt daar niets van. */
  draw(paint: () => void): void;
  dispose(): void;
}
export interface Online { link: Link; key: string; /** Spelernummer per seat. */ players: number[] }

const SEND_STATE = 0.1, SEND_INPUT = 0.05;
/** Zoveel tijdstappen vóór gebruik hoort invoer bij de host te zijn; bij een grotere fout dan `JUMP` springt de klok. */
const MARGIN = 9, JUMP = 48, AHEAD = 150;
/** Zolang mag een gast niets laten horen voordat zijn knoppen als losgelaten gelden. */
const SILENT = 1.5 / STEP;
/** Binnen dit aantal tijdstappen is een voorspelde gebeurtenis dezelfde als die van de host. */
const SAME = 36;

type Change = [tick: number, x: number, y: number, buttons: number];
interface FromGuest { to: number; c: Change[] }
interface FromHost { n: number; s: Record<string, unknown>; e: [number, SimEvent][]; /** Per seat: hoeveel wijzigingen verwerkt zijn, en hoe ruim de invoer op tijd was. */ a: number[]; m: (number | null)[]; end: boolean }

/** Beweegbare delen met leesbare getallen. */
const moving = (sim: Sim) => sim.movers().map(({ id, at, keys, leap }) => ({ id, keys, leap, at: at as Record<string, number> }));
const buttons = (i: PlayerInput) => +i.a + 2 * +i.b;
const toInput = ([, x, y, b]: Change): PlayerInput => ({ x, y, a: !!(b & 1), b: !!(b & 2) });
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** Wijzigingen in de invoer van één speler. Wat te laat komt telt alsnog, één wijziging per tijdstap, zodat een korte druk nooit verdwijnt. */
export class Feed {
  private queue: Change[] = [];
  constructor(private now: PlayerInput = NO_INPUT, public used = 0) {}
  get size() { return this.queue.length; }
  push(list: Change[]) { this.queue.push(...list); }
  at(tick: number): PlayerInput {
    const { queue } = this;
    // Oude stukjes stuurbeweging mogen wel overgeslagen worden.
    while (queue.length > 1 && queue[1][0] <= tick && queue[0][3] === buttons(this.now) && queue[1][3] === queue[0][3]) { queue.shift(); this.used++; }
    if (queue.length && queue[0][0] <= tick) { this.now = toInput(queue.shift()!); this.used++; }
    return this.now;
  }
}

/** De echte simulatie, met of zonder gasten. */
export class HostPlay implements Play {
  private acc = 0; private wait = 0; private told = false;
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
        for (const e of sim.events) { out.push(e); if (net) this.log.push([sim.ticks, e]); }
        sim.events.length = 0;
      }
    }
    this.wait += dt;
    if (net && !this.told && (this.wait >= SEND_STATE || sim.done)) { this.wait = 0; this.told = sim.done; this.tell(net); }
    return out;
  }
  draw(paint: () => void) { paint(); }
  dispose() { if (this.net) this.net.link.onSync = () => {}; }

  private tell({ link, key, players }: Online) {
    const { sim, feeds } = this, seats = players.map((_, i) => feeds.get(i));
    link.sync({ key, player: 0, data: { n: sim.ticks, s: sim.snapshot(), e: this.log, a: seats.map((f) => f?.feed.used ?? 0), m: seats.map((f) => f?.margin ?? null), end: sim.done } satisfies FromHost });
    this.log = []; feeds.forEach((f) => { f.margin = null; });
  }
  /** Invoer van een ander apparaat: niets daarvan is zeker, dus alles wordt nagekeken. */
  private receive({ key, player, data }: SyncMessage) {
    const { net, sim } = this, f = this.feeds.get(net!.players.indexOf(player)), { to, c } = (data ?? {}) as FromGuest;
    if (key !== net!.key || !f || !Number.isFinite(to) || !Array.isArray(c) || f.feed.size + c.length > 400) return;
    const safe = c.filter((v) => Array.isArray(v) && v.length === 4 && v.every(Number.isFinite)).map(([t, x, y, b]): Change => { const d = Math.max(1, Math.hypot(x, y)); return [t, x / d, y / d, b & 3]; });
    f.feed.push(safe); f.heard = sim.ticks; f.margin = Math.min(f.margin ?? Infinity, to - sim.ticks);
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

/** De voorspelling op het apparaat van een gast. */
export class GuestPlay implements Play {
  finished = false;
  private acc = 0; private speed = 1; private calm = 0; private wait = 0; private urgent = false;
  /** Eigen plek, of -1 voor wie alleen kijkt. */
  private seat: number;
  private last: Change = [0, 0, 0, 0]; private count = 0; private mine: { n: number; c: Change }[] = []; private post: Change[] = [];
  private inbox: FromHost[] = []; private synced = false; private once = new Once();
  private slack = new Map<string, number[]>();

  constructor(private sim: Sim, private net: Online) {
    this.seat = net.players.findIndex((p) => net.link.owns(p)); sim.follow = true;
    net.link.onSync = ({ key, data }) => { if (key === net.key) this.inbox.push(data as FromHost); };
  }

  advance(dt: number, read: () => PlayerInput[]) {
    const { sim, seat } = this, out: SimEvent[] = [], decay = Math.exp(-dt * 11);
    for (const off of this.slack.values()) off.forEach((v, i) => { off[i] = v * decay; });
    this.calm -= dt;
    if (this.inbox.length) this.sync(this.inbox.splice(0), out);
    if (this.finished) return out;
    this.acc += dt * this.speed;
    if (this.acc >= STEP) {
      const now = seat < 0 ? NO_INPUT : read()[seat], c: Change = [sim.ticks + 1, Math.round(now.x * 50) / 50, Math.round(now.y * 50) / 50, buttons(now)];
      if (seat >= 0 && c.some((v, i) => i > 0 && v !== this.last[i])) { this.urgent ||= c[3] !== this.last[3]; this.last = c; this.mine.push({ n: ++this.count, c }); this.post.push(c); }
      while (this.acc >= STEP) { this.acc -= STEP; if (sim.done) continue; this.step(toInput(this.last), out); }
    }
    this.wait += dt;
    // Een knop gaat meteen de deur uit; lopen mag gebundeld.
    if (seat >= 0 && (this.urgent || this.wait >= SEND_INPUT)) { this.wait = 0; this.urgent = false; this.net.link.sync({ key: this.net.key, player: this.net.players[seat], data: { to: sim.ticks, c: this.post } satisfies FromGuest }); this.post = []; }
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
    const { sim, seat } = this, snap = list.at(-1)!, shown = this.positions();
    for (const s of list) for (const [tick, e] of s.e) if (this.once.confirm(e, tick)) out.push(e);
    let goal = this.synced ? sim.ticks : Math.max(sim.ticks, snap.n + (seat < 0 ? 0 : MARGIN));
    const room = seat < 0 ? sim.ticks - snap.n + MARGIN - 3 : snap.m[seat];
    if (room !== null && this.synced && this.calm <= 0) {
      const off = room - MARGIN;
      // Na een sprong duurt het even voordat de host het effect terugmeldt.
      if (Math.abs(off) > JUMP) { goal -= off; this.speed = 1; this.calm = 0.6; } else this.speed = 1 - clamp(off * 0.006, -0.12, 0.12);
    }
    this.synced = true; goal = clamp(goal, snap.n, snap.n + AHEAD);
    sim.restore(snap.s); this.once.rewind(snap.n);
    if (snap.end) { this.finished = true; this.slack.clear(); return; }
    if (seat >= 0) { const done = snap.a[seat]; this.mine = this.mine.filter((m) => m.n > done); }
    const feed = new Feed(seat < 0 ? NO_INPUT : sim.input(seat)); feed.push(this.mine.map((m) => m.c));
    while (sim.ticks < goal && !sim.done) this.step(feed.at(sim.ticks + 1), out);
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
