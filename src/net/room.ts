import { characterById, ROSTER } from '../characters/roster';
import { settings } from '../core/settings';
import type { Board } from '../game/board';
import type { Command } from '../game/match';
import { Gates, Log, Referee, type Link, type LiveMessage, type RaceConfig, type RaceRules, type SyncMessage } from './link';
import { joinRoom, openRoom, type Hosting, type NetError, type Wire } from './wire';

/** Verhoog dit als oude en nieuwe versies elkaar niet meer begrijpen. */
const VERSION = 2;
const SEATS = 4, READY_LIMIT = 45_000, TURN_LIMIT = 75_000;
/** Zo lang mag een gast het slot van de vorige race nog afkijken als de host al een nieuwe start. */
const ENDING = 15_000;

/** Plek in de wachtkamer. Zonder `human` speelt een bot. */
export interface RoomSeat { character: string; name: string; human: boolean }
export interface RoomState extends RaceRules {
  code: string;
  seats: RoomSeat[];
  /** Er loopt een race. */
  playing: boolean;
}

type ToHost =
  | { t: 'hello'; v: number; name: string; character: string }
  | { t: 'me'; name: string; character: string }
  | { t: 'cmd'; cmd: Command } | { t: 'live'; msg: LiveMessage } | { t: 'sync'; msg: SyncMessage } | { t: 'ready'; key: string };
type ToGuest =
  | { t: 'room'; state: RoomState; you: number }
  | { t: 'refused'; reason: 'vol' | 'bezig' | 'versie' }
  | { t: 'start'; seed: number }
  | { t: 'log'; cmd: Command; last: boolean } | { t: 'live'; msg: LiveMessage } | { t: 'sync'; msg: SyncMessage } | { t: 'go'; key: string } | { t: 'bot'; player: number }
  | { t: 'end' };

const nickname = (text: unknown) => String(text ?? '').replace(/[\p{C}<>]/gu, '').trim().slice(0, 12);

export const ROOM_ERRORS: Record<NetError | 'vol' | 'bezig' | 'versie' | 'weg', string> = {
  'geen-kamer': 'Deze kamer bestaat niet (meer). Klopt de code?',
  'geen-verbinding': 'Verbinden lukt niet. Controleer je internet en probeer het nog eens.',
  'niet-ondersteund': 'Deze browser kan niet online spelen. Probeer Chrome, Edge, Firefox of Safari.',
  vol: 'Deze kamer zit al vol.',
  bezig: 'In deze kamer is de race al begonnen.',
  versie: 'Jullie spelen niet dezelfde versie. Laad allebei de pagina opnieuw.',
  weg: 'De kamer is gesloten.',
};

/**
 * Online kamer voor maximaal vier apparaten. De maker is de host: die bewaakt de volgorde van de commando's en speelt
 * de bots. Alle anderen zijn alleen met de host verbonden.
 */
export abstract class Room {
  state!: RoomState;
  /** Eigen plek. */
  you = 0;
  abstract readonly host: boolean;
  /** De wachtkamer is veranderd. */
  onChange: () => void = () => {};
  /** De race begint, voor iedereen tegelijk. */
  onStart: (link: Link) => void = () => {};
  /** De kamer is dicht. */
  onClosed: (reason: string) => void = () => {};

  static async create(board: Board): Promise<Room> { const r = new HostRoom(board); await r.open(); return r; }
  static async join(code: string): Promise<Room> { const r = new GuestRoom(); await r.connect(code); return r; }

  /** Eigen naam of personage wijzigen. Een personage van een medespeler blijft van die medespeler. */
  abstract change(me: { name: string; character: string }): void;
  /** Alleen de host: spelregels aanpassen en de race starten. */
  abstract setRules(rules: Partial<RaceRules>): void;
  abstract start(): void;
  abstract leave(): void;

  protected race(seed: number): RaceConfig {
    return { seed, tileEffects: this.state.tileEffects, minigames: this.state.minigames, seats: this.state.seats.map((s, i) => ({ ...s, local: i === this.you })) };
  }
}

abstract class NetLink implements Link {
  readonly online = true;
  abstract readonly host: boolean;
  onLive: (msg: LiveMessage) => void = () => {};
  private hear: (msg: SyncMessage) => void = () => {}; private latest: SyncMessage | null = null;
  get onSync() { return this.hear; }
  set onSync(fn) { this.hear = fn; if (this.latest) fn(this.latest); }
  /** Het laatste bericht blijft liggen voor wie er nu nog niet naar luistert. */
  hearSync(msg: SyncMessage) { this.latest = msg; this.hear(msg); }
  onSeat: (player: number) => void = () => {};
  crowd: readonly boolean[];
  private log = new Log<{ cmd: Command; crowd: boolean[] }>();
  private gates = new Gates();
  constructor(readonly config: RaceConfig, protected you: number) { this.crowd = this.humans(); }
  private humans() { return this.config.seats.map((s) => s.human); }
  owns(player: number) { return player === this.you; }
  human(player: number) { return this.config.seats[player].human; }
  /** Commando's en vertrekkende spelers komen overal in dezelfde volgorde binnen, dus deze foto is overal gelijk. */
  protected record(cmd: Command) { this.log.push({ cmd, crowd: this.humans() }); }
  get behind() { return this.log.size > 0; }
  async next() { const { cmd, crowd } = await this.log.next(); this.crowd = crowd; return cmd; }
  abstract ready(key: string): void;
  opened(key: string) { return this.gates.opened(key); }
  /** Iedereen is er: door. */
  go(key: string) { this.gates.open(key); }
  abstract send(cmd: Command): void;
  abstract live(msg: LiveMessage): void;
  abstract sync(msg: SyncMessage, spare?: boolean): void;
  takeOver(player: number) { this.config.seats[player].human = false; this.onSeat(player); }
  abstract close(): void;
}

// ---------------------------------------------------------------- host

interface Guest { wire: Wire; seat: number }

class HostRoom extends Room {
  readonly host = true;
  private hosting!: Hosting;
  private guests: Guest[] = [];
  private link: HostLink | null = null;
  private over = false;
  constructor(private board: Board) { super(); }

  async open() {
    this.hosting = await openRoom((w) => this.welcome(w), () => this.shut(ROOM_ERRORS['geen-verbinding']));
    const [first] = settings.characters, order = [first, ...ROSTER.map((r) => r.id).filter((id) => id !== first)].slice(0, SEATS);
    this.state = { code: this.hosting.code, tileEffects: settings.tileEffects, minigames: settings.minigames, playing: false, seats: order.map((character) => this.bot(character)) };
    this.state.seats[0] = { character: first, human: true, name: nickname(settings.nickname) || characterById(first).name };
  }
  private bot(character: string): RoomSeat { return { character, name: characterById(character).name, human: false }; }

  private welcome(wire: Wire) {
    let guest: Guest | null = null;
    const refuse = (reason: Extract<ToGuest, { t: 'refused' }>['reason']) => { wire.send({ t: 'refused', reason } satisfies ToGuest); wire.close(); };
    wire.onMessage = (raw) => {
      const m = raw as ToHost;
      if (!guest) {
        if (m?.t !== 'hello') return;
        if (m.v !== VERSION) return refuse('versie');
        if (this.state.playing) return refuse('bezig');
        const seat = this.state.seats.findIndex((s) => !s.human);
        if (seat < 0) return refuse('vol');
        guest = { wire, seat }; this.guests.push(guest);
        this.state.seats[seat].human = true;
        this.edit(seat, m);
        return;
      }
      if (m?.t === 'me' && !this.state.playing) this.edit(guest.seat, m); else this.link?.receive(guest.seat, m);
    };
    wire.onClose = () => { if (guest) this.drop(guest); };
  }

  /** Naam en personage van een plek; een bezet personage wordt geruild met een bot, nooit met een medespeler. */
  private edit(seat: number, { name, character }: { name: string; character: string }) {
    const { seats } = this.state, me = seats[seat], other = seats.findIndex((s) => s.character === character);
    if (other >= 0 && other !== seat && !seats[other].human) { seats[other] = this.bot(me.character); me.character = character; }
    me.name = nickname(name) || characterById(me.character).name;
    this.share();
  }
  private share() {
    for (const g of this.guests) g.wire.send({ t: 'room', state: this.state, you: g.seat } satisfies ToGuest);
    this.onChange();
  }
  private drop(guest: Guest) {
    this.guests = this.guests.filter((g) => g !== guest);
    if (this.over) return;
    this.state.seats[guest.seat] = this.bot(this.state.seats[guest.seat].character);
    this.link?.lost(guest.seat);
    this.share();
  }

  change(me: { name: string; character: string }) { this.edit(0, me); }
  setRules(rules: Partial<RaceRules>) { Object.assign(this.state, rules); this.share(); }

  start() {
    const seed = crypto.getRandomValues(new Int32Array(1))[0];
    this.link?.retire();
    this.state.playing = true; this.share();
    const link = this.link = new HostLink(this.race(seed), this.board, () => this.guests, () => {
      // Een oude race die nog opruimt, mag een nieuwe niet stoppen.
      if (this.link !== link || this.over) return;
      this.link = null; this.state.playing = false; this.share();
    });
    for (const g of this.guests) g.wire.send({ t: 'start', seed } satisfies ToGuest);
    this.onStart(link);
  }
  leave() { this.over = true; for (const g of this.guests) { g.wire.send({ t: 'end' } satisfies ToGuest); g.wire.close(); } this.link?.retire(); this.hosting.close(); }
  private shut(reason: string) { if (this.over) return; this.leave(); this.onClosed(reason); }
}

class HostLink extends NetLink {
  readonly host = true;
  private referee: Referee;
  private arrived = new Map<string, Set<number>>();
  private passed = new Set<string>();
  private timers = new Set<ReturnType<typeof setTimeout>>();
  private idle: ReturnType<typeof setTimeout> | undefined;
  constructor(config: RaceConfig, board: Board, private guests: () => Guest[], private done: () => void) { super(config, 0); this.referee = new Referee(board, config); }

  /** De host beslist over zichzelf en over alle bots. */
  override owns(player: number) { return player === 0 || !this.config.seats[player].human; }
  private tell(msg: ToGuest, except = -1, spare = false) { for (const g of this.guests()) if (g.seat !== except && !(spare && g.wire.busy)) g.wire.send(msg); }

  send(cmd: Command) {
    if (!this.referee.allows(cmd)) return;
    clearTimeout(this.idle);
    this.tell({ t: 'log', cmd, last: this.referee.over }); this.record(cmd);
  }
  /** Reageert een medespeler heel lang niet, dan mag een bot deze ene zet doen. */
  whenIdle(act: () => void) { clearTimeout(this.idle); this.idle = setTimeout(act, TURN_LIMIT); }

  receive(seat: number, m: ToHost) {
    switch (m?.t) {
      // Uitslagen komen alleen van de host zelf.
      case 'cmd': if (m.cmd?.player === seat && m.cmd.type !== 'result' && this.config.seats[seat].human) this.send(m.cmd); break;
      case 'live': if (m.msg?.player === seat && Array.isArray(m.msg.data) && m.msg.data.every(Number.isFinite)) { this.tell({ t: 'live', msg: m.msg }, seat); this.onLive(m.msg); } break;
      case 'sync': if (m.msg?.player === seat && this.config.seats[seat].human) this.hearSync(m.msg); break;
      case 'ready': if (typeof m.key === 'string') this.mark(m.key, seat); break;
    }
  }
  ready(key: string) { this.mark(key, 0); }
  /** De klok loopt zodra de host zelf zover is, ook als de speler achter dit apparaat niets doet. */
  override opened(key: string) {
    if (!this.passed.has(key)) this.timers.add(setTimeout(() => this.pass(key), READY_LIMIT));
    return super.opened(key);
  }
  private mark(key: string, seat: number) { (this.arrived.get(key) ?? this.arrived.set(key, new Set()).get(key)!).add(seat); this.check(key); }
  private check(key: string) { const here = this.arrived.get(key)!; if (here.has(0) && this.guests().every((g) => here.has(g.seat))) this.pass(key); }
  private pass(key: string) { if (this.passed.has(key)) return; this.passed.add(key); this.tell({ t: 'go', key }); this.go(key); }

  live(msg: LiveMessage) { this.tell({ t: 'live', msg }); }
  sync(msg: SyncMessage, spare?: boolean) { this.tell({ t: 'sync', msg }, -1, spare); }
  lost(seat: number) {
    this.tell({ t: 'bot', player: seat }); this.takeOver(seat);
    for (const key of this.arrived.keys()) if (!this.passed.has(key)) this.check(key);
  }
  retire() { clearTimeout(this.idle); this.timers.forEach(clearTimeout); }
  close() { this.retire(); this.done(); }
}

// ---------------------------------------------------------------- gast

class GuestRoom extends Room {
  readonly host = false;
  private wire!: Wire;
  private link: GuestLink | null = null;
  private over = false;

  async connect(code: string) {
    const wire = this.wire = await joinRoom(code);
    await new Promise<void>((ok, fail) => {
      const timer = setTimeout(() => { wire.close(); fail('geen-verbinding' satisfies NetError); }, 12_000);
      wire.onClose = () => { clearTimeout(timer); fail('geen-verbinding' satisfies NetError); };
      wire.onMessage = (raw) => {
        const m = raw as ToGuest;
        clearTimeout(timer);
        if (m.t === 'refused') { this.over = true; wire.close(); fail(m.reason); } else { this.receive(m); ok(); }
      };
      const [character] = settings.characters;
      wire.send({ t: 'hello', v: VERSION, name: nickname(settings.nickname), character } satisfies ToHost);
    });
    wire.onMessage = (raw) => this.receive(raw as ToGuest);
    wire.onClose = () => this.shut();
  }
  private receive(m: ToGuest) {
    switch (m.t) {
      case 'room': this.state = m.state; this.you = m.you; this.onChange(); break;
      case 'start': {
        const before = this.link, link = this.link = new GuestLink(this.race(m.seed), this.you, (msg) => this.wire.send(msg));
        this.afterEnding(before, () => { if (!this.over && this.link === link) this.onStart(link); }, ENDING);
        break;
      }
      case 'log': this.link?.receive(m.cmd, m.last); break;
      case 'live': this.link?.onLive(m.msg); break;
      case 'sync': this.link?.hearSync(m.msg); break;
      case 'go': this.link?.go(m.key); break;
      case 'bot': this.link?.takeOver(m.player); break;
      case 'end': this.shut(); break;
    }
  }
  change(me: { name: string; character: string }) { this.wire.send({ t: 'me', name: nickname(me.name), character: me.character } satisfies ToHost); }
  setRules() {} start() {}
  leave() { this.over = true; this.wire.close(); }
  private shut() { if (this.over) return; this.leave(); this.afterEnding(this.link, () => this.onClosed(ROOM_ERRORS.weg)); }
  /** Is de race beslist maar kijkt deze speler nog naar de uitslag, dan wacht `act` tot die klaar is. */
  private afterEnding(link: GuestLink | null, act: () => void, limit?: number) {
    if (!link?.decided || link.closed) return act();
    let done = false; const once = () => { if (!done) { done = true; act(); } };
    link.onClose = () => queueMicrotask(once);
    if (limit) setTimeout(once, limit);
  }
}

class GuestLink extends NetLink {
  readonly host = false;
  constructor(config: RaceConfig, you: number, private post: (m: ToHost) => void) { super(config, you); }
  send(cmd: Command) { this.post({ t: 'cmd', cmd }); }
  /** Alle commando's tot en met de finish zijn binnen; daarna is de host niet meer nodig. */
  decided = false;
  closed = false;
  onClose = () => {};
  receive(cmd: Command, last: boolean) { this.decided ||= last; this.record(cmd); }
  live(msg: LiveMessage) { this.post({ t: 'live', msg }); }
  sync(msg: SyncMessage) { this.post({ t: 'sync', msg }); }
  ready(key: string) { this.post({ t: 'ready', key }); }
  close() { if (this.closed) return; this.closed = true; this.onClose(); }
}
