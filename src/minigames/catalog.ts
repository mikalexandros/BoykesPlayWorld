import type { GameId, MinigameSetup, Mode, Outcome, Placing } from '../game/minigame-rules';
import { bounceOut } from './bounce-out/meta';
import { colorCrash } from './color-crash/meta';
import { knockOff } from './knock-off/meta';
import { lineRush } from './line-rush/meta';
import { paintClash } from './paint-clash/meta';
import type { GameMeta, GameModule } from './types';

export type Meta = GameMeta;

/** Alle minigames: tekst en embleem zijn direct beschikbaar, een game zelf laadt pas als hij gespeeld wordt. */
export const CATALOG: Record<GameId, Meta> = { 'color-crash': colorCrash, 'paint-clash': paintClash, 'knock-off': knockOff, 'line-rush': lineRush, 'bounce-out': bounceOut };

const LOAD: Record<GameId, () => Promise<{ default: unknown }>> = {
  'color-crash': () => import('./color-crash'),
  'paint-clash': () => import('./paint-clash'),
  'knock-off': () => import('./knock-off'),
  'line-rush': () => import('./line-rush'),
  'bounce-out': () => import('./bounce-out'),
};
export const loadGame = async (id: GameId) => (await LOAD[id]()).default as GameModule;
/** Haalt alle games alvast op, zodat ze meteen klaarstaan en een haperende verbinding halverwege de race niets uitmaakt. */
export const preloadGames = () => { for (const load of Object.values(LOAD)) load().catch(() => {}); };

export const MODE_NAME: Record<Mode, string> = { ffa: 'Ieder voor zich', duel: '1 tegen 1', teams: '2 tegen 2' };
/** Teamkleuren en -namen, los van de kleuren van de personages. */
export const TEAMS: Partial<Record<Mode, { name: string; color: string }[]>> = { teams: [{ name: 'Team Koraal', color: '#f26b4e' }, { name: 'Team Lagune', color: '#2e9ca6' }] };

/** Eén zin onder de uitslag over hoe de plekken tot stand komen. Leeg als de punten dat zelf al laten zien. `shown` is het getal dat er in beeld staat. */
export function reason({ game, mode }: MinigameSetup, o: Outcome, shown = (p: Placing) => p.score): string {
  if (TEAMS[mode]) return Math.round(o.teamScores[0]) === Math.round(o.teamScores[1]) ? 'De teams staan gelijk, dus je eigen punten tellen.' : 'Eerst telt het team, daarna je eigen punten.';
  return o.placings.some((p, i) => i > 0 && shown(p) === shown(o.placings[i - 1]) && p.place !== o.placings[i - 1].place) ? `Evenveel punten? Dan telt ${CATALOG[game].tie}.` : '';
}
