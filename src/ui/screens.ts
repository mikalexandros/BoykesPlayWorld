import { ROSTER, characterById } from '../characters/roster';
import { audio } from '../core/audio';
import { calmDevice, changeSettings, reducedMotion, settings, type Quality } from '../core/settings';
import { DIFFICULTIES, LEVELS, type Difficulty } from '../game/difficulty';
import type { RaceRules } from '../net/link';
import { Room, ROOM_ERRORS } from '../net/room';
import { cleanCode } from '../net/wire';
import { mapById, MAPS } from '../world/maps';
import { backButton, button, h, icon, panel, segments, toggle, withIcon } from './dom';
import { mapArt } from './wipe';

/** `setup` is stap één van een race (de kaart), `crew` stap twee (spelers en moeilijkheid). */
export type Screen = 'title' | 'menu' | 'minigames' | 'characters' | 'online' | 'settings' | 'setup' | 'crew' | 'room';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

/** Wat de schermen met de helden op het eilandje kunnen doen. */
export interface Stage {
  /** Personages per plek. `joined` = de plek waar net iemand binnenkwam. */
  line(ids: string[], joined?: number): void;
  /** De held op deze plek reageert: hij zwaait als speler en gaat zitten als bot. */
  greet(slot: number, human: boolean): void;
  /** De helden staan elk precies boven een van deze kolommen. */
  above(columns: HTMLElement[]): void;
  /** Zet een held alleen in beeld. */
  pick(id: string): void;
}

const top = (title: string, back: HTMLElement) => h('header', { class: 'bovenrand' }, back, h('h2', {}, title));

/** Alleen het logo, de helden en één zin. Elke toets, klik of tik gaat door. */
export const titleScreen = (begin: () => void) => h('section', { class: 'screen begin', 'aria-label': 'Titelscherm' }, logo('h1'), h('button', { type: 'button', 'data-focus': true, onclick: begin }, h('span', {}, 'Druk om te beginnen')));
/** Zelfde belettering als op het laadscherm; de stijl staat in index.html. */
const logo = (tag: 'h1' | 'div') => h(tag, { class: 'logo', 'aria-label': 'boykesPlayWorld' }, h('span', {}, 'boykes'), h('span', {}, h('b', {}, 'Play'), 'World'));

/** Welke knop je het laatst koos; daar begin je weer als je terugkomt. */
let last: Screen = 'setup';
export function menuScreen(go: Go) {
  const item = (label: string, to: Screen, cls = '') => button(label, () => { last = to; go(to); }, cls, { 'data-focus': last === to });
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' }, logo('h1'),
    h('nav', {}, item('Spelen', 'setup', 'primary large'), item('Minigames', 'minigames'), item('Online', 'online'), item('Personages', 'characters'), item('Instellingen', 'settings')));
}

// ---------------------------------------------------------------- spelen

/** Stap één: op welke kaart? Kiezen brengt je meteen naar stap twee. */
export function mapScreen(go: Go) {
  return h('section', { class: 'screen maps' }, top('Kies een kaart', backButton('Terug', () => go('menu'))),
    h('div', { class: 'cards', style: `--n:${MAPS.length}` }, ...MAPS.map((m, i) => h('button', { type: 'button', class: 'panel mapcard', style: `--i:${i}`, 'data-focus': m.id === settings.map, onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); changeSettings({ map: m.id }); go('crew'); } },
      mapArt(m), h('strong', {}, m.name), h('span', {}, m.tagline)))));
}

/** Kolom onder een held: de naam met twee pijlen om van held te wisselen, en daaronder `foot`. */
function seat(i: number, foot: HTMLElement, turn: (step: number) => void) {
  const name = h('strong', {}), arrow = (step: number) => h('button', { type: 'button', class: 'stap', onclick: () => { audio.play('letter', 2 + step); turn(step); } }, icon(step < 0 ? 'left' : 'right')), arrows = [arrow(-1), arrow(1)];
  return { el: h('div', { class: 'seat' }, arrows[0], name, arrows[1], foot), arrows,
    set(id: string, text: string) { name.textContent = text; name.title = text; const c = characterById(id); arrows.forEach((b, k) => b.setAttribute('aria-label', `Plek ${i + 1}: ${c.name}. ${k ? 'Volgend' : 'Vorig'} personage`)); } };
}
const BOTS: Record<Difficulty, string> = { easy: 'De bots zijn zwak.', normal: 'De bots zijn redelijk.', hard: 'De bots zijn sterk.' };
/** Moeilijkheid en de twee kleine schakelaars. `show` zet alles op de stand van nu; zonder `edit` kun je alleen kijken. */
function rules(now: () => RaceRules, set: (rules: Partial<RaceRules>) => void, edit = true) {
  const level = segments<Difficulty>('Moeilijkheid', DIFFICULTIES.map((d) => [d, LEVELS[d].name] as const), () => now().difficulty, (difficulty) => { set({ difficulty }); show(); });
  const about = h('p', { 'aria-live': 'polite' }), minigames = toggle('Minigames', now().minigames, (on) => set({ minigames: on })), effects = toggle('Vakje-effecten', now().tileEffects, (on) => set({ tileEffects: on }));
  const show = () => { const r = now(), { min, max } = LEVELS[r.difficulty]; level.show(); about.textContent = `Je draait ${min} tot ${max}. ${BOTS[r.difficulty]}`; minigames.box.checked = r.minigames; effects.box.checked = r.tileEffects; };
  if (!edit) for (const el of [...level.buttons, minigames.box, effects.box]) el.disabled = true;
  show();
  return { show, level: h('div', { class: 'level' }, level.el, about), extra: h('div', { class: 'checks' }, minigames.el, effects.el) };
}
/** De hoofdknop die een race start. */
const startButton = (start: () => void) => button('Start', start, 'primary large vertrek', { 'data-start': true, 'data-focus': true });

/** Stap twee: wie speelt er, en hoe moeilijk wordt het? De helden staan boven hun eigen kolom. */
export function crewScreen(go: Go, stage: Stage, start: () => void) {
  const slots = [0, 1, 2, 3].map((i) => {
    const who = h('button', { type: 'button', class: 'wissel', role: 'switch', 'aria-label': `Plek ${i + 1} is een speler`, onclick: () => { const humans = [...settings.humans]; humans[i] = !humans[i]; changeSettings({ humans }); audio.play('click'); stage.greet(i, humans[i]); draw(); } }, h('span', {}, 'Speler'), h('span', {}, 'Bot'));
    return { ...seat(i, who, (step) => { assignCharacter(i, ROSTER[(ROSTER.findIndex((r) => r.id === settings.characters[i]) + step + ROSTER.length) % ROSTER.length].id); draw(); }), who };
  });
  const draw = () => {
    settings.characters.forEach((id, i) => { slots[i].set(id, characterById(id).name); slots[i].who.setAttribute('aria-checked', String(settings.humans[i])); });
    stage.line(settings.characters);
  };
  draw();
  const race = rules(() => settings, changeSettings), columns = slots.map((s) => s.el);
  const root = h('section', { class: 'screen lineup' }, top(mapById(settings.map).name, backButton('Kaart', () => go('setup'))),
    h('div', { class: 'panel deck' }, h('div', { class: 'seats' }, ...columns), h('div', { class: 'regels' }, race.level, race.extra, startButton(start))));
  stage.above(columns); return root;
}
/** Zet een personage op een plek; is het al in gebruik, dan wisselen de twee spelers. */
export function assignCharacter(slot: number, id: string) {
  const characters = [...settings.characters], other = characters.indexOf(id);
  if (other >= 0) characters[other] = characters[slot];
  characters[slot] = id;
  changeSettings({ characters });
}

// ---------------------------------------------------------------- online

const errorText = (e: unknown) => (typeof e === 'string' && e in ROOM_ERRORS ? ROOM_ERRORS[e as keyof typeof ROOM_ERRORS] : ROOM_ERRORS['geen-verbinding']);

/** Een nieuwe kamer maken of meedoen met een code. `invite` is een code uit een gedeelde link; die verbindt meteen. */
export function onlineScreen(go: Go, enter: (r: Room) => void, invite: string) {
  const note = h('p', { class: 'note', role: 'status' });
  const code = h('input', { type: 'text', class: 'code', maxlength: 4, placeholder: 'CODE', 'aria-label': 'Kamercode', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: invite });
  const name = h('input', { type: 'text', maxlength: 12, placeholder: characterById(settings.characters[0]).name, autocomplete: 'nickname', value: settings.nickname, onchange: () => changeSettings({ nickname: name.value.trim() }) });
  let busy = false, gone = false;
  const bad = (text: string) => { note.classList.remove('bad'); void note.offsetWidth; note.classList.add('bad'); note.textContent = text; };
  const attempt = async (text: string, connect: () => Promise<Room>) => {
    if (busy) return;
    changeSettings({ nickname: name.value.trim() });
    busy = true; root.classList.add('busy'); note.className = 'note'; note.textContent = text;
    try { const r = await connect(); if (gone) r.leave(); else enter(r); }
    catch (e) { bad(errorText(e)); }
    busy = false; root.classList.remove('busy');
  };
  const join = () => { const c = cleanCode(code.value); if (c.length < 4) { bad('Een kamercode heeft vier letters.'); code.focus(); return; } void attempt(`Kamer ${c} zoeken…`, () => Room.join(c)); };
  code.addEventListener('input', () => { code.value = cleanCode(code.value); if (code.value) audio.play('letter', code.value.length); });
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const root = h('section', { class: 'screen side online' }, top('Online', backButton('Terug', () => { gone = true; go('menu'); })),
    panel('', h('label', { class: 'field' }, h('span', {}, 'Jouw naam'), name),
      button('Maak een kamer', () => void attempt('Kamer openen…', () => Room.create()), 'primary large', { 'data-focus': true }),
      h('div', { class: 'field' }, h('span', {}, 'Of doe mee'), h('div', { class: 'join' }, code, button('Meedoen', join))), note));
  root.addEventListener('melding', (e) => bad((e as CustomEvent<string>).detail));
  if (invite) queueMicrotask(join);
  return root;
}

/** Wachtkamer: de code bovenaan, iedereen op een rij, en de host kiest de kaart en de moeilijkheid. Gasten zien wat de host kiest. */
export function roomScreen(go: Go, stage: Stage, room: Room) {
  const { code } = room.state, link = `${location.origin}${location.pathname}?kamer=${code}`;
  const text = h('span', {}, 'Deel link'), share = button('', async () => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'boykesPlayWorld', text: `Speel mee! Kamer ${code}`, url: link }); else { await navigator.clipboard.writeText(link); text.textContent = 'Gekopieerd'; setTimeout(() => { text.textContent = 'Deel link'; }, 1800); } }
    catch { /* delen afgebroken */ }
  }, 'share');
  share.append(icon('share'), text);
  const race = rules(() => room.state, (r) => room.setRules(r), room.host), status = h('p', { class: 'note', role: 'status' });
  const map = h('button', { type: 'button', class: 'mapkeuze', disabled: !room.host || MAPS.length < 2, onclick: () => { audio.play('click'); room.setRules({ map: MAPS[(MAPS.findIndex((m) => m.id === room.state.map) + 1) % MAPS.length].id }); } });
  const start = startButton(() => room.start());
  const turn = (step: number) => {
    const { seats } = room.state, mine = seats[room.you];
    // Alleen personages die niet van een medespeler zijn.
    const free = ROSTER.filter((r) => r.id === mine.character || !seats.some((o) => o.human && o.character === r.id)), to = free[(free.findIndex((r) => r.id === mine.character) + step + free.length) % free.length].id;
    if (to === mine.character) return;
    assignCharacter(0, to); room.change({ name: settings.nickname, character: to });
  };
  const slots = room.state.seats.map((_, i) => { const role = h('small', { class: 'rol' }); return { ...seat(i, role, turn), role }; });
  let humans: boolean[] | null = null, shown = '';
  const draw = () => {
    const { seats, playing } = room.state, before = humans; humans = seats.map((s) => s.human);
    const joined = before ? humans.findIndex((on, i) => on && !before[i]) : -1, count = (l: boolean[]) => l.filter(Boolean).length;
    if (before && count(humans) !== count(before)) audio.play(count(humans) > count(before) ? 'join' : 'leave');
    seats.forEach((s, i) => {
      const me = i === room.you, t = slots[i];
      t.set(s.character, s.name); t.el.classList.toggle('open', !s.human); t.el.classList.toggle('me', me);
      t.role.replaceChildren(icon(s.human ? 'human' : 'bot'), me ? 'Jij' : s.human ? (i ? 'Speler' : 'Host') : 'Bot');
      t.arrows.forEach((b) => { b.classList.toggle('weg', !me); });
    });
    stage.line(seats.map((s) => s.character), joined);
    if (shown !== room.state.map) { shown = room.state.map; const m = mapById(shown); map.replaceChildren(mapArt(m), h('span', {}, h('small', {}, 'Kaart'), h('strong', {}, m.name))); if (!map.disabled) map.append(icon('right')); map.setAttribute('aria-label', `Kaart: ${m.name}${map.disabled ? '' : '. Volgende kaart'}`); }
    race.show(); start.hidden = !room.host; status.hidden = room.host;
    status.textContent = playing ? 'De vorige race loopt nog bij de host.' : 'De host start de race.';
  };
  room.onChange = draw; draw();
  const columns = slots.map((s) => s.el), root = h('section', { class: 'screen lineup room' }, h('header', { class: 'bovenrand' }, backButton('Verlaten', () => go('menu')), h('h2', { class: 'kamer', 'aria-label': `Kamer ${[...code].join(' ')}` }, h('small', {}, 'Kamer'), code), share),
    h('div', { class: 'panel deck' }, h('div', { class: 'seats' }, ...columns), h('div', { class: 'regels' }, map, race.level, race.extra, status, start)));
  stage.above(columns); return root;
}

// ---------------------------------------------------------------- instellingen en personages

export function settingsScreen(go: Go) {
  const slider = (label: string, key: 'music' | 'effects' | 'look', min = 0, max = 1) => { const place = (v: number) => String((v - min) / (max - min));
    return h('label', { class: 'field' }, h('span', {}, label), h('input', { type: 'range', min: min * 100, max: max * 100, step: key === 'look' ? 10 : 5, value: Math.round(settings[key] * 100), 'data-focus': key === 'music', style: `--v:${place(settings[key])}`,
      oninput: (e) => { const el = e.target as HTMLInputElement, v = +el.value / 100; el.style.setProperty('--v', place(v)); changeSettings({ [key]: v }); }, onchange: () => audio.play('letter', 2) })); };
  const choice = <T,>(label: string, options: [T, string][], current: () => T, set: (v: T) => void) => h('div', { class: 'field' }, h('span', {}, label), segments(label, options, current, set).el);
  const calm = toggle('Weinig beweging', reducedMotion(), (still) => { changeSettings({ still }); document.documentElement.classList.toggle('still', still); }, { disabled: calmDevice.matches, title: calmDevice.matches ? 'Je apparaat vraagt hier zelf om.' : '' });
  return h('section', { class: 'screen side settings' }, top('Instellingen', backButton('Terug', () => go('menu'))), panel('',
    slider('Muziek', 'music'), slider('Geluid', 'effects'), slider('Kijksnelheid', 'look', 0.4, 2),
    choice<Quality>('Beeld', [['laag', 'Laag'], ['midden', 'Midden'], ['hoog', 'Hoog']], () => settings.quality, (quality) => changeSettings({ quality })),
    choice<number>('Tempo', [[1, 'Rustig'], [1.5, 'Vlot'], [2.2, 'Snel']], () => settings.speed, (speed) => changeSettings({ speed })), calm.el));
}

/** Eén held groot in beeld, met een paneel over wie het is. */
export function charactersScreen(go: Go, portraits: Portraits, stage: Stage) {
  let current = settings.characters[0];
  const info = h('div', { class: 'wie', 'aria-live': 'polite' });
  const chips = ROSTER.map((r) => h('button', { type: 'button', class: 'chip', 'aria-label': r.name, onclick: () => { if (current === r.id) return; current = r.id; audio.play('letter', ROSTER.indexOf(r)); stage.pick(r.id); draw(); } }, h('img', { src: portraits[r.id], alt: '', draggable: 'false' })));
  const choose = button('', () => { assignCharacter(0, current); audio.play('win'); draw(); }, 'primary large');
  const draw = () => {
    const c = characterById(current), mine = settings.characters[0] === current;
    info.replaceChildren(h('h2', {}, c.name), h('strong', {}, c.title), h('p', {}, c.bio));
    choose.disabled = mine; choose.textContent = mine ? 'Jouw personage' : `Speel als ${c.name}`; if (mine) withIcon(choose, 'check');
    chips.forEach((b, i) => { const on = ROSTER[i].id === current; b.setAttribute('aria-pressed', String(on)); b.toggleAttribute('data-focus', on); });
  };
  draw(); stage.pick(current);
  return h('section', { class: 'screen side characters' }, h('header', { class: 'bovenrand' }, backButton('Terug', () => go('menu'))), panel('', h('div', { class: 'strip' }, ...chips), info, choose));
}
