import { ROSTER, characterById } from '../characters/roster';
import { changeSettings, reducedMotion, settings, type Quality } from '../core/settings';
import { audio } from '../core/audio';
import type { Board } from '../game/board';
import type { RaceRules } from '../net/link';
import { Room, ROOM_ERRORS } from '../net/room';
import { cleanCode } from '../net/wire';
import { backButton, button, h, icon, panel, pebbleButton, sign, svg, ticket, withIcon, type IconName } from './dom';
import { fit } from './hud';

export type Screen = 'title' | 'menu' | 'minigames' | 'characters' | 'online' | 'settings' | 'setup' | 'room';
export type Portraits = Record<string, string>;
type Go = (s: Screen) => void;

/** Wat de schermen met de helden op het perron kunnen doen. */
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

/** Kleurt een element als een personage. Op een lichte kleur hoort inkt in plaats van wit. */
function paint(color: string) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(color.slice(i, i + 2), 16)), light = r * 0.299 + g * 0.587 + b * 0.114 > 150, side = `color-mix(in srgb, ${color} 72%, #1d2b53)`;
  return `--tone:${color};--side:${side};--op:${light ? 'var(--inkt)' : '#fff'};--relief:${light ? '#0000' : side};`;
}
/** Drie stuiterende stippen: er wordt op iets gewacht. */
const dots = () => h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i'), h('i'), h('i'));
const RULES = [['minigames', 'Vakjes met minigames', 'Elke race op andere plekken'], ['tileEffects', 'Stroming en gladheid', 'Op de zijroutes']] as const;
/** Schakelaars voor de spelregels, bij het vertrek en in de wachtkamer. `show` zet ze op de stand van nu. */
function rules(now: RaceRules, set: (rules: Partial<RaceRules>) => void) {
  const boxes = RULES.map(([key]) => h('input', { type: 'checkbox', onchange: (e) => { audio.play('letter', 1); set({ [key]: (e.target as HTMLInputElement).checked }); } }));
  const show = (r: RaceRules) => RULES.forEach(([key], i) => { boxes[i].checked = r[key]; });
  show(now);
  return { show, el: h('div', { class: 'checks' }, ...RULES.map(([, label, where], i) => h('label', { class: 'check', title: where }, boxes[i], h('span', {}, label)))) };
}
/** Rond afdrukje, half weggesleten: geldig tot het feest afgelopen is. */
const stamp = () => svg('0 0 120 120', 'stempel', `<defs><path id="st-r" d="M60 60 m-41 0 a41 41 0 1 1 82 0 a41 41 0 1 1 -82 0"/></defs><g fill="none" stroke="currentColor"><circle cx="60" cy="60" r="56" stroke-width="4"/><circle cx="60" cy="60" r="31" stroke-width="3"/></g><text font-size="13.5" fill="currentColor"><textPath href="#st-r" textLength="252">GELDIG TOT HET FEEST AFGELOPEN IS •</textPath></text><g fill="currentColor"><circle cx="60" cy="63" r="16"/><path d="M60 48 C52 40 44 42 40 48 C47 47 53 49 60 52 C67 49 73 47 80 48 C76 42 68 40 60 48Z"/></g><g fill="var(--papier)"><circle cx="55" cy="60" r="2.6"/><circle cx="65" cy="60" r="2.6"/><circle cx="60" cy="68" r="3"/></g>`);

/** Alleen het logo, de helden en één zin. Elke toets, klik of tik gaat door. */
export function titleScreen(begin: () => void) {
  return h('section', { class: 'screen begin', 'aria-label': 'Titelscherm' }, h('h1', { class: 'sr' }, 'boykesPlayWorld'), h('button', { type: 'button', 'data-focus': true, onclick: begin }, h('span', {}, 'Druk om te beginnen')));
}

/** Welk bord je het laatst koos; daar begin je weer als je terugkomt. */
let last: Screen = 'setup';
export function menuScreen(go: Go) {
  const board = (kind: Parameters<typeof pebbleButton>[0], label: string, to: Screen) => { const b = pebbleButton(kind, label, () => { last = to; go(to); }); if (last === to) b.setAttribute('data-focus', ''); return b; };
  return h('section', { class: 'screen menu', 'aria-label': 'Hoofdmenu' },
    h('h1', { class: 'sr' }, 'boykesPlayWorld'),
    h('nav', { class: 'pebbles' }, board('play', 'Play', 'setup'), board('games', 'Minigames', 'minigames'), board('online', 'Online', 'online'), board('characters', 'Characters', 'characters'), board('settings', 'Settings', 'settings')));
}

const errorText = (e: unknown) => (typeof e === 'string' && e in ROOM_ERRORS ? ROOM_ERRORS[e as keyof typeof ROOM_ERRORS] : ROOM_ERRORS['geen-verbinding']);

/** Aan het loket: een nieuwe kamer of meedoen met een code. `invite` is een code uit een gedeelde link; die verbindt meteen. */
export function onlineScreen(go: Go, board: Board, enter: (r: Room) => void, invite: string) {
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
    h('div', { class: 'loket' }, sign('blauw', h('h2', {}, 'Samen online')),
      h('label', { class: 'koffer' }, h('span', {}, 'Jouw naam'), name),
      h('div', { class: 'ways' },
        ticket('rood make', [h('header', {}, h('strong', {}, 'Nieuwe kamer')), h('p', {}, 'Je krijgt een code om te delen. Lege plekken worden bots.'), stamp()], [withIcon(button('Maak een kamer', () => void attempt('Kamer openen…', () => Room.create(board)), 'primary', { 'data-focus': true }), 'plus')]),
        ticket('groen join', [h('header', {}, h('strong', {}, 'Meedoen')), h('div', { class: 'codebox' }, code, h('div', { class: 'tiles', 'aria-hidden': 'true' }, ...tiles))], [withIcon(button('Ga naar binnen', join, 'primary'), 'enter')])),
      note),
    h('div', { class: 'voet' }, backButton('Terug', () => { gone = true; go('menu'); })));
  root.addEventListener('melding', (e) => bad((e as CustomEvent<string>).detail));
  if (invite) queueMicrotask(join);
  return root;
}

/** Kaartje onder de voeten van een held, met twee pijlen om van held te wisselen. */
function seat(i: number, foot: HTMLElement, turn: (step: number) => void) {
  const name = h('strong', {}), arrow = (step: number, cls: string) => h('button', { type: 'button', class: `stap ${cls}`, onpointerenter: () => audio.play('hover'), onclick: () => turn(step) }, icon(step < 0 ? 'left' : 'right'));
  const before = arrow(-1, 'eerder'), after = arrow(1, 'later');
  const el = h('div', { class: 'slot' }, ticket('', [h('header', {}, name), h('small', { class: 'druk', 'aria-hidden': 'true' }, h('b', {}, String(i + 1)), h('span', {}, 'enkele reis', h('br'), 'Kokosfeest'))], [foot]), before, after);
  return { el, before, after,
    set(id: string, text: string) {
      const c = characterById(id);
      if (name.textContent && name.textContent !== text && !reducedMotion()) name.animate([{ transform: 'translateY(60%) scaleY(.2)', opacity: 0 }, { transform: 'translateY(-8%) scaleY(1.12)', opacity: 1, offset: 0.6 }, { transform: 'none' }], { duration: 260, easing: 'ease-out' });
      name.textContent = text; el.style.cssText = `${el.style.transform ? `transform:${el.style.transform};` : ''}${paint(c.color)}--i:${i};${fit(text)}`;
    } };
}
/** Knipt het kaartje op plek `i`: een tik, een gaatje, en het snippertje vliegt weg. */
export function punch(root: HTMLElement, i: number) {
  const slot = root.querySelectorAll<HTMLElement>('.slot')[i];
  if (!slot) return;
  slot.classList.add('geknipt');
  if (reducedMotion()) return;
  slot.querySelector('.kaart')!.animate([{ transform: 'none' }, { transform: 'translateY(6px) rotate(3deg) scale(.94)', offset: 0.25 }, { transform: 'translateY(-5px) rotate(-2deg) scale(1.05)', offset: 0.6 }, { transform: 'none' }], { duration: 280, easing: 'ease-out' });
  const bit = h('i', { class: 'snipper' }), side = i % 2 ? 1 : -1; slot.append(bit);
  bit.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${side * 34}px, -64px) rotate(${side * 220}deg)`, opacity: 1, offset: 0.45, easing: 'ease-in' }, { transform: `translate(${side * 58}px, 60px) rotate(${side * 520}deg)`, opacity: 0 }], { duration: 720, easing: 'ease-out' }).onfinish = () => bit.remove();
}

/** Wachtkamer: de code op één groot kaartje, iedereen op het perron, en de host laat vertrekken. */
export function roomScreen(go: Go, stage: Stage, room: Room) {
  const { code } = room.state, link = `${location.origin}${location.pathname}?kamer=${code}`;
  // Op een smal kaartje past alleen het eerste woord
  const shareText = h('span', {}), say = (short: string, rest: string) => shareText.replaceChildren(short, h('em', {}, rest));
  say('Deel', ' de link');
  const share = button('', async () => {
    try { if (navigator.share && matchMedia('(pointer: coarse)').matches) await navigator.share({ title: 'boykesPlayWorld', text: `Speel mee! Kamer ${code}`, url: link }); else { await navigator.clipboard.writeText(link); say('Gekopieerd', '!'); share.classList.add('done'); setTimeout(() => { say('Deel', ' de link'); share.classList.remove('done'); }, 1800); } }
    catch { /* delen afgebroken */ }
  }, 'primary share');
  share.append(icon('share'), shareText);
  const choice = rules(room.state, (r) => room.setRules(r)), status = h('p', { class: 'note', role: 'status' });
  const start = withStart('Vertrek!', () => room.start());
  const turn = (step: number) => {
    const { seats } = room.state, mine = seats[room.you];
    // Alleen personages die niet van een medespeler zijn.
    const free = ROSTER.filter((r) => r.id === mine.character || !seats.some((o) => o.human && o.character === r.id)), to = free[(free.findIndex((r) => r.id === mine.character) + step + free.length) % free.length].id;
    if (to === mine.character) return;
    assignCharacter(0, to); room.change({ name: settings.nickname, character: to });
  };
  const slots = room.state.seats.map((_, i) => { const role = h('small', { class: 'rol' }), t = seat(i, role, turn), crown = h('em', { class: 'host', title: 'Host' }, icon('crown')); t.after.classList.add('face'); t.el.append(crown); return { ...t, role, crown }; });
  let humans: boolean[] | null = null;
  const draw = () => {
    const { seats, playing } = room.state, before = humans; humans = seats.map((s) => s.human);
    const joined = before ? humans.findIndex((on, i) => on && !before[i]) : -1, count = (l: boolean[]) => l.filter(Boolean).length;
    if (before && count(humans) !== count(before)) audio.play(count(humans) > count(before) ? 'join' : 'leave');
    seats.forEach((s, i) => {
      const me = i === room.you, t = slots[i], host = s.human && i === 0, c = characterById(s.character);
      t.set(s.character, s.name);
      t.el.className = `slot ${s.human ? 'taken' : 'open'}${me ? ' me' : ''}${t.el.classList.contains('geknipt') ? ' geknipt' : ''}`;
      t.role.replaceChildren(icon(s.human ? 'human' : 'bot'), me ? 'Jij' : host ? 'Host' : s.human ? 'Speler' : 'Bot'); t.role.title = s.human ? '' : 'Plek vrij';
      t.crown.hidden = !host;
      for (const [b, text] of [[t.before, 'Vorige'], [t.after, 'Volgende']] as const) { b.hidden = !me; b.setAttribute('aria-label', `Jij bent ${c.name}. ${text} personage kiezen`); }
    });
    stage.line(seats.map((s) => s.character), joined);
    choice.show(room.state); choice.el.hidden = start.hidden = !room.host; status.hidden = room.host;
    if (!room.host) status.replaceChildren(dots(), playing ? 'De vorige race loopt nog bij de host.' : 'De host start de race.');
  };
  room.onChange = draw; draw(); stage.tags(slots.map((s) => s.el));
  return h('section', { class: 'screen lineup room' },
    h('div', { class: 'kaart dwars blauw roomcode' }, h('div', { class: 'romp' }, h('header', {}, h('h2', {}, 'Kamer')), h('b', { role: 'img', 'aria-label': [...code].join(' ') }, ...[...code].map((c) => h('i', {}, c)))), h('div', { class: 'strook' }, share)),
    ...slots.map((s) => s.el), h('div', { class: 'voet' }, backButton('Kamer verlaten', () => go('menu')), choice.el, status, start));
}
/** Grote rode vertrekknop: de enige die een race kan starten. */
const withStart = (label: string, start: () => void) => withIcon(h('button', { type: 'button', class: 'btn primary large vertrek', 'data-start': true, 'data-focus': true, onclick: start }, label), 'whistle');

/** Bedieningspaneel van het station. */
export function settingsScreen(go: Go) {
  const slider = (label: string, key: 'music' | 'effects') => h('label', { class: 'field' }, h('span', {}, icon(key === 'music' ? 'note' : 'sound'), label),
    h('input', { type: 'range', min: 0, max: 100, step: 5, value: settings[key] * 100, 'data-focus': key === 'music', style: `--v:${settings[key]}`,
      oninput: (e) => { const el = e.target as HTMLInputElement, v = +el.value / 100; el.style.setProperty('--v', String(v)); changeSettings({ [key]: v }); }, onchange: () => audio.play('letter', 2) }));
  const choice = <T,>(label: string, mark: IconName, options: [T, string][], current: () => T, set: (v: T) => void) => {
    const buttons = options.map(([v, text]) => button(text, () => { set(v); draw(); })), draw = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === current())));
    draw();
    return h('div', { class: 'field' }, h('span', {}, icon(mark), label), h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...buttons));
  };
  return h('section', { class: 'screen settings' }, panel('paars', h('h2', {}, 'Settings'),
    slider('Muziek', 'music'), slider('Effecten', 'effects'),
    choice<Quality>('Beeld', 'screen', [['laag', 'Laag'], ['midden', 'Midden'], ['hoog', 'Hoog']], () => settings.quality, (quality) => changeSettings({ quality })),
    choice<number>('Speltempo', 'speed', [[1, 'Rustig'], [1.5, 'Vlot'], [2.2, 'Turbo']], () => settings.speed, (speed) => changeSettings({ speed }))),
    h('div', { class: 'voet' }, backButton('Terug', () => go('menu'))));
}

/** Zet een personage op een plek; is het al in gebruik, dan wisselen de twee spelers. */
export function assignCharacter(slot: number, id: string) {
  const characters = [...settings.characters], other = characters.indexOf(id);
  if (other >= 0) characters[other] = characters[slot];
  characters[slot] = id;
  changeSettings({ characters });
}

/** Eén held in de schijnwerper, met zijn naam op een bord en een bagagelabel vol weetjes. */
export function charactersScreen(go: Go, portraits: Portraits, stage: Stage) {
  let current = settings.characters[0];
  const info = h('div', { class: 'wie', 'aria-live': 'polite' });
  const chips = ROSTER.map((r) => h('button', { type: 'button', class: 'chip', style: `--tone:${r.color}`, 'aria-label': r.name, onclick: () => { if (current === r.id) return; current = r.id; audio.play('letter', ROSTER.indexOf(r)); stage.pick(r.id); draw(); } }, h('img', { src: portraits[r.id], alt: '', draggable: 'false' })));
  const draw = () => {
    const c = characterById(current), mine = settings.characters[0] === current;
    info.style.cssText = paint(c.color);
    info.replaceChildren(sign('', h('h2', {}, c.name)), h('p', { class: 'vak' }, c.title), h('div', { class: 'koffer' }, h('p', {}, c.bio)),
      withIcon(button(mine ? 'Jouw personage' : `Speel als ${c.name}`, () => { assignCharacter(0, current); audio.play('win'); draw(); }, 'primary', { disabled: mine }), mine ? 'check' : 'human'));
    chips.forEach((b, i) => { const on = ROSTER[i].id === current; b.setAttribute('aria-pressed', String(on)); b.toggleAttribute('data-focus', on); });
  };
  draw(); stage.pick(current);
  return h('section', { class: 'screen characters' }, info, h('div', { class: 'voet' }, backButton('Terug', () => go('menu')), h('div', { class: 'strip' }, ...chips)));
}

/** De vier helden naast elkaar op het perron, elk met een kaartje: wie gaat er mee, en wie speelt? */
export function setupScreen(go: Go, stage: Stage, start: () => void) {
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
  return h('section', { class: 'screen lineup setup' }, sign('inkt', h('h2', {}, 'Wie gaat er mee?')), ...slots.map((s) => s.el),
    h('div', { class: 'voet' }, backButton('Terug', () => go('menu')), rules(settings, changeSettings).el, withStart('Vertrek!', start)));
}
