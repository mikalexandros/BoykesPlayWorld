import type { MinigameSetup, Outcome, Placing } from '../game/minigame-rules';
import { button, h } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { reason, TEAMS } from './catalog';
import { fitCard, pause } from './parts';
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
  /** Plaatje van een gem, als er gems te winnen vielen. */
  gem?: string;
}

/** Wat de uitslag nodig heeft van het kader waar hij in staat. */
export interface Frame {
  setup: MinigameSetup; cast: Cast[]; portraits: Portraits; fx: Synth; still: boolean;
  box: HTMLElement;
  /** Zet het venster neer. `press` vangt Enter, spatie en de controller zolang de knop er nog niet is. */
  open(el: HTMLElement, press: () => void): AbortSignal;
}

const steps = (n: number) => (n === 0 ? 'blijft staan' : `${Math.abs(n)} ${n > 0 ? 'vooruit' : 'terug'}`);
interface Row { p: Placing; el: HTMLElement }

/**
 * Uitslag van een minigame. De plekken verschijnen van achter naar voren, de winnaar als laatste, en dan staat er wat iedereen verdient.
 * Een druk of tik maakt het verhaal meteen af. De knop om door te gaan verschijnt pas aan het eind, zodat niemand er per ongeluk doorheen drukt.
 */
export class Results {
  private readonly card: HTMLElement; private readonly title: HTMLElement; private readonly main: HTMLElement;
  private readonly rows: Row[]; private readonly groups: { el: HTMLElement; own: Row[] }[];
  private fast: boolean; private over = false; private rush = () => {}; private timer = 0; private done!: (v: 'next' | 'again') => void;
  private readonly rushed = new Promise<void>((r) => { this.rush = () => { this.fast = true; this.card.classList.add('fast'); r(); }; });
  private readonly choice = new Promise<'next' | 'again'>((r) => { this.done = r; });

  constructor(private f: Frame, private o: Outcome, private opt: ResultOptions) {
    const { setup, cast, portraits } = f, { practice, gem, tally } = opt, teams = TEAMS[setup.mode], onBoard = !practice && setup.prize === 'steps';
    this.fast = f.still;
    const alone = cast.filter((c) => c.human).length === 1, shown = (p: Placing) => (tally ? Math.round(tally[p.seat]) : p.score);
    this.rows = o.placings.map((p) => {
      const c = cast[p.seat], win = gem ? h('span', { class: 'mg-win' }, h('img', { src: gem, alt: 'gems' }), `+${p.gems}`) : null, badge = onBoard ? h('span', { class: `mg-steps ${p.steps > 0 ? 'up' : p.steps < 0 ? 'down' : 'none'}` }, steps(p.steps)) : null;
      return { p, el: h('li', { class: p.place === 1 ? 'first' : '', style: `--c:${c.color};--t:${c.teamColor}` }, h('i', { class: 'mg-place' }, String(p.place)), h('img', { src: portraits[c.def.id], alt: '' }),
        h('div', { class: 'mg-who' }, h('strong', {}, c.name), c.human && alone ? h('small', {}, 'jij') : null), h('b', {}, String(shown(p))), win || badge ? h('div', { class: 'mg-prize' }, badge, win) : null) };
    });
    this.groups = teams && o.winner !== null ? [...new Set(o.placings.map((p) => p.team))].map((t) => {
      const own = this.rows.filter((r) => r.p.team === t);
      return { own, el: h('section', { class: `mg-group${t === o.winner ? ' won' : ''}`, style: `--t:${teams[t].color}` }, h('header', {}, h('span', {}, teams[t].name), h('b', {}, String(Math.round(o.teamScores[t])))), h('ol', {}, ...own.map((r) => r.el))) };
    }) : [];
    // Na een duelhandschoen: alleen wie uitdaagde kan een schatschelp openen.
    const host = cast.find((c) => c.player === setup.host)?.name ?? '', shell = !practice && setup.prize === 'duel', moral = shell ? (o.hostWon ? `${host} mag een schatschelp openen!` : `Geen schatschelp voor ${host}.`) : reason(setup, o, shown), end = (v: 'next' | 'again') => () => this.end(v);
    this.title = h('h2', { class: 'mg-fit', 'aria-live': 'polite' }, o.winner === null ? 'Gelijkspel!' : `${teams?.[o.winner].name ?? cast[o.placings[0].seat].name} wint!`);
    this.main = practice ? button('Nog een keer', end('again'), 'primary') : button('Naar het bord', end('next'), 'primary', { 'data-back': true });
    this.card = h('article', { class: `mg-results${f.still ? ' fast' : ''}`, 'data-kind': setup.mode }, this.title,
      ...(this.groups.length ? this.groups.map((g) => g.el) : [h('ol', {}, ...this.rows.map((r) => r.el))]),
      moral ? h('p', { class: `mg-moral${shell ? ' shell' : ''}` }, moral) : null, h('div', { class: 'mg-row' }, this.main, practice ? button('Andere game', end('next'), '', { 'data-back': true }) : null));
  }

  show(): Promise<'next' | 'again'> {
    const { f, card, main } = this;
    // Wie nog op zijn speltoets staat te rammen, mag de uitslag niet ongezien wegdrukken: na elke stap even niets.
    let calm = performance.now() + 700; const press = () => { if (performance.now() < calm) return; if (card.classList.contains('done')) main.click(); else this.rush(); };
    const signal = f.open(card, press);
    f.box.addEventListener('pointerdown', () => { if (!card.classList.contains('done')) press(); }, { signal });
    void this.story().then(async (ready) => {
      if (!ready) return;
      card.classList.add('done'); calm = performance.now() + 700;
      if (f.cast.some((c) => c.human)) await pause(700);
      if (this.over) return;
      main.focus({ preventScroll: true });
      if (this.opt.auto) this.timer = window.setTimeout(() => this.end('next'), this.opt.auto);
    });
    return this.choice;
  }

  private end(v: 'next' | 'again') { if (this.over) return; this.over = true; clearTimeout(this.timer); this.done(v); }
  private get gone() { return this.over || !this.card.isConnected; }
  private beat(ms: number) { return this.fast ? Promise.resolve() : Promise.race([pause(ms), this.rushed]); }

  /** Het verhaal van leeg venster tot winnaar en winst. Geeft false als het venster intussen weg is. */
  private async story() {
    const { f: { fx, still }, o, card, rows, groups } = this, crowned = rows.filter((r) => (groups.length ? r.p.team === o.winner : r.p.place === 1)), rest = rows.filter((r) => !crowned.includes(r)).reverse();
    const turn = (r: Row) => { r.el.classList.add('in'); const g = groups.find((x) => x.own.includes(r)); if (g?.own.every((x) => x.el.classList.contains('in'))) g.el.classList.add('in'); };
    await this.beat(350);
    for (const [i, r] of rest.entries()) { if (this.gone) return false; turn(r); fx.fx('step', i * 2); await this.beat(260); }
    await this.beat(320);
    if (this.gone) return false;
    crowned.forEach(turn); card.classList.add('told'); fitCard(card);
    this.opt.climax?.();
    await this.beat(900); if (this.fast && !still) await pause(300);
    return !this.gone;
  }
}
