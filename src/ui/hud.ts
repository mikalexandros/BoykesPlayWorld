import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import type { Award } from '../game/awards';
import { itemInfo, type ItemId } from '../game/items';
import type { WheelKind } from '../game/wheel';
import type { GoodsIcons } from '../world/goods';
import { button, h, svg } from './dom';
import './kit.css';
import type { Portraits } from './screens';
import { bagRow, counter, gemTag, itemCard, type BagItem, type Counter } from './shop';

export interface RouteOption { to: number; name: string; hint: string; steps: number; /** Gems die er groeien, en of er een winkel aan ligt. */ gems: number; shop: boolean; color: string }
export interface Result { player: number; def: CharacterDef; name: string; human: boolean; left: number; spins: number }
/** Iemand om uit te kiezen. `note` is de regel onder de naam, `loot` wat er in de tas zit. */
export interface Contender { player: number; def: CharacterDef; name: string; note: string; loot?: readonly ItemId[] }
/** Keuze aan het begin van een beurt: draaien, of eerst een voorwerp gebruiken. */
export type TurnChoice = { item: ItemId; target?: number; steps?: number } | null;

/** Schatschelp, vlak getekend: het open deksel achteraan, dan de parel, de onderste helft en het dichte deksel. */
export const SHELL = `<g class="lid-in"><path d="M10 78 C4 44 26 14 60 14 C94 14 116 44 110 78Z" fill="var(--paper)"/><path d="M60 76 V26 M60 76 L34 32 M60 76 L86 32 M60 76 L18 52 M60 76 L102 52" stroke="var(--sand)" stroke-width="4" stroke-linecap="round"/></g>
  <circle class="gem" cx="60" cy="70" r="17" fill="#fff"/><path d="M8 76 H112 C112 98 90 114 60 114 C30 114 8 98 8 76Z" fill="var(--coral-deep)"/>
  <g class="lid-out"><path d="M8 80 C4 46 26 26 60 26 C94 26 116 46 112 80 C96 92 24 92 8 80Z" fill="var(--coral)"/><path d="M60 82 V34 M54 82 L36 40 M66 82 L84 40 M48 82 L18 58 M72 82 L102 58" stroke="var(--wit)" stroke-width="4" stroke-linecap="round"/></g>`;

const line = (d: string) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Pictogrammen op de knoppen. */
const ICON = {
  map: line('M3 6.500 L9 4 L15 6.500 L21 4 V17.500 L15 20 L9 17.500 L3 20Z M9 4 V17.500 M15 6.500 V20'),
  back: line('M10 5 L4 11 L10 17 M4 11 H15 Q20 11 20 16 V19'),
  menu: line('M4 6 H20 M4 12 H20 M4 18 H20'),
};
const icon = (name: keyof typeof ICON) => svg('0 0 24 24', 'icon', ICON[name]);

let pen: CanvasRenderingContext2D | null = null;
/** Breedte van een tekst in het titellettertype, in em. Zo krimpt een lange naam precies genoeg om te passen (`--w` in de css). */
export function fit(text: string): string {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = "100px 'Cherry Bomb One'";
  return `--w:${(pen.measureText(text).width / 100 + 0.12).toFixed(2)}`;
}

/** Drie stippen die om de beurt opspringen. */
export const dots = () => h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}));

/** Regel met een prijs voor onder de eindstand. */
const prize = (a: Award, of: Result, portraits: Portraits) => h('li', {}, h('img', { src: portraits[of.def.id], alt: of.name }), h('span', {}, h('strong', {}, a.name), a.text));

/** In-game overlay. Weet niets van spelregels: krijgt alleen kant-en-klare waarden. */
export class Hud {
  readonly root: HTMLElement;
  private cards: { el: HTMLElement; left: HTMLElement; rank: HTMLElement; bot: HTMLElement; gems: HTMLElement; bag: HTMLElement }[];
  private toast = h('div', { class: 'toast', role: 'status' });
  private action = h('div', { class: 'action' });
  private count = h('div', { class: 'count', 'aria-hidden': 'true' });
  private mapBtn: HTMLButtonElement;
  private toastTimer = 0;
  private active = 0;
  private markers: HTMLElement[];
  /** Er staat een vraag open: het spel wacht. */
  paused = false;

  /** `about` is de regel onder de titel van het pauzemenu: welke kaart, en hoe moeilijk. */
  constructor(players: { def: CharacterDef; name: string; human: boolean }[], private portraits: Portraits, private icons: GoodsIcons, cb: { map: () => void; leave: () => void }, private about = '') {
    this.cards = players.map(({ def, name, human }) => {
      const left = h('small', {}), rank = h('b', { class: 'rank' }), bot = h('em', {}, human ? '' : 'bot'), gems = h('span', { class: 'own' }), bag = h('div', { class: 'purse' });
      return { left, rank, bot, gems, bag, el: h('div', { class: 'pcard', style: `--c:${def.color}` }, h('span', { class: 'pface' }, h('img', { class: 'face', src: portraits[def.id], alt: '' })), h('div', { class: 'who' }, h('div', {}, h('strong', {}, name), bot), h('div', {}, left, gems)), rank, bag) };
    });
    this.markers = players.map(({ def }) => h('div', { class: 'marker', style: `--c:${def.color}`, 'aria-hidden': 'true' }, h('img', { src: portraits[def.id], alt: '' })));
    this.mapBtn = button('', cb.map, 'small', { 'aria-pressed': 'false' }); this.mapBtn.append(icon('map'), h('span', {}, 'Kaart'));
    const menu = button('', () => this.confirm(cb.leave), 'small', { 'data-menu': true }); menu.append(icon('menu'), h('span', {}, 'Menu'));
    this.root = h('section', { class: 'screen hud' }, h('div', { class: 'players' }, ...this.cards.map((c) => c.el)),
      h('div', { class: 'tools' }, this.mapBtn, menu), this.toast, this.count, ...this.markers, this.action);
  }

  setMap(on: boolean) { this.mapBtn.setAttribute('aria-pressed', String(on)); this.mapBtn.replaceChildren(icon(on ? 'back' : 'map'), h('span', {}, on ? 'Terug' : 'Kaart')); this.root.classList.toggle('mapmode', on); if (!on && !this.paused) this.refocus(); }

  /** Terug naar de vraag die openstaat, zodat spatie weer aan het rad draait. */
  private refocus(otherwise?: HTMLElement | null) { (this.action.querySelector<HTMLElement>('[data-first], button:not(:disabled)') ?? otherwise)?.focus({ preventScroll: true }); }

  setPlayers(active: number, left: number[]) {
    this.active = active;
    this.cards.forEach((c, i) => {
      c.el.classList.toggle('active', i === active);
      c.left.textContent = left[i] === 0 ? 'Finish!' : `nog ${left[i]}`; c.rank.textContent = `${1 + left.filter((l) => l < left[i]).length}e`;
    });
  }

  /** Gems en tas van een speler, zoals ze nu in beeld horen. */
  setPurse(player: number, gems: number, bag: readonly ItemId[]) {
    const c = this.cards[player]; c.gems.replaceChildren(gemTag(this.icons, gems)); c.bag.replaceChildren(...bag.map((id) => h('img', { class: 'good', src: this.icons[id], alt: itemInfo(id).name })));
  }

  /** Melding boven in beeld. Op de kaart blijft die weg, behalve als hij vertelt wat er daar beweegt (`map`). */
  say(text: string, color = 'var(--sea)', ms = 1700, map = false) {
    this.toast.replaceChildren(h('i', { style: `background:${color}` }), h('span', {}, text)); this.toast.classList.toggle('map', map);
    this.toast.classList.remove('on'); void this.toast.offsetWidth; this.toast.classList.add('on');
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => this.toast.classList.remove('on'), ms);
  }

  /** `translate` en niet `transform`: anders schaalt de animatie van het getal zijn plek op het scherm mee. De kleur is die van het rad waar de stappen vandaan komen. */
  setCount(n: number | null, x = 0, y = 0, wheel: WheelKind = 'blauw') {
    this.count.className = `count ${wheel}${n === null ? '' : ' on'}`;
    if (n !== null) {
      if (this.count.textContent !== String(n)) { this.count.textContent = String(n); if (!reducedMotion()) this.count.animate([{ scale: 1.25 }, { scale: 1 }], { duration: 220, easing: 'ease-out' }); }
      this.count.style.translate = `calc(${x}px - 50%) calc(${y}px - 100% - 8px)`;
    }
  }

  /** Portretten op de kaart. Wie dicht bij elkaar staat, waaiert uit. */
  setMarkers(at: { x: number; y: number }[] | null, active: number) {
    this.markers.forEach((m, i) => {
      m.classList.toggle('on', !!at); m.classList.toggle('active', i === active);
      if (!at) return;
      const near = at.flatMap((q, k) => (Math.hypot(q.x - at[i].x, q.y - at[i].y) < 24 ? [k] : [])), shift = (near.indexOf(i) - (near.length - 1) / 2) * 42;
      m.style.translate = `calc(${at[i].x + shift}px - 50%) calc(${at[i].y}px - 100%)`;
    });
  }

  /** De race is gelopen: de knoppen bovenin verdwijnen. */
  finish() { this.dismiss?.(); this.root.classList.add('won'); }
  /** Sluit het pauzemenu als dat openstaat. */
  dismiss: (() => void) | null = null;

  private ask(...nodes: HTMLElement[]) { this.action.replaceChildren(...nodes); this.action.classList.add('on'); if (!this.paused) (nodes[0].matches('button') ? nodes[0] : nodes[0].querySelector<HTMLElement>('[data-first], button:not(:disabled)'))?.focus({ preventScroll: true }); }
  clear() { this.action.classList.remove('on'); this.action.replaceChildren(); }

  /** Een bot heeft de plek van een speler overgenomen. */
  becomeBot(player: number) { this.cards[player].bot.textContent = 'bot'; }

  /** Een speler om aan te wijzen, met zijn portret. */
  private pick(c: Contender, done: () => void) {
    return h('button', { type: 'button', class: 'target', style: `--c:${c.def.color}`, onclick: done }, h('img', { class: 'face', src: this.portraits[c.def.id], alt: '' }),
      h('span', {}, h('strong', {}, c.name), h('small', {}, c.note, ...(c.loot ?? []).map((i) => h('img', { class: 'good', src: this.icons[i], alt: itemInfo(i).name })))));
  }

  /**
   * Begin van een beurt: draaien, of eerst iets uit de tas. `wheel` is het rad dat er hangt: de knop krijgt dezelfde kleur. `rivals` geeft per voorwerp wie je ermee kunt pakken, `numbers` zijn de getallen op het rad.
   * De knop heet altijd 'Draaien'; `label` noemt voor hulptechnologie ook wie er aan de beurt is.
   */
  waitTurn(label: string, wheel: WheelKind, bag: BagItem[], rivals: (id: ItemId) => Contender[], numbers: readonly number[]): Promise<TurnChoice> {
    return new Promise((done) => {
      const choose = (c: TurnChoice) => { audio.play('click'); this.clear(); done(c); };
      const open = (id: ItemId) => {
        const { ask, off } = itemInfo(id);
        if (!bag.some((b) => b.id === id && b.usable)) return this.ask(itemCard(this.icons, id, off ?? '', [], start));
        this.ask(itemCard(this.icons, id, id === 'slinger' ? 'In plaats van draaien.' : 'Daarna draai je gewoon.', ask === 'getal' ? [...numbers].sort((a, b) => a - b).map((n) => h('button', { type: 'button', class: 'number', 'aria-label': `${n} vooruit`, onclick: () => choose({ item: id, steps: n }) }, String(n)))
          : ask === 'speler' ? rivals(id).map((c) => this.pick(c, () => choose({ item: id, target: c.player })))
          : [button('Gebruik', () => choose({ item: id }), 'primary')], start));
      };
      const start = () => this.ask(h('div', { class: 'turn' }, button('Draaien', () => { this.clear(); done(null); }, `primary roll ${wheel}`, { 'aria-label': label, 'data-first': true }), bag.length ? bagRow(this.icons, bag, open) : null));
      start();
    });
  }

  /**
   * In de winkel: iets kopen, of niets en weer verder. Kopen gaat in twee tikken, en pas als er even niet getikt is:
   * wie nog op de draaiknop stond te hameren, staat anders meteen weer buiten of heeft iets gekocht.
   */
  waitShop(c: Counter): Promise<ItemId | null> {
    return new Promise((done) => {
      let since = performance.now(), calm = false;
      const rest = () => { const now = performance.now(); calm ||= now - since > 700; since = now; return calm; };
      const leave = (id: ItemId | null) => { audio.play('click'); this.clear(); done(id); };
      const look = (id: ItemId) => {
        const shown = performance.now(), { price } = itemInfo(id), short = price - c.gems;
        audio.play('click');
        this.ask(itemCard(this.icons, id, short > 0 ? `Je komt nog ${short} ${short === 1 ? 'gem' : 'gems'} tekort.` : c.bag.includes(id) ? 'Je hebt er al een in je tas.' : '', short > 0 ? [] : [button(`Koop voor ${price} gems`, () => { if (performance.now() - shown > 350) leave(id); }, 'primary buy')], shelf));
        this.action.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
      };
      const shelf = () => this.ask(counter(this.icons, c, (id) => { if (rest()) { if (id) look(id); else leave(null); } }));
      shelf();
    });
  }
  /** Iemand op een ander apparaat is aan zet. Staan er al schelpen in beeld, dan vertellen die genoeg. */
  waiting(text: string) {
    if (this.action.querySelector('.treasure')) return;
    this.action.replaceChildren(h('p', { class: 'wait' }, h('img', { class: 'face', src: this.cards[this.active].el.querySelector('img')!.src, alt: '' }), h('span', {}, text.replace(/…$/, '')), dots())); this.action.classList.add('on');
  }

  private shells: HTMLButtonElement[] = [];
  /** Drie dichte schatschelpen. Alleen wie aan de beurt is kan erop tikken. */
  waitShell(title: string, interactive: boolean): Promise<number> {
    return new Promise((done) => {
      this.shells = [0, 1, 2].map((i) => h('button', { type: 'button', class: 'shell', style: `--i:${i}`, disabled: !interactive, 'aria-label': `Schelp ${i + 1}`, onclick: () => { audio.play('click'); this.shells.forEach((s) => { s.disabled = true; }); done(i); } },
        svg('0 0 120 122', 'clam', SHELL), h('b', {})));
      this.ask(h('div', { class: 'treasure' }, h('p', { class: 'asks' }, title), ...this.shells));
    });
  }
  /** Zet de schelpen terug in beeld nadat de vraag is weggehaald. */
  keepShells() { this.ask(h('div', { class: 'treasure kept' }, h('p', { class: 'asks' }, 'En erin zit…'), ...this.shells)); }
  /** De gekozen schelp gaat open; daarna laten de andere twee zien wat erin zat. */
  revealShells(shell: number, values: number[]) {
    this.shells.forEach((s, i) => { s.disabled = true; s.querySelector('b')!.replaceChildren(String(values[i])); s.classList.add(i === shell ? 'picked' : 'other'); });
  }
  waitSkip(onSkip: () => void) { this.ask(button('Overslaan', () => { this.clear(); onSkip(); }, 'small skip')); }

  waitRoute(options: RouteOption[], remaining: number): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'routes' }, h('p', { class: 'asks' }, 'Welke kant op?', h('small', {}, `Nog ${remaining} ${remaining === 1 ? 'stap' : 'stappen'}`)),
      ...options.map((o) => h('button', { type: 'button', class: 'route', style: `--c:${o.color}`, onclick: () => { audio.play('click'); this.clear(); done(o.to); } },
        h('strong', { class: 'kop' }, o.name), h('span', {}, o.hint), h('small', {}, `${o.steps} vakjes`, o.gems ? gemTag(this.icons, o.gems) : null, o.shop ? h('span', {}, 'winkel') : null))))));
  }

  /** Pauzemenu van de race. Online loopt het spel intussen door. */
  confirm(leave: () => void) {
    const back = [...this.root.children], from = document.activeElement as HTMLElement | null;
    const close = this.dismiss = () => { this.dismiss = null; this.paused = false; this.root.classList.remove('asking'); back.forEach((el) => el.removeAttribute('inert')); box.remove(); this.refocus(from); };
    const box = h('div', { class: 'overlay leave', role: 'dialog', 'aria-label': 'Pauze' }, h('div', { class: 'paper' }, h('h2', { class: 'kop' }, 'Pauze'), this.about ? h('p', {}, this.about) : null, button('Doorspelen', close, 'primary', { 'data-back': true }), button('Race verlaten', leave), h('small', {}, 'Je tussenstand gaat dan verloren.')));
    // Tijdens een minigame is dit scherm niet het bovenste, dus Escape hier zelf afhandelen.
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); if (!e.repeat) close(); } });
    this.paused = true; this.root.classList.add('asking'); back.forEach((el) => el.setAttribute('inert', ''));
    this.root.append(box); box.querySelector<HTMLElement>('[data-back]')!.focus();
  }

  /** Eindstand, met de winnaar groot en daaronder de prijzen die opvielen. */
  results(list: Result[], portraits: Portraits, awards: Award[], again: { label: string; run: () => void }, leave: () => void) {
    this.setCount(null);
    this.root.classList.add('done');
    this.root.append(h('div', { class: 'overlay results' }, h('div', { class: 'paper' }, h('h2', { class: 'kop', style: fit(`${list[0].name} wint!`) }, `${list[0].name} wint!`),
      h('ol', {}, ...list.map((r, i) => h('li', { style: `--c:${r.def.color};--i:${i}` }, h('b', {}, String(i + 1)), h('img', { class: 'face', src: portraits[r.def.id], alt: '' }), h('strong', {}, r.name), h('span', {}, r.left ? `nog ${r.left}` : `in ${r.spins} ${r.spins === 1 ? 'beurt' : 'beurten'}`)))),
      awards.length ? h('ul', { class: 'prizes', 'aria-label': 'Prijzen' }, ...awards.map((a) => prize(a, list.find((r) => r.player === a.player)!, portraits))) : null,
      h('div', { class: 'actions' }, button(again.label, again.run, 'primary'), button('Hoofdmenu', leave)))));
  }
}
