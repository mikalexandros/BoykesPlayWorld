import { ROSTER, characterById } from '../characters/roster';
import { changeSettings, settings, type Quality } from '../core/settings';
import { audio } from '../core/audio';
import { button, h, panel, pebbleButton } from './dom';

export type Screen = 'menu' | 'characters' | 'online' | 'settings' | 'setup' | 'minigames';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

const back = (go: Go) => button('Terug', () => go('menu'), 'back', { 'data-back': true });
const portrait = (p: Portraits, id: string) => h('img', { src: p[id], alt: '', draggable: 'false' });

export function menuScreen(go: Go) {
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' },
    h('h1', { class: 'sr' }, 'boykesPlayWorld'),
    h('nav', { class: 'pebbles' },
      pebbleButton('play', 'Play', () => go('setup')),
      pebbleButton('online', 'Online', () => go('online')),
      pebbleButton('characters', 'Characters', () => go('characters')),
      pebbleButton('settings', 'Settings', () => go('settings'))));
}

export function onlineScreen(go: Go) {
  return h('section', { class: 'screen center' }, panel('',
    h('h2', {}, 'Online'),
    h('p', {}, 'Online kamers zijn er nog niet. De spelregels draaien al los van het beeld, zodat een server ze straks kan overnemen.'),
    h('p', {}, 'Samen spelen kan nu al: met z\'n vieren om de beurt op één apparaat.'),
    h('div', { class: 'row' }, button('Speel op dit apparaat', () => { changeSettings({ humans: [true, true, true, true] }); go('setup'); }, 'primary'), back(go))));
}

export function settingsScreen(go: Go) {
  const slider = (label: string, key: 'music' | 'effects') => h('label', { class: 'field' }, h('span', {}, label),
    h('input', { type: 'range', min: 0, max: 100, value: settings[key] * 100, style: `--v:${settings[key]}`,
      oninput: (e) => { const el = e.target as HTMLInputElement, v = +el.value / 100; el.style.setProperty('--v', String(v)); changeSettings({ [key]: v }); }, onchange: () => audio.play('letter', 2) }));
  const choice = <T,>(label: string, options: [T, string][], current: () => T, set: (v: T) => void) => {
    const group = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    const draw = () => group.replaceChildren(...options.map(([v, text]) => button(text, () => { set(v); draw(); }, '', { 'aria-pressed': String(v === current()) })));
    draw();
    return h('div', { class: 'field' }, h('span', {}, label), group);
  };
  return h('section', { class: 'screen center' }, panel('', h('h2', {}, 'Settings'),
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
    const cycle = () => { assignCharacter(i, ROSTER[(ROSTER.findIndex((r) => r.id === id) + 1) % ROSTER.length].id); audio.play('letter', i); draw(); };
    return h('div', { class: 'slot', style: `--c:${c.color}` },
      h('button', { type: 'button', class: 'face', 'aria-label': `Speler ${i + 1}: ${c.name}. Ander personage kiezen`, onclick: cycle }, portrait(portraits, id)),
      h('strong', {}, c.name),
      button(human ? `Speler ${i + 1}` : 'Bot', () => { const humans = [...settings.humans]; humans[i] = !human; changeSettings({ humans }); draw(); }, human ? 'human' : 'bot', { 'aria-label': `Plek ${i + 1} is ${human ? 'een speler' : 'een bot'}. Wissel` }));
  }));
  draw();
  const toggle = (key: 'tileEffects' | 'minigames', label: string) => h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: settings[key], onchange: (e) => changeSettings({ [key]: (e.target as HTMLInputElement).checked }) }), h('span', {}, label));
  return h('section', { class: 'screen center' }, panel('wide setup', h('h2', {}, 'Wie doet er mee?'),
    h('p', {}, 'Tik op een gezicht om van personage te ruilen, tik eronder om te wisselen tussen speler en bot.'), slots,
    h('div', { class: 'checks' }, toggle('minigames', 'Minigames op willekeurige vakjes'), toggle('tileEffects', 'Stroming en gladde plekken op de zijroutes')),
    h('div', { class: 'row' }, button('Start de race', start, 'primary large', { 'data-start': true }), button('Minigames oefenen', () => go('minigames')), back(go))));
}
