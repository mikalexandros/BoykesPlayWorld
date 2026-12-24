import type { AnyGame, GameId, MinigameSetup, Mode, Outcome, Placing } from '../game/minigame-rules';
import { golf, palm, parel, vang } from '../scenes/minigames/meta';
import { balancePanic } from './balance-panic/meta';
import { balloonPanic } from './balloon-panic/meta';
import { blockDrop } from './block-drop/meta';
import { colorCrash } from './color-crash/meta';
import { luckySpin } from './lucky-spin/meta';
import type { GameMeta, GameModule } from './types';

/** Wat het gezamenlijke kader van een game weet. De strandspellen kennen alleen ieder voor zich en een duel. */
export type Meta = Omit<GameMeta, 'id' | 'modes'> & { id: AnyGame; modes: Partial<Record<Mode, string>>; /** Waarin je punten telt, als dat geen gewone punten tot 1000 zijn: 'golf' en 'golven'. */ unit?: readonly [one: string, more: string]; /** De titel in twee regels voor op een affiche, als dat niet gewoon de twee woorden zijn. */ logo?: readonly [string, string] };

/** Alle negen minigames: tekst en embleem zijn direct beschikbaar, een grote game zelf laadt pas als hij gespeeld wordt. */
export const CATALOG: Record<AnyGame, Meta> = { 'color-crash': colorCrash, 'balance-panic': balancePanic, 'balloon-panic': balloonPanic, 'block-drop': blockDrop, 'lucky-spin': luckySpin, golf, palm, parel, vang };

const LOAD: Record<GameId, () => Promise<{ default: unknown }>> = {
  'color-crash': () => import('./color-crash'),
  'balance-panic': () => import('./balance-panic'),
  'balloon-panic': () => import('./balloon-panic'),
  'block-drop': () => import('./block-drop'),
  'lucky-spin': () => import('./lucky-spin'),
};
export const loadGame = async (id: GameId) => (await LOAD[id]()).default as GameModule;
/** Haalt alle grote games alvast op, zodat ze meteen klaarstaan en een haperende verbinding halverwege de race niets uitmaakt. */
export const preloadGames = () => { for (const load of Object.values(LOAD)) load().catch(() => {}); };

export const MODE_NAME: Record<Mode, string> = { ffa: 'Iedereen tegen iedereen', duel: '1 tegen 1', teams: '2 tegen 2', onevsthree: '1 tegen 3', coop: 'Samenwerking' };
/** Teamkleuren en -namen, los van de kleuren van de personages. */
export const TEAMS: Partial<Record<Mode, { name: string; color: string }[]>> = {
  teams: [{ name: 'Team Zon', color: '#ffab1f' }, { name: 'Team Maan', color: '#7f6bff' }],
  onevsthree: [{ name: 'De uitdager', color: '#ff4d6d' }, { name: 'Het trio', color: '#22b8a6' }],
};

/** Wat de doorslag geeft bij gelijke punten; dat meet elke game op zijn eigen manier. */
const TIE: Record<AnyGame, string> = {
  'color-crash': 'wie het snelst goed stond', 'balance-panic': 'wie het verst van de rand stond', 'balloon-panic': 'wie de meeste lucht pompte', 'block-drop': 'wie het netst stapelde', 'lucky-spin': 'wie het dichtst bij zijn vak stopte',
  golf: 'wie het langst droog bleef', palm: 'wie het eerst boven was', parel: 'wie het dichtst bij het midden stopte', vang: 'wie ze het eerst had',
};

/** Eén zin onder de uitslag over hoe de plekken tot stand komen. Leeg als de punten dat zelf al laten zien. `shown` is het getal dat er in beeld staat. */
export function reason({ game, mode, prize }: MinigameSetup, o: Outcome, practice: boolean, shown = (p: Placing) => p.score): string {
  if (mode === 'coop') return practice || prize !== 'steps' ? '' : 'Samen gespeeld, dus iedereen krijgt hetzelfde.';
  if (TEAMS[mode]) return Math.round(o.teamScores[0]) === Math.round(o.teamScores[1]) ? 'De teams staan gelijk, dus je eigen punten tellen.' : 'Eerst telt het team, daarna je eigen punten.';
  return o.placings.some((p, i) => i > 0 && shown(p) === shown(o.placings[i - 1]) && p.place !== o.placings[i - 1].place) ? `Evenveel punten? Dan telt ${TIE[game]}.` : '';
}
