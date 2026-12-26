import type { Board, Tile } from './board';
import type { Level } from './difficulty';
import { prizeGems } from './items';
import type { TileWheel } from './wheel';

/** Regels rond minigames: welke game, wie tegen wie, en wat de uitslag op het bord oplevert. Kent geen 3D of DOM. */
/** De vijf minigames uit `src/minigames`: drie in 3D door de ogen van je personage, en twee snelle in 2D. */
export const GAMES = ['color-crash', 'paint-clash', 'knock-off', 'line-rush', 'bounce-out'] as const;
export type GameId = (typeof GAMES)[number];

/** ffa = iedereen tegen iedereen, duel = 1 tegen 1, teams = 2 tegen 2. */
export type Mode = 'ffa' | 'duel' | 'teams';
/**
 * Wat er te winnen valt. Op een gamevakje op het bord zijn dat stappen voor iedereen. Na een duelhandschoen (`duel`) mag alleen
 * de uitdager na een overwinning een schatschelp openen. Gems verdient altijd iedereen die meedeed.
 */
export type Prize = 'steps' | 'duel';

export interface MinigameSetup {
  game: GameId;
  mode: Mode;
  /** Spelers uit de wedstrijd die meedoen. De plek in deze lijst heet overal `seat`. */
  players: number[];
  /** Teamnummer per seat. Bij `ffa` en `duel` is iedereen een eigen team. */
  teams: number[];
  /** Speler die de minigame startte. */
  host: number;
  prize: Prize;
  seed: number;
}

/** Punten van 0 tot 1000. `tie` beslist alleen bij gelijke punten: hoger is beter. */
export interface SeatResult { score: number; tie: number }
export interface MiniResult {
  seats: SeatResult[];
  /** Teamscore als die niet het gemiddelde van de leden is. */
  teams?: number[];
}
/** `gems` krijgt iedereen die meedeed, ook als het niet om stappen ging. */
export interface Placing { seat: number; player: number; team: number; place: number; score: number; steps: number; gems: number }
export interface Outcome {
  /** Gesorteerd van winnaar naar laatste. */
  placings: Placing[];
  teamScores: number[];
  /** Winnend team, of null bij gelijkspel. */
  winner: number | null;
  /** Heeft wie de minigame startte gewonnen? Een gedeelde eerste plaats telt mee. */
  hostWon: boolean;
}

/** Stappen op het bord per plaats: 1e drie vooruit, 2e twee, 3e één, 4e één terug. */
export const STEPS = [3, 2, 1, -1] as const;

const WEIGHTS: Record<Mode, number> = { ffa: 0.6, teams: 0.28, duel: 0.12 };
export const modesFor = (playerCount: number): Mode[] => (playerCount >= 4 ? ['ffa', 'teams', 'duel'] : playerCount === 3 ? ['ffa', 'duel'] : ['duel']);

function shuffle<T>(list: readonly T[], random: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

/**
 * Kiest de volgende game uit een zak, zodat je ze allemaal ziet voordat er één terugkomt, en nooit twee keer dezelfde achter elkaar.
 * Vult een lege zak weer met `games`; wie kiest haalt de game er daarna zelf uit. `pick` geeft een geheel getal onder n.
 */
export function drawGame(bag: GameId[], games: readonly GameId[], pick: (n: number) => number, last: GameId | null): GameId {
  if (bag.every((g) => g === last)) bag.splice(0, bag.length, ...games);
  const free = bag.filter((g) => g !== last);
  return free[pick(free.length)];
}

export interface DrawOptions { game: GameId; mode?: Mode; prize?: Prize; /** Gekozen tegenstander bij een duel. */ opponent?: number }

/** Loot de speelvorm, de tegenstanders en de teams. */
export function drawMinigame(random: () => number, playerCount: number, host: number, { game, mode, prize = 'steps', opponent }: DrawOptions): MinigameSetup {
  const modes = modesFor(playerCount);
  if (!mode) {
    // Met zijn tweeën is een duel meteen ook iedereen tegen iedereen.
    const weight = (m: Mode) => WEIGHTS[m] + (m === 'duel' && playerCount === 2 ? WEIGHTS.ffa : 0);
    let r = random() * modes.reduce((s, m) => s + weight(m), 0);
    mode = modes.find((m) => (r -= weight(m)) < 0) ?? modes[0];
  } else if (!modes.includes(mode)) mode = modes[0];
  const all = Array.from({ length: playerCount }, (_, i) => i), others = shuffle(all.filter((p) => p !== host), random);
  let players = all, teams = all.map((_, i) => i);
  if (mode === 'duel') { players = [host, opponent ?? others[0]].sort((a, b) => a - b); teams = [0, 1]; }
  if (mode === 'teams') { const mates = [host, others[0]]; teams = players.map((p) => (mates.includes(p) ? 0 : 1)); }
  return { game, mode, players, teams, host, prize, seed: Math.floor(random() * 2 ** 31) };
}

/** Past deze uitslag bij de minigame? Online kan een ander apparaat van alles sturen. */
export function validResult({ players, teams }: MinigameSetup, r: MiniResult): boolean {
  const { isFinite: ok } = Number;
  return Array.isArray(r?.seats) && r.seats.length === players.length && r.seats.every((s) => ok(s?.score) && ok(s.tie))
    && (r.teams === undefined || (Array.isArray(r.teams) && r.teams.length === Math.max(...teams) + 1 && r.teams.every(ok)));
}

/** Wat op het scherm gelijk staat, telt ook als gelijk; dan beslist `tie`. */
const better = (a: SeatResult, b: SeatResult) => Math.round(b.score) - Math.round(a.score) || b.tie - a.tie;

/**
 * Maakt van punten een uitslag. In teams gaat het winnende team in zijn geheel voor; binnen een team telt de eigen score.
 * Zo is er bij elke speelvorm een eerste, tweede, derde en vierde plaats. Exact gelijk is een gedeelde plaats.
 */
export function rankMinigame(setup: MinigameSetup, result: MiniResult): Outcome {
  const { players, teams, mode, prize, host } = setup, { seats } = result, count = Math.max(...teams) + 1;
  const teamScores = result.teams ?? Array.from({ length: count }, (_, t) => {
    const own = seats.filter((_, i) => teams[i] === t);
    return own.reduce((s, r) => s + r.score, 0) / own.length;
  });
  const placings: Placing[] = players.map((player, seat) => ({ seat, player, team: teams[seat], place: 1, score: Math.round(seats[seat].score), steps: 0, gems: 0 }));
  const teamGap = (a: Placing, b: Placing) => (mode === 'teams' ? Math.round(teamScores[b.team]) - Math.round(teamScores[a.team]) : 0);
  const order = (a: Placing, b: Placing) => teamGap(a, b) || better(seats[a.seat], seats[b.seat]);
  placings.sort((a, b) => order(a, b) || a.seat - b.seat);
  placings.forEach((p, i) => { p.place = i && order(placings[i - 1], p) === 0 ? placings[i - 1].place : i + 1; });
  for (const p of placings) { p.gems = prizeGems(prize, p.place); if (prize === 'steps') p.steps = STEPS[p.place - 1]; }
  const [first, ...rest] = placings, tied = rest.some((p) => p.team !== first.team && p.place === first.place);
  return { placings, teamScores, winner: tied ? null : first.team, hostWon: placings.some((p) => p.player === host && (p.place === 1 || p.team === first.team)) };
}

/**
 * Verdeelt minigamevakjes willekeurig over het bord: nooit op een bijzonder vakje of een vakje met gems, vlak na de start, vlak voor de finish of naast elkaar.
 * De vakjes liggen in `board.tiles` op volgorde van het pad, met de zijroutes erachter. Elk even lang stuk daarvan krijgt één minigame, zodat er nergens een lang leeg stuk is.
 */
export const placeMinigames = (board: Board, distance: readonly number[], random: () => number, share: number) => scatter(plain(board, distance, 1), share, random);

/** Gewone vakjes waar iets op mag liggen, meer dan `from` stappen na de start. */
const plain = (board: Board, distance: readonly number[], from: number) => board.tiles.filter((t) => t.kind === 'normal' && !t.gems && distance[t.id] > 3 && distance[t.id] < distance[board.start] - from);
/** Kiest een deel van deze vakjes, gelijk verdeeld en nooit naast elkaar of naast een vakje uit `near`. Wat in `taken` staat is al bezet. */
function scatter(free: readonly Tile[], share: number, random: () => number, taken: readonly number[] = [], near: readonly number[] = []): number[] {
  const picked: number[] = [], goal = Math.round(free.length * share), at = (i: number) => Math.round(i * free.length / goal);
  for (let i = 0; i < goal; i++) {
    const part = free.slice(at(i), at(i + 1)).filter((t) => !taken.includes(t.id) && ![t.id, ...t.next, ...t.prev].some((n) => picked.includes(n) || near.includes(n)));
    if (part.length) picked.push(part[Math.floor(random() * part.length)].id);
  }
  return picked;
}
/** Legt de vakjes met een gouden en een rood rad neer, om de minigames (`games`) heen. Rood ligt zo ver van de start dat je er het hele getal terug kunt. */
export function placeWheels(board: Board, distance: readonly number[], random: () => number, { gold, red, back }: Pick<Level, 'gold' | 'red' | 'back'>, games: readonly number[]): Record<TileWheel, number[]> {
  const goud = scatter(plain(board, distance, 1), gold, random, games);
  return { goud, rood: scatter(plain(board, distance, back), red, random, games, goud) };
}
