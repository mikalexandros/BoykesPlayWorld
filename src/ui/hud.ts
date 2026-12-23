import type { CharacterDef } from '../characters/roster';
import { button, h, panel, svg } from './dom';
import type { Portraits } from './screens';

export interface RouteOption { to: number; name: string; hint: string; steps: number; color: string }
export interface Result { def: CharacterDef; name: string; human: boolean; left: number; spins: number }
export interface Contender { player: number; def: CharacterDef; name: string; left: number }

/** Kroontje van bladgoud met parels, voor de winnaar. */
const CROWN = `<defs><linearGradient id="kr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b4"/><stop offset="1" stop-color="#eda236"/></linearGradient></defs>
  <path d="M14 40 C10 28 8 20 6 14 C16 16 22 20 28 26 C32 16 40 8 50 4 C60 8 68 16 72 26 C78 20 84 16 94 14 C92 20 90 28 86 40 C64 46 36 46 14 40Z" fill="url(#kr)"/><path d="M18 36 C38 41 62 41 82 36" fill="none" stroke="#fffbe6" stroke-width="3" stroke-linecap="round"/>
  <circle cx="6" cy="12" r="5" fill="#fff8ee"/><circle cx="94" cy="12" r="5" fill="#fff8ee"/><circle cx="50" cy="25" r="6" fill="#e2497a"/><circle cx="48" cy="23" r="2" fill="#ffd3e0"/>`;

/** Dichte schatschelp. */
const SHELL = `<defs><linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff0f4"/><stop offset=".55" stop-color="#ffb3c8"/><stop offset="1" stop-color="#d9628f"/></linearGradient></defs>
  <path d="M50 86 C34 86 24 78 20 70 C4 64 2 44 14 36 C12 20 28 10 37 17 C42 4 58 4 63 17 C72 10 88 20 86 36 C98 44 96 64 80 70 C76 78 66 86 50 86Z" fill="url(#sh)" stroke="#f0ae42" stroke-width="4"/><path d="M50 78 C44 58 28 44 20 40 M50 78 C47 54 41 34 37 26 M50 78 V20 M50 78 C53 54 59 34 63 26 M50 78 C56 58 72 44 80 40" fill="none" stroke="#fff8ee" stroke-width="4" stroke-linecap="round" opacity=".85"/>`;

/** In-game overlay. Weet niets van spelregels: krijgt alleen kant-en-klare waarden. */
export class Hud {
  readonly root: HTMLElement;
  private cards: { el: HTMLElement; left: HTMLElement; rank: HTMLElement; bot: HTMLElement }[];
  private toast = h('div', { class: 'toast', role: 'status' });
  private action = h('div', { class: 'action' });
  private count = h('div', { class: 'count', 'aria-hidden': 'true' });
  private mapBtn: HTMLButtonElement;
  private toastTimer = 0;
  private markers: HTMLElement[];
  /** Er staat een vraag open: het spel wacht. */
  paused = false;

  constructor(players: { def: CharacterDef; name: string; human: boolean }[], private portraits: Portraits, cb: { map: () => void; leave: () => void }) {
    this.cards = players.map(({ def, name, human }) => {
      const left = h('b', {}), rank = h('i', {}), bot = h('em', {}, human ? '' : ' (bot)');
      return { left, rank, bot, el: h('div', { class: 'pcard', style: `--c:${def.color}` }, h('img', { src: portraits[def.id], alt: '' }), h('div', {}, h('span', {}, name), h('small', {}, left, bot)), rank) };
    });
    this.markers = players.map(({ def }) => h('div', { class: 'marker', style: `--c:${def.color}`, 'aria-hidden': 'true' }, h('img', { src: portraits[def.id], alt: '' })));
    this.mapBtn = button('Kaart', cb.map, 'small', { 'aria-pressed': 'false' });
    this.root = h('section', { class: 'screen hud' }, h('div', { class: 'players' }, ...this.cards.map((c) => c.el)),
      h('div', { class: 'tools' }, this.mapBtn, button('Menu', () => this.confirm(cb.leave), 'small')), this.toast, this.count, ...this.markers, this.action);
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
    if (n !== null) { this.count.textContent = String(n); this.count.style.transform = `translate(${x}px, ${y}px) translate(-50%, calc(-100% - 6px))`; }
  }

  /** Portretten op de kaart. Wie dicht bij elkaar staat, waaiert uit. */
  setMarkers(at: { x: number; y: number }[] | null, active: number) {
    this.markers.forEach((m, i) => {
      m.classList.toggle('on', !!at); m.classList.toggle('active', i === active);
      if (!at) return;
      const near = at.flatMap((q, k) => (Math.hypot(q.x - at[i].x, q.y - at[i].y) < 24 ? [k] : [])), shift = (near.indexOf(i) - (near.length - 1) / 2) * 42;
      m.style.transform = `translate(${at[i].x + shift}px, ${at[i].y}px) translate(-50%, -100%)`;
    });
  }

  /** De race is gelopen: de knoppen bovenin verdwijnen. */
  finish() { this.root.classList.add('won'); }


  private ask(...nodes: HTMLElement[]) { this.action.replaceChildren(...nodes); this.action.classList.add('on'); if (!this.paused) (nodes[0].matches('button') ? nodes[0] : nodes[0].querySelector<HTMLElement>('button:not(:disabled)'))?.focus({ preventScroll: true }); }
  clear() { this.action.classList.remove('on'); this.action.replaceChildren(); }

  /** Een bot heeft de plek van een speler overgenomen. */
  becomeBot(player: number) { this.cards[player].bot.textContent = ' (bot)'; }

  /** Grote knop onderin: aan het rad draaien of gooien. */
  waitPress(label: string): Promise<void> {
    return new Promise((done) => this.ask(button(label, () => { this.clear(); done(); }, 'primary roll')));
  }
  /** Iemand op een ander apparaat is aan zet. */
  waiting(text: string) { this.action.replaceChildren(h('p', { class: 'wait' }, text)); this.action.classList.add('on'); }

  waitOpponent(list: Contender[]): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'rivals' }, h('p', {}, 'Duel! Wie daag je uit?'),
      ...list.map((c) => h('button', { type: 'button', class: 'rival', style: `--c:${c.def.color}`, onclick: () => { this.clear(); done(c.player); } },
        h('span', { class: 'medal' }, h('img', { src: this.portraits[c.def.id], alt: '' })), h('strong', {}, c.name), h('small', {}, `nog ${c.left}`))))));
  }

  private shells: HTMLButtonElement[] = [];
  /** Drie dichte schatschelpen. Alleen wie aan de beurt is kan erop tikken. */
  waitShell(title: string, interactive: boolean): Promise<number> {
    return new Promise((done) => {
      this.shells = [0, 1, 2].map((i) => h('button', { type: 'button', class: 'shell', style: `--i:${i}`, disabled: !interactive, 'aria-label': `Schelp ${i + 1}`, onclick: () => { this.shells.forEach((s) => { s.disabled = true; }); done(i); } },
        svg('0 0 100 92', 'clam', SHELL), h('b', {})));
      this.ask(h('div', { class: 'treasure' }, h('p', {}, title), ...this.shells));
    });
  }
  /** Zet de schelpen terug in beeld nadat de vraag is weggehaald. */
  keepShells() { this.ask(h('div', { class: 'treasure' }, h('p', {}, 'En erin zit…'), ...this.shells)); }
  /** De gekozen schelp gaat open; daarna laten de andere twee zien wat erin zat. */
  revealShells(shell: number, values: number[]) {
    this.shells.forEach((s, i) => { s.disabled = true; s.querySelector('b')!.textContent = `+${values[i]}`; s.classList.add(i === shell ? 'picked' : 'other'); });
  }
  waitSkip(onSkip: () => void) { this.ask(button('Overslaan', () => { this.clear(); onSkip(); }, 'small')); }

  waitRoute(options: RouteOption[], remaining: number): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'routes' }, h('p', {}, `Kies je route. Nog ${remaining} ${remaining === 1 ? 'stap' : 'stappen'}.`),
      ...options.map((o) => h('button', { type: 'button', class: 'route', style: `--c:${o.color}`, onclick: () => { this.clear(); done(o.to); } },
        h('strong', {}, o.name), h('span', {}, o.hint), h('small', {}, `${o.steps} vakjes tot de routes samenkomen`))))));
  }

  confirm(leave: () => void) {
    const back = [...this.root.children], from = document.activeElement as HTMLElement | null;
    const close = () => { this.paused = false; back.forEach((el) => el.removeAttribute('inert')); box.remove(); from?.focus({ preventScroll: true }); }, box = h('div', { class: 'overlay' }, panel('', h('h2', {}, 'Race verlaten?'), h('p', {}, 'De tussenstand gaat verloren.'), h('div', { class: 'row' }, button('Doorspelen', close, 'primary', { 'data-back': true }), button('Verlaten', leave))));
    this.paused = true; back.forEach((el) => el.setAttribute('inert', ''));
    this.root.append(box); box.querySelector<HTMLElement>('[data-back]')!.focus();
  }

  results(list: Result[], portraits: Portraits, again: { label: string; run: () => void }, leave: () => void) {
    this.setCount(null);
    this.root.classList.add('done');
    this.root.append(h('div', { class: 'overlay results' }, panel('', h('h2', {}, `${list[0].name} wint!`),
      h('ol', {}, ...list.map((r, i) => h('li', { style: `--c:${r.def.color};--i:${i}` },
        h('div', { class: 'medal' }, h('img', { src: portraits[r.def.id], alt: '' }), i ? null : svg('0 0 100 44', 'crown', CROWN)),
        h('strong', {}, r.name), h('div', { class: 'step' }, h('b', {}, String(i + 1)), h('small', {}, r.left ? `nog ${r.left} te gaan` : `binnen in ${r.spins} ${r.spins === 1 ? 'draai' : 'draaien'}`))))),
      h('div', { class: 'row' }, button(again.label, again.run, 'primary'), button('Hoofdmenu', leave)))));
  }
}
