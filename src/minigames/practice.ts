import { characterById } from '../characters/roster';
import { audio } from '../core/audio';
import { changeSettings, settings } from '../core/settings';
import { DIFFICULTIES, LEVELS } from '../game/difficulty';
import type { GameId, Mode } from '../game/minigame-rules';
import { backButton, button, h, sign } from '../ui/dom';
import '../ui/kit.css';
import type { Portraits, Screen } from '../ui/screens';
import { CATALOG, MODE_NAME, preloadGames, type Meta } from './catalog';
import { poster } from './parts';
import './practice.css';

let game: GameId = 'color-crash', mode: Mode = 'ffa';

/** Rij knoppen waarvan er één ingedrukt is. */
function choice<T extends string>(title: string, options: readonly (readonly [T, string])[], pick: (v: T) => void) {
  const buttons = options.map(([v, text]) => h('button', { type: 'button', 'data-value': v, onclick: () => { audio.play('click'); pick(v); } }, text));
  return { el: h('div', { class: 'mg-choice', role: 'group', 'aria-label': title }, h('small', {}, title), h('div', { class: 'mg-options' }, ...buttons)),
    set: (v: T, has: (v: T) => boolean = () => true) => buttons.forEach((b) => { const own = b.dataset.value as T; b.hidden = !has(own); b.setAttribute('aria-pressed', String(own === v)); }) };
}

/** Los oefenen: kies een game, de speelvorm, hoe moeilijk, en wie er op dit apparaat meedoen. */
export function practiceScreen(go: (s: Screen) => void, portraits: Portraits, start: (game: GameId, mode: Mode) => void) {
  // Zo start de gekozen game zonder wachten.
  preloadGames();
  const all = Object.values(CATALOG), way = (): Mode => (CATALOG[game].modes[mode] ? mode : 'ffa');
  const card = (m: Meta) => h('button', { type: 'button', class: 'mg-pick', 'data-id': m.id, 'aria-label': `${m.title}: ${m.goal}`, onclick: () => { game = m.id; audio.play('click'); draw(); } }, poster(m));
  const group = (name: string, list: Meta[]) => h('div', { class: 'mg-kind', style: `--n:${list.length}` }, h('h3', {}, name), h('div', { class: 'mg-picks' }, ...list.map((m) => { const el = card(m); picks.push(el); return el; })));
  const picks: HTMLElement[] = [], wall = h('div', { class: 'mg-wall', role: 'group', 'aria-label': 'Minigame' }, group('3D', all.filter((m) => m.kind === '3d')), group('Snel 2D', all.filter((m) => m.kind !== '3d')));
  const title = h('h3', {}), goal = h('p', { 'aria-live': 'polite' }), now = h('header', { class: 'mg-now' }, title, goal);
  const modes = choice('Speelvorm', Object.entries(MODE_NAME) as [Mode, string][], (m) => { mode = m; draw(); });
  const levels = choice('Moeilijkheid', DIFFICULTIES.map((d) => [d, LEVELS[d].name] as const), (d) => { changeSettings({ difficulty: d }); draw(); });
  const draw = () => {
    const meta = CATALOG[game];
    picks.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === game)));
    title.textContent = meta.title; goal.textContent = meta.goal;
    modes.set(way(), (m) => !!meta.modes[m]); levels.set(settings.difficulty);
  };
  draw();
  const seats = settings.characters.map((id, i) => {
    const { name, color } = characterById(id), text = h('small', {});
    const show = () => { const human = settings.humans[i]; seat.setAttribute('aria-pressed', String(human)); text.textContent = human ? `Speler ${settings.humans.slice(0, i + 1).filter(Boolean).length}` : 'Bot'; };
    const seat = h('button', { type: 'button', class: 'mg-seat', style: `--c:${color}`, 'aria-label': `${name} is een speler`, onclick: () => { changeSettings({ humans: settings.humans.map((v, k) => (k === i ? !v : v)) }); audio.play('click'); shows.forEach((f) => f()); } }, h('img', { src: portraits[id], alt: '' }), text);
    return { seat, show };
  }), shows = seats.map((s) => s.show);
  shows.forEach((f) => f());
  const screen = h('section', { class: 'screen practice' }, sign('blauw', h('h2', {}, 'Minigames')), h('div', { class: 'mg-hall' }, wall,
    h('div', { class: 'mg-desk' }, now, modes.el, levels.el,
      h('div', { class: 'mg-choice', role: 'group', 'aria-label': 'Wie spelen er op dit apparaat?' }, h('small', {}, 'Wie spelen er?'), h('div', { class: 'mg-crew' }, ...seats.map((s) => s.seat))),
      h('div', { class: 'mg-go' }, button('Speel', () => start(game, way()), 'primary large', { 'data-start': true, 'data-focus': true })))),
    h('div', { class: 'voet' }, backButton('Terug', () => go('menu'))));
  screen.addEventListener('melding', (e) => { goal.textContent = (e as CustomEvent<string>).detail; });
  return screen;
}
