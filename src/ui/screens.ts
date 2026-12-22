import { ROSTER, characterById } from '../characters/roster';
import { changeSettings, settings, type Quality } from '../core/settings';
import { audio } from '../core/audio';
import { button, h, plankButton } from './dom';

export type Screen = 'menu' | 'characters' | 'online' | 'settings' | 'setup';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

const back = (go: Go) => button('Terug', () => go('menu'), 'back', { 'data-back': true });
const portrait = (p: Portraits, id: string) => h('img', { src: p[id], alt: '', draggable: 'false' });

export function menuScreen(go: Go) {
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' },
    h('h1', { class: 'sr' }, 'boykesPlayWorld'),
    h('nav', { class: 'signpost' },
      plankButton('Play', ['#ff6b4a', '#a8301f'], () => go('setup'), { class: 'big' }),
      plankButton('Online', ['#ffb82e', '#b3661a'], () => go('online')),
      plankButton('Characters', ['#2cc4b6', '#127678'], () => go('characters')),
      plankButton('Settings', ['#8d62d9', '#4d2f8f'], () => go('settings'))));
}

export function onlineScreen(go: Go) {
  return h('section', { class: 'screen center' }, h('div', { class: 'board' },
    h('h2', {}, 'Online'),
    h('p', {}, 'Online kamers zijn er nog niet. De spelregels draaien al los van het beeld, zodat een server ze straks kan overnemen.'),
    h('p', {}, 'Samen spelen kan nu al: met z\'n vieren om de beurt op één apparaat.'),
    h('div', { class: 'row' }, button('Speel op dit apparaat', () => { changeSettings({ humans: [true, true, true, true] }); go('setup'); }, 'primary'), back(go))));
}

export function settingsScreen(go: Go) {
  const slider = (label: string, key: 'music' | 'effects') => h('label', { class: 'field' }, h('span', {}, label),
    h('input', { type: 'range', min: 0, max: 100, value: settings[key] * 100, oninput: (e) => changeSettings({ [key]: +(e.target as HTMLInputElement).value / 100 }), onchange: () => audio.play('letter', 2) }));
  const choice = <T,>(label: string, options: [T, string][], current: () => T, set: (v: T) => void) => {
    const group = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    const draw = () => group.replaceChildren(...options.map(([v, text]) => button(text, () => { set(v); draw(); }, '', { 'aria-pressed': String(v === current()) })));
    draw();
    return h('div', { class: 'field' }, h('span', {}, label), group);
  };
  return h('section', { class: 'screen center' }, h('div', { class: 'board' }, h('h2', {}, 'Settings'),
    slider('Muziek', 'music'), slider('Effecten', 'effects'),
    choice<Quality>('Beeld', [['laag', 'Laag'], ['midden', 'Midden'], ['hoog', 'Hoog']], () => settings.quality, (quality) => changeSettings({ quality })),
    choice<number>('Speltempo', [[1, 'Rustig'], [1.5, 'Vlot'], [2.2, 'Turbo']], () => settings.speed, (speed) => changeSettings({ speed })),
    h('div', { class: 'row' }, back(go))));
}

/** Zet een personage op een plek; is het al in gebruik, dan wisselen de twee spelers. */
export function assignCharacter(slot: number, id: string) {
  const characters = [...settings.characters], other = characters.indexOf(id);
  if (other >= 0) characters[other] = characters[slot];
  characters[slot] = id;
  changeSettings({ characters });
}

export function charactersScreen(go: Go, portraits: Portraits, onPick: (id: string) => void) {
  let current = settings.characters[0];
  const info = h('div', { class: 'card-info', 'aria-live': 'polite' }), strip = h('div', { class: 'strip' });
  const draw = () => {
    const c = characterById(current), mine = settings.characters[0] === current;
    info.style.setProperty('--c', c.color);
    info.replaceChildren(h('p', { class: 'kicker' }, c.title), h('h2', {}, c.name), h('p', {}, c.bio),
      button(mine ? 'Jouw personage' : `Speel als ${c.name}`, () => { assignCharacter(0, current); draw(); }, 'primary', { disabled: mine }));
    strip.replaceChildren(...ROSTER.map((r) => h('button', { type: 'button', class: 'chip', style: `--c:${r.color}`, 'aria-label': r.name, 'aria-pressed': String(r.id === current),
      onclick: () => { current = r.id; audio.play('letter', ROSTER.indexOf(r)); onPick(r.id); draw(); } }, portrait(portraits, r.id))));
  };
  draw(); onPick(current);
  return h('section', { class: 'screen characters' }, info, h('div', { class: 'dock' }, strip, back(go)));
}

export function setupScreen(go: Go, portraits: Portraits, start: () => void) {
  const slots = h('div', { class: 'slots' });
  const draw = () => slots.replaceChildren(...settings.characters.map((id, i) => {
    const c = characterById(id), human = settings.humans[i];
    const cycle = () => { const at = ROSTER.findIndex((r) => r.id === id), next = Array.from({ length: ROSTER.length - 1 }, (_, k) => ROSTER[(at + k + 1) % ROSTER.length]).find((r) => !settings.characters.includes(r.id)); if (next) assignCharacter(i, next.id); audio.play('letter', i); draw(); };
    return h('div', { class: 'slot', style: `--c:${c.color}` },
      h('button', { type: 'button', class: 'face', 'aria-label': `Speler ${i + 1}: ${c.name}. Ander personage kiezen`, onclick: cycle }, portrait(portraits, id)),
      h('strong', {}, c.name),
      button(human ? `Speler ${i + 1}` : 'Bot', () => { const humans = [...settings.humans]; humans[i] = !human; changeSettings({ humans }); draw(); }, human ? 'human' : 'bot', { 'aria-label': `Plek ${i + 1} is ${human ? 'een speler' : 'een bot'}. Wissel` }));
  }));
  draw();
  const effects = h('input', { type: 'checkbox', checked: settings.tileEffects, onchange: (e) => changeSettings({ tileEffects: (e.target as HTMLInputElement).checked }) });
  return h('section', { class: 'screen center' }, h('div', { class: 'board wide' }, h('h2', {}, 'Wie doet er mee?'),
    h('p', {}, 'Tik op een gezicht voor een ander personage, tik eronder om te wisselen tussen speler en bot.'), slots,
    h('label', { class: 'check' }, effects, h('span', {}, 'Stroming en gladde plekken op de zijroutes')),
    h('div', { class: 'row' }, button('Start de race', start, 'primary large', { 'data-start': true }), back(go))));
}
