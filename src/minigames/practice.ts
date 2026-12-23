import type { GameId, Mode } from '../game/minigame-rules';
import { audio } from '../core/audio';
import { button, h, panel, svg } from '../ui/dom';
import type { Screen } from '../ui/screens';
import { CATALOG, MODE_NAME, TEAMS } from './catalog';
import { emblem } from './ui';

let game: GameId = 'color-crash', mode: Mode = 'ffa';

/** Speelvorm in pionnen: wie bij elkaar hoort heeft dezelfde kleur en staat bij elkaar. */
const [sun, moon] = TEAMS.teams!.map((t) => t.color), [solo, trio] = TEAMS.onevsthree!.map((t) => t.color), own = ['#e2402f', '#2f8fe0', '#f5a81c', '#5aa637'];
const GROUPS: Record<Mode, string[][]> = { ffa: own.map((c) => [c]), duel: [[own[0]], [own[1]]], teams: [[sun, sun], [moon, moon]], onevsthree: [[solo], [trio, trio, trio]], coop: [['#12a37c', '#12a37c', '#12a37c', '#12a37c']] };
function pawns(m: Mode) {
  let x = 2; const parts: string[] = [];
  GROUPS[m].forEach((g, i) => { if (i) x += 9; for (const c of g) { parts.push(`<path transform="translate(${x} 2)" d="M9 0 a6 6 0 0 1 3.500 10.800 C16 13 18 18 18 24 H0 C0 18 2 13 5.500 10.800 A6 6 0 0 1 9 0Z" fill="${c}" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>`); x += 15; } });
  return svg(`0 0 ${x + 5} 28`, 'mg-pawns', parts.join(''));
}

/** Kies een minigame en een speelvorm om los te spelen. */
export function practiceScreen(go: (s: Screen) => void, start: (game: GameId, mode: Mode) => void) {
  const goal = h('strong', {}), rule = h('span', {});
  const games = Object.values(CATALOG).map((m) => h('button', { type: 'button', class: 'mg-pick', 'data-id': m.id, style: `--g0:${m.colors[0]};--g1:${m.colors[1]};--g2:${m.colors[2]}`,
    onpointerenter: () => audio.play('hover'), onclick: () => { game = m.id; audio.play('letter', games.findIndex((b) => b.dataset.id === m.id)); draw(); } }, emblem(m), h('strong', {}, m.title), h('span', {}, m.tagline)));
  const modes = (Object.keys(MODE_NAME) as Mode[]).map((m) => h('button', { type: 'button', class: 'mg-way', 'data-mode': m, onclick: () => { mode = m; audio.play('click'); draw(); } }, pawns(m), h('span', {}, MODE_NAME[m])));
  const draw = () => {
    games.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === game))); modes.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.mode === mode)));
    goal.textContent = CATALOG[game].goal; rule.textContent = CATALOG[game].modes[mode];
  };
  draw();
  return h('section', { class: 'screen center' }, panel('wide mg-arcade', h('h2', {}, 'Minigames'),
    h('div', { class: 'mg-list', role: 'group', 'aria-label': 'Minigame' }, ...games), h('div', { class: 'mg-modes', role: 'group', 'aria-label': 'Speelvorm' }, ...modes),
    h('p', { class: 'mg-about', 'aria-live': 'polite' }, goal, ' ', rule),
    h('div', { class: 'row' }, button('Speel', () => start(game, mode), 'primary large', { 'data-play': true }), button('Terug', () => go('setup'), 'back', { 'data-back': true }))));
}
