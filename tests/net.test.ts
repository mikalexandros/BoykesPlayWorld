import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { botCommand } from '../src/game/ai';
import { DIFFICULTIES } from '../src/game/difficulty';
import { Match, type Command } from '../src/game/match';
import { cleanRules, LocalLink, Referee, rulesOf, starter, type Link, type RaceConfig, type RaceRules, type SyncMessage } from '../src/net/link';
import { Room, ROOM_ERRORS } from '../src/net/room';
import type { Wire } from '../src/net/wire';
import { boardOf, MAPS } from '../src/world/maps';

/** Nagebootste verbinding tussen twee apparaten: alles komt meteen aan, als tekst. `busy` is een volle lijn. */
const { lines } = vi.hoisted(() => ({ lines: { host: null as ((w: unknown) => void) | null, made: [] as { near: { busy: boolean }; far: { busy: boolean } }[] } }));
vi.mock('../src/core/settings', () => ({ settings: { characters: ['ember', 'dollie', 'prul', 'floep'], nickname: '', map: 'boykes', difficulty: 'easy', tileEffects: true, minigames: true } }));
vi.mock('../src/net/wire', () => {
  const end = () => ({ peer: null as unknown as Wire, onMessage: (_: unknown) => {}, onClose: () => {}, busy: false, open: true, send(m: unknown) { if (this.open) this.peer.onMessage(JSON.parse(JSON.stringify(m))); }, close() { if (!this.open) return; this.open = (this.peer as unknown as { open: boolean }).open = false; this.peer.onClose(); } });
  return {
    openRoom: async (onWire: (w: unknown) => void) => { lines.host = onWire; return { code: 'ABCD', close() {} }; },
    joinRoom: async () => { const near = end(), far = end(); near.peer = far; far.peer = near; lines.made.push({ near, far }); lines.host!(far); return near; },
  };
});

/** De race zoals een apparaat die speelt: alles volgt uit de config van zijn eigen verbinding. */
const matchOf = ({ config }: Link) => new Match(boardOf(config.map), config.seats.length, config.seed, rulesOf(config));
/** Kamer met een host en `guests` gasten. `links[i]` is de race op apparaat i. */
async function room(guests: number) {
  const rooms = [await Room.create()]; for (let i = 0; i < guests; i++) rooms.push(await Room.join('ABCD'));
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
    const games = links.map(matchOf);
    for (let i = 0; i < 400 && games[0].state.phase !== 'over'; i++) {
      const m = games[0], me = m.state.current;
      const cmd: Command = m.state.phase === 'minigame' ? { type: 'result', player: me, result: { seats: m.state.mini!.players.map((p) => ({ score: p * 100, tie: 0 })) } } : botCommand(m, () => 0.4);
      (cmd.type === 'result' ? links[0] : links.find((l) => l.owns(me))!).send(cmd);
      for (const [k, l] of links.entries()) games[k].dispatch(await l.next());
    }
    expect(games[0].state.phase).toBe('over'); expect(games[1].state).toEqual(games[0].state); expect(games[2].state).toEqual(games[0].state);
  });
  it('houdt rare berichten van een gast tegen', async () => {
    const { rooms, links, raw } = await room(1); rooms[0].start(); const got: SyncMessage[] = []; links[0].onSync = (m) => got.push(m);
    for (const m of [null, 5, 'x', [], {}, { t: 'sync' }, { t: 'sync', msg: null }, { t: 'sync', msg: msg(0, 1) }, { t: 'sync', msg: msg(2, 1) }, { t: 'cmd' }, { t: 'cmd', cmd: { type: 'result', player: 1, result: {} } }, { t: 'ready', key: {} }]) expect(() => raw(1).send(m)).not.toThrow();
    expect(got).toEqual([]); expect(links[0].behind).toBe(false);
    raw(1).send({ t: 'sync', msg: msg(1, 7) }); expect(got).toEqual([msg(1, 7)]);
  });
});

describe('kaart en moeilijkheid', () => {
  const RULES: RaceRules = { map: 'boykes', difficulty: 'normal', tileEffects: true, minigames: true };
  const config = (o: object = {}): RaceConfig => ({ ...RULES, seed: 5, seats: [0, 1, 2, 3].map((i) => ({ character: 'ember', name: 'E', human: !i, local: !i })), ...o });
  it('zijn voor host en gasten hetzelfde, in de wachtkamer en in de race', async () => {
    const { rooms, links } = await room(2);
    expect(rooms[1].state).toMatchObject({ map: 'boykes', difficulty: 'easy' });
    for (const { id: map } of MAPS) for (const difficulty of DIFFICULTIES) {
      rooms[0].setRules({ map, difficulty, tileEffects: difficulty !== 'easy' });
      for (const r of rooms) expect(r.state).toMatchObject({ map, difficulty });
      rooms[0].start();
      const [host, ...guests] = links.map(matchOf);
      expect(host.board).toBe(boardOf(map)); expect(host.rules).toMatchObject({ difficulty, tileEffects: difficulty !== 'easy' });
      for (const g of guests) { expect(g.board).toBe(host.board); expect(g.rules).toEqual(host.rules); expect(g.state).toEqual(host.state); }
      links.forEach((l) => l.close());
    }
  });
  it('kan alleen de host kiezen', async () => {
    const { rooms, raw } = await room(1), before = JSON.stringify(rooms[0].state);
    rooms[1].setRules({ difficulty: 'hard' }); raw(1).send({ t: 'room', state: { difficulty: 'hard' } }); expect(JSON.stringify(rooms[0].state)).toBe(before);
  });
  it('vallen op het eigen apparaat terug op iets dat bestaat', async () => {
    const [{ id }] = MAPS;
    for (const [map, difficulty] of [['mars', 'extreem'], [null, 3], [undefined, undefined], ['__proto__', 'toString']]) {
      expect(cleanRules({ ...RULES, map, difficulty } as never)).toEqual({ ...RULES, map: id });
      const { rooms, links } = await room(1); rooms[0].setRules({ map, difficulty } as never); rooms[0].start();
      for (const l of links) expect(l.config).toMatchObject({ map: id, difficulty: 'normal' });
      const local = new LocalLink(config({ map, difficulty }));
      expect(local.config).toMatchObject({ map: id, difficulty: 'normal' }); expect(new Referee(local.config).allows({ type: 'spin', player: 0 })).toBe(true);
    }
  });
  it('laat een gast niet meedoen aan een race die hij niet kan spelen', async () => {
    const { rooms, wires } = await room(1), shut: string[] = [], good = JSON.parse(JSON.stringify(rooms[0].state)); rooms[1].onClosed = (why) => shut.push(why);
    (wires[0].far as unknown as Wire).send({ t: 'room', you: 1, state: { ...good, map: 'mars' } });
    expect(shut).toEqual([ROOM_ERRORS.versie]); expect(rooms[0].state.seats[1].human).toBe(false);
    // Hetzelfde aan de deur: dan kom je de kamer niet eens in.
    for (const bad of [{ ...good, map: 'mars' }, { ...good, difficulty: 'extreem' }, { ...good, seats: null }, null]) {
      lines.host = (w) => { (w as Wire).onMessage = () => (w as Wire).send({ t: 'room', you: 1, state: bad }); };
      await expect(Room.join('ABCD')).rejects.toBe('versie');
    }
  });
  it('laten op één apparaat een mens beginnen, en online om de beurt een van de mensen', () => {
    const seats = (...people: number[]) => [0, 1, 2, 3].map((i) => ({ human: people.includes(i) }));
    for (let seed = -50; seed < 50; seed++) { expect(starter(seed, seats(0))).toBe(0); expect([1, 3]).toContain(starter(seed, seats(1, 3))); }
    expect(new Set(Array.from({ length: 50 }, (_, i) => starter(i, seats(0, 2, 3))))).toEqual(new Set([0, 2, 3]));
    expect(new Set(Array.from({ length: 50 }, (_, i) => starter(i, seats())))).toEqual(new Set([0, 1, 2, 3]));
    expect(new LocalLink(config()).config.first).toBe(0);
  });
});

describe('komen en gaan', () => {
  it('houdt de deur dicht tijdens een race en doet hem daarna weer open', async () => {
    const { rooms, links } = await room(1); rooms[0].start();
    await expect(Room.join('ABCD')).rejects.toBe('bezig');
    links[0].close(); const late = await Room.join('ABCD'); expect(late.you).toBe(2); expect(late.state.seats[2].human).toBe(true);
    await Room.join('ABCD'); await expect(Room.join('ABCD')).rejects.toBe('vol');
  });
  it('speelt met een bot verder als iemand tijdens een minigame wegvalt, en overal in dezelfde stand', async () => {
    const { rooms, links, raw } = await room(2); rooms[0].start();
    // Gast 1 is weg voordat het beeld van gast 2 klaar is: wie er begint mag daardoor niet veranderen.
    const games = links.map(matchOf), all = [0, 2], first = games[0].state.current;
    const turn = async (cmd: Command) => { (cmd.type === 'result' || links[0].owns(cmd.player) ? links[0] : links[cmd.player]).send(cmd); for (const k of all) games[k].dispatch(await links[k].next()); };
    let gone = false;
    for (let guard = 0; games[0].state.phase !== 'over' && guard < 600; guard++) {
      const m = games[0], player = m.state.current;
      if (m.state.phase !== 'minigame') { await turn(botCommand(m, () => 0.4)); if (!gone) await links[1].next(); continue; }
      if (!gone) { gone = true; raw(1).close(); expect(links[0].owns(1)).toBe(true); expect(links[2].human(1)).toBe(false); expect(links[2].config.first).toBe(first); }
      // De foto van wie er was hoort bij het commando, dus die is overal gelijk.
      expect(links[2].crowd).toEqual(links[0].crowd);
      await turn({ type: 'result', player, result: { seats: m.state.mini!.players.map((p) => ({ score: p * 100, tie: 0 })) } });
    }
    expect(gone).toBe(true); expect(games[0].state.phase).toBe('over'); expect(games[2].state).toEqual(games[0].state);
  });
  it('laat een late zet van een gast vallen als een bot al hielp', async () => {
    const { rooms, links } = await room(1);
    // Zoek een start waarbij de gast begint.
    do rooms[0].start(); while (links[0].config.first !== 1);
    links[0].whenIdle!(() => links[0].send({ type: 'spin', player: 1 }));
    await vi.advanceTimersByTimeAsync(80_000); expect(links[1].behind).toBe(true);
    const m = matchOf(links[1]); m.dispatch(await links[1].next());
    links[1].send({ type: 'open', player: 1, shell: 0 }); expect(links[1].behind).toBe(false); expect(links[0].behind).toBe(true);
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
    links[0].send({ type: 'spin', player: links[0].config.first! }); expect(links[1].behind).toBe(true);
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
