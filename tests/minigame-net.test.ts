import { describe, expect, it, vi } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { GAMES, modesFor, type GameId, type Mode } from '../src/game/minigame-rules';
import { createSim as bounceOut } from '../src/minigames/bounce-out/sim';
import { createSim as colorCrash } from '../src/minigames/color-crash/sim';
import { createSim as knockOff } from '../src/minigames/knock-off/sim';
import { createSim as lineRush } from '../src/minigames/line-rush/sim';
import { createSim as paintClash } from '../src/minigames/paint-clash/sim';
import { CATALOG } from '../src/minigames/catalog';
import { Feed, GuestPlay, HostPlay, Once, Pace, startPlay, type Play } from '../src/minigames/net';
import { NO_INPUT, STEP, type PlayerInput, type Sim, type SimConfig, type SimEvent } from '../src/minigames/sim';
import { pack, patch } from '../src/minigames/state';
import type { Link, SyncMessage } from '../src/net/link';

// Hele potjes met meerdere apparaten: op een drukke machine duurt dat soms langer dan de gewone vijf seconden.
vi.setConfig({ testTimeout: 30_000 });

const SIMS: Record<GameId, (c: SimConfig) => Sim> = { 'color-crash': colorCrash, 'paint-clash': paintClash, 'knock-off': knockOff, 'line-rush': lineRush, 'bounce-out': bounceOut };
const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 0, 1] };

/** Hoe slecht het gaat: vertraging en ruis per bericht, elke `every` seconden een hapering van `long` seconden, beelden per seconde, en een apparaat dat even helemaal stilstaat. */
interface Line { lag?: number; jitter?: number; stall?: { every: number; long: number }; hostFps?: number; guestFps?: number; freeze?: { who: number; from: number; to: number } }

/** Nagebootste kamer: berichten komen altijd aan en op volgorde, maar niet altijd op tijd. */
class Net {
  now = 0; largest = 0; sent = 0;
  readonly links: Link[] = [];
  private queue: { at: number; to: number; text: string }[] = []; private last = new Map<string, number>();
  constructor(private humans: number[], private line: Line, private random: () => number) {}
  asleep(who: number) { const f = this.line.freeze; return f?.who === who && this.now >= f.from && this.now < f.to; }
  link(me: number): Link {
    const post = (to: number, msg: SyncMessage) => {
      const { lag = 0.06, jitter = 0.03, stall } = this.line, text = JSON.stringify(msg), lane = `${me}>${to}`;
      let at = this.now + lag + this.random() * jitter; if (stall) at += Math.max(0, stall.long - at % stall.every);
      this.last.set(lane, at = Math.max(at, this.last.get(lane) ?? 0)); this.queue.push({ at, to, text }); this.largest = Math.max(this.largest, text.length); this.sent += text.length;
    };
    const link = { online: true, host: me === 0, onSync: () => {}, human: (p: number) => this.humans.includes(p), owns: (p: number) => p === me || (me === 0 && !this.humans.includes(p)), sync: (m: SyncMessage) => { if (me === 0) this.humans.filter((h) => h).forEach((h) => post(h, m)); else post(0, m); } } as unknown as Link;
    this.links[me] = link; return link;
  }
  step(dt: number) {
    this.now += dt;
    const due = this.queue.filter((m) => m.at <= this.now && !this.asleep(m.to)); this.queue = this.queue.filter((m) => !due.includes(m));
    for (const m of due.sort((a, b) => a.at - b.at)) this.links[m.to].onSync(JSON.parse(m.text) as SyncMessage);
  }
}

/** Speler die een richting kiest, die even vasthoudt, en af en toe drukt. In een game waarin je rondkijkt draait hij ook met zijn hoofd. */
function fumbler(seed: number, look: boolean) {
  const r = makeRandom(seed); let now: PlayerInput = NO_INPUT, turn = 0, press = 0, let_go = 0, yaw = 0, spin = 0, before = 0;
  return (t: number) => {
    if (t > turn) { turn = t + 0.15 + r() * 0.6; const a = r() * 6.28, m = r() < 0.2 ? 0 : 1; now = { ...now, x: Math.cos(a) * m, y: Math.sin(a) * m }; spin = (r() - 0.5) * 5; }
    yaw += spin * Math.min(0.1, t - before); before = t;
    if (t > press) { press = t + 0.4 + r() * 0.8; let_go = t + 0.09; }
    return { ...now, a: t < let_go, b: false, ...(look ? { yaw, pitch: 0 } : {}) };
  };
}

interface Options extends Line { humans?: number[]; seed?: number; late?: number; onTick?: (p: Peer[], t: number, net: Net) => void; onFrame?: (p: Peer) => void }
interface Peer { sim: Sim; play: Play; events: SimEvent[]; me: number; fps: number; next: number; before: number }
function race(game: GameId, mode: Mode, { humans = [0, 1, 2], seed = 5, late = 0, hostFps = 60, guestFps = 60, onTick, onFrame, ...line }: Options = {}) {
  const teams = TEAMS[mode], players = teams.map((_, i) => i), net = new Net(humans, line, makeRandom(seed));
  const peers = humans.map((me): Peer => {
    const sim = SIMS[game]({ difficulty: 'normal', seed, mode, teams, bots: players.map((p) => (humans.includes(p) ? null : 0.7)) }), start = me ? late : 0;
    return { me, sim, play: startPlay(sim, { link: net.link(me), key: 'k', players }), events: [], fps: me ? guestFps : hostFps, next: start, before: start };
  });
  const hands = humans.map((h) => fumbler(h + seed * 10, !!CATALOG[game].controls.look)), dt = 1 / 120;
  let t = 0;
  for (; t < 150 && !peers.every((p) => p.play.finished); t += dt) {
    net.step(dt);
    peers.forEach((p, i) => {
      if (t < p.next || net.asleep(p.me)) return;
      // Beelden komen niet precies even snel: elk apparaat loopt een tikje anders. Na een lange pauze telt er hooguit een halve seconde.
      const step = Math.min(0.5, t - p.before); p.before = t; p.next = Math.max(t, p.next + 1 / p.fps * (0.9 + 0.2 * ((t * 7.3 + i) % 1)));
      p.events.push(...p.play.advance(step, () => players.map((q) => (q === p.me ? hands[i](t) : NO_INPUT))));
      onFrame?.(p);
    });
    onTick?.(peers, t, net);
  }
  return { peers, net, t };
}
/** De hele stand, zoals een scherm die kan laten zien. */
const whole = (s: Sim) => JSON.parse(JSON.stringify([pack(s.state), s.results(), s.live(), s.config.bots])) as unknown;
/** Eindigt iedereen met precies dezelfde stand? */
function same([host, ...guests]: Peer[]) {
  expect(host.play).toBeInstanceOf(HostPlay); expect(host.play.finished).toBe(true);
  for (const g of guests) { expect(g.play).toBeInstanceOf(GuestPlay); expect(g.play.finished).toBe(true); expect(whole(g.sim)).toEqual(whole(host.sim)); }
}
const tally = (list: SimEvent[]) => { const n: Record<string, number> = {}; for (const e of list) n[`${e.type}|${e.seat ?? ''}`] = (n[`${e.type}|${e.seat ?? ''}`] ?? 0) + 1; return n; };

/** Hoe ver het eigen personage (seat 1) op het scherm van de gast gemiddeld naast de plek staat waar de host het op die tijdstap had, over drie potjes. */
const OWN = /^[rpbcw]1(\||$)/;
function drift(game: GameId, line: Line) {
  let sum = 0, n = 0, worst = 0;
  for (const seed of [5, 11, 23]) {
    const real = new Map<number, Map<string, number[]>>(), seen: [number, string, number[]][] = [];
    const read = (s: Sim) => new Map(s.movers().filter((m) => OWN.test(m.id)).map((m) => [m.id, m.keys.map((k) => (m.at as Record<string, number>)[k])]));
    race(game, 'ffa', { ...line, seed, humans: [0, 1], onFrame: (p) => { if (p.me) p.play.draw(() => read(p.sim).forEach((v, id) => seen.push([p.sim.ticks, id, v]))); else real.set(p.sim.ticks, read(p.sim)); } });
    for (const [tick, id, v] of seen) { const w = real.get(tick)?.get(id); if (w) { const d = Math.hypot(...v.map((x, i) => x - w[i])); sum += d; n++; worst = Math.max(worst, d); } }
  }
  expect(n).toBeGreaterThan(200);
  return { mean: sum / n, worst };
}

describe('stand inpakken', () => {
  it('overleeft JSON, met oneindig, Map, Set en ontbrekende velden', () => {
    const a = { n: 0.1 + 0.2, big: Infinity, none: null, m: new Map([['x', 2]]), s: new Set([1, 3]), list: [{ id: 1, x: 1 }, { id: 2, x: 2 }] }, wire = JSON.parse(JSON.stringify(pack(a)));
    const b = { n: 0, big: 0, none: { q: 1 }, m: new Map(), s: new Set(), list: [{ id: 2, x: 0 }], gone: 1 } as unknown as typeof a, second = b.list[0], { m } = b;
    patch(b, wire);
    expect(b).toEqual(a); expect(b.m).toBe(m);
    // Wie een id heeft blijft hetzelfde object, ook op een andere plek.
    expect(b.list[1]).toBe(second);
  });
  it('komt niet aan wat alle objecten delen', () => {
    patch({}, JSON.parse('{"a": 1, "__proto__": {"stuk": true}}'));
    expect(({} as { stuk?: boolean }).stuk).toBeUndefined();
  });
});

describe('invoer', () => {
  it('bewaart een korte druk als alles een fractie te laat komt', () => {
    const f = new Feed(); f.push([[1, 40, 0, 0, 1, 0, 0], [2, 42, 0, 0, 0, 0, 0], [3, 44, 1, 0, 0, 0, 0], [4, 45, 0.5, 0, 0, 0, 0], [5, 46, 0.2, 0, 1, 0, 0]]);
    expect([50, 51, 52, 53].map((t) => f.at(t).a)).toEqual([true, false, false, true]); expect(f.used).toBe(5);
  });
  it('laat een druk vervallen die op een heel ander moment zou vallen', () => {
    const f = new Feed(); f.push([[1, 10, 1, 0, 1, 0, 0], [2, 20, 1, 0, 0, 0, 0]]);
    expect([90, 91].map((t) => f.at(t))).toEqual([{ x: 1, y: 0, a: false, b: false, yaw: 0, pitch: 0 }, { x: 1, y: 0, a: false, b: false, yaw: 0, pitch: 0 }]); expect(f.used).toBe(2);
  });
  it('telt elke wijziging één keer en raakt nooit de tel kwijt', () => {
    const f = new Feed(); f.push([[1, 1, 0, 0, 1, 0, 0], [2, 2, 0, 0, 0, 0, 0]]); f.push([[2, 2, 0, 0, 1, 0, 0], [3, 3, 0, 1, 0, 0, 0]]);
    [1, 2, 3].forEach((t) => f.at(t)); expect(f.at(4)).toEqual({ x: 0, y: 1, a: false, b: false, yaw: 0, pitch: 0 }); expect(f.used).toBe(3);
    // Een stortvloed wordt ingekort, maar het nummer klopt daarna nog steeds.
    f.push(Array.from({ length: 900 }, (_, i) => [4 + i, 4 + i, 0, 0, i % 2, 0, 0])); for (let t = 5; t < 905; t++) f.at(t);
    expect(f.used).toBe(903);
  });
  it('toont een gebeurtenis één keer, hoe vaak hij ook opnieuw wordt uitgerekend', () => {
    const o = new Once(), e = { type: 'drop', seat: 1 };
    expect(o.predict(e, 100)).toBe(true); o.rewind(90); expect(o.predict(e, 103)).toBe(false); expect(o.confirm(e, 103)).toBe(false);
    expect(o.confirm(e, 120)).toBe(true); expect(o.predict(e, 130)).toBe(true); expect(o.predict(e, 140)).toBe(true);
  });
});

describe('klok van een gast', () => {
  /** Een gast met `late(t)` tijdstappen vertraging per kant. Geeft hoeveel de invoer op het eind op tijd was, en hoe vaak de klok sprong. */
  function follow(late: (t: number) => number, host = (t: number) => t, until = 2400) {
    const pace = new Pace(true); let at = 0, jumps = 0, room = 0;
    for (let t = 0; t < until; t++) {
      at += pace.speed;
      if (t % 12) continue;
      room = at - host(t) - 2 * late(t); const to = pace.hear(t, host(t - late(t)), t > 30 ? room : null, at);
      if (Math.abs(to - at) > 1) jumps++;
      at = to;
    }
    return { room, jumps };
  }
  it('zorgt dat invoer net op tijd is, hoe ver weg de host ook staat', () => { for (const far of [1, 10, 40]) { const { room, jumps } = follow(() => far); expect(room).toBeGreaterThan(1); expect(room).toBeLessThan(10); expect(jumps).toBeLessThan(3); } });
  it('schrikt niet van één bericht dat blijft hangen', () => { expect(follow((t) => (t === 1200 ? 70 : 8)).jumps).toBeLessThan(3); });
  it('gaat mee als de verbinding trager wordt of de host even stilstond', () => {
    expect(follow((t) => (t > 900 ? 24 : 6)).room).toBeGreaterThan(1);
    const { room } = follow(() => 8, (t) => (t > 1000 ? t - 200 : t)); expect(room).toBeGreaterThan(1); expect(room).toBeLessThan(12);
  });
});

describe.each(GAMES)('%s online', (game) => {
  it.each(modesFor(4).filter((m) => m !== 'duel'))('%s: iedereen eindigt met precies dezelfde stand', (mode) => {
    const { peers, net, t } = race(game, mode);
    same(peers); expect(net.largest).toBeLessThan(12_000); expect(net.sent / t).toBeLessThan(200_000);
  });
  it('voelt direct: je eigen personage staat waar de host het ook heeft', () => {
    // Afstand in simulatie-eenheden. Bij lopen kun je nog tegen een ander botsen, dus nul is het nooit.
    for (const [line, mean] of [[{ lag: 0.05, jitter: 0.03 }, 0.02], [{ lag: 0.09, jitter: 0.06, guestFps: 15 }, 0.05], [{ lag: 0.05, hostFps: 5 }, 0.05]] as [Line, number][]) {
      const d = drift(game, line); expect(d.mean, JSON.stringify(line)).toBeLessThan(mean);
    }
  });
  it('speelt elke gebeurtenis op elk apparaat één keer af', () => {
    const { peers: [host, ...guests] } = race(game, 'ffa', { lag: 0.05, jitter: 0.02 }), want = tally(host.events);
    for (const g of guests) {
      const got = tally(g.events), keys = new Set([...Object.keys(want), ...Object.keys(got)]);
      let off = 0, sum = 0; for (const k of keys) { off += Math.abs((want[k] ?? 0) - (got[k] ?? 0)); sum += want[k] ?? 0; }
      expect(off / sum, JSON.stringify([...keys].filter((k) => want[k] !== got[k]).map((k) => [k, want[k], got[k]]))).toBeLessThan(0.06);
    }
  });
  it.each<[string, Options]>([
    ['een verre host', { lag: 0.3, jitter: 0.1 }], ['een haperende verbinding', { lag: 0.1, jitter: 0.25, stall: { every: 5, long: 0.8 } }], ['trage apparaten', { hostFps: 4, guestFps: 7 }], ['een late start', { late: 9 }],
    ['een gast die 20 seconden slaapt', { freeze: { who: 1, from: 6, to: 26 } }], ['een host die 8 seconden slaapt', { freeze: { who: 0, from: 6, to: 14 } }],
  ])('overleeft %s', (_, o) => {
    // Hoe ver een gast vooruit durft te raden, blijft altijd beperkt.
    let ahead = 0; const { peers } = race(game, 'ffa', { ...o, onTick: ([h, ...g]) => { for (const p of g) if (!p.play.finished) ahead = Math.max(ahead, p.sim.ticks - h.sim.ticks); } });
    same(peers); expect(ahead).toBeLessThanOrEqual(150);
  });
  it('laat een toeschouwer meekijken en een bot invallen', () => {
    const { peers } = race(game, 'duel', { onTick: ([h], t) => { if (Math.abs(t - 2) < 0.004) h.sim.adopt(1, 0.6); } });
    same(peers); expect(peers[2].sim.config.bots[1]).toBe(0.6);
  });
  it('trekt zich niets aan van onzin van een gast', () => {
    const junk: unknown[] = [null, 7, 'x', [], {}, { from: NaN, c: [] }, { from: 1, c: 'nee' }, { from: 1, c: [null, 1, [1], [1, 2, 3, 4], [1, 2, null, 0, 1, 0, 0], ['1', 2, 3, 4, 5, 6, 7], [9e9, 1, 1e308, 1e308, 3, 1e308, -1e308]] }, { from: -1e300, c: Array.from({ length: 900 }, (_, i) => [1e10 + i, i, 9, 9, 255, 9, 9]) }, { from: 1e300, c: [[1e300, 1e300, 0, 0, 1, 1e300, 0]] }];
    const { peers } = race(game, 'ffa', { onTick: ([h], t, net) => { if (t > 2 && t < 4) for (const data of junk) for (const [key, player] of [['k', 1], ['k', 2], ['k', 0], ['k', 3], ['k', 99], ['oud', 1]] as const) net.links[0].onSync({ key, player, data } as SyncMessage); for (const v of h.sim.movers()) for (const k of v.keys) expect(Number.isFinite((v.at as Record<string, number>)[k])).toBe(true); } });
    same(peers);
  });
});

it('vertelt een gast meteen dat er een stoot aankomt, zodat hij die zelf op tijd ziet landen', () => {
  const net = new Net([0, 1], {}, makeRandom(1)), sim = knockOff({ difficulty: 'normal', seed: 3, mode: 'duel', teams: [0, 1], bots: [null, null] }), play = startPlay(sim, { link: net.link(0), key: 'k', players: [0, 1] }), at: number[] = [];
  (net.links[0] as { sync: (m: SyncMessage) => void }).sync = () => at.push(sim.time);
  let swung = 0; for (let i = 0; i < 120; i++) { const e = play.advance(1 / 60, () => [{ ...NO_INPUT, a: i === 50 }, NO_INPUT]); if (!swung && e.some((x) => x.type === 'swing')) swung = sim.time; }
  // Gewoon tien keer per seconde, en één extra bericht ruim voordat de stoot raak is.
  expect(swung).toBeGreaterThan(0); expect(Math.min(...at.filter((t) => t >= swung - 1e-9)) - swung).toBeLessThan(0.05); expect(at.length).toBeLessThan(2 / 0.1 + 4);
});

describe('begin en eind', () => {
  const setup = () => { const net = new Net([0, 1], {}, makeRandom(1)), make = (me: number) => { const sim = colorCrash({ difficulty: 'normal', seed: 3, mode: 'duel', teams: [0, 1], bots: [null, null] }), link = net.link(me); return { sim, link, play: startPlay(sim, { link, key: 'k', players: [0, 1] }) }; }; return { net, host: make(0), guest: make(1) }; };
  const idle = () => [NO_INPUT, NO_INPUT];
  it('begint pas als de host begint, en merkt het als die al bezig is', () => {
    const { net, host, guest } = setup();
    for (let i = 0; i < 60; i++) guest.play.advance(1 / 60, idle);
    expect(guest.sim.ticks).toBe(0); expect(guest.play.quiet).toBeCloseTo(1, 1); expect(guest.play.late).toBe(false);
    for (let i = 0; i < 90; i++) { host.play.advance(1 / 60, idle); net.step(1 / 60); }
    expect(guest.play.late).toBe(true); guest.play.advance(1 / 60, idle);
    expect(guest.sim.ticks).toBeGreaterThan(1.2 / STEP); expect(guest.play.quiet).toBeLessThan(0.1);
  });
  it('slaat na een lange stilte de oude gebeurtenissen over, maar de stand klopt', () => {
    const { net, host, guest } = setup(); let all = 0;
    for (let i = 0; i < 60 * 20; i++) { all += host.play.advance(1 / 60, idle).length; net.step(1 / 60); }
    net.step(1); const shown = guest.play.advance(1 / 60, idle).length;
    expect(guest.sim.state).toMatchObject({ round: host.sim.state.round }); expect(shown).toBeLessThan(all / 2);
  });
  it.each(GAMES)('%s: toont ook wat al bij het klaarzetten gebeurde één keer', (game) => {
    const net = new Net([0, 1], { jitter: 0 }, makeRandom(1)), [host, guest] = [0, 1].map((me) => startPlay(SIMS[game]({ difficulty: 'normal', seed: 3, mode: 'ffa', teams: [0, 1, 2, 3], bots: [null, null, 1, 1] }), { link: net.link(me), key: 'k', players: [0, 1, 2, 3] }));
    const first = host.advance(0.02, idle), seen: SimEvent[] = [];
    for (let i = 0; i < 20; i++) { host.advance(1 / 60, idle); net.step(1 / 60); seen.push(...guest.advance(1 / 60, idle)); }
    const got = tally(seen); for (const [k, n] of Object.entries(tally(first))) expect(got[k], k).toBe(n);
  });
  it('luistert na afloop nergens meer naar', () => {
    const { net, host, guest } = setup(); const { ticks } = host.sim;
    host.play.dispose(); guest.play.dispose();
    for (const l of [host.link, guest.link]) l.onSync({ key: 'k', player: 1, data: { from: 1, c: [[1, 1, 1, 1, 1, 0, 0]] } });
    net.step(1); expect(host.sim.ticks).toBe(ticks); expect(guest.play.late).toBe(false);
  });
});
