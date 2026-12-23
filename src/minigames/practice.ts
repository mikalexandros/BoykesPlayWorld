import type { GameId, Mode } from '../game/minigames';
import { button, h, panel } from '../ui/dom';
import type { Screen } from '../ui/screens';
import { CATALOG, MODE_NAME } from './catalog';
import { emblem } from './ui';

let game: GameId = 'color-crash', mode: Mode = 'ffa';

/** Kies een minigame en een speelvorm om los te spelen. */
export function practiceScreen(go: (s: Screen) => void, start: (game: GameId, mode: Mode) => void) {
  const games = h('div', { class: 'mg-list', role: 'group', 'aria-label': 'Minigame' }), modes = h('div', { class: 'mg-modes', role: 'group', 'aria-label': 'Speelvorm' }), about = h('p', { 'aria-live': 'polite' });
  const draw = () => {
    games.replaceChildren(...Object.values(CATALOG).map((m) => h('button', { type: 'button', class: 'mg-pick', 'data-id': m.id, 'aria-pressed': String(m.id === game), style: `--g0:${m.colors[0]};--g1:${m.colors[1]};--g2:${m.colors[2]}`, onclick: () => { game = m.id; draw(); } }, emblem(m), h('strong', {}, m.title), h('span', {}, m.tagline))));
    modes.replaceChildren(...(Object.keys(MODE_NAME) as Mode[]).map((m) => button(MODE_NAME[m], () => { mode = m; draw(); }, 'small', { 'aria-pressed': String(m === mode) })));
    about.textContent = CATALOG[game].modes[mode];
  };
  draw();
  return h('section', { class: 'screen center' }, panel('wide', h('h2', {}, 'Minigames'), games, modes, about,
    h('div', { class: 'row' }, button('Speel', () => start(game, mode), 'primary large', { 'data-play': true }), button('Terug', () => go('setup'), 'back', { 'data-back': true }))));
}
