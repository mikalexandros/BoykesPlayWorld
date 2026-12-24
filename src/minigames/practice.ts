import { characterById } from '../characters/roster';
import { audio } from '../core/audio';
import { changeSettings, reducedMotion, settings } from '../core/settings';
import type { AnyGame, Mode } from '../game/minigame-rules';
import { backButton, button, h, icon, panel, svg } from '../ui/dom';
import type { Portraits, Screen } from '../ui/screens';
import { CATALOG, MODE_NAME, preloadGames, TEAMS } from './catalog';
import { bump, paint, poster } from './parts';
import './practice.css';

let game: AnyGame = 'color-crash', mode: Mode = 'ffa';

/** Speelvorm in pionnen: wie bij elkaar hoort heeft dezelfde kleur en staat bij elkaar. */
const [sun, moon] = TEAMS.teams!.map((t) => t.color), [solo, trio] = TEAMS.onevsthree!.map((t) => t.color), own = ['#e2402f', '#2f8fe0', '#f5a81c', '#5aa637'];
const GROUPS: Record<Mode, string[][]> = { ffa: own.map((c) => [c]), duel: [[own[0]], [own[1]]], teams: [[sun, sun], [moon, moon]], onevsthree: [[solo], [trio, trio, trio]], coop: [['#12a37c', '#12a37c', '#12a37c', '#12a37c']] };
function pawns(m: Mode) {
  let x = 2; const parts: string[] = [];
  GROUPS[m].forEach((g, i) => { if (i) x += 9; for (const c of g) { parts.push(`<path transform="translate(${x} 2)" d="M9 0 a6 6 0 0 1 3.5 10.8 C16 13 18 18 18 24 H0 C0 18 2 13 5.5 10.8 A6 6 0 0 1 9 0Z" fill="${c}" stroke="#fff" stroke-width="2.5" stroke-linejoin="round"/>`); x += 15; } });
  return svg(`0 0 ${x + 5} 28`, 'mg-pawns', parts.join(''));
}

/** Los oefenen: links hangen de affiches van alle negen games, rechts kies je de speelvorm en wie er op dit apparaat meedoen. */
export function practiceScreen(go: (s: Screen) => void, portraits: Portraits, start: (game: AnyGame, mode: Mode) => void) {
  // De belettering van de grote games zit in hun eigen stijl; zo hangt die meteen op de affiches, en start de gekozen game zonder wachten.
  preloadGames();
  const title = h('strong', {}), tagline = h('span', {}), now = h('header', { class: 'mg-now' }, title, tagline), goal = h('strong', {}), rule = h('span', {});
  /** Een strandspel kent maar twee vormen; bij de volgende grote game geldt je eerdere keuze weer. */
  const way = (): Mode => (CATALOG[game].modes[mode] ? mode : 'ffa');
  const games = Object.values(CATALOG).map((m) => h('button', { type: 'button', class: 'mg-pick', 'data-id': m.id, 'aria-label': `${m.title}: ${m.tagline}`,
    onpointerenter: () => audio.play('hover'), onclick: () => { game = m.id; audio.play('letter', games.findIndex((b) => b.dataset.id === m.id)); draw(); if (!reducedMotion()) bump(now, 1.04); } }, poster(m)));
  const modes = (Object.keys(MODE_NAME) as Mode[]).map((m) => h('button', { type: 'button', class: 'mg-way', 'data-mode': m, onclick: () => { mode = m; audio.play('click'); draw(); } }, pawns(m), h('span', {}, MODE_NAME[m])));
  const list = h('div', { class: 'mg-modes', role: 'group', 'aria-label': 'Speelvorm' }, ...modes);
  const draw = () => {
    const meta = CATALOG[game], chosen = way();
    games.forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.id === game)));
    modes.forEach((b) => { const m = b.dataset.mode as Mode; b.hidden = !meta.modes[m]; b.setAttribute('aria-pressed', String(m === chosen)); });
    list.classList.toggle('few', modes.filter((b) => !b.hidden).length < 3);
    now.dataset.poster = game; now.style.cssText = paint(meta); title.textContent = meta.title; tagline.textContent = meta.tagline;
    goal.textContent = meta.goal; rule.textContent = meta.modes[chosen]!;
  };
  draw();
  const seats = settings.characters.map((id, i) => {
    const { name, color } = characterById(id), sign = h('i', {}), text = h('small', {});
    const show = () => { const human = settings.humans[i]; seat.setAttribute('aria-pressed', String(human)); sign.replaceChildren(icon(human ? 'human' : 'bot')); text.textContent = human ? `Speler ${i + 1}` : 'Bot'; };
    const seat = h('button', { type: 'button', class: 'mg-seat', style: `--c:${color}`, 'aria-label': `${name} is een speler`, onclick: () => { changeSettings({ humans: settings.humans.map((v, k) => (k === i ? !v : v)) }); audio.play('letter', i); show(); } }, h('img', { src: portraits[id], alt: '' }), sign, text);
    show(); return seat;
  });
  return h('section', { class: 'screen center practice' }, panel('oranje mg-arcade', h('h2', {}, 'Minigames'),
    h('div', { class: 'mg-wall', role: 'group', 'aria-label': 'Minigame' }, ...games),
    h('div', { class: 'mg-desk' }, now, h('p', { class: 'mg-about', 'aria-live': 'polite' }, goal, ' ', rule), list,
      h('div', { class: 'mg-crew', role: 'group', 'aria-label': 'Wie spelen er op dit apparaat?' }, ...seats),
      h('div', { class: 'mg-go' }, backButton('Terug', () => go('menu')), button('Speel', () => start(game, way()), 'primary large', { 'data-start': true, 'data-focus': true })))));
}
