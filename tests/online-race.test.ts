import { beforeEach, describe, expect, it, vi } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { botSkill } from '../src/game/difficulty';
import { Match, type Command } from '../src/game/match';
import type { MiniResult, MinigameSetup } from '../src/game/minigame-rules';
import { loadGame } from '../src/minigames/catalog';
import { startPlay } from '../src/minigames/net';
import { NO_INPUT, type PlayerInput } from '../src/minigames/sim';
import { rulesOf, type Link } from '../src/net/link';
import { Room } from '../src/net/room';
import type { Wire } from '../src/net/wire';
import { boardOf } from '../src/world/maps';

/** Nagebootste lijn: berichten zijn tekst en komen pas aan bij `deliver`. */
const { line } = vi.hoisted(() => ({ line: { host: (_: unknown) => {}, post: [] as (() => void)[], near: null as unknown, largest: 0 } }));
vi.mock('../src/core/settings', () => ({ settings: { characters: ['ember', 'dollie', 'prul', 'floep'], nickname: '', map: 'boykes', difficulty: 'easy', tileEffects: true, minigames: true } }));
vi.mock('../src/net/wire', () => {
  interface End { open: boolean; onMessage(m: unknown): void; onClose(): void }
  const end = () => ({ peer: null as unknown as End, onMessage: (_: unknown) => {}, onClose: () => {}, busy: false, open: true,
    send(m: unknown) { if (!this.open) return; const text = JSON.stringify(m); line.largest = Math.max(line.largest, text.length); line.post.push(() => { if (this.peer.open) this.peer.onMessage(JSON.parse(text)); }); },
    close() { if (!this.open) return; this.open = this.peer.open = false; this.peer.onClose(); } });
  return {
    openRoom: async (onWire: (w: unknown) => void) => { line.host = onWire; return { code: 'ABCD', close() {} }; },
    joinRoom: async () => { const near = end(), far = end(); near.peer = far; far.peer = near; line.near = near; line.host(far); return near; },
  };
});
const deliver = () => { for (const f of line.post.splice(0)) f(); };
/** Laat berichten en beloftes uitlopen. */
const settle = async () => { for (let i = 0; i < 3; i++) { deliver(); await new Promise((r) => setTimeout(r, 0)); } };
beforeEach(() => { line.post.length = 0; line.largest = 0; });

/** Speelt een minigame op elk apparaat zoals `MinigameRun` dat doet. `each` loopt na elk beeld mee. */
async function minigame(links: Link[], setup: MinigameSetup, key: string, random: () => number, each: (t: number) => void): Promise<MiniResult[]> {
  const { seed, mode, teams, players, game } = setup, { createSim } = await loadGame(game);
  const sides = links.map((link) => { const sim = createSim({ seed, mode, teams, difficulty: 'easy', bots: players.map((p, i) => (link.crowd[p] ? null : botSkill('easy', seed, i))) }), side = { sim, play: startPlay(sim, { link, key, players }) }; link.onSeat = (p) => { const seat = players.indexOf(p); if (link.host && seat >= 0) sim.adopt(seat, 0.2); }; return side; });
  const hands: PlayerInput[] = players.map(() => NO_INPUT); let turn = 0, t = 0;
  for (; t < 150 && !sides.every((s, i) => s.play.finished || (links[i] as { gone?: boolean }).gone); t += 1 / 30) {
    if (t > turn) { turn = t + 0.4; hands.forEach((_, i) => { const a = random() * 6.3; hands[i] = { x: Math.cos(a), y: Math.sin(a), a: random() < 0.5, b: false, yaw: a, pitch: 0 }; }); }
    deliver(); for (const s of sides) s.play.advance(1 / 30, () => hands); each(t);
  }
  deliver(); for (const s of sides) { s.play.advance(1 / 30, () => hands); s.play.dispose(); }
  expect(sides[0].play.finished, `${game} loopt af`).toBe(true);
  return sides.map((s) => s.sim.results());
}

/** Hele race met twee mensen en twee bots. Valt de gast weg (`drop`), dan is dat midden in de eerste minigame waar hij in zit. */
async function race(seed: number, drop: boolean) {
  vi.spyOn(crypto, 'getRandomValues').mockImplementation((a) => { (a as unknown as Int32Array)[0] = seed; return a; });
  const host = await Room.create(), joining = Room.join('ABCD'); await settle(); const guest = await joining, links: Link[] = [], random = makeRandom(seed);
  host.onStart = (l) => { links[0] = l; }; guest.onStart = (l) => { links[1] = l; };
  host.start(); await settle(); vi.restoreAllMocks();
  const games = links.map(({ config }) => new Match(boardOf(config.map), 4, config.seed, rulesOf(config))), played = new Set<string>(); let gone = false, rounds = 0;
  for (let guard = 0; games[0].state.phase !== 'over'; guard++) {
    if (guard > 900) throw new Error(`Race ${seed} loopt vast in '${games[0].state.phase}'`);
    const here = gone ? 1 : 2, { state } = games[0], player = state.current; let cmd: Command;
    if (state.phase === 'minigame') {
      const mini = state.mini!, active = links.slice(0, here); played.add(mini.game);
      const results = await minigame(active, mini, `mini-${++rounds}`, random, (t) => {
        if (!drop || gone || t < 3 || !mini.players.includes(1)) return;
        gone = true; (links[1] as { gone?: boolean }).gone = true; (line.near as Wire).close();
      });
      if (!gone) expect(results[1], mini.game).toEqual(results[0]);
      cmd = { type: 'result', player, result: results[0] };
    } else cmd = botCommand(games[0], random);
    (cmd.type === 'result' ? links[0] : links.slice(0, gone ? 1 : 2).find((l) => l.owns(player))!).send(cmd); await settle();
    for (let i = 0; i < (gone ? 1 : 2); i++) games[i].dispatch(await links[i].next());
    if (!gone) { expect(games[1].state).toEqual(games[0].state); expect(links[1].crowd).toEqual(links[0].crowd); }
  }
  return { played, gone, links };
}

describe('hele online race met de echte minigames', () => {
  it('blijft bij host en gast gelijk, van de eerste draai tot de finish', async () => {
    const played = new Set<string>(); for (const seed of [11, 29]) (await race(seed, false)).played.forEach((g) => played.add(g));
    expect(played.size).toBeGreaterThan(1); expect(line.largest).toBeLessThan(20_000);
  }, 60_000);
  it('loopt bij de host gewoon uit als de gast midden in een minigame wegvalt', async () => {
    const { gone, links } = await race(11, true); expect(gone).toBe(true); expect(links[0].human(1)).toBe(false); expect(links[0].owns(1)).toBe(true);
  }, 60_000);
});
