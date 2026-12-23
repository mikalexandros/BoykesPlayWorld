import { h, svg } from '../../ui/dom';
import type { Cast } from '../types';
import { ENAMEL } from './art';
import { NAME } from './hub';
import { glyphSvg } from './icons';
import { BET, type LuckySpinSim } from './sim';
import { BETS, EMERALD, GOLDEN, type Bet } from './wheel';

/**
 * De inzettafel: vijf vakken met teken, naam, kans en uitbetaling, voor alle spelers samen. Iedereen heeft een eigen fiche dat over
 * de tafel schuift; zo zie je ook waar de anderen op gokken en is er bij vier mensen op één scherm maar één ding om naar te kijken.
 */
export class Table {
  readonly root: HTMLElement;
  /** Onzichtbare maatlat: de stylesheet bepaalt hoeveel ruimte de knoppen onderin nodig hebben. */
  readonly edge = h('div', { class: 'ls-edge' });
  private chips: HTMLElement[]; private cells: HTMLElement[]; private bar = h('i', {}); private pays: HTMLElement[][]; private shown = ''; private open = false;
  private solo: Cast | null;

  constructor(private sim: LuckySpinSim, private cast: Cast[]) {
    // Bij 1 tegen 3 heeft de uitdager andere prijzen; allebei tonen is alleen nodig als er aan beide kanten iemand kiest.
    const humans = cast.filter((c) => c.human), sides = [...new Set((humans.length ? humans : cast).map((c) => sim.isGolden(c.seat)))].sort();
    this.solo = humans.length === 1 ? humans[0] : null; this.pays = [];
    const pay = (b: Bet, gold: boolean) => h('b', { class: gold ? 'gold' : '' }, String((gold ? GOLDEN : EMERALD).pay[b]));
    this.cells = BETS.map((b, i) => {
      const prices = sides.map((gold) => pay(b, gold)), n = EMERALD.parts[b].count;
      this.pays.push(prices);
      return h('div', { class: 'ls-cell', style: `--e0:${ENAMEL[b][0]};--e1:${ENAMEL[b][1]};--e2:${ENAMEL[b][2]};--i:${i}` },
        svg('-52 -52 104 104', 'ls-icon', glyphSvg(b, ENAMEL[b][2], '#07110e')), h('strong', {}, NAME[b]),
        h('span', { class: 'ls-pay' }, ...prices), h('span', { class: 'ls-odds' }, h('em', {}, `${n} ${n === 1 ? 'vak' : 'vakken'}`), h('i', {}, ...Array.from({ length: 5 }, (_, k) => h('u', { class: k < n ? 'on' : '' })))));
    });
    this.chips = cast.map((c) => h('div', { class: `ls-chip${c.human ? ' human' : ''}`, style: `--c:${c.teamColor};--p:${c.color}` }, h('b', {}, c.def.name[0])));
    this.root = h('div', { class: `ls-table${sides.length > 1 ? ' two' : ''}`, 'aria-hidden': 'true' }, h('div', { class: 'ls-time' }, this.bar), h('div', { class: 'ls-row' }, ...this.cells, h('div', { class: 'ls-chips' }, ...this.chips)));
  }

  /** Afstand van de bovenkant (met fiches) tot de onderrand van het scherm, zodat de camera er ruimte voor kan laten. */
  get reach() { return Math.max(innerHeight - this.root.offsetTop + 20, this.root.classList.contains('open') ? this.edge.offsetHeight - 14 : 0); }

  update(visible: boolean) {
    const { state } = this.sim, { seats } = state, key = `${visible}|${state.round}|${seats.map((p) => `${p.bet}${+p.locked}${p.times}`).join()}`;
    this.bar.style.scale = `${Math.max(0, 1 - state.t / BET).toFixed(3)} 1`;
    if (key === this.shown) return;
    this.shown = key;
    if (visible !== this.open) { this.open = visible; this.root.classList.toggle('open', visible); }
    this.root.classList.toggle('late', this.sim.last);
    // Fiches op hetzelfde vak liggen naast elkaar.
    seats.forEach((p, i) => {
      const same = this.cast.filter((c) => seats[c.seat].bet === p.bet).map((c) => c.seat), el = this.chips[i];
      el.style.setProperty('--x', String((p.bet + 0.5) / BETS.length)); el.style.setProperty('--o', String(same.indexOf(i) - (same.length - 1) / 2)); el.classList.toggle('set', p.locked);
    });
    this.cells.forEach((c, i) => {
      const who = this.cast.find((q) => q.human && seats[q.seat].bet === i);
      c.classList.toggle('mine', !!who); c.classList.toggle('set', !!who && seats[who.seat].locked); if (who) c.style.setProperty('--c', who.teamColor);
      this.pays[i].forEach((el) => {
        const gold = el.classList.contains('gold'), times = this.solo ? seats[this.solo.seat].times : 1;
        el.textContent = String((gold ? GOLDEN : EMERALD).pay[BETS[i]] * this.sim.worth * times);
      });
    });
  }
}
