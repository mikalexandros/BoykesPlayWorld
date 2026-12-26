/**
 * Testpagina voor één minigame, zonder spelwereld: /dev/mini.html?game=color-crash&mode=ffa&seed=1&difficulty=easy&humans=0&live=1
 * Zonder `live` staat de klok stil en stuurt `window.__mini.advance(seconden)` het verloop; zo is elk moment snel op te vragen.
 */
import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource-variable/grandstander/wght.css';
import '../src/ui/tokens.css';
import '../src/ui/style.css';
import { loadCharacters } from '../src/characters/model';
import { ROSTER } from '../src/characters/roster';
import { Engine } from '../src/core/Engine';
import { makeRandom } from '../src/core/rng';
import { drawMinigame, rankMinigame, type GameId, type Mode, type Prize } from '../src/game/minigame-rules';
import type { Difficulty } from '../src/game/difficulty';
import { MinigameRun } from '../src/minigames/run';
import { LocalLink } from '../src/net/link';
import { makePortraits } from '../src/scenes/portraits';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const humans = (q.get('humans') ?? '').split(',').filter(Boolean).map(Number);
const engine = new Engine(document.querySelector('canvas')!);
await loadCharacters();
const portraits = makePortraits(engine.renderer, engine.environment);
const difficulty = (q.get('difficulty') ?? 'normal') as Difficulty;
const setup = drawMinigame(makeRandom(num('seed', 1)), num('players', 4), num('host', 0), { game: (q.get('game') ?? 'color-crash') as GameId, mode: (q.get('mode') ?? 'ffa') as Mode, prize: (q.get('prize') ?? 'steps') as Prize });
const players = ROSTER.map((def, i) => ({ def, name: def.name, human: humans.includes(i), local: humans.includes(i) }));
/** Met `practice=0` hoort de game bij een race: dan zijn er een loting en stappen. */
const link = q.get('practice') === '0' ? new LocalLink({ seed: 1, map: 'boykes', difficulty, tileEffects: true, minigames: true, seats: players.map((p) => ({ ...p, character: p.def.id })) }) : undefined;
const run = new MinigameRun({ engine, difficulty, setup, players, portraits, mount: document.querySelector<HTMLElement>('#ui')!, leave: () => location.reload(), link, key: 'mini-1' });
const breathe = () => new Promise((r) => setTimeout(r, 0));
/** Laat `seconds` speeltijd voorbijgaan zonder te tekenen, en tekent daarna één beeld. */
async function advance(seconds: number, fps = 30) {
  for (let i = 0, n = Math.round(seconds * fps); i < n; i++) { engine.frame(1 / fps); await Promise.resolve(); if (i % 30 === 0) await breathe(); }
  await breathe(); engine.draw(); await breathe();
}
/** Ga door tot een fase begint, bijvoorbeeld 'play' of 'outro'. */
async function until(phase: string, limit = 200) { for (let t = 0; run.phase !== phase && t < limit; t += 0.1) await advance(0.1); }
Object.assign(window, { __mini: { run, engine, setup, advance, until, result: null as unknown, ready: true } });
const done = run.play().then((r) => { (window as unknown as { __mini: { result: unknown } }).__mini.result = r; return r && run.finale(rankMinigame(setup, r), () => {}); });
if (q.has('live')) engine.start();
await done;
