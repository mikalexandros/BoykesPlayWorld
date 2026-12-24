import type { MinigameSetup, Outcome, Placing } from '../game/minigame-rules';
import { button, h, svg } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { reason, TEAMS, type Meta } from './catalog';
import { bump, confetti, fitCard, pause } from './parts';
import type { Goal } from './sim';
import type { Synth } from './synth';
import type { Cast } from './types';

export interface ResultOptions {
  practice: boolean;
  /** Na zoveel milliseconden gaat het vanzelf verder; 0 wacht op een druk. */
  auto: number;
  /** Op het moment dat de winnaar bekend wordt. */
  climax?: () => void;
  /** Getal per seat dat in beeld komt, als de punten van de regels daar niet voor bedoeld zijn. */
  tally?: number[];
  /** Plaatje van een gem en wat elke speler van de wedstrijd al had: dan vliegt de winst naar zijn beurs. */
  gems?: { icon: string; purses: number[] };
}

/** Wat de uitslag nodig heeft van het kader waar hij in staat. */
export interface Frame {
  setup: MinigameSetup; cast: Cast[]; meta: Meta; portraits: Portraits; fx: Synth; still: boolean;
  /** Gezamenlijk doel, zoals dat het laatst in beeld stond. */
  goal: Goal | null;
  box: HTMLElement;
  /** Zet het venster neer. `press` vangt Enter, spatie en de controller zolang de knop er nog niet is. */
  open(el: HTMLElement, press: () => void): AbortSignal;
}

const SHELL = '<path d="M24 40 C8 40 2 28 4 18 C6 8 15 3 24 3 C33 3 42 8 44 18 C46 28 40 40 24 40Z" fill="#ffd9ec" stroke="#7c2a5a" stroke-width="3"/><path d="M24 38 V5 M24 38 L12 8 M24 38 L36 8 M24 38 L5 19 M24 38 L43 19" stroke="#e07fb0" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="36" r="5" fill="#fff" stroke="#7c2a5a" stroke-width="2.5"/>';
const CROWN = '<path d="M6 36 L3 12 L16 21 L25 4 L34 21 L47 12 L44 36Z" fill="#fff" stroke="#fff" stroke-width="9" stroke-linejoin="round"/><path d="M6 36 L3 12 L16 21 L25 4 L34 21 L47 12 L44 36Z" fill="#ffc61a" stroke="#c98a0a" stroke-width="3" stroke-linejoin="round"/><circle cx="25" cy="27" r="4.5" fill="#ef3e36"/>';
const PAWN = '<path d="M10 1 a5.5 5.5 0 0 1 3.6 9.7 C16 16 17 20 18.5 25 H1.5 C3 20 4 16 6.4 10.7 A5.5 5.5 0 0 1 10 1Z" fill="var(--c)" stroke="#fff" stroke-width="2" stroke-linejoin="round"/>';
const steps = (n: number) => (n === 0 ? 'blijft staan' : `${Math.abs(n)} ${n > 0 ? 'vooruit' : 'terug'}`);
/** Vlucht van een gem, en de tijd tussen twee gems van dezelfde speler. */
const FLIGHT = 540, NEXT = 75;

interface Row { p: Placing; el: HTMLElement; points: HTMLElement; shown: number; win: HTMLElement | null; badge: HTMLElement | null }

/**
 * Uitslag van een minigame. Van laatste naar eerste klappen de plekken om, dan staat de winnaar in het goud met zijn medaille, en daarna pas komt de
 * winst: de pionnen huppelen hun stappen en de gems vliegen naar de beurs van elke speler. Een druk of tik maakt het verhaal meteen af; de knop om
 * door te gaan verschijnt aan het eind, zodat niemand er per ongeluk doorheen drukt.
 */
export class Results {
  private readonly card: HTMLElement; private readonly title: HTMLElement; private readonly main: HTMLElement;
  private readonly rows: Row[]; private readonly groups: { t: number; own: Row[]; total: HTMLElement; el: HTMLElement }[]; private readonly prize: HTMLElement | null;
  private readonly reached = h('b', {}, '0'); private readonly purses = new Map<number, { el: HTMLElement; icon: HTMLElement; count: HTMLElement; has: number }>();
  private readonly coop: boolean; private readonly teams: { name: string; color: string }[] | undefined;
  private fast: boolean; private over = false; private rush = () => {}; private timer = 0; private done!: (v: 'next' | 'again') => void;
  private readonly rushed = new Promise<void>((r) => { this.rush = () => { this.fast = true; this.card.classList.add('fast'); r(); }; });
  private readonly choice = new Promise<'next' | 'again'>((r) => { this.done = r; });

  constructor(private f: Frame, private o: Outcome, private opt: ResultOptions) {
    const { setup, cast, meta, portraits, goal } = f, { practice, gems, tally } = opt, coop = this.coop = o.success !== null, teams = this.teams = TEAMS[setup.mode], wheel = setup.prize !== 'steps';
    this.fast = f.still;
    const [one, more] = meta.unit ?? ['', ''], humans = cast.filter((c) => c.human).length;
    // De regels van een strandspel geven alleen een volgorde. In beeld staat wat je in het spel zag, maar nooit meer dan bij wie boven je eindigde.
    let top = Infinity; const shown = new Map(o.placings.map((p) => [p, tally ? (top = Math.min(top, Math.round(tally[p.seat]))) : p.score])), most = !tally ? 1000 : one === '%' ? 100 : Math.max(1, ...shown.values());
    // Samen is er geen eerste of laatste, dus staat iedereen op zijn eigen plek.
    this.rows = (coop ? [...o.placings].sort((a, b) => a.seat - b.seat) : o.placings).map((p) => {
      const c = cast[p.seat], v = shown.get(p)!, first = p.place === 1 && !coop, points = h('span', {}, '0');
      const win = gems ? h('span', { class: 'mg-win' }, h('img', { src: gems.icon, alt: 'gems' }), h('span', {}, `+${p.gems}`)) : null, badge = practice || coop || wheel ? null : this.steps(p.steps, c);
      const el = h('li', { class: first ? 'first' : '', style: `--c:${c.color};--t:${c.teamColor};--w:${v / most}` }, coop ? null : h('i', { class: 'mg-place', 'data-place': p.place }, String(p.place)),
        h('span', { class: 'mg-face' }, h('img', { src: portraits[c.def.id], alt: '' }), first ? svg('0 0 50 40', 'mg-crown', CROWN) : null, c.human && humans === 1 ? h('em', { class: 'mg-me' }, 'jij') : null),
        h('div', { class: 'mg-who' }, h('strong', {}, c.name), h('div', { class: 'mg-score' }, h('i', {}))),
        h('b', {}, points, one === '%' ? '%' : one ? h('small', {}, v === 1 ? one : more) : null), win || badge ? h('div', { class: 'mg-prize' }, win, badge) : null);
      return { p, el, points, shown: v, win, badge };
    });
    this.groups = teams && o.winner !== null ? [...new Set(o.placings.map((p) => p.team))].map((t) => {
      const total = h('b', {}, '0'), own = this.rows.filter((r) => r.p.team === t);
      return { t, own, total, el: h('section', { class: `mg-group${t === o.winner ? ' first' : ''}`, style: `--t:${teams[t].color}` }, h('header', {}, h('span', {}, teams[t].name), total), h('ol', {}, ...own.map((r) => r.el))) };
    }) : [];
    const host = cast.find((c) => c.player === setup.host), shared = o.placings.find((p) => p.steps) ?? o.placings[0];
    // Van het rad: alleen wie draaide kan een schatschelp openen.
    this.prize = practice ? null : wheel ? h('div', { class: 'mg-shared' }, h('strong', {}, host?.name ?? ''), h('span', { class: `mg-steps mg-chest ${o.hostWon ? 'up' : 'none'}`, style: '--n:0' }, svg('0 0 48 44', 'mg-shell', SHELL), h('span', {}, o.hostWon ? 'opent een schatschelp!' : 'krijgt deze keer geen schat')))
      : coop ? h('div', { class: 'mg-shared' }, h('strong', {}, 'Iedereen'), this.steps(shared.steps, null)) : null;
    const max = goal && Math.max(goal.target * 1.15, goal.value, 1), meter = coop && goal && max ? h('div', { class: 'mg-goal mg-meter' }, h('span', {}, `${goal.label}: `, this.reached, ` van ${Math.round(goal.target)}`), h('div', { class: 'mg-bar' }, h('i', { style: `--to:${goal.value / max * 100}%` }), h('b', { style: `left:${goal.target / max * 100}%` }))) : null;
    const moral = reason(setup, o, practice, (p) => shown.get(p)!), end = (v: 'next' | 'again') => () => this.end(v);
    this.title = h('h2', { class: 'mg-fit', 'aria-live': 'polite' }, coop ? 'Is het gelukt?' : teams ? 'Welk team wint?' : 'En de winnaar is…');
    this.main = practice ? button('Nog een keer', end('again'), 'primary') : button('Terug naar het bord', end('next'), 'primary', { 'data-back': true });
    this.card = h('article', { class: `mg-results${f.still ? ' fast' : ''}`, 'data-kind': setup.mode }, h('header', { class: 'mg-head' }, this.title), meter,
      ...(this.groups.length ? this.groups.map((g) => g.el) : [h('ol', { style: `--k:${this.rows.length}` }, ...this.rows.map((r) => r.el))]), this.prize,
      moral ? h('p', { class: 'mg-moral' }, moral) : null, h('div', { class: 'mg-row' }, this.main, practice ? button('Andere game', end('next'), '', { 'data-back': true }) : null));
    if (gems) for (const c of cast) {
      const icon = h('img', { src: gems.icon, alt: 'gems' }), has = gems.purses[c.player], count = h('b', {}, String(has));
      this.purses.set(c.seat, { el: h('div', { class: 'mg-purse', style: `--c:${c.color}` }, h('img', { src: portraits[c.def.id], alt: c.name }), icon, count), icon, count, has });
    }
  }

  show(): Promise<'next' | 'again'> {
    const { f, card, main } = this;
    // Wie nog op zijn speltoets staat te rammen, mag de uitslag niet ongezien wegdrukken: na elke stap even niets.
    let calm = performance.now() + 700; const press = () => { if (performance.now() < calm) return; if (card.classList.contains('done')) main.click(); else this.rush(); };
    const signal = f.open(card, press);
    f.box.addEventListener('pointerdown', () => { if (!card.classList.contains('done')) press(); }, { signal });
    if (this.purses.size) f.box.append(h('div', { class: 'mg-purses' }, ...[...this.purses.values()].map((p) => p.el)));
    void this.story().then(async (ready) => {
      if (!ready) return;
      card.classList.add('done'); calm = performance.now() + 850;
      if (f.cast.some((c) => c.human)) await pause(850);
      if (this.over) return;
      main.focus({ preventScroll: true });
      if (this.opt.auto) this.timer = window.setTimeout(() => this.end('next'), this.opt.auto);
    });
    return this.choice;
  }

  private end(v: 'next' | 'again') { if (this.over) return; this.over = true; clearTimeout(this.timer); this.done(v); }
  private get gone() { return this.over || !this.card.isConnected; }
  private beat(ms: number) { return this.fast ? Promise.resolve() : Promise.race([pause(ms), this.rushed]); }

  /** Het verhaal van leeg venster tot verdeelde winst. Geeft false als het venster intussen weg is. */
  private async story() {
    const { f: { fx, goal, box, still, meta, cast }, o, coop, card, rows, groups, prize, title } = this;
    const crowned = coop ? [] : rows.filter((r) => (groups.length ? r.p.team === o.winner : r.p.place === 1)), rest = rows.filter((r) => !crowned.includes(r)).reverse();
    await this.beat(430);
    card.classList.add('fill'); if (coop && goal) this.tally(this.reached, Math.round(goal.value), 1500);
    for (const [i, r] of rest.entries()) { if (this.gone) return false; this.turn(r); fx.fx('thud', i * 2); await this.beat(coop ? 230 : 330); }
    if (!coop) card.classList.add('tense');
    await this.beat(coop ? 700 : 520);
    for (const [i, r] of [...crowned].reverse().entries()) { if (this.gone) return false; if (i) await this.beat(280); this.turn(r); fx.fx('thud', 8); }
    // Eerst staan alle punten stil, dan pas valt de naam van de winnaar.
    if (!coop) await this.beat(560);
    if (this.gone) return false;
    const won = o.winner === null ? [] : crowned;
    card.classList.remove('tense'); card.classList.add('told', coop ? (o.success ? 'won' : 'lost') : o.winner === null ? 'tied' : 'won');
    if (won.length) card.style.setProperty('--win', this.teams?.[o.winner!].color ?? cast[won[0].p.seat].color);
    title.textContent = this.headline(); fitCard(card); if (!still) bump(title, 1.14);
    this.opt.climax?.(); if (o.success !== false) { fx.fx('go'); if (!this.fast) box.append(confetti(38, [...meta.colors, '#fff', ...cast.map((c) => c.color)])); }
    await this.beat(520);
    for (const r of rows) { if (this.gone) return false; r.win?.classList.add('in'); if (r.badge) this.hop(r.badge); if (r.win || r.badge) { fx.fx('step', 9 - r.p.place * 2); await this.beat(110); } }
    if (prize) { this.hop(prize.querySelector<HTMLElement>('.mg-steps')!); await this.beat(160); }
    if (this.purses.size) { await this.beat(240); await this.pay(); }
    await this.beat(this.opt.practice ? 100 : 350); if (this.fast && !still) await pause(380);
    return !this.gone;
  }

  /** Klapt een plek om: gezicht, naam en punten. Het team telt op zodra iedereen er staat. */
  private turn(r: Row) {
    r.el.classList.add('in'); this.tally(r.points, r.shown, 460);
    const g = this.groups.find((x) => x.own.includes(r));
    if (g && g.own.every((x) => x.el.classList.contains('in'))) { g.el.classList.add('in'); this.tally(g.total, Math.round(this.o.teamScores[g.t]), 420); }
  }
  /** Telt een getal op in beeld. */
  private tally(el: HTMLElement, to: number, ms: number) {
    const t0 = performance.now(), step = () => {
      const k = this.fast ? 1 : Math.min(1, (performance.now() - t0) / ms);
      el.textContent = String(Math.round(to * (1 - (1 - k) ** 3)));
      if (k < 1 && el.isConnected) requestAnimationFrame(step);
    };
    step();
  }

  private headline() {
    const { o, f: { goal, cast }, teams } = this;
    if (o.success !== null) return o.success ? 'Samen gelukt!' : goal && goal.value < goal.target * 0.75 ? 'Niet gelukt' : 'Net niet gelukt';
    return o.winner === null ? 'Gelijkspel!' : `${teams?.[o.winner].name ?? cast[o.placings[0].seat].name} wint!`;
  }

  /** Zet op het bord: vakjes met een pion die er straks overheen huppelt. */
  private steps(n: number, c: Cast | null) {
    const way = n > 0 ? 'up' : n < 0 ? 'down' : 'none';
    return h('span', { class: `mg-steps ${way}`, style: `--n:${n}${c ? `;--c:${c.color}` : ''}` },
      h('span', { class: 'mg-path', 'aria-hidden': 'true' }, ...Array.from({ length: Math.abs(n) + 1 }, (_, i) => h('i', { class: n && (n > 0 ? i > 0 : i === 0) ? 'hit' : '' })), svg('0 0 20 27', 'mg-pawn', PAWN)), h('span', {}, steps(n)));
  }
  private hop(badge: HTMLElement) {
    const pawn = badge.querySelector<HTMLElement>('.mg-pawn'), n = Number(badge.style.getPropertyValue('--n')), count = Math.abs(n), dir = Math.sign(n);
    badge.classList.add('in');
    if (!pawn || !count || this.fast) return;
    const at = (k: number, up: number) => ({ transform: `translate(${(k - count) * dir * 100}%, ${-up}%)`, easing: up ? 'ease-in' : 'ease-out' });
    pawn.animate(Array.from({ length: count * 2 + 1 }, (_, i) => at(i / 2, i % 2 ? 70 : 0)), { duration: 210 * count, delay: 140, fill: 'backwards' });
    for (let k = 0; k < count; k++) setTimeout(() => { if (badge.isConnected) this.f.fx.fx('step', n > 0 ? 7 + k * 3 : -5); }, 140 + 210 * (k + 1));
  }

  /** Elke gewonnen gem vliegt in een boog van de uitslag naar de beurs van de speler, en telt daar pas mee als hij er is. */
  private async pay() {
    const { f: { box, fx }, opt } = this, { left, top } = box.getBoundingClientRect(); let heard = 0;
    await Promise.all(this.rows.map(async ({ p, win }, i) => {
      const purse = this.purses.get(p.seat)!, land = (n: number) => { purse.count.textContent = String(purse.has + n); };
      if (!this.fast) {
        const a = win!.querySelector('img')!.getBoundingClientRect(), b = purse.icon.getBoundingClientRect(), dx = b.left + b.width / 2 - a.left - a.width / 2, dy = b.top + b.height / 2 - a.top - a.height / 2, lift = Math.min(innerHeight * 0.24, Math.hypot(dx, dy) * 0.4);
        await Promise.all(Array.from({ length: p.gems }, async (_, k) => {
          await this.beat(i * 90 + k * NEXT); if (this.fast || this.gone) return;
          const gem = h('img', { class: 'mg-gem', src: opt.gems!.icon, alt: '', style: `left:${a.left - left}px;top:${a.top - top}px;width:${a.width}px` }), high = lift * (0.75 + (k * 0.37 % 1) * 0.5);
          box.append(gem);
          gem.animate(Array.from({ length: 9 }, (_, s) => { const t = s / 8, up = 4 * t * (1 - t); return { transform: `translate(${dx * t}px, ${dy * t - high * up}px) scale(${1 + up * 0.55}) rotate(${(k % 2 ? 1 : -1) * 40 * up}deg)` }; }), { duration: FLIGHT, easing: 'cubic-bezier(.45, 0, .75, .9)', fill: 'forwards' });
          await this.beat(FLIGHT); gem.remove(); if (this.fast || this.gone) return;
          land(k + 1); bump(purse.el, 1.12);
          const now = performance.now(); if (now - heard > 60) { heard = now; fx.fx('coin', k * 1.5 - i * 2); }
        }));
      }
      land(p.gems); purse.el.classList.add('paid');
    }));
  }
}
