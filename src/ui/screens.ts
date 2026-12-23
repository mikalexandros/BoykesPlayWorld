import { ROSTER, characterById } from '../characters/roster';
import { changeSettings, settings, type Quality } from '../core/settings';
import { audio } from '../core/audio';
import type { Board } from '../game/board';
import type { RaceRules } from '../net/link';
import { Room, ROOM_ERRORS } from '../net/room';
import { cleanCode } from '../net/wire';
import { button, h, icon, panel, pebbleButton, withIcon } from './dom';

export type Screen = 'menu' | 'characters' | 'online' | 'settings' | 'setup' | 'room' | 'minigames';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

const back = (go: Go) => withIcon(button('Terug', () => go('menu'), 'back', { 'data-back': true }), 'back');
const portrait = (p: Portraits, id: string) => h('img', { src: p[id], alt: '', draggable: 'false' });
/** Ververst de inhoud en houdt de aandacht op dezelfde knop, zodat je met het toetsenbord gewoon verder kunt. */
const refill = (box: HTMLElement, ...children: Node[]) => {
  const all = () => [...box.querySelectorAll<HTMLElement>('button, input')], at = all().indexOf(document.activeElement as HTMLElement);
  box.replaceChildren(...children); all()[at]?.focus({ preventScroll: true });
};
/** Drie stuiterende parels: er wordt op iets gewacht. */
const dots = () => h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
/** Pijltjes op een portret dat je kunt ruilen. */
const swapBadge = () => h('span', { class: 'swap' }, icon('swap'));
/** Vinkjes voor de spelregels, in de opzet van een lokale race en in de wachtkamer. */
const ruleChecks = (rules: RaceRules, set: (rules: Partial<RaceRules>) => void) => h('div', { class: 'checks' }, ...([['minigames', 'Vakjes met minigames'], ['tileEffects', 'Stroming en gladde plekken']] as const).map(([key, label]) =>
  h('label', { class: 'check' }, h('input', { type: 'checkbox', checked: rules[key], onchange: (e) => set({ [key]: (e.target as HTMLInputElement).checked }) }), h('span', {}, label))));

export function menuScreen(go: Go) {
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' },
    h('h1', { class: 'sr' }, 'boykesPlayWorld'),
    h('nav', { class: 'pebbles' },
      pebbleButton('play', 'Play', () => go('setup')),
      pebbleButton('online', 'Online', () => go('online')),
      pebbleButton('characters', 'Characters', () => go('characters')),
      pebbleButton('settings', 'Settings', () => go('settings'))));
}

const errorText = (e: unknown) => (typeof e === 'string' && e in ROOM_ERRORS ? ROOM_ERRORS[e as keyof typeof ROOM_ERRORS] : ROOM_ERRORS['geen-verbinding']);

/** Kamer maken of meedoen met een code. `invite` is een code uit een gedeelde link; die verbindt meteen. */
export function onlineScreen(go: Go, board: Board, enter: (r: Room) => void, invite: string) {
  const note = h('p', { class: 'note', role: 'status' });
  const code = h('input', { type: 'text', class: 'code', maxlength: 4, placeholder: 'ABCD', 'aria-label': 'Kamercode', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: invite });
  // Het veld zelf is doorzichtig; de vier tegels eronder tonen wat erin staat.
  const tiles = Array.from({ length: 4 }, () => h('i'));
  const showCode = () => tiles.forEach((t, i) => { t.textContent = code.value[i] ?? ''; t.classList.toggle('next', i === Math.min(code.value.length, 3)); });
  const name = h('input', { type: 'text', class: 'name', maxlength: 12, placeholder: characterById(settings.characters[0]).name, 'aria-label': 'Jouw naam', autocomplete: 'nickname', value: settings.nickname, onchange: () => changeSettings({ nickname: name.value.trim() }) });
  let busy = false, gone = false;
  const attempt = async (text: string, connect: () => Promise<Room>) => {
    if (busy) return;
    changeSettings({ nickname: name.value.trim() });
    busy = true; root.classList.add('busy'); note.className = 'note'; note.replaceChildren(dots(), text);
    try { const r = await connect(); if (gone) r.leave(); else enter(r); }
    catch (e) { note.classList.add('bad'); note.textContent = errorText(e); }
    busy = false; root.classList.remove('busy');
  };
  const join = () => { const c = cleanCode(code.value); if (c.length < 4) { note.classList.add('bad'); note.textContent = 'Een kamercode heeft vier letters.'; code.focus(); return; } void attempt(`Kamer ${c} zoeken…`, () => Room.join(c)); };
  code.addEventListener('input', () => { code.value = cleanCode(code.value); showCode(); });
  showCode();
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const root = h('section', { class: 'screen center online' }, panel('sea', h('h2', {}, 'Samen online'),
    h('p', {}, 'Ieder op een eigen apparaat, rechtstreeks met elkaar verbonden. Lege plekken worden bots.'),
    h('label', { class: 'field' }, h('span', {}, icon('name'), 'Jouw naam'), name),
    h('div', { class: 'ways' },
      h('div', { class: 'way make' }, h('strong', {}, 'Nieuwe kamer'), h('p', {}, 'Je krijgt een code om te delen.'), withIcon(button('Maak een kamer', () => void attempt('Kamer openen…', () => Room.create(board)), 'primary'), 'plus')),
      h('div', { class: 'way join' }, h('strong', {}, 'Meedoen'), h('div', { class: 'codebox' }, code, h('div', { class: 'tiles', 'aria-hidden': 'true' }, ...tiles)), withIcon(button('Ga naar binnen', join, 'primary'), 'enter'))),
    note, h('div', { class: 'row' }, withIcon(button('Terug', () => { gone = true; go('menu'); }, 'back', { 'data-back': true }), 'back'))));
  root.addEventListener('melding', (e) => { note.classList.add('bad'); note.textContent = (e as CustomEvent<string>).detail; });
  if (invite) queueMicrotask(join);
  return root;
}

/** Wachtkamer: code delen, personage kiezen, en de host start. */
export function roomScreen(go: Go, portraits: Portraits, room: Room) {
  const { code } = room.state, link = `${location.origin}${location.pathname}?kamer=${code}`;
  const slots = h('div', { class: 'slots' }), foot = h('div', { class: 'row' }), shareText = h('span', {}, 'Deel de link');
  const share = button('', async () => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'boykesPlayWorld', text: `Speel mee! Kamer ${code}`, url: link }); else { await navigator.clipboard.writeText(link); shareText.textContent = 'Link gekopieerd'; share.classList.add('done'); setTimeout(() => { shareText.textContent = 'Deel de link'; share.classList.remove('done'); }, 1800); } }
    catch { /* delen afgebroken */ }
  }, 'primary share');
  share.append(icon('share'), shareText);
  let count = 0;
  const draw = () => {
    const { seats, playing } = room.state, people = seats.filter((s) => s.human).length;
    if (count && people !== count) audio.play(people > count ? 'join' : 'leave');
    count = people;
    refill(slots, ...seats.map((s, i) => {
      const c = characterById(s.character), me = i === room.you;
      // Alleen personages die niet van een medespeler zijn.
      const next = () => { const free = ROSTER.filter((r) => r.id === s.character || !seats.some((o) => o.human && o.character === r.id)), to = free[(free.findIndex((r) => r.id === s.character) + 1) % free.length].id; assignCharacter(0, to); audio.play('letter', i); room.change({ name: settings.nickname, character: to }); };
      return h('div', { class: `slot ${s.human ? 'taken' : 'open'} ${me ? 'me' : ''}`, style: `--c:${c.color}` },
        h('button', { type: 'button', class: 'face', disabled: !me, 'aria-label': me ? `Jij bent ${c.name}. Ander personage kiezen` : s.name, onclick: next }, portrait(portraits, s.character), me ? swapBadge() : null, s.human ? null : h('span', { class: 'swap' }, icon('bot'))),
        h('strong', {}, s.name), h('small', {}, me ? 'Jij' : s.human ? (i === 0 ? 'Host' : 'Speler') : 'Bot (plek vrij)'), i === 0 && s.human ? h('em', { class: 'host', title: 'Host' }, icon('crown')) : null);
    }));
    refill(foot, ...(room.host
      ? [ruleChecks(room.state, (r) => room.setRules(r)), withIcon(button('Start de race', () => room.start(), 'primary large', { 'data-start': true }), 'flag')]
      : [h('p', { class: 'note' }, dots(), playing ? 'De vorige race loopt nog bij de host.' : 'De host start de race.')]), withIcon(button('Kamer verlaten', () => go('menu'), 'back', { 'data-back': true }), 'back'));
  };
  room.onChange = draw; draw();
  return h('section', { class: 'screen center room' }, panel('wide sea', h('h2', {}, 'Wachtkamer'), h('div', { class: 'roomcode' }, h('span', {}, 'Kamer'), h('b', { role: 'img', 'aria-label': [...code].join(' ') }, ...[...code].map((c) => h('i', {}, c))), share),
    h('p', {}, 'Deel de code of de link met je vrienden. Tik op je gezicht voor een ander personage.'), slots, foot));
}

export function settingsScreen(go: Go) {
  const slider = (label: string, key: 'music' | 'effects') => h('label', { class: 'field' }, h('span', {}, icon(key === 'music' ? 'note' : 'sound'), label),
    h('input', { type: 'range', min: 0, max: 100, value: settings[key] * 100, style: `--v:${settings[key]}`,
      oninput: (e) => { const el = e.target as HTMLInputElement, v = +el.value / 100; el.style.setProperty('--v', String(v)); changeSettings({ [key]: v }); }, onchange: () => audio.play('letter', 2) }));
  const choice = <T,>(label: string, sign: Parameters<typeof icon>[0], options: [T, string][], current: () => T, set: (v: T) => void) => {
    const group = h('div', { class: 'seg', role: 'group', 'aria-label': label });
    const draw = () => refill(group, ...options.map(([v, text]) => button(text, () => { set(v); draw(); }, '', { 'aria-pressed': String(v === current()) })));
    draw();
    return h('div', { class: 'field' }, h('span', {}, icon(sign), label), group);
  };
  return h('section', { class: 'screen center' }, panel('grape', h('h2', {}, 'Settings'),
    slider('Muziek', 'music'), slider('Effecten', 'effects'),
    choice<Quality>('Beeld', 'screen', [['laag', 'Laag'], ['midden', 'Midden'], ['hoog', 'Hoog']], () => settings.quality, (quality) => changeSettings({ quality })),
    choice<number>('Speltempo', 'speed', [[1, 'Rustig'], [1.5, 'Vlot'], [2.2, 'Turbo']], () => settings.speed, (speed) => changeSettings({ speed })),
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
      withIcon(button(mine ? 'Jouw personage' : `Speel als ${c.name}`, () => { assignCharacter(0, current); draw(); }, 'primary', { disabled: mine }), mine ? 'check' : 'human'));
    refill(strip, ...ROSTER.map((r) => h('button', { type: 'button', class: 'chip', style: `--c:${r.color}`, 'aria-label': r.name, 'aria-pressed': String(r.id === current),
      onclick: () => { current = r.id; audio.play('letter', ROSTER.indexOf(r)); onPick(r.id); draw(); } }, portrait(portraits, r.id))));
  };
  draw(); onPick(current);
  return h('section', { class: 'screen characters' }, info, h('div', { class: 'dock' }, strip, back(go)));
}

export function setupScreen(go: Go, portraits: Portraits, start: () => void) {
  const slots = h('div', { class: 'slots' });
  const draw = () => refill(slots, ...settings.characters.map((id, i) => {
    const c = characterById(id), human = settings.humans[i];
    const cycle = () => { assignCharacter(i, ROSTER[(ROSTER.findIndex((r) => r.id === id) + 1) % ROSTER.length].id); audio.play('letter', i); draw(); };
    return h('div', { class: `slot ${human ? 'taken' : ''}`, style: `--c:${c.color}` },
      h('button', { type: 'button', class: 'face', 'aria-label': `Speler ${i + 1}: ${c.name}. Ander personage kiezen`, onclick: cycle }, portrait(portraits, id), swapBadge()),
      h('strong', {}, c.name),
      withIcon(button(human ? `Speler ${i + 1}` : 'Bot', () => { const humans = [...settings.humans]; humans[i] = !human; changeSettings({ humans }); draw(); }, human ? 'human' : 'bot', { 'aria-label': `Plek ${i + 1} is ${human ? 'een speler' : 'een bot'}. Wissel` }), human ? 'human' : 'bot'));
  }));
  draw();
  return h('section', { class: 'screen center' }, panel('wide', h('h2', {}, 'Wie doet er mee?'),
    h('p', {}, 'Tik op een gezicht voor een ander personage, en eronder voor speler of bot.'), slots,
    h('div', { class: 'row' }, ruleChecks(settings, changeSettings), withIcon(button('Start de race', start, 'primary large', { 'data-start': true }), 'flag'), withIcon(button('Minigames oefenen', () => go('minigames')), 'pad'), back(go))));
}
