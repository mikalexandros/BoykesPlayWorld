import { describe, expect, it } from 'vitest';
import { makeRandom } from '../src/core/rng';
import { botCommand } from '../src/game/ai';
import { Match } from '../src/game/match';
import { fromRanking, isBig, type AnyGame, type GameId } from '../src/game/minigame-rules';
import { simulateMini } from '../src/game/minigames';
import { BalancePanicSim } from '../src/minigames/balance-panic/sim';
import { BalloonPanicSim } from '../src/minigames/balloon-panic/sim';
import { BlockDropSim } from '../src/minigames/block-drop/sim';
import { ColorCrashSim } from '../src/minigames/color-crash/sim';
import { LuckySpinSim } from '../src/minigames/lucky-spin/sim';
import { runToEnd, type Sim, type SimConfig } from '../src/minigames/sim';
import { buildWorldMap } from '../src/world/islandMap';

const { board } = buildWorldMap();
const SIMS: Record<GameId, new (c: SimConfig) => Sim> = { 'color-crash': ColorCrashSim, 'balance-panic': BalancePanicSim, 'balloon-panic': BalloonPanicSim, 'block-drop': BlockDropSim, 'lucky-spin': LuckySpinSim };

describe('hele race met de echte minigames', () => {
  it('loopt uit; elke uitslag wordt geaccepteerd en iedereen beweegt volgens zijn plaats', () => {
    const played = new Set<AnyGame>(), modes = new Set<string>();
    for (let seed = 1; seed <= 3; seed++) {
      const m = new Match(board, 4, seed * 7), random = makeRandom(seed);
      while (m.state.phase !== 'over') {
        const { mini, current: player } = m.state;
        if (m.state.phase !== 'minigame' || !mini) { m.dispatch(botCommand(m, random)); continue; }
        const { game, mode, teams, players, prize } = mini, before = m.state.players.map((p) => p.tile);
        played.add(game); modes.add(mode);
        const result = isBig(game) ? runToEnd(new SIMS[game]({ seed: mini.seed, mode, teams, bots: teams.map(() => 0.7) })) : fromRanking(simulateMini(game, players, mini.seed, random).map((p) => players.indexOf(p)));
        for (const s of result.seats) { expect(s.score).toBeGreaterThanOrEqual(0); expect(s.score).toBeLessThanOrEqual(1000); expect(Number.isInteger(s.score)).toBe(true); }
        const [placed, ...rest] = m.dispatch({ type: 'result', player, result });
        if (placed.type !== 'placed') throw new Error('geen uitslag');
        const { placings, success } = placed.outcome;
        expect(placings.map((p) => p.player).sort()).toEqual([...players].sort());
        if (prize !== 'steps') { expect(m.state.players.map((p) => p.tile)).toEqual(before); continue; }
        // Op een vakje gaat het winnende team altijd als eerste vooruit.
        for (const p of placings) expect(p.steps).toBe(success === null ? [3, 2, 1, -1][p.place - 1] : success ? 3 : -1);
        if (mode === 'teams' || mode === 'onevsthree') { const { winner } = placed.outcome; expect(placings.map((p) => p.team === winner)).toEqual(placings.map((_, i) => i < teams.filter((t) => t === winner).length)); }
        expect(rest.filter((e) => e.type === 'bonus').length).toBe(players.length);
      }
    }
    expect(played.size).toBe(9); expect(modes.size).toBe(5);
  });
});
