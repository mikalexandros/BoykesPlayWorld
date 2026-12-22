import type { CharacterDef } from '../characters/roster';
import { button, h } from './dom';
import type { Portraits } from './screens';

export interface RouteOption { to: number; name: string; hint: string; steps: number; color: string }
export interface Result { def: CharacterDef; human: boolean; left: number; rolls: number }

/** In-game overlay. Weet niets van spelregels: krijgt alleen kant-en-klare waarden. */
export class Hud {
  readonly root: HTMLElement;
  private cards: { el: HTMLElement; left: HTMLElement; rank: HTMLElement }[];
  private toast = h('div', { class: 'toast', role: 'status' });
  private action = h('div', { class: 'action' });
  private count = h('div', { class: 'count', 'aria-hidden': 'true' });
  private mapBtn: HTMLButtonElement;
  private toastTimer = 0;

  constructor(players: { def: CharacterDef; human: boolean }[], portraits: Portraits, cb: { map: () => void; leave: () => void }) {
    this.cards = players.map(({ def, human }) => {
      const left = h('b', {}), rank = h('i', {});
      return { left, rank, el: h('div', { class: 'pcard', style: `--c:${def.color}` }, h('img', { src: portraits[def.id], alt: '' }), h('div', {}, h('span', {}, def.name), h('small', {}, left, human ? null : ' (bot)')), rank) };
    });
    this.mapBtn = button('Kaart', cb.map, 'small', { 'aria-pressed': 'false' });
    this.root = h('section', { class: 'screen hud' }, h('div', { class: 'players' }, ...this.cards.map((c) => c.el)),
      h('div', { class: 'tools' }, this.mapBtn, button('Menu', () => this.confirm(cb.leave), 'small')), this.toast, this.count, this.action);
  }

  setMap(on: boolean) { this.mapBtn.setAttribute('aria-pressed', String(on)); this.mapBtn.textContent = on ? 'Terug' : 'Kaart'; this.root.classList.toggle('mapmode', on); }

  setPlayers(active: number, left: number[]) {
    this.cards.forEach((c, i) => {
      c.el.classList.toggle('active', i === active);
      c.left.textContent = left[i] === 0 ? 'Finish!' : `nog ${left[i]}`;
      const rank = 1 + left.filter((l) => l < left[i]).length;
      c.rank.textContent = `${rank}e`; c.rank.dataset.rank = String(rank);
    });
  }

  say(text: string, color = '#fff4dc', ms = 1700) {
    this.toast.textContent = text; this.toast.style.setProperty('--c', color);
    this.toast.classList.remove('on'); void this.toast.offsetWidth; this.toast.classList.add('on');
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => this.toast.classList.remove('on'), ms);
  }

  setCount(n: number | null, x = 0, y = 0) {
    this.count.classList.toggle('on', n !== null);
    if (n !== null) { this.count.textContent = String(n); this.count.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`; }
  }

  private ask(...nodes: HTMLElement[]) { this.action.replaceChildren(...nodes); this.action.classList.add('on'); (nodes[0].matches('button') ? nodes[0] : nodes[0].querySelector('button'))?.focus({ preventScroll: true }); }
  clear() { this.action.classList.remove('on'); this.action.replaceChildren(); }

  waitRoll(name: string): Promise<void> {
    return new Promise((done) => this.ask(button(`Gooi, ${name}!`, () => { this.clear(); done(); }, 'primary roll')));
  }
  waitSkip(onSkip: () => void) { this.ask(button('Overslaan', () => { this.clear(); onSkip(); }, 'small')); }

  waitRoute(options: RouteOption[], remaining: number): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'routes' }, h('p', {}, `Kies je route. Nog ${remaining} ${remaining === 1 ? 'stap' : 'stappen'}.`),
      ...options.map((o) => h('button', { type: 'button', class: 'route', style: `--c:${o.color}`, onclick: () => { this.clear(); done(o.to); } },
        h('strong', {}, o.name), h('span', {}, o.hint), h('small', {}, `${o.steps} vakjes tot de routes samenkomen`))))));
  }

  private confirm(leave: () => void) {
    const close = () => box.remove(), box = h('div', { class: 'overlay' }, h('div', { class: 'board' }, h('h2', {}, 'Race verlaten?'), h('p', {}, 'De tussenstand gaat verloren.'), h('div', { class: 'row' }, button('Doorspelen', close, 'primary', { 'data-back': true }), button('Verlaten', leave))));
    this.root.append(box); box.querySelector('button')!.focus();
  }

  results(list: Result[], portraits: Portraits, again: () => void, leave: () => void) {
    this.setCount(null);
    this.root.classList.add('done');
    this.root.append(h('div', { class: 'overlay results' }, h('div', { class: 'board' }, h('h2', {}, `${list[0].def.name} wint!`),
      h('ol', {}, ...list.map((r, i) => h('li', { style: `--c:${r.def.color};--i:${i}` }, h('b', {}, String(i + 1)), h('img', { src: portraits[r.def.id], alt: '' }), h('span', {}, r.def.name), h('small', {}, r.left ? `nog ${r.left} te gaan` : `binnen in ${r.rolls} ${r.rolls === 1 ? 'worp' : 'worpen'}`)))),
      h('div', { class: 'row' }, button('Nog een race', again, 'primary'), button('Hoofdmenu', leave)))));
  }
}
