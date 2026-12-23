import { reducedMotion } from '../core/settings';
import type { GameId, MinigameSetup, Outcome, Placing } from '../game/minigame-rules';
import { button, h, svg } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { CATALOG, MODE_NAME, reason, TEAMS } from './catalog';
import type { Controls } from './input';
import type { Hint } from './keys';
import type { Goal, LiveSeat } from './sim';
import { Synth } from './synth';
import type { Cast, GameMeta } from './types';

export const emblem = (m: GameMeta, cls = 'mg-emblem') => svg('0 0 100 100', cls, m.emblem);
const plural = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'stap' : 'stappen'}`;
export const stepText = (n: number) => (n === 0 ? 'blijft staan' : `${plural(n)} ${n > 0 ? 'vooruit' : 'terug'}`);
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

const SHELL = '<path d="M24 40 C8 40 2 28 4 18 C6 8 15 3 24 3 C33 3 42 8 44 18 C46 28 40 40 24 40Z" fill="#ffd9ec" stroke="#7c2a5a" stroke-width="3"/><path d="M24 38 V5 M24 38 L12 8 M24 38 L36 8 M24 38 L5 19 M24 38 L43 19" stroke="#e07fb0" stroke-width="2.500" stroke-linecap="round"/><circle cx="24" cy="36" r="5" fill="#fff" stroke="#7c2a5a" stroke-width="2.500"/>';
const CROWN = 'M6 34 L3 10 L16 20 L25 3 L34 20 L47 10 L44 34Z';
const crown = () => svg('0 0 50 40', 'mg-crown', `<path d="${CROWN}" fill="#ffd23e" stroke="#7a4a00" stroke-width="3" stroke-linejoin="round"/><circle cx="25" cy="25" r="4" fill="#ff5a6e"/>`);
/** Gebaren voor op een aanraakscherm. */
const HAND = 'M20 38 C15 33 10 28 8 25 C6 22 10 19 13 22 L16 25 V9 C16 5 22 5 22 9 V19 C22 16 27 16 27 19 V21 C27 18 32 18 32 21 V23 C32 20 37 21 37 24 V32 C37 40 31 44 26 44 C23 44 21 41 20 38Z';
const ICON: Record<NonNullable<Hint['icon']>, string> = {
  tap: '<path d="M19 2 V-2 M9 6 L6 3 M29 6 L32 3" stroke-linecap="round" fill="none"/>', drag: '<path d="M2 12 H-6 M-2 8 L-6 12 L-2 16 M36 12 H44 M40 8 L44 12 L40 16" stroke-linecap="round" stroke-linejoin="round" fill="none"/>', stick: '<circle cx="19" cy="9" r="13" fill="none"/>',
};
const gesture = (k: NonNullable<Hint['icon']>) => svg('-8 -6 54 54', 'mg-gesture', `<g stroke="currentColor" stroke-width="3">${ICON[k]}<path d="${HAND}" fill="#fff" stroke="#2a2440" stroke-linejoin="round"/></g>`);
const PAWN = '<path d="M10 1 a5.500 5.500 0 0 1 3.600 9.700 C16 16 17 20 18.500 25 H1.500 C3 20 4 16 6.400 10.700 A5.500 5.500 0 0 1 10 1Z" fill="var(--c)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>';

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
  private meta: GameMeta; private lastGoal: Goal | null = null;
  /** Leeft zolang er een venster open is: toetsen, formaat en lettertypes. */
  private opened: AbortController | null = null; private controls: Controls | null = null;
  private fx = new Synth(); private still = reducedMotion();
  /** Niemand op dit apparaat speelt mee. */
  private get watching() { return !this.cast.some((c) => c.human); }
  readonly tools = h('div', { class: 'mg-tools' });

  constructor(private setup: MinigameSetup<GameId>, private cast: Cast[], private portraits: Portraits, private online = false) {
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
    const [deep, full, light] = this.meta.colors, [red, green, blue] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16));
    this.root = h('section', { class: 'screen mg', 'data-game': setup.game, 'data-mode': setup.mode, 'aria-label': `Minigame ${this.meta.title}`, style: `--g0:${deep};--g1:${full};--g2:${light};--g1-ink:${red * 0.3 + green * 0.59 + blue * 0.11 > 165 ? '#1d1730' : '#fff'}` }, this.layer, this.hud, this.sayEl, this.countEl, this.box, this.iris);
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

  /** Snippers in de kleuren van het feestje; puur CSS. */
  private confetti(n: number, colors: string[]) {
    return this.still ? null : h('div', { class: 'mg-confetti', 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => h('i', { style: `--x:${Math.round(Math.sin(i * 12.9) * 52)};--y:${Math.round(30 + Math.abs(Math.sin(i * 78.2)) * 45)};--r:${(i * 137) % 720 - 360}deg;--d:${(i % 7) * 25}ms;background:${colors[i % colors.length]}` })));
  }

  /** Loting op het bord: de rol draait langs de emblemen, lijkt bij de buurman te stoppen en valt dan door naar de game. Daarna knalt de speelvorm erin. */
  async reveal(still: boolean) {
    const all = Object.values(CATALOG), at = all.indexOf(this.meta), loops = still ? 0 : 4, last = loops * all.length + 4;
    // Eén extra vak boven en onder, zodat het venster ook bij stilstand gevuld is.
    const order = Array.from({ length: last + 1 }, (_, i) => all[(at + i + all.length - 1) % all.length]);
    const reel = h('div', { class: 'mg-reel', }, ...order.map((m) => h('div', { class: 'mg-cell', style: `--g0:${m.colors[0]};--g1:${m.colors[1]};--g2:${m.colors[2]}` }, emblem(m), h('strong', {}, m.title))));
    const flap = h('i', { class: 'mg-flap', 'aria-hidden': 'true' }), bulbs = [...Array(11).keys()].map((k) => [k * 10, 0]).concat([1, 2, 3, 4, 5, 6].map((k) => [100, k * 100 / 7]), [...Array(11).keys()].map((k) => [100 - k * 10, 100]), [6, 5, 4, 3, 2, 1].map((k) => [0, k * 100 / 7]));
    const box = h('div', { class: 'mg-draw' }, h('p', {}, 'Minigame!'),
      h('div', { class: 'mg-frame', 'aria-hidden': 'true' }, h('i', { class: 'mg-lever' }), ...bulbs.map(([x, y], k) => h('i', { class: 'mg-bulb', style: `left:${x}%;top:${y}%;--k:${k}` }))), h('div', { class: 'mg-window' }, reel), flap,
      h('div', { class: 'mg-mode', style: this.sides() }, h('strong', {}, MODE_NAME[this.setup.mode]), this.versus()));
    this.root.classList.add('drawing'); this.open(box);
    const y = (cell: number) => `translateY(${-cell / order.length * 100}%)`;
    if (!still) {
      await pause(260); box.classList.add('spin');
      const run = reel.animate([
        { transform: y(last - 1), easing: 'cubic-bezier(.4, 0, .6, 1)' }, { transform: y(last - 0.68), offset: 0.09, easing: 'cubic-bezier(.35, .2, .3, 1)' },
        { transform: y(1.66), offset: 0.74, easing: 'cubic-bezier(.5, 0, .5, 1)' }, { transform: y(1.47), offset: 0.86, easing: 'cubic-bezier(.6, 0, .5, 1.7)' }, { transform: y(1) },
      ], { duration: 2050, fill: 'both' });
      let seen = last;
      const tick = () => {
        if (run.playState !== 'running' || !this.root.isConnected) return;
        const cell = Math.round(-new DOMMatrixReadOnly(getComputedStyle(reel).transform).m42 / (reel.offsetHeight / order.length));
        if (cell !== seen) { seen = cell; this.fx.fx('tick', 7 - cell / 2); flap.animate([{ scale: '.8 1' }, { scale: '1 1' }], 130); }
        requestAnimationFrame(tick);
      };
      tick(); await pause(2050);
    } else reel.style.transform = y(1);
    box.classList.add('landed'); this.fx.fx('thud'); this.fx.fx('coin');
    const bits = this.confetti(44, ['#ffd23e', '#ff5a8a', '#4df3ff', '#7cff6b', '#fff', ...this.meta.colors]); if (bits) box.append(bits);
    await pause(still ? 200 : 380); box.classList.add('paired'); this.fx.fx('whoosh'); this.fx.fx('thud', 3);
    await pause(still ? 1300 : 1250);
  }

  /** Kleuren van de band achter wie tegen wie. */
  private sides() {
    const { cast, setup } = this, own = TEAMS[setup.mode]?.map((t) => t.color) ?? (setup.mode === 'coop' ? ['#12a37c'] : cast.map((c) => c.color));
    return `--band:linear-gradient(100deg,${own.map((c, i) => `${c} ${i / own.length * 100}% ${(i + 1) / own.length * 100}%`).join(',')})`;
  }

  /** Dekt het beeld af met een cirkel in de kleur van de game, of haalt die weer weg. */
  async cover(on: boolean) { this.iris.classList.toggle('on', on); await pause(on ? 620 : 40); }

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
  private hints(controls: Controls) {
    const list = controls.hints(), text = list.map((x) => JSON.stringify(x.lines)), same = list.length > 1 && text.every((t) => t === text[0]), many = list.length > 1 && !same, own = many && list.some((x) => x.lines.some((l, i) => l.does !== list[0].lines[i].does));
    const caps = (l: Hint) => h('span', { class: 'mg-caps', 'aria-hidden': 'true' }, ...(l.caps ?? []).flatMap((set, i) => [i ? h('small', {}, 'of') : null, h('span', { class: set.length === 4 ? 'cross' : '' }, ...set.map((k) => h('kbd', {}, k)))]), l.icon ? gesture(l.icon) : null);
    const keys = ({ cast, lines }: { cast: Cast; lines: Hint[] }) => h('div', { class: 'mg-keys', style: `--c:${cast.color}` }, list.length > 1 ? h('span', {}, same ? lines[0]?.icon === 'stick' ? 'Ieder een eigen stick' : 'Ieder eigen knoppen' : cast.name) : null, ...lines.map((l) => h('p', {}, h('span', { class: 'sr' }, `${l.key}: `), caps(l), h('span', { class: many && !own ? 'sr' : '' }, l.does))));
    return h('div', { class: `mg-hints${many ? ' many' : ''}${own ? ' own' : ''}`, style: `--k:${list.length};--rows:${(list[0]?.lines.length ?? 0) + 1}` }, many && !own ? h('div', { class: 'mg-keys mg-does', 'aria-hidden': 'true' }, ...list[0].lines.map((l) => h('p', {}, l.does))) : null, ...(same ? list.slice(0, 1) : list).map(keys), list.length ? null : h('p', { class: 'mg-watch' }, this.online ? 'Jij kijkt deze keer: moedig ze aan!' : 'Alleen bots: kijk en moedig aan.'));
  }

  /** Uitlegkaart: in één oogopslag het doel, wie tegen wie en de knoppen; de spelregels zitten achter een knop. `auto` start vanzelf, `back` geeft een weg terug bij los spelen. */
  intro(controls: Controls, auto: boolean, back?: () => void): Promise<void> {
    const { meta, setup } = this;
    this.root.classList.remove('drawing'); this.controls = controls;
    return new Promise((done) => {
      // Online moet de rest ook nog op Start drukken; het venster blijft dan staan.
      const go = () => { clearTimeout(timer); if (this.online) { start.textContent = 'Wachten op de rest…'; start.disabled = true; } else this.closeBox(); done(); }, start = button(auto ? 'Bots spelen' : 'Start', go, 'primary mg-start'), timer = auto ? window.setTimeout(go, 3600) : 0;
      const more = button('Uitleg', () => { const on = card.classList.toggle('rules'); more.textContent = on ? 'Klaar' : 'Uitleg'; more.setAttribute('aria-expanded', String(on)); }, 'mg-more', { 'aria-expanded': 'false' });
      const card: HTMLElement = h('article', { class: `mg-card${auto ? ' auto' : ''}` },
        h('div', { class: 'mg-title' }, emblem(meta), h('div', {}, h('h2', { class: 'mg-fit' }, meta.title), h('p', {}, meta.tagline))),
        h('p', { class: 'mg-aim' }, meta.goal),
        h('div', { class: 'mg-modeline' }, h('strong', {}, MODE_NAME[setup.mode]), h('p', {}, meta.modes[setup.mode])),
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

  private bump(el: HTMLElement, by = 1.1) { if (!this.still) el.animate([{ scale: 1 }, { scale: by, offset: 0.3 }, { scale: 1 }], { duration: 280, easing: 'ease-out' }); }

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

  /** Kop boven de uitslag. */
  private headline(o: Outcome) {
    const { lastGoal: goal } = this;
    if (o.success !== null) return o.success ? 'Samen gelukt!' : goal && goal.value < goal.target * 0.75 ? 'Niet gelukt' : 'Net niet gelukt';
    if (o.winner === null) return 'Gelijkspel!';
    return `${TEAMS[this.setup.mode]?.[o.winner].name ?? this.cast[o.placings[0].seat].name} wint!`;
  }

  /** Zet op het bord: vakjes met een pion die er straks overheen huppelt. */
  private steps(n: number, c: Cast | null, none = stepText(0)) {
    const discs = Math.abs(n) + 1;
    return h('span', { class: `mg-steps ${n > 0 ? 'up' : n < 0 ? 'down' : 'none'}`, style: `--n:${n}${c ? `;--c:${c.color}` : ''}` },
      h('span', { class: 'mg-path', 'aria-hidden': 'true' }, ...Array.from({ length: discs }, (_, i) => h('i', { class: (n > 0 ? i > 0 : i === 0) && n ? 'hit' : '' })), svg('0 0 20 27', 'mg-pawn', PAWN)), h('span', {}, n || !c ? stepText(n) : none));
  }
  private hop(badge: HTMLElement) {
    const pawn = badge.querySelector<HTMLElement>('.mg-pawn'), n = Number(badge.style.getPropertyValue('--n')), count = Math.abs(n), dir = Math.sign(n);
    badge.classList.add('in');
    if (!pawn || !count || this.still) return;
    const at = (k: number, up: number) => ({ transform: `translate(${(k - count) * dir * 100}%, ${-up}%)`, easing: up ? 'ease-in' : 'ease-out' });
    pawn.animate(Array.from({ length: count * 2 + 1 }, (_, i) => at(i / 2, i % 2 ? 70 : 0)), { duration: 230 * count, delay: 180, fill: 'backwards' });
    for (let k = 0; k < count; k++) setTimeout(() => { if (badge.isConnected) this.fx.fx('step', n > 0 ? 7 + k * 3 : -5); }, 180 + 230 * (k + 1));
  }

  /** Telt een getal op in beeld. `rushed` maakt het meteen af. */
  private tally(el: HTMLElement, to: number, ms: number, rushed: () => boolean) {
    const t0 = performance.now(), step = () => {
      const k = rushed() ? 1 : Math.min(1, (performance.now() - t0) / ms);
      el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    step();
  }

  /**
   * Uitslag. Van laatste naar eerste klappen de plekken om, dan staat de winnaar in het licht, en pas daarna lopen de pionnen hun stappen.
   * Een druk of tik maakt het verhaal meteen af; de knop om door te gaan verschijnt pas aan het eind, zodat niemand er per ongeluk doorheen drukt.
   */
  results(o: Outcome, opt: { practice: boolean; /** Na zoveel milliseconden gaat het vanzelf verder; 0 wacht op een druk. */ auto: number; /** Op het moment dat de winnaar bekend wordt. */ climax?: () => void }): Promise<'next' | 'again'> {
    const { setup, cast } = this, humans = cast.filter((c) => c.human).length, coop = o.success !== null, teams = TEAMS[setup.mode], grouped = !!teams && o.winner !== null, wheel = setup.prize !== 'steps';
    return new Promise((done) => {
      let over = false, fast = this.still, timer = 0, rush = () => {};
      const rushed = new Promise<void>((r) => { rush = () => { fast = true; card.classList.add('fast'); r(); }; }), beat = (ms: number) => (fast ? Promise.resolve() : Promise.race([pause(ms), rushed]));
      const end = (v: 'next' | 'again') => () => { if (over) return; over = true; clearTimeout(timer); done(v); };
      // Samen is er geen eerste of laatste, dus staat iedereen op zijn eigen plek.
      const rows = (coop ? [...o.placings].sort((a, b) => a.seat - b.seat) : o.placings).map((p) => {
        const c = cast[p.seat], first = p.place === 1 && !coop, points = h('b', {}, '0');
        const badge = opt.practice || coop || wheel ? null : this.steps(p.steps, c);
        const el = h('li', { class: first ? 'first' : '', style: `--c:${c.color};--t:${c.teamColor};--w:${p.score / 1000}` },
          h('i', { class: 'mg-place', 'data-place': p.place }, coop ? '' : `${p.place}e`), h('span', { class: 'mg-face' }, h('img', { src: this.portraits[c.def.id], alt: '' }), first ? crown() : null),
          h('div', { class: 'mg-who' }, h('div', {}, h('strong', {}, c.name), c.human && humans === 1 ? h('em', { class: 'mg-me' }, 'jij') : null), h('div', { class: 'mg-score' }, h('i', {}))), points, badge);
        return { p, el, points, badge };
      });
      const group = (t: number) => { const total = h('b', {}, '0'), own = rows.filter((r) => r.p.team === t); return { t, own, total, el: h('section', { class: `mg-group${t === o.winner ? ' first' : ''}`, style: `--t:${teams![t].color}` }, h('header', {}, h('span', {}, teams![t].name), total), h('ol', {}, ...own.map((r) => r.el))) }; };
      const groups = grouped ? [...new Set(o.placings.map((p) => p.team))].map(group) : [], goal = coop ? this.lastGoal : null, max = goal ? Math.max(goal.target * 1.15, goal.value, 1) : 1;
      const shared: Placing | undefined = coop ? o.placings.find((p) => p.steps) ?? o.placings[0] : undefined, host = cast.find((c) => c.player === setup.host);
      // Van het rad: alleen wie draaide kan iets winnen, en dat is geen stap maar een schatschelp.
      const badge = opt.practice ? null : wheel ? h('div', { class: 'mg-shared' }, h('strong', {}, host?.name ?? ''), h('span', { class: `mg-steps mg-chest ${o.hostWon ? 'up' : 'none'}`, style: '--n:0' }, svg('0 0 48 44', 'mg-shell', SHELL), h('span', {}, o.hostWon ? 'opent een schatschelp!' : 'krijgt deze keer geen schat')))
        : shared ? h('div', { class: 'mg-shared' }, h('strong', {}, 'Iedereen'), this.steps(shared.steps, null)) : null;
      const reached = h('b', {}, '0'), meter = goal ? h('div', { class: 'mg-goal mg-meter' }, h('span', {}, `${goal.label}: `, reached, ` van ${Math.round(goal.target)}`), h('div', { class: 'mg-bar' }, h('i', { style: `--to:${goal.value / max * 100}%` }), h('b', { style: `left:${goal.target / max * 100}%` }))) : null;
      const title = h('h2', { class: 'mg-fit', 'aria-live': 'polite' }, coop ? 'Is het gelukt?' : teams ? 'Welk team wint?' : 'En de winnaar is…'), moral = reason(setup, o, opt.practice);
      const main = opt.practice ? button('Nog een keer', end('again'), 'primary') : button('Terug naar het bord', end('next'), 'primary', { 'data-back': true });
      const card = h('article', { class: `mg-results${this.still ? ' fast' : ''}`, 'data-kind': setup.mode }, title,
        meter, ...(grouped ? groups.map((g) => g.el) : [h('ol', { style: `--k:${rows.length}` }, ...rows.map((r) => r.el))]), badge,
        moral ? h('p', { class: 'mg-moral' }, moral) : null,
        h('div', { class: 'mg-row' }, main, opt.practice ? button('Andere game', end('next'), '', { 'data-back': true }) : null));
      // Wie nog op zijn speltoets staat te rammen, mag de uitslag niet ongezien wegdrukken: na elke stap even niets.
      let calm = performance.now() + 700; const press = () => { if (performance.now() < calm) return; if (card.classList.contains('done')) main.click(); else rush(); };
      this.root.classList.add('ended'); this.open(card, press);
      this.box.addEventListener('pointerdown', () => { if (!card.classList.contains('done')) press(); }, { signal: this.opened!.signal });

      const show = (r: (typeof rows)[number]) => {
        r.el.classList.add('in'); this.tally(r.points, r.p.score, 520, () => fast);
        const g = groups.find((x) => x.own.includes(r)); if (g && g.own.every((x) => x.el.classList.contains('in'))) { g.el.classList.add('in'); this.tally(g.total, Math.round(o.teamScores[g.t]), 420, () => fast); }
      };
      void (async () => {
        const crowned = coop ? [] : rows.filter((r) => (grouped ? r.p.team === o.winner : r.p.place === 1)), rest = rows.filter((r) => !crowned.includes(r)).reverse();
        await beat(480);
        card.classList.add('fill'); if (goal) this.tally(reached, Math.round(goal.value), 1500, () => fast);
        for (const [i, r] of rest.entries()) { if (over) return; show(r); this.fx.fx('thud', i * 2); await beat(coop ? 260 : 430); }
        if (!coop) card.classList.add('tense');
        await beat(coop ? 700 : 620);
        for (const r of [...crowned].reverse()) { if (over) return; show(r); this.fx.fx('thud', 8); if (r !== crowned[0]) await beat(300); }
        // Eerst staan alle punten stil, dan pas valt de naam van de winnaar.
        if (!coop) await beat(700);
        if (over || !card.isConnected) return;
        card.classList.remove('tense'); card.classList.add('told', coop ? (o.success ? 'won' : 'lost') : o.winner === null ? 'tied' : 'won');
        title.textContent = this.headline(o); fitCard(card); this.bump(title, 1.14);
        opt.climax?.(); if (o.success !== false) { this.fx.fx('go'); const bits = fast ? null : this.confetti(38, [...this.meta.colors, '#fff', ...cast.map((c) => c.color)]); if (bits) this.box.append(bits); }
        await beat(coop ? 500 : 750);
        for (const b of [...rows.map((r) => r.badge), badge?.querySelector<HTMLElement>('.mg-steps') ?? null]) if (b) { if (over) return; this.hop(b); await beat(150); }
        await beat(opt.practice ? 100 : 700); if (fast && !this.still) await pause(380);
        if (over || !card.isConnected) return;
        card.classList.add('done'); calm = performance.now() + 850;
        if (!this.watching) await pause(850); if (over) return; main.focus({ preventScroll: true });
        if (opt.auto) timer = window.setTimeout(end('next'), opt.auto);
      })();
    });
  }

  /** Pauzevenster, met de bediening erbij voor wie die vergeten is. */
  paused(resume: () => void, leave: () => void, practice: boolean) {
    this.open(h('article', { class: 'mg-results mg-pause' }, h('h2', {}, this.online ? 'Menu' : 'Pauze'), h('p', {}, this.online ? 'De anderen spelen door!' : this.meta.goal), this.controls && this.cast.some((c) => c.human) ? this.hints(this.controls) : null, h('div', { class: 'mg-row' }, button('Doorspelen', () => { this.closeBox(); resume(); }, 'primary', { 'data-back': true }), button(practice ? 'Stoppen' : 'Race verlaten', leave))));
  }
}

/** Laat een titel krimpen tot hij op één regel past, wat het lettertype van de game ook is. Wordt hij dan te klein, dan mag hij over twee regels. */
function fit(el: HTMLElement, scale: number) {
  const share = () => { el.style.fontSize = ''; return Math.min(1, el.clientWidth / Math.max(1, el.scrollWidth)); };
  el.classList.remove('two'); let k = share();
  if (k < 0.62 && /\s/.test(el.textContent ?? '')) { el.classList.add('two'); k = Math.min(0.8, share()); }
  if (k * scale < 1) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * k * scale * 0.985)}px`;
}
/**
 * Past een heel venster op het scherm: eerst de titel, en als het dan nog te hoog is krimpt alles een beetje mee. Scrollen hoeft zo nooit.
 * De hoogte komt uit de plek van de onderdelen en niet uit `scrollHeight`, want daarin telt een knop die nog aan komt vliegen ook mee.
 */
function fitCard(card: HTMLElement) {
  card.style.fontSize = '';
  const base = parseFloat(getComputedStyle(card).fontSize), high = () => Math.max(...[...card.children].map((e) => (e as HTMLElement).offsetTop + (e as HTMLElement).offsetHeight)) + parseFloat(getComputedStyle(card).paddingBottom), titles = card.querySelectorAll<HTMLElement>('.mg-fit');
  for (let s = 1; s > 0.66; s -= 0.04) {
    if (s < 1) card.style.fontSize = `${base * s}px`;
    titles.forEach((t) => fit(t, s));
    if (high() <= card.clientHeight + 1) return;
  }
}
