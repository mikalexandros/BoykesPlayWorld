import { ROSTER, characterById } from '../characters/roster';
import { audio } from '../core/audio';
import { calmDevice, changeSettings, reducedMotion, settings, type Quality } from '../core/settings';
import { DIFFICULTIES, LEVELS, type Difficulty } from '../game/difficulty';
import { WHEELS } from '../game/wheel';
import type { RaceRules } from '../net/link';
import { Room, ROOM_ERRORS } from '../net/room';
import { cleanCode } from '../net/wire';
import { mapById, MAPS } from '../world/maps';
import { backButton, button, h, icon, panel, pebbleButton, plate, segments, sign, toggle, wheelMark, withIcon, type IconName } from './dom';
import { fit } from './hud';

/** `setup` is stap één van een race (de kaart), `crew` stap twee (spelers en moeilijkheid). */
export type Screen = 'title' | 'menu' | 'minigames' | 'characters' | 'online' | 'settings' | 'setup' | 'crew' | 'room';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

/** Wat de schermen met de helden op de steiger kunnen doen. */
export interface Stage {
  /** Personages per plek; wie van plek verandert wisselt in een wolkje. `joined` = de plek waar net iemand binnenkwam. */
  line(ids: string[], joined?: number): void;
  /** De held op deze plek reageert: wakker als speler, slaperig als bot. */
  greet(slot: number, human: boolean): void;
  /** Elementen die onder de voeten van de vier helden blijven hangen. */
  tags(els: HTMLElement[]): void;
  /** Zet een held in de schijnwerper. */
  pick(id: string): void;
}

/** Drie stuiterende stippen: er wordt op iets gewacht. */
const dots = () => h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
/** Wat je op dit niveau draait: per rad een plaatje en zijn getallen. Zonder speciale vakjes is er alleen het gewone rad. */
function wheels(level: Difficulty, special: boolean) {
  const { blauw, goud, rood } = WHEELS[level], span = (l: readonly number[]) => `${Math.min(...l)} tot ${Math.max(...l)}`;
  const one = (tone: 'blauw' | 'goud' | 'rood', name: string, text: string) => h('span', { class: `rad ${tone}` }, wheelMark(tone), h('small', {}, name), ' ', h('b', {}, text));
  return [one('blauw', 'Je draait', span(blauw)), ...(special ? [one('goud', 'Gouden rad', span(goud)), one('rood', 'Rood rad', `tot ${Math.max(...rood)} terug`)] : [])];
}
/** Moeilijkheid en de twee kleine schakelaars. `show` zet alles op de stand van nu; zonder `edit` kun je alleen kijken. */
function rules(now: () => RaceRules, set: (rules: Partial<RaceRules>) => void, edit = true) {
  const level = segments<Difficulty>('Moeilijkheid', DIFFICULTIES.map((d) => [d, LEVELS[d].name] as const), () => now().difficulty, (difficulty) => { set({ difficulty }); show(); });
  const about = h('p', { class: 'raden', 'aria-live': 'polite' }), minigames = toggle('Minigames', now().minigames, (on) => set({ minigames: on })), effects = toggle('Speciale vakjes', now().tileEffects, (on) => { set({ tileEffects: on }); show(); }, { title: 'Gouden en rode raden, en stroming' });
  const show = () => { const r = now(); level.show(); about.replaceChildren(...wheels(r.difficulty, r.tileEffects)); minigames.box.checked = r.minigames; effects.box.checked = r.tileEffects; };
  if (!edit) for (const el of [...level.buttons, minigames.box, effects.box]) el.disabled = true;
  show();
  return { show, el: h('div', { class: 'regels' }, h('div', { class: 'niveau' }, level.el, about), h('div', { class: 'checks' }, minigames.el, effects.el)) };
}
/** Alleen het logo, de helden en één zin. Elke toets, klik of tik gaat door. */
export function titleScreen(begin: () => void) {
  return h('section', { class: 'screen begin', 'aria-label': 'Titelscherm' }, h('h1', { class: 'sr' }, 'boykesPlayWorld'), h('button', { type: 'button', 'data-focus': true, onclick: begin }, h('span', {}, 'Druk om te beginnen')));
}

/** Welk bord je het laatst koos; daar begin je weer als je terugkomt. */
let last: Screen | null = null;
export function menuScreen(go: Go) {
  // Valt er geen kaart te kiezen, dan gaat Play meteen naar de spelers
  const play: Screen = MAPS.length > 1 ? 'setup' : 'crew'; last ??= play;
  const board = (kind: Parameters<typeof pebbleButton>[0], label: string, to: Screen) => { const b = pebbleButton(kind, label, () => { last = to; go(to); }); if (last === to) b.setAttribute('data-focus', ''); return b; };
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' },
    h('h1', { class: 'sr' }, 'boykesPlayWorld'),
    h('nav', { class: 'pebbles' }, board('play', 'Play', play), board('games', 'Minigames', 'minigames'), board('online', 'Online', 'online'), board('characters', 'Characters', 'characters'), board('settings', 'Settings', 'settings')));
}

const mapArt = (preview: string) => h('img', { class: 'art', src: preview, alt: '', draggable: 'false' });
/** Stap één van een race: op welke kaart? Kiezen brengt je meteen naar stap twee. */
export function mapScreen(go: Go) {
  return h('section', { class: 'screen maps' }, sign('blauw', h('h2', {}, 'Kies een kaart')),
    h('div', { class: 'cards' }, ...MAPS.map((m, i) => h('button', { type: 'button', class: 'mapcard', style: `--i:${i}`, 'data-focus': m.id === settings.map, onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); changeSettings({ map: m.id }); go('crew'); } },
      plate('', [h('header', {}, h('strong', {}, m.name)), mapArt(m.preview)], [h('span', {}, m.tagline), h('b', { class: 'btn primary' }, 'Kies')])))),
    h('div', { class: 'voet' }, backButton('Terug', () => go('menu'))));
}

const errorText = (e: unknown) => (typeof e === 'string' && e in ROOM_ERRORS ? ROOM_ERRORS[e as keyof typeof ROOM_ERRORS] : ROOM_ERRORS['geen-verbinding']);

/** Samen online: een nieuwe kamer of meedoen met een code. `invite` is een code uit een gedeelde link; die verbindt meteen. */
export function onlineScreen(go: Go, enter: (r: Room) => void, invite: string) {
  const note = h('p', { class: 'note', role: 'status' });
  const code = h('input', { type: 'text', class: 'code', maxlength: 4, placeholder: 'ABCD', 'aria-label': 'Kamercode', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', value: invite });
  // Het veld zelf is doorzichtig; de vier vakjes eronder tonen wat erin staat.
  const tiles = Array.from({ length: 4 }, () => h('i'));
  const showCode = () => tiles.forEach((t, i) => { t.textContent = code.value[i] ?? ''; t.classList.toggle('next', i === Math.min(code.value.length, 3)); });
  const name = h('input', { type: 'text', class: 'name', maxlength: 12, placeholder: characterById(settings.characters[0]).name, 'aria-label': 'Jouw naam', autocomplete: 'nickname', value: settings.nickname, onchange: () => changeSettings({ nickname: name.value.trim() }) });
  let busy = false, gone = false;
  const bad = (text: string) => { note.classList.remove('bad'); void note.offsetWidth; note.classList.add('bad'); note.textContent = text; };
  const attempt = async (text: string, connect: () => Promise<Room>) => {
    if (busy) return;
    changeSettings({ nickname: name.value.trim() });
    busy = true; root.classList.add('busy'); note.className = 'note'; note.replaceChildren(dots(), text);
    try { const r = await connect(); if (gone) r.leave(); else enter(r); }
    catch (e) { bad(errorText(e)); }
    busy = false; root.classList.remove('busy');
  };
  const join = () => { const c = cleanCode(code.value); if (c.length < 4) { bad('Een kamercode heeft vier letters.'); code.focus(); return; } void attempt(`Kamer ${c} zoeken…`, () => Room.join(c)); };
  code.addEventListener('input', () => { const had = code.value.length; code.value = cleanCode(code.value); if (had) audio.play('letter', code.value.length); showCode(); });
  showCode();
  code.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  const root = h('section', { class: 'screen online' },
    h('div', { class: 'samen' }, sign('blauw', h('h2', {}, 'Samen online')),
      h('label', { class: 'plaat naam' }, h('span', {}, 'Jouw naam'), name),
      h('div', { class: 'ways' },
        plate('make', [h('header', {}, h('strong', {}, 'Nieuwe kamer')), h('p', {}, 'Je krijgt een code om te delen. Lege plekken worden bots.'), h('div', { class: 'plekken', 'aria-hidden': 'true' }, ...(['human', 'human', 'bot', 'bot'] as const).map((who) => h('i', { class: who }, icon(who))))], [withIcon(button('Maak een kamer', () => void attempt('Kamer openen…', () => Room.create()), 'primary', { 'data-focus': true }), 'plus')]),
        plate('join', [h('header', {}, h('strong', {}, 'Meedoen')), h('div', { class: 'codebox' }, code, h('div', { class: 'tiles', 'aria-hidden': 'true' }, ...tiles))], [withIcon(button('Ga naar binnen', join, 'tweede'), 'enter')])),
      note),
    h('div', { class: 'voet' }, backButton('Terug', () => { gone = true; go('menu'); })));
  root.addEventListener('melding', (e) => bad((e as CustomEvent<string>).detail));
  if (invite) queueMicrotask(join);
  return root;
}

/** Naambord onder de voeten van een held, met twee pijlen om van held te wisselen. */
function seat(i: number, foot: HTMLElement, turn: (step: number) => void) {
  const name = h('strong', {}), arrow = (step: number, cls: string) => h('button', { type: 'button', class: `stap ${cls}`, onpointerenter: () => audio.play('hover'), onclick: () => turn(step) }, icon(step < 0 ? 'left' : 'right'));
  const before = arrow(-1, 'eerder'), after = arrow(1, 'later');
  const el = h('div', { class: 'slot' }, plate('', [h('header', {}, name)], [foot]), before, after);
  return { el, before, after,
    set(id: string, text: string) {
      const c = characterById(id);
      if (name.textContent && name.textContent !== text && !reducedMotion()) name.animate([{ transform: 'translateY(60%) scaleY(.2)', opacity: 0 }, { transform: 'translateY(-8%) scaleY(1.12)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      name.textContent = text; el.style.cssText = `${el.style.transform ? `transform:${el.style.transform};` : ''}--c:${c.color};--i:${i};${fit(text)}`;
    } };
}
/** Wachtkamer: de code groot op een bord, iedereen op de steiger, en de host start. */
export function roomScreen(go: Go, stage: Stage, room: Room) {
  const { code } = room.state, link = `${location.origin}${location.pathname}?kamer=${code}`;
  // Op een smal bord past alleen het eerste woord
  const shareText = h('span', {}), say = (short: string, rest: string) => shareText.replaceChildren(short, h('em', {}, rest));
  say('Deel', ' de link');
  const share = button('', async () => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'boykesPlayWorld', text: `Speel mee! Kamer ${code}`, url: link }); else { await navigator.clipboard.writeText(link); say('Gekopieerd', '!'); share.classList.add('done'); setTimeout(() => { say('Deel', ' de link'); share.classList.remove('done'); }, 1800); } }
    catch { /* delen afgebroken */ }
  }, 'share');
  share.append(icon('share'), shareText);
  const choice = rules(() => room.state, (r) => room.setRules(r), room.host), status = h('p', { class: 'note', role: 'status' });
  const map = h('button', { type: 'button', class: 'mapkeuze', disabled: !room.host, hidden: MAPS.length < 2, onclick: () => { audio.play('click'); room.setRules({ map: MAPS[(MAPS.findIndex((m) => m.id === room.state.map) + 1) % MAPS.length].id }); } });
  const start = startButton(() => room.start());
  const turn = (step: number) => {
    const { seats } = room.state, mine = seats[room.you];
    // Alleen personages die niet van een medespeler zijn.
    const free = ROSTER.filter((r) => r.id === mine.character || !seats.some((o) => o.human && o.character === r.id)), to = free[(free.findIndex((r) => r.id === mine.character) + step + free.length) % free.length].id;
    if (to === mine.character) return;
    assignCharacter(0, to); room.change({ name: settings.nickname, character: to });
  };
  const slots = room.state.seats.map((_, i) => { const role = h('small', { class: 'rol' }), t = seat(i, role, turn), crown = h('em', { class: 'host', title: 'Host' }, icon('crown')); t.el.append(crown); return { ...t, role, crown }; });
  let humans: boolean[] | null = null, shown = '';
  const draw = () => {
    const { seats, playing } = room.state, before = humans; humans = seats.map((s) => s.human);
    const joined = before ? humans.findIndex((on, i) => on && !before[i]) : -1, count = (l: boolean[]) => l.filter(Boolean).length;
    if (before && count(humans) !== count(before)) audio.play(count(humans) > count(before) ? 'join' : 'leave');
    seats.forEach((s, i) => {
      const me = i === room.you, t = slots[i], host = s.human && i === 0, c = characterById(s.character);
      t.set(s.character, s.name);
      t.el.className = `slot ${s.human ? 'taken' : 'open'}${me ? ' me' : ''}`;
      t.role.replaceChildren(icon(s.human ? 'human' : 'bot'), me ? 'Jij' : host ? 'Host' : s.human ? 'Speler' : 'Bot'); t.role.title = s.human ? '' : 'Plek vrij';
      t.crown.hidden = !host;
      for (const [b, text] of [[t.before, 'Vorige'], [t.after, 'Volgende']] as const) { b.hidden = !me; b.setAttribute('aria-label', `Jij bent ${c.name}. ${text} personage kiezen`); }
    });
    stage.line(seats.map((s) => s.character), joined);
    if (shown !== room.state.map) { shown = room.state.map; const m = mapById(shown); map.replaceChildren(mapArt(m.preview), h('span', {}, m.name)); map.setAttribute('aria-label', `Kaart: ${m.name}${map.disabled ? '' : '. Volgende kaart'}`); }
    choice.show(); start.hidden = !room.host; status.hidden = room.host;
    if (!room.host) status.replaceChildren(dots(), playing ? 'De vorige race loopt nog bij de host.' : 'De host start de race.');
  };
  room.onChange = draw; draw(); stage.tags(slots.map((s) => s.el));
  return h('section', { class: 'screen lineup room' },
    plate('roomcode', [h('h2', {}, 'Kamer'), h('b', { role: 'img', 'aria-label': [...code].join(' ') }, ...[...code].map((c) => h('i', {}, c)))], [share]),
    ...slots.map((s) => s.el), h('div', { class: 'voet' }, backButton('Verlaten', () => go('menu')), map, choice.el, status, start));
}
/** Grote rode startknop: de enige die een race kan starten. */
const startButton = (start: () => void) => withIcon(h('button', { type: 'button', class: 'btn primary large start', 'data-start': true, 'data-focus': true, onclick: start }, 'Start!'), 'flag');

/** Alles wat je kunt instellen, op één groot bord. */
export function settingsScreen(go: Go) {
  const field = (label: string, mark: IconName, el: HTMLElement, tag: 'div' | 'label' = 'div') => h(tag, { class: 'field' }, h('span', {}, icon(mark), label), el);
  const slider = (label: string, mark: IconName, key: 'music' | 'effects' | 'look', min = 0, max = 1) => { const place = (v: number) => String((v - min) / (max - min));
    return field(label, mark, h('input', { type: 'range', min: min * 100, max: max * 100, step: key === 'look' ? 10 : 5, value: Math.round(settings[key] * 100), 'data-focus': key === 'music', style: `--v:${place(settings[key])}`,
      oninput: (e) => { const el = e.target as HTMLInputElement, v = +el.value / 100; el.style.setProperty('--v', place(v)); changeSettings({ [key]: v }); }, onchange: () => audio.play('letter', 2) }), 'label'); };
  const choice = <T,>(label: string, mark: IconName, options: [T, string][], current: () => T, set: (v: T) => void) => field(label, mark, segments(label, options, current, set).el);
  const calm = toggle('Camera springt', reducedMotion(), (still) => { changeSettings({ still }); document.documentElement.classList.toggle('still', still); }, { disabled: calmDevice.matches, title: calmDevice.matches ? 'Je apparaat vraagt hier zelf om.' : '', 'aria-label': 'Weinig beweging' });
  return h('section', { class: 'screen settings' }, panel('blauw', h('h2', {}, 'Settings'),
    slider('Muziek', 'note', 'music'), slider('Geluid', 'sound', 'effects'), slider('Kijksnelheid', 'look', 'look', 0.4, 2),
    choice<Quality>('Beeld', 'screen', [['laag', 'Laag'], ['midden', 'Midden'], ['hoog', 'Hoog']], () => settings.quality, (quality) => changeSettings({ quality })),
    choice<number>('Tempo', 'speed', [[1, 'Rustig'], [1.5, 'Vlot'], [2.2, 'Snel']], () => settings.speed, (speed) => changeSettings({ speed })),
    field('Weinig beweging', 'calm', calm.el)),
    h('div', { class: 'voet' }, backButton('Terug', () => go('menu'))));
}

/** Zet een personage op een plek; is het al in gebruik, dan wisselen de twee spelers. */
export function assignCharacter(slot: number, id: string) {
  const characters = [...settings.characters], other = characters.indexOf(id);
  if (other >= 0) characters[other] = characters[slot];
  characters[slot] = id;
  changeSettings({ characters });
}

/** Eén held in de schijnwerper, met zijn naam op een bord en een bordje met wie hij is. */
export function charactersScreen(go: Go, portraits: Portraits, stage: Stage) {
  let current = settings.characters[0];
  const info = h('div', { class: 'wie', 'aria-live': 'polite' });
  const chips = ROSTER.map((r) => h('button', { type: 'button', class: 'chip', style: `--c:${r.color}`, 'aria-label': r.name, onclick: () => { if (current === r.id) return; current = r.id; audio.play('letter', ROSTER.indexOf(r)); stage.pick(r.id); draw(); } }, h('img', { src: portraits[r.id], alt: '', draggable: 'false' })));
  const draw = () => {
    const c = characterById(current), mine = settings.characters[0] === current;
    info.style.cssText = `--c:${c.color}`;
    info.replaceChildren(sign('blauw', h('h2', {}, c.name)), h('p', { class: 'vak' }, c.title), h('p', { class: 'plaat bio' }, c.bio),
      withIcon(button(mine ? 'Jouw personage' : `Speel als ${c.name}`, () => { assignCharacter(0, current); audio.play('win'); draw(); }, 'primary', { disabled: mine }), mine ? 'check' : 'human'));
    chips.forEach((b, i) => { const on = ROSTER[i].id === current; b.setAttribute('aria-pressed', String(on)); b.toggleAttribute('data-focus', on); });
  };
  draw(); stage.pick(current);
  return h('section', { class: 'screen characters' }, info, h('div', { class: 'voet' }, backButton('Terug', () => go('menu')), h('div', { class: 'strip' }, ...chips)));
}

/** De vier helden naast elkaar op de steiger, elk met een naambord: wie doet er mee, en wie is een speler? */
export function crewScreen(go: Go, stage: Stage, start: () => void) {
  const slots = [0, 1, 2, 3].map((i) => {
    const who = h('button', { type: 'button', class: 'wissel', role: 'switch', 'aria-label': `Plek ${i + 1} is een speler`, onclick: () => { const humans = [...settings.humans]; humans[i] = !humans[i]; changeSettings({ humans }); audio.play('click'); stage.greet(i, humans[i]); draw(); } }, h('span', {}, `Speler ${i + 1}`), h('span', {}, 'Bot'));
    const t = seat(i, who, (step) => { assignCharacter(i, ROSTER[(ROSTER.findIndex((r) => r.id === settings.characters[i]) + step + ROSTER.length) % ROSTER.length].id); draw(); });
    return { ...t, who };
  });
  const draw = () => {
    settings.characters.forEach((id, i) => {
      const { name } = characterById(id), t = slots[i], human = settings.humans[i];
      t.set(id, name); t.el.classList.toggle('taken', human); t.who.setAttribute('aria-checked', String(human));
      t.before.setAttribute('aria-label', `Plek ${i + 1}: ${name}. Vorig personage`); t.after.setAttribute('aria-label', `Plek ${i + 1}: ${name}. Volgend personage`);
    });
    stage.line(settings.characters);
  };
  draw(); stage.tags(slots.map((s) => s.el));
  return h('section', { class: 'screen lineup crew' }, sign('blauw', h('h2', {}, 'Wie doet er mee?')), ...slots.map((s) => s.el),
    h('div', { class: 'voet' }, MAPS.length > 1 ? backButton('Kaart', () => go('setup')) : backButton('Terug', () => go('menu')), rules(() => settings, changeSettings).el, startButton(start)));
}
