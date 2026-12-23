import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { GAMES, modesFor, type GameId, type Mode } from '../src/game/minigame-rules';
import { BalancePanicSim } from '../src/minigames/balance-panic/sim';
import { BalloonPanicSim } from '../src/minigames/balloon-panic/sim';
import { BlockDropSim } from '../src/minigames/block-drop/sim';
import { ColorCrashSim } from '../src/minigames/color-crash/sim';
import { LuckySpinSim } from '../src/minigames/lucky-spin/sim';
import { Feed, GuestPlay, HostPlay, Once, startPlay, type Play } from '../src/minigames/net';
import { NO_INPUT, type PlayerInput, type Sim, type SimConfig, type SimEvent } from '../src/minigames/sim';
import { pack, patch } from '../src/minigames/state';
import type { Link, SyncMessage } from '../src/net/link';

const SIMS: Record<GameId, new (c: SimConfig) => Sim> = { 'balance-panic': BalancePanicSim, 'balloon-panic': BalloonPanicSim, 'block-drop': BlockDropSim, 'color-crash': ColorCrashSim, 'lucky-spin': LuckySpinSim };
const TEAMS: Record<Mode, number[]> = { ffa: [0, 1, 2, 3], duel: [0, 1], teams: [0, 1, 0, 1], onevsthree: [0, 1, 1, 1], coop: [0, 0, 0, 0] };

/** Nagebootste kamer: elk bericht doet er `lag` seconden over, met wat ruis, en komt op volgorde aan. */
class Net {
  now = 0; largest = 0; sent = 0;
  private queue: { at: number; to: number; text: string }[] = []; private links: Link[] = []; private last = new Map<string, number>();
  constructor(private humans: number[], private lag: number, private jitter: number, private random: () => number) {}
  link(me: number): Link {
    const post = (to: number, msg: SyncMessage) => {
      const text = JSON.stringify(msg), lane = `${me}>${to}`, at = Math.max(this.last.get(lane) ?? 0, this.now + this.lag + this.random() * this.jitter);
      this.last.set(lane, at); this.queue.push({ at, to, text }); this.largest = Math.max(this.largest, text.length); this.sent += text.length;
    };
    const link = { online: true, host: me === 0, onSync: () => {}, human: (p: number) => this.humans.includes(p), owns: (p: number) => p === me || (me === 0 && !this.humans.includes(p)), sync: (m: SyncMessage) => { if (me === 0) this.humans.filter((h) => h).forEach((h) => post(h, m)); else post(0, m); } } as unknown as Link;
    this.links[me] = link; return link;
  }
  step(dt: number) {
    this.now += dt;
    const due = this.queue.filter((m) => m.at <= this.now); this.queue = this.queue.filter((m) => m.at > this.now);
    for (const m of due.sort((a, b) => a.at - b.at)) this.links[m.to].onSync(JSON.parse(m.text) as SyncMessage);
  }
}

/** Speler die wat rondloopt en af en toe drukt. */
function fumbler(seed: number) {
  const r = makeRandom(seed); let now: PlayerInput = NO_INPUT, until = 0, t = 0; let presses = 0;
  return { read: (dt: number) => { t += dt; if (t > until) { until = t + 0.08 + r() * 0.4; const a = r() * 6.28, m = r() < 0.2 ? 0 : 1, press = r() < 0.4; if (press && !now.a) presses++; now = { x: Math.cos(a) * m, y: Math.sin(a) * m, a: press, b: r() < 0.06 }; } return now; }, get presses() { return presses; } };
}

interface Options { humans?: number[]; lag?: number; jitter?: number; seed?: number; late?: number; onTick?: (p: Peer[], t: number) => void }
interface Peer { sim: Sim; play: Play; events: SimEvent[]; me: number }
function race(game: GameId, mode: Mode, { humans = [0, 1, 2], lag = 0.06, jitter = 0.03, seed = 5, late = 0, onTick }: Options = {}) {
  const teams = TEAMS[mode], players = teams.map((_, i) => i), here = humans.filter((h) => h === 0 || h < 4), net = new Net(here, lag, jitter, makeRandom(seed));
  const peers = here.map((me): Peer => {
    const sim = new SIMS[game]({ seed, mode, teams, bots: players.map((p) => (here.includes(p) ? null : 0.7)) });
    return { me, sim, play: startPlay(sim, { link: net.link(me), key: 'k', players }), events: [] };
  });
  const hands = here.map((h) => fumbler(h + seed * 10));
  let t = 0;
  for (; t < 150 && !peers.every((p) => p.play.finished); t += 1 / 60) {
    net.step(1 / 60);
    peers.forEach((p, i) => {
      if (p.me && t < late) return;
      // Beelden komen niet precies even snel: elk apparaat loopt een tikje anders.
      const dt = 1 / 60 * (1 + 0.004 * i), read = () => { const all = players.map(() => NO_INPUT); if (p.me < players.length) all[p.me] = hands[i].read(dt); return all; };
      p.events.push(...p.play.advance(dt, read));
    });
    onTick?.(peers, t);
  }
  return { peers, net, t };
}
/** Uitslag zoals op het scherm; de laatste decimalen gaan niet mee over de lijn. */
const plain = (s: Sim) => JSON.parse(JSON.stringify(s.results(), (_, v: unknown) => (typeof v === 'number' ? Math.round(v * 100) / 100 : v))) as unknown;
const tell = (e: SimEvent) => `${e.type}|${e.seat ?? ''}`;
const tally = (list: SimEvent[]) => { const n: Record<string, number> = {}; for (const e of list) n[tell(e)] = (n[tell(e)] ?? 0) + 1; return n; };

describe('stand inpakken', () => {
  it('overleeft JSON, met oneindig, Map, Set en ontbrekende velden', () => {
    const a = { n: 1.23456789, big: Infinity, none: null, m: new Map([['x', 2]]), s: new Set([1, 3]), list: [{ id: 1, x: 1 }, { id: 2, x: 2 }] }, wire = JSON.parse(JSON.stringify(pack(a)));
    const b = { n: 0, big: 0, none: { q: 1 }, m: new Map(), s: new Set(), list: [{ id: 2, x: 0 }], gone: 1 } as unknown as typeof a, second = b.list[0], { m } = b;
    patch(b, wire);
    expect(b).toEqual({ ...a, n: 1.23457 }); expect(b.m).toBe(m);
    // Wie een id heeft blijft hetzelfde object, ook op een andere plek.
    expect(b.list[1]).toBe(second);
  });
});

describe('invoer', () => {
  it('raakt een korte druk nooit kwijt, ook niet als alles te laat komt', () => {
    const f = new Feed(); f.push([[10, 0, 0, 1], [12, 0, 0, 0], [20, 1, 0, 0], [21, 0.5, 0, 0], [22, 0.2, 0, 1]]);
    const seen = [50, 51, 52, 53].map((t) => f.at(t));
    expect(seen.map((i) => i.a)).toEqual([true, false, false, true]); expect(f.used).toBe(5);
  });
  it('toont een gebeurtenis één keer, hoe vaak hij ook opnieuw wordt uitgerekend', () => {
    const o = new Once(), e = { type: 'drop', seat: 1 };
    expect(o.predict(e, 100)).toBe(true); o.rewind(90); expect(o.predict(e, 103)).toBe(false); expect(o.confirm(e, 103)).toBe(false);
    expect(o.confirm(e, 120)).toBe(true); expect(o.predict(e, 130)).toBe(true); expect(o.predict(e, 140)).toBe(true);
  });
});

describe.each(GAMES)('%s online', (game) => {
  it.each(modesFor(4).filter((m) => m !== 'duel'))('%s: iedereen eindigt met precies dezelfde stand', (mode) => {
    const { peers: [host, ...guests], net } = race(game, mode);
    expect(host.play).toBeInstanceOf(HostPlay); expect(host.play.finished).toBe(true);
    for (const g of guests) {
      expect(g.play).toBeInstanceOf(GuestPlay); expect(g.play.finished).toBe(true);
      expect(plain(g.sim)).toEqual(plain(host.sim));
    }

    expect(net.largest).toBeLessThan(15_000);
  });
  it('voorspelt goed: wat een gast ziet klopt bijna altijd met de host', () => {
    // Zelfde tijdstap op beide apparaten vergelijken: de host haalt de gast een fractie later in.
    const mine = new Map<number, string>(); let same = 0, all = 0;
    const own = (s: Sim) => JSON.stringify(s.movers().filter((m) => m.id === 'r1' || m.id === 'p1').map((m) => m.keys.map((k) => Math.round((m.at as Record<string, number>)[k] * 2))));
    race(game, 'ffa', { onTick: ([h, g]) => { if (!g.play.finished) mine.set(g.sim.ticks, own(g.sim)); const was = mine.get(h.sim.ticks); if (was && !h.play.finished) { all++; if (was === own(h.sim)) same++; } } });
    expect(all).toBeGreaterThan(300); expect(same / all).toBeGreaterThan(0.85);
  });
  it('speelt elke gebeurtenis op elk apparaat één keer af', () => {
    const { peers: [host, ...guests] } = race(game, 'ffa', { lag: 0.05, jitter: 0.02 }), want = tally(host.events);
    for (const g of guests) {
      const got = tally(g.events), keys = new Set([...Object.keys(want), ...Object.keys(got)]);
      let off = 0, sum = 0; for (const k of keys) { off += Math.abs((want[k] ?? 0) - (got[k] ?? 0)); sum += want[k] ?? 0; }
      expect(off / sum, JSON.stringify([...keys].filter((k) => want[k] !== got[k]).map((k) => [k, want[k], got[k]]))).toBeLessThan(0.06);
    }
  });
  it('blijft werken bij een trage, haperende verbinding en een late start', () => {
    const { peers: [host, guest] } = race(game, 'ffa', { humans: [0, 1], lag: 0.2, jitter: 0.25, late: 3 });
    expect(guest.play.finished).toBe(true); expect(plain(guest.sim)).toEqual(plain(host.sim));
  });
  it('laat een toeschouwer meekijken en een bot invallen', () => {
    const { peers: [host, , watcher] } = race(game, 'duel', { onTick: ([h], t) => { if (Math.abs(t - 6) < 0.009) h.sim.adopt(1, 0.6); } });
    expect(watcher.play.finished).toBe(true); expect(plain(watcher.sim)).toEqual(plain(host.sim));
    expect(watcher.sim.config.bots[1]).toBe(0.6);
  });
});
