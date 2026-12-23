import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { botCommand } from '../src/game/ai';
import { Match, type Command } from '../src/game/match';
import { Room } from '../src/net/room';
import { rulesOf, type Link, type SyncMessage } from '../src/net/link';
import type { Wire } from '../src/net/wire';
import { buildWorldMap } from '../src/world/islandMap';

/** Nagebootste verbinding tussen twee apparaten: alles komt meteen aan, als tekst. `busy` is een volle lijn. */
const { lines } = vi.hoisted(() => ({ lines: { host: null as ((w: unknown) => void) | null, made: [] as { near: { busy: boolean }; far: { busy: boolean } }[] } }));
vi.mock('../src/core/settings', () => ({ settings: { characters: ['ember', 'dollie', 'prul', 'floep'], nickname: '', tileEffects: true, minigames: true } }));
vi.mock('../src/net/wire', () => {
  const end = () => ({ peer: null as unknown as Wire, onMessage: (_: unknown) => {}, onClose: () => {}, busy: false, open: true, send(m: unknown) { if (this.open) this.peer.onMessage(JSON.parse(JSON.stringify(m))); }, close() { if (!this.open) return; this.open = (this.peer as unknown as { open: boolean }).open = false; this.peer.onClose(); } });
  return {
    openRoom: async (onWire: (w: unknown) => void) => { lines.host = onWire; return { code: 'ABCD', close() {} }; },
    joinRoom: async () => { const near = end(), far = end(); near.peer = far; far.peer = near; lines.made.push({ near, far }); lines.host!(far); return near; },
  };
});

const { board } = buildWorldMap();
/** Kamer met een host en `guests` gasten. `links[i]` is de race op apparaat i. */
async function room(guests: number) {
  const rooms = [await Room.create(board)]; for (let i = 0; i < guests; i++) rooms.push(await Room.join('ABCD'));
  const links: Link[] = []; rooms.forEach((r, i) => { r.onStart = (l) => { links[i] = l; }; });
  return { rooms, links, raw: (i: number) => lines.made[i - 1].near as unknown as Wire, wires: lines.made };
}
const msg = (player: number, data: unknown, key = 'mini-1'): SyncMessage => ({ key, player, data });

beforeEach(() => { lines.made.length = 0; vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('kamer', () => {
  it('speelt op elk apparaat dezelfde race, met de commando\'s in dezelfde volgorde', async () => {
    const { rooms, links } = await room(2); rooms[0].start();
    expect(links.map((l) => l.config.seed)).toEqual(Array(3).fill(links[0].config.seed));
    const games = links.map((l) => new Match(board, 4, l.config.seed, rulesOf(l.config)));
    for (let i = 0; i < 40 && games[0].state.phase !== 'over'; i++) {
      const m = games[0], me = m.state.current;
      const cmd: Command = m.state.phase === 'minigame' ? { type: 'result', player: me, result: { seats: m.state.mini!.players.map((p) => ({ score: p * 100, tie: 0 })), success: true } } : botCommand(m, () => 0.4);
      (cmd.type === 'result' ? links[0] : links.find((l) => l.owns(me))!).send(cmd);
      for (const [k, l] of links.entries()) games[k].dispatch(await l.next());
    }
    expect(games[1].state).toEqual(games[0].state); expect(games[2].state).toEqual(games[0].state);
  });
  it('houdt rare berichten van een gast tegen', async () => {
    const { rooms, links, raw } = await room(1); rooms[0].start(); const got: SyncMessage[] = []; links[0].onSync = (m) => got.push(m);
    for (const m of [null, 5, 'x', [], {}, { t: 'sync' }, { t: 'sync', msg: null }, { t: 'sync', msg: msg(0, 1) }, { t: 'sync', msg: msg(2, 1) }, { t: 'cmd' }, { t: 'cmd', cmd: { type: 'result', player: 1, result: {} } }, { t: 'live', msg: { player: 1, data: [null] } }, { t: 'ready', key: {} }]) expect(() => raw(1).send(m)).not.toThrow();
    expect(got).toEqual([]); expect(links[0].behind).toBe(false);
    raw(1).send({ t: 'sync', msg: msg(1, 7) }); expect(got).toEqual([msg(1, 7)]);
  });
});

describe('minigame tussen apparaten', () => {
  it('begint als iedereen klaar is, ook als er iemand wegvalt of blijft talmen', async () => {
    const { rooms, links, raw } = await room(2); rooms[0].start(); const began: string[] = [];
    const wait = (key: string) => links.forEach((l, i) => void l.opened(key).then(() => began.push(`${key}:${i}`)));
    wait('a'); links.forEach((l) => l.ready('a')); await vi.advanceTimersByTimeAsync(0); expect(began.sort()).toEqual(['a:0', 'a:1', 'a:2']); began.length = 0;
    // Gast 2 vertrekt tijdens de uitleg.
    wait('b'); links[0].ready('b'); links[1].ready('b'); await vi.advanceTimersByTimeAsync(0); expect(began).toEqual([]);
    raw(2).close(); await vi.advanceTimersByTimeAsync(0); expect(began.sort()).toEqual(['b:0', 'b:1']); expect(links[0].owns(2)).toBe(true); expect(links[1].human(2)).toBe(false); began.length = 0;
    // Gast 1 drukt nooit op Start.
    wait('c'); links[0].ready('c'); await vi.advanceTimersByTimeAsync(44_000); expect(began).toEqual([]); await vi.advanceTimersByTimeAsync(2000); expect(began.sort()).toEqual(['c:0', 'c:1']);
  });
  it('geeft wie later instapt meteen de laatste stand, ook als het al afgelopen is', async () => {
    const { rooms, links } = await room(1); rooms[0].start();
    links[0].sync(msg(0, 'midden')); links[0].sync(msg(0, 'eind')); expect(links[1].behind).toBe(false);
    links[0].send({ type: 'spin', player: 0 }); expect(links[1].behind).toBe(true);
    const got: unknown[] = []; links[1].onSync = (m) => got.push(m.data); expect(got).toEqual(['eind']);
    await links[1].next(); expect(links[1].behind).toBe(false);
  });
  it('slaat standen over voor wie ze niet kan bijhouden, maar nooit de laatste', async () => {
    const { rooms, links, wires } = await room(2); rooms[0].start(); const got: unknown[][] = [[], [], []]; links.forEach((l, i) => { l.onSync = (m) => got[i].push(m.data); });
    wires[0].far.busy = true;
    links[0].sync(msg(0, 1), true); links[0].sync(msg(0, 2), true); links[0].sync(msg(0, 'eind'));
    expect(got).toEqual([[], ['eind'], [1, 2, 'eind']]);
  });
  it('begint in dezelfde kamer schoon aan een nieuwe race', async () => {
    const { rooms, links } = await room(1); rooms[0].start(); const [host, guest] = links, late: unknown[] = [];
    void host.opened('mini-1'); host.ready('mini-1'); guest.onSync = (m) => late.push(m.data); host.sync(msg(0, 'oud')); host.close(); guest.close();
    rooms[0].start(); expect(links[0]).not.toBe(host); expect(links[1]).not.toBe(guest);
    let open = false; void links[1].opened('mini-1').then(() => { open = true; }); links[1].onSync = (m) => late.push(m.data);
    // De wachttijd van de vorige race mag hier niets meer openen.
    await vi.advanceTimersByTimeAsync(44_000); void links[0].opened('mini-1'); await vi.advanceTimersByTimeAsync(40_000); expect(open).toBe(false); expect(late).toEqual(['oud']);
    links[0].ready('mini-1'); links[1].ready('mini-1'); await vi.advanceTimersByTimeAsync(0); expect(open).toBe(true);
  });
  it('laat niemand achter als de host vertrekt', async () => {
    const { rooms, links } = await room(2); rooms[0].start(); const shut: string[] = []; rooms.slice(1).forEach((r) => { r.onClosed = (why) => shut.push(why); });
    void links[1].opened('mini-1'); rooms[0].leave(); expect(shut).toHaveLength(2);
  });
});
