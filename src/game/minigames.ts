import type { Board } from './board';

/** Regels rond minigames: welke game, wie tegen wie, en wat de uitslag op het bord oplevert. Kent geen 3D of DOM. */
export const GAMES = ['color-crash', 'balance-panic', 'balloon-panic', 'block-drop', 'lucky-spin'] as const;
export type GameId = (typeof GAMES)[number];

/** ffa = iedereen tegen iedereen, duel = 1 tegen 1, teams = 2 tegen 2, onevsthree = 1 tegen 3, coop = samenwerken. */
export type Mode = 'ffa' | 'duel' | 'teams' | 'onevsthree' | 'coop';
/** Voor wie de uitslag telt: iedereen die meespeelt, of alleen wie de minigame startte (een gamevak op een rad). */
export type Stake = 'all' | 'host';

export interface MinigameSetup {
  game: GameId;
  mode: Mode;
  /** Spelers uit de wedstrijd die meedoen. De plek in deze lijst heet overal `seat`. */
  players: number[];
  /** Teamnummer per seat. Bij `ffa` en `duel` is iedereen een eigen team, bij `onevsthree` is team 0 de uitdager, bij `coop` is iedereen team 0. */
  teams: number[];
  /** Speler die de minigame startte. */
  host: number;
  stake: Stake;
  seed: number;
}

/** Punten van 0 tot 1000. `tie` beslist alleen bij gelijke punten: hoger is beter. */
export interface SeatResult { score: number; tie: number }
export interface MiniResult {
  seats: SeatResult[];
  /** Teamscore als die niet het gemiddelde van de leden is. */
  teams?: number[];
  /** Alleen bij `coop`: is het gezamenlijke doel gehaald? */
  success?: boolean;
}
export interface Placing { seat: number; player: number; team: number; place: number; score: number; steps: number }
export interface Outcome {
  /** Gesorteerd van winnaar naar laatste. */
  placings: Placing[];
  teamScores: number[];
  /** Winnend team, of null bij gelijkspel en bij samenwerken. */
  winner: number | null;
  success: boolean | null;
}

/** Stappen op het bord per plaats: 1e drie vooruit, 2e twee, 3e één, 4e één terug. */
export const STEPS = [3, 2, 1, -1] as const;
const LAST = STEPS[STEPS.length - 1];

const WEIGHTS: Record<Mode, number> = { ffa: 0.4, teams: 0.2, onevsthree: 0.16, coop: 0.14, duel: 0.1 };
export const modesFor = (playerCount: number): Mode[] => (playerCount >= 4 ? ['ffa', 'teams', 'onevsthree', 'coop', 'duel'] : playerCount === 3 ? ['ffa', 'coop', 'duel'] : ['duel', 'coop']);

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/** Trekt de volgende game uit een zak met alle games, zodat je ze allemaal ziet voordat er één terugkomt. Past `bag` aan. */
export function drawGame(bag: GameId[], random: () => number, last?: GameId): GameId {
  if (!bag.length) {
    bag.push(...shuffle(GAMES, random));
    // De volgende komt achteraan uit de zak; nooit twee keer dezelfde achter elkaar.
    if (bag[bag.length - 1] === last) bag.unshift(bag.pop()!);
  }
  return bag.pop()!;
}

export interface DrawOptions { game: GameId; mode?: Mode; stake?: Stake }

/** Loot de speelvorm, de tegenstanders en de teams. */
export function drawMinigame(random: () => number, playerCount: number, host: number, { game, mode, stake = 'all' }: DrawOptions): MinigameSetup {
  const modes = modesFor(playerCount);
  if (!mode) {
    let r = random() * modes.reduce((s, m) => s + WEIGHTS[m], 0);
    mode = modes.find((m) => (r -= WEIGHTS[m]) < 0) ?? modes[0];
  } else if (!modes.includes(mode)) mode = modes[0];
  const all = Array.from({ length: playerCount }, (_, i) => i), others = shuffle(all.filter((p) => p !== host), random);
  let players = all, teams = all.map((_, i) => i);
  if (mode === 'duel') { players = [host, others[0]].sort((a, b) => a - b); teams = [0, 1]; }
  if (mode === 'teams') { const mates = [host, others[0]]; teams = players.map((p) => (mates.includes(p) ? 0 : 1)); }
  if (mode === 'onevsthree') teams = players.map((p) => (p === host ? 0 : 1));
  if (mode === 'coop') teams = players.map(() => 0);
  return { game, mode, players, teams, host, stake, seed: Math.floor(random() * 2 ** 31) };
}

const better = (a: SeatResult, b: SeatResult) => b.score - a.score || b.tie - a.tie;

/**
 * Maakt van punten een uitslag. In teams gaat het winnende team in zijn geheel voor; binnen een team telt de eigen score.
 * Zo is er bij elke speelvorm een eerste, tweede, derde en vierde plaats. Exact gelijk is een gedeelde plaats.
 */
export function rankMinigame(setup: MinigameSetup, result: MiniResult): Outcome {
  const { players, teams, mode, stake, host } = setup, { seats } = result, count = Math.max(...teams) + 1;
  const teamScores = result.teams ?? Array.from({ length: count }, (_, t) => {
    const own = seats.filter((_, i) => teams[i] === t);
    return own.reduce((s, r) => s + r.score, 0) / own.length;
  });
  const placings: Placing[] = players.map((player, seat) => ({ seat, player, team: teams[seat], place: 1, score: Math.round(seats[seat].score), steps: 0 }));
  if (mode === 'coop') {
    const success = !!result.success;
    placings.sort((a, b) => better(seats[a.seat], seats[b.seat]));
    for (const p of placings) p.steps = stake === 'host' && p.player !== host ? 0 : success ? STEPS[0] : stake === 'host' ? 0 : LAST;
    return { placings, teamScores, winner: null, success };
  }
  const teamGap = (a: Placing, b: Placing) => (mode === 'teams' || mode === 'onevsthree' ? Math.round(teamScores[b.team]) - Math.round(teamScores[a.team]) : 0);
  const order = (a: Placing, b: Placing) => teamGap(a, b) || better(seats[a.seat], seats[b.seat]);
  placings.sort((a, b) => order(a, b) || a.seat - b.seat);
  placings.forEach((p, i) => { p.place = i && order(placings[i - 1], p) === 0 ? placings[i - 1].place : i + 1; });
  // Een gewonnen gamevak op het rad telt alleen voor wie draaide; een verloren duel kost dan niets.
  for (const p of placings) p.steps = stake === 'host' && (p.player !== host || (mode === 'duel' && p.place > 1)) ? 0 : STEPS[p.place - 1];
  const [first, ...rest] = placings, tied = rest.some((p) => p.team !== first.team && p.place === first.place);
  return { placings, teamScores, winner: tied ? null : first.team, success: null };
}

/** Verdeelt minigamevakjes willekeurig over het bord: nooit op een bijzonder vakje, vlak na de start, vlak voor de finish of naast elkaar. */
export function placeMinigames(board: Board, distance: number[], random: () => number, share = 0.15): number[] {
  const total = distance[board.start], free = board.tiles.filter((t) => t.kind === 'normal' && distance[t.id] > 3 && distance[t.id] < total - 1);
  const picked = new Set<number>(), goal = Math.round(free.length * share);
  for (const t of shuffle(free, random)) {
    if (picked.size === goal) break;
    if (![...t.next, ...t.prev].some((n) => picked.has(n))) picked.add(t.id);
  }
  return [...picked].sort((a, b) => a - b);
}
