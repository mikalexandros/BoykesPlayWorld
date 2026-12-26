import { h } from '../ui/dom';
import { CATALOG, MODE_NAME, type Meta } from './catalog';
import { pause, poster } from './parts';
import type { Synth } from './synth';
import type { Mode } from '../game/minigame-rules';

/** Hoe vaak het licht een affiche verspringt voordat het blijft staan, en hoe lang het bij de eerste en de laatste sprong wacht. */
const HOPS = 9, QUICK = 55, SLOW = 175;

/** Loting van een minigame: het licht springt langs de vijf affiches en blijft op één staan. Daar komen de titel en wie tegen wie onder. Samen zo'n 2,5 seconde. */
export class Draw {
  readonly el: HTMLElement;
  private readonly cards: HTMLElement[]; private readonly at: number;

  constructor(meta: Meta, mode: Mode, versus: HTMLElement) {
    const all = Object.values(CATALOG); this.at = all.indexOf(meta);
    this.cards = all.map((m, i) => { const p = poster(m); p.style.setProperty('--i', String(i)); return p; });
    this.el = h('div', { class: 'mg-draw' }, h('div', { class: 'mg-deck' }, ...this.cards), h('div', { class: 'mg-named', role: 'status' }, h('h2', {}, meta.title), h('strong', {}, MODE_NAME[mode]), versus));
  }

  /** `still` = zonder verspringend licht, voor wie rustige beelden wil. */
  async run(still: boolean, fx: Synth) {
    const { cards, at, el } = this, light = (i: number) => cards.forEach((c, k) => c.classList.toggle('at', k === i));
    if (!still) {
      await pause(180);
      for (let k = HOPS; k > 0; k--) { light((at + k) % cards.length); fx.fx('tick', -k); await pause(QUICK + (SLOW - QUICK) * (1 - k / HOPS) ** 2); if (!el.isConnected) return; }
    }
    light(at); el.classList.add('landed'); fx.fx('good');
    await pause(1450);
  }
}
