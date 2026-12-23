import type { GameId, Mode } from '../game/minigame-rules';
import { balancePanic } from './balance-panic/meta';
import { balloonPanic } from './balloon-panic/meta';
import { blockDrop } from './block-drop/meta';
import { colorCrash } from './color-crash/meta';
import { luckySpin } from './lucky-spin/meta';
import type { GameMeta, GameModule } from './types';

/** Alle minigames: tekst en embleem zijn direct beschikbaar, de game zelf laadt pas als hij gespeeld wordt. */
export const CATALOG: Record<GameId, GameMeta> = { 'color-crash': colorCrash, 'balance-panic': balancePanic, 'balloon-panic': balloonPanic, 'block-drop': blockDrop, 'lucky-spin': luckySpin };

const LOAD: Record<GameId, () => Promise<{ default: unknown }>> = {
  'color-crash': () => import('./color-crash'),
  'balance-panic': () => import('./balance-panic'),
  'balloon-panic': () => import('./balloon-panic'),
  'block-drop': () => import('./block-drop'),
  'lucky-spin': () => import('./lucky-spin'),
};
export const loadGame = async (id: GameId) => (await LOAD[id]()).default as GameModule;
/** Haalt alle games alvast op, zodat ze meteen klaarstaan en een haperende verbinding halverwege de race niets uitmaakt. */
export const preloadGames = () => { for (const load of Object.values(LOAD)) load().catch(() => {}); };

export const MODE_NAME: Record<Mode, string> = { ffa: 'Iedereen tegen iedereen', duel: '1 tegen 1', teams: '2 tegen 2', onevsthree: '1 tegen 3', coop: 'Samenwerking' };
/** Teamkleuren en -namen, los van de kleuren van de personages. */
export const TEAMS: Partial<Record<Mode, { name: string; color: string }[]>> = {
  teams: [{ name: 'Team Zon', color: '#ffab1f' }, { name: 'Team Maan', color: '#7f6bff' }],
  onevsthree: [{ name: 'De uitdager', color: '#ff4d6d' }, { name: 'Het trio', color: '#22b8a6' }],
};
