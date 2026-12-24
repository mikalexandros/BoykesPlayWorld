import { reducedMotion } from '../core/settings';
import { isBig, type MinigameSetup, type Outcome } from '../game/minigame-rules';
import { button, h, svg } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { CATALOG, MODE_NAME, TEAMS, type Meta } from './catalog';
import { Draw } from './draw';
import type { Pads } from './flow';
import type { Hint } from './keys';
import { bump, emblem, fitCard, paint, pause } from './parts';
import { Results, type ResultOptions } from './results';
import type { Goal, LiveSeat } from './sim';
import { Synth } from './synth';
import type { Cast } from './types';

/** Gebaren voor op een aanraakscherm. */
const HAND = 'M20 38 C15 33 10 28 8 25 C6 22 10 19 13 22 L16 25 V9 C16 5 22 5 22 9 V19 C22 16 27 16 27 19 V21 C27 18 32 18 32 21 V23 C32 20 37 21 37 24 V32 C37 40 31 44 26 44 C23 44 21 41 20 38Z';
const ICON: Record<NonNullable<Hint['icon']>, string> = {
  tap: '<path d="M19 2 V-2 M9 6 L6 3 M29 6 L32 3" stroke-linecap="round" fill="none"/>', drag: '<path d="M2 12 H-6 M-2 8 L-6 12 L-2 16 M36 12 H44 M40 8 L44 12 L40 16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>', stick: '<circle cx="19" cy="9" r="13" fill="none"/>',
};
const gesture = (k: NonNullable<Hint['icon']>) => svg('-8 -6 54 54', 'mg-gesture', `<g stroke="currentColor" stroke-width="3">${ICON[k]}<path d="${HAND}" fill="#fff" stroke="#2a2440" stroke-linejoin="round"/></g>`);

/** Alle gedeelde schermdelen van een minigame. De stijl per game komt uit CSS-variabelen op `[data-game]`. */
export class MiniUi {
  readonly root: HTMLElement;
  /** Laag voor extra HUD van de game zelf. */
  readonly layer = h('div', { class: 'mg-layer' });
  private clockEl = h('div', { class: 'mg-clock', 'aria-hidden': 'true' });
  private labelEl = h('div', { class: 'mg-label' });
  private goalEl = h('div', { class: 'mg-goal' }); private goalFill = h('i', {}); private goalMark = h('b', {}); private goalText = h('span', {});
  private sayEl = h('div', { class: 'mg-say', role: 'status' }); private sayTimer = 0;
  private countEl = h('div', { class: 'mg-count', 'aria-hidden': 'true' });
  private iris: HTMLElement; private hud: HTMLElement; private box = h('div', { class: 'mg-box' });
  /** `goal` zijn de echte punten; `at` is het getal in beeld, dat er vlot naartoe telt. */
  private chips: { el: HTMLElement; points: HTMLElement; note: HTMLElement; rank: HTMLElement; shown: string; goal: number; at: number }[] = [];
  private totals: { el: HTMLElement; points: HTMLElement; at: number }[] = []; private lastClock: string | null = null; private standing = '';
  private meta: Meta; private lastGoal: Goal | null = null;
  /** Leeft zolang er een venster open is: toetsen, formaat en lettertypes. */
  private opened: AbortController | null = null; private controls: Pads | null = null;
  private fx = new Synth(); private still = reducedMotion();
  readonly tools = h('div', { class: 'mg-tools' });

  constructor(private setup: MinigameSetup, private cast: Cast[], private portraits: Portraits, private online = false) {
    this.meta = CATALOG[setup.game];
    const humans = cast.filter((c) => c.human).length;
    const chip = (c: Cast) => {
      const points = h('b', {}, '0'), note = h('small', {}), rank = h('i', { class: 'mg-rank', hidden: true });
      const el = h('div', { class: `mg-chip${c.human ? ' human' : ''}`, style: `--c:${c.color};--t:${c.teamColor}` }, h('img', { src: portraits[c.def.id], alt: '' }), h('div', {}, h('span', {}, c.name), note), points, rank, c.human && humans === 1 ? h('em', { class: 'mg-you' }, 'jij') : null);
      this.chips[c.seat] = { el, points, note, rank, shown: '', goal: 0, at: 0 };
      return el;
    };
    const teams = TEAMS[setup.mode], groups = teams
      ? teams.map((t, i) => {
        const points = h('b', {}, '0'), own = cast.filter((c) => c.team === i), el = h('div', { class: 'mg-team', style: `--t:${t.color};--k:${own.length}` }, h('header', {}, h('span', {}, t.name), points), ...own.map(chip));
        this.totals.push({ el, points, at: 0 }); return el;
      })
      : [h('div', { class: 'mg-team', style: `--k:${cast.length}` }, ...cast.map(chip))];
    this.goalEl.append(this.goalText, h('div', { class: 'mg-bar' }, this.goalFill, this.goalMark)); this.goalEl.hidden = true;
    this.hud = h('div', { class: 'mg-hud' }, h('div', { class: 'mg-seats' }, ...groups), h('div', { class: 'mg-mid' }, this.clockEl, this.labelEl, this.goalEl), this.tools);
    this.iris = h('div', { class: 'mg-iris', 'aria-hidden': 'true' }, emblem(this.meta));
    const [red, green, blue] = [1, 3, 5].map((i) => parseInt(this.meta.colors[1].slice(i, i + 2), 16));
    this.root = h('section', { class: `screen mg${isBig(setup.game) ? '' : ' strand'}`, 'data-game': setup.game, 'data-mode': setup.mode, 'aria-label': `Minigame ${this.meta.title}`, style: `${paint(this.meta)};--g1-ink:${red * 0.3 + green * 0.59 + blue * 0.11 > 165 ? '#1d1730' : '#fff'}` }, this.layer, this.hud, this.sayEl, this.countEl, this.box, this.iris);
  }

  /** Klapt een venster open. Enter en spatie werken ook als de knop de aandacht kwijt is; `press` vangt ze zolang de knop nog niet mag. */
  private open(el: HTMLElement, press?: () => void) {
    this.closeBox();
    const { signal } = this.opened = new AbortController(), ends = this.opened, main = () => el.querySelector<HTMLElement>('.btn.primary'), go = () => (press ? press() : main()?.click());
    const live = (fn: () => void) => () => { if (this.root.isConnected) fn(); else ends.abort(); }, refit = live(() => fitCard(el));
    this.box.replaceChildren(el); this.hud.toggleAttribute('inert', true);
    refit(); addEventListener('resize', refit, { signal }); document.fonts.addEventListener('loadingdone', refit, { signal });
    // Een controller meldt zich pas bij de eerste druk; de uitleg past zich daar meteen op aan.
    const relearn = live(() => { if (this.controls) el.querySelector('.mg-hints')?.replaceWith(this.hints(this.controls)); refit(); });
    for (const k of ['gamepadconnected', 'gamepaddisconnected']) addEventListener(k, relearn, { signal });
    // Vóór de speltoetsen langs: Enter en spatie bedienen hier het venster en mogen daarna niet alsnog als sprong of druk in het spel belanden.
    addEventListener('keydown', (e) => {
      if (!this.root.isConnected || !['Enter', 'NumpadEnter', 'Space'].includes(e.code)) return;
      e.stopPropagation(); if (e.repeat) e.preventDefault(); else if (!(e.target as HTMLElement).closest('button')) { e.preventDefault(); go(); }
    }, { signal, capture: true });
    let held = true;
    const poll = live(() => { if (signal.aborted) return; const on = (navigator.getGamepads?.() ?? []).some((g) => g?.buttons[0]?.pressed); if (on && !held) go(); held = on; requestAnimationFrame(poll); });
    poll();
    if (!press) main()?.focus({ preventScroll: true });
  }
  closeBox() { this.opened?.abort(); this.opened = null; this.box.replaceChildren(); this.hud.toggleAttribute('inert', false); }

  /** Loting op het bord, van de vallende automaat tot en met wie tegen wie. */
  async reveal(still: boolean, quake: (strength: number) => void) {
    const { meta, setup, cast } = this, draw = new Draw(meta, setup.mode, cast.find((c) => c.player === setup.host), this.portraits, this.versus(), this.sides());
    this.root.classList.add('drawing'); this.open(draw.el);
    await draw.run(still, this.fx, quake);
  }

  /** Kleuren van de strook achter wie tegen wie: een vak per speler of per team, met een witte naad ertussen. */
  private sides() {
    const { cast, setup } = this, own = TEAMS[setup.mode]?.map((t) => t.color) ?? (setup.mode === 'coop' ? ['#2fb457'] : cast.map((c) => c.color)), n = own.length;
    return `--band:linear-gradient(102deg,${own.map((c, i) => `${i ? `#fff 0 calc(${i / n * 100}% + .22em),` : ''}${c} 0 calc(${(i + 1) / n * 100}% - ${i < n - 1 ? '.22em' : '0px'})`).join(',')})`;
  }

  /** Dekt het beeld af met een cirkel in de kleur van de game, of haalt die weer weg. */
  async cover(on: boolean) { this.iris.classList.toggle('on', on); await pause(on ? 450 : 40); }

  private face(c: Cast, ...more: HTMLElement[]) { return h('figure', { class: c.human ? 'human' : '', style: `--c:${c.color};--t:${c.teamColor}` }, h('img', { src: this.portraits[c.def.id], alt: '' }), h('figcaption', {}, c.name), ...more); }
  private versus() {
    const { cast, setup } = this, teams = TEAMS[setup.mode], side = (list: Cast[], name?: string, color = '') => h('div', { class: 'mg-side', style: color && `--t:${color}` }, name ? h('strong', {}, name) : null, h('div', {}, ...list.map((c) => this.face(c)))), against = () => h('em', {}, 'tegen');
    if (teams) return h('div', { class: 'mg-versus' }, ...teams.flatMap((t, i) => [i ? against() : null, side(cast.filter((c) => c.team === i), t.name, t.color)]).filter((e): e is HTMLElement => !!e));
    if (setup.mode === 'duel') return h('div', { class: 'mg-versus' }, side([cast[0]]), against(), side([cast[1]]));
    return h('div', { class: 'mg-versus' }, side(cast));
  }

  /**
   * Bedieningsuitleg met toetsdoppen of gebaren. Bij meer mensen is het een tabel: per actie een rij, per speler een kolom.
   * Heeft iedereen dezelfde bediening, dan staat die er één keer. Doet de uitdager iets anders met zijn stick, dan staat het bij elke speler zelf.
   */
  private hints(controls: Pads) {
    const list = controls.hints(), text = list.map((x) => JSON.stringify(x.lines)), same = list.length > 1 && text.every((t) => t === text[0]), many = list.length > 1 && !same, own = many && list.some((x) => x.lines.some((l, i) => l.does !== list[0].lines[i].does));
    const caps = (l: Hint) => h('span', { class: 'mg-caps', 'aria-hidden': 'true' }, ...(l.caps ?? []).flatMap((set, i) => [i ? h('small', {}, 'of') : null, h('span', { class: set.length === 4 ? 'cross' : '' }, ...set.map((k) => h('kbd', {}, k)))]), l.icon ? gesture(l.icon) : null);
    const keys = ({ cast, lines }: { cast: Cast; lines: Hint[] }) => h('div', { class: 'mg-keys', style: `--c:${cast.color}` }, list.length > 1 ? h('span', {}, same ? lines[0]?.icon === 'stick' ? 'Ieder een eigen stick' : 'Ieder eigen knoppen' : cast.name) : null, ...lines.map((l) => h('p', {}, h('span', { class: 'sr' }, `${l.key}: `), caps(l), h('span', { class: many && !own ? 'sr' : '' }, l.does))));
    return h('div', { class: `mg-hints${many ? ' many' : ''}${own ? ' own' : ''}`, style: `--k:${list.length};--rows:${(list[0]?.lines.length ?? 0) + 1}` }, many && !own ? h('div', { class: 'mg-keys mg-does', 'aria-hidden': 'true' }, ...list[0].lines.map((l) => h('p', {}, l.does))) : null, ...(same ? list.slice(0, 1) : list).map(keys), list.length ? null : h('p', { class: 'mg-watch' }, this.online ? 'Jij kijkt deze keer: moedig ze aan!' : 'Alleen bots: kijk en moedig aan.'));
  }

  /** Uitlegkaart: in één oogopslag het doel, wie tegen wie en de knoppen; de spelregels zitten achter een knop. `auto` start vanzelf, `back` geeft een weg terug bij los spelen. */
  intro(controls: Pads, auto: boolean, back?: () => void): Promise<void> {
    const { meta, setup } = this;
    this.root.classList.remove('drawing'); this.controls = controls;
    return new Promise((done) => {
      // Online moet de rest ook nog op Start drukken; het venster blijft dan staan.
      const go = () => { clearTimeout(timer); if (this.online) { start.textContent = 'Wachten op de rest…'; start.disabled = true; } else this.closeBox(); done(); }, start = button(auto ? 'Bots spelen' : 'Start', go, 'primary mg-start'), timer = auto ? window.setTimeout(go, 3600) : 0;
      const more = button('Uitleg', () => { const on = card.classList.toggle('rules'); more.textContent = on ? 'Klaar' : 'Uitleg'; more.setAttribute('aria-expanded', String(on)); }, 'mg-more', { 'aria-expanded': 'false' });
      const card: HTMLElement = h('article', { class: `mg-card${auto ? ' auto' : ''}` },
        h('div', { class: 'mg-title' }, emblem(meta), h('div', {}, h('h2', { class: 'mg-fit' }, meta.title), h('p', {}, meta.tagline))),
        h('p', { class: 'mg-aim' }, meta.goal),
        h('div', { class: 'mg-modeline' }, h('strong', {}, MODE_NAME[setup.mode]), h('p', {}, meta.modes[setup.mode] ?? '')),
        this.versus(),
        this.hints(controls),
        h('ul', { class: 'mg-how' }, ...meta.how.map((t) => h('li', {}, t))),
        h('div', { class: 'mg-row' }, start, more, back ? button('Terug', back, '', { 'data-back': true }) : null));
      this.open(card);
    });
  }

  count(text: string) { this.countEl.textContent = text; this.countEl.classList.toggle('go', text.length > 1); this.countEl.classList.remove('on'); void this.countEl.offsetWidth; this.countEl.classList.toggle('on', !!text); }
  say(text: string, color = '', ms = 1500) {
    this.sayEl.textContent = text; this.sayEl.style.setProperty('--c', color || 'var(--mg-a)');
    this.sayEl.classList.remove('on'); void this.sayEl.offsetWidth; this.sayEl.classList.add('on');
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => this.sayEl.classList.remove('on'), ms);
  }

  private bump(el: HTMLElement, by?: number) { if (!this.still) bump(el, by); }

  /** Werkt punten, klok en doel bij; raakt de pagina alleen aan als er iets verandert. */
  update(live: LiveSeat[], teams: number[], clock: number | null, label: string, goal: Goal | null) {
    const quick = this.still || !this.root.classList.contains('playing'), toward = (at: number, to: number) => (quick || at === to ? to : at + Math.sign(to - at) * Math.ceil(Math.abs(to - at) * 0.16));
    live.forEach((s, i) => {
      const c = this.chips[i], points = Math.round(s.points), key = `${s.out}|${s.note ?? ''}`;
      if (points - c.goal >= 20) this.bump(c.el);
      c.goal = points;
      const at = toward(c.at, points); if (at !== c.at) { c.at = at; c.points.textContent = String(at); }
      if (c.shown === key) return;
      c.shown = key; c.note.textContent = s.note ?? ''; c.el.classList.toggle('out', s.out);
    });
    this.totals.forEach((t, i) => { const at = toward(t.at, Math.round(teams[i] ?? 0)); if (at !== t.at) { t.at = at; t.points.textContent = String(at); } });
    this.rank(live, teams);
    const shown = clock === null ? '' : String(Math.max(0, Math.ceil(clock)));
    if (shown !== this.lastClock) { this.lastClock = shown; this.clockEl.textContent = shown; this.clockEl.classList.toggle('low', clock !== null && clock <= 5); this.clockEl.hidden = clock === null; }
    if (this.labelEl.textContent !== label) { this.labelEl.textContent = label; if (label) this.bump(this.labelEl, 1.16); }
    this.goalEl.hidden = !goal; this.lastGoal = goal;
    if (goal) {
      const max = Math.max(goal.target * 1.15, goal.value, 1), met = goal.value >= goal.target;
      this.goalFill.style.width = `${goal.value / max * 100}%`; this.goalMark.style.left = `${goal.target / max * 100}%`;
      const text = `${goal.label}: ${Math.round(goal.value)} van ${Math.round(goal.target)}`; if (this.goalText.textContent !== text) this.goalText.textContent = text;
      if (met !== this.goalEl.classList.contains('met')) { this.goalEl.classList.toggle('met', met); if (met) this.bump(this.goalEl, 1.14); }
    }
  }

  /** Tussenstand: een plek per speler, of een kroon voor het team dat voorstaat. Bij gelijke stand staat er niets. */
  private rank(live: LiveSeat[], teams: number[]) {
    const { mode } = this.setup, solo = mode === 'ffa' || mode === 'duel', v = (solo ? live.map((s) => s.points) : mode === 'coop' ? [] : teams).map(Math.round), even = v.every((x) => x === v[0]), place = v.map((x) => (even ? 0 : 1 + v.filter((y) => y > x).length)), key = place.join();
    if (key === this.standing) return;
    this.standing = key;
    if (solo) place.forEach((p, i) => { const { rank, el } = this.chips[i]; rank.hidden = !p; rank.textContent = String(p); rank.dataset.rank = String(p); el.classList.toggle('lead', p === 1); });
    else this.totals.forEach((t, i) => t.el.classList.toggle('lead', place[i] === 1));
  }

  playing(on: boolean) { this.root.classList.toggle('playing', on); }

  /** Uitslag met winst; klaar als de speler verder wil. */
  results(o: Outcome, opt: ResultOptions) {
    const { setup, cast, meta, portraits, fx, still, lastGoal: goal, box } = this;
    this.root.classList.add('ended');
    return new Results({ setup, cast, meta, portraits, fx, still, goal, box, open: (el, press) => { this.open(el, press); return this.opened!.signal; } }, o, opt).show();
  }

  /** Pauzevenster, met de bediening erbij voor wie die vergeten is. */
  paused(resume: () => void, leave: () => void, practice: boolean) {
    this.open(h('article', { class: 'mg-results mg-pause' }, h('h2', {}, this.online ? 'Menu' : 'Pauze'), h('p', {}, this.online ? 'De anderen spelen door!' : this.meta.goal), this.controls && this.cast.some((c) => c.human) ? this.hints(this.controls) : null, h('div', { class: 'mg-row' }, button('Doorspelen', () => { this.closeBox(); resume(); }, 'primary', { 'data-back': true }), button(practice ? 'Stoppen' : 'Race verlaten', leave))));
  }
}
