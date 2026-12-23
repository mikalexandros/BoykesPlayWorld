/**
 * Testpagina voor één minigame, zonder spelwereld: /dev/mini.html?game=color-crash&mode=ffa&seed=1&humans=0&live=1
 * Zonder `live` staat de klok stil en stuurt `window.__mini.advance(seconden)` het verloop; zo is elk moment snel op te vragen.
 */
import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource-variable/grandstander/wght.css';
import '../src/ui/style.css';
import { DirectionalLight, Scene } from 'three';
import { loadCharacters } from '../src/characters/model';
import { ROSTER } from '../src/characters/roster';
import { Engine } from '../src/core/Engine';
import { makeRandom } from '../src/core/rng';
import { drawMinigame, type GameId, type Mode, type Stake } from '../src/game/minigame-rules';
import { MinigameRun } from '../src/minigames/run';
import { makePortraits } from '../src/scenes/portraits';

const q = new URLSearchParams(location.search), num = (k: string, d: number) => Number(q.get(k) ?? d);
const humans = (q.get('humans') ?? '').split(',').filter(Boolean).map(Number), scene = new Scene(), sun = new DirectionalLight();
const engine = new Engine(document.querySelector('canvas')!, scene, sun.shadow, () => {});
await loadCharacters();
const portraits = makePortraits(engine.renderer, scene.environment);
const setup = drawMinigame(makeRandom(num('seed', 1)), num('players', 4), num('host', 0), { game: (q.get('game') ?? 'color-crash') as GameId, mode: (q.get('mode') ?? 'ffa') as Mode, stake: (q.get('stake') ?? 'all') as Stake });
const run = new MinigameRun({ engine, setup, players: ROSTER.map((def, i) => ({ def, human: humans.includes(i) })), portraits, mount: document.querySelector<HTMLElement>('#ui')!, leave: () => location.reload(), practice: q.get('practice') !== '0' });
const breathe = () => new Promise((r) => setTimeout(r, 0));
/** Laat `seconds` speeltijd voorbijgaan zonder te tekenen, en tekent daarna één beeld. */
async function advance(seconds: number, fps = 30) {
  for (let i = 0, n = Math.round(seconds * fps); i < n; i++) { engine.frame(1 / fps, false); await Promise.resolve(); if (i % 30 === 0) await breathe(); }
  await breathe(); engine.frame(1 / fps); await breathe();
}
/** Ga door tot een fase begint, bijvoorbeeld 'play' of 'outro'. */
async function until(phase: string, limit = 200) { for (let t = 0; run.phase !== phase && t < limit; t += 0.1) await advance(0.1); }
Object.assign(window, { __mini: { run, engine, setup, advance, until, result: null as unknown, ready: true } });
const done = run.play().then((r) => { (window as unknown as { __mini: { result: unknown } }).__mini.result = r; });
if (q.has('live')) engine.start();
await done;
