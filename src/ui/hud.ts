import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { gemCount, itemInfo, type ItemId } from '../game/items';
import type { GoodsIcons } from '../world/goods';
import { button, h, panel, svg } from './dom';
import type { Portraits } from './screens';
import { bagRow, counter, gemTag, itemCard, type BagItem, type Counter } from './shop';

export interface RouteOption { to: number; name: string; hint: string; steps: number; /** Gems die er groeien, en of er een winkel aan ligt. */ gems: number; shop: boolean; color: string }
export interface Result { def: CharacterDef; name: string; human: boolean; left: number; spins: number }
/** Iemand om uit te kiezen. `note` is de regel onder de naam, `loot` wat er in de tas zit. */
export interface Contender { player: number; def: CharacterDef; name: string; note: string; loot?: readonly ItemId[] }
/** Keuze aan het begin van een beurt: draaien, of eerst een voorwerp gebruiken. */
export type TurnChoice = { item: ItemId; target?: number; steps?: number } | null;

/** Kroontje van bladgoud met parels, voor de winnaar. */
export const CROWN = `<defs><linearGradient id="kr" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3b4"/><stop offset="1" stop-color="#eda236"/></linearGradient></defs>
  <path d="M14 40 C10 28 8 20 6 14 C16 16 22 20 28 26 C32 16 40 8 50 4 C60 8 68 16 72 26 C78 20 84 16 94 14 C92 20 90 28 86 40 C64 46 36 46 14 40Z" fill="url(#kr)"/><path d="M18 36 C38 41 62 41 82 36" fill="none" stroke="#fffbe6" stroke-width="3" stroke-linecap="round"/>
  <circle cx="6" cy="12" r="5" fill="#fff8ee"/><circle cx="94" cy="12" r="5" fill="#fff8ee"/><circle cx="50" cy="25" r="6" fill="#e2497a"/><circle cx="48" cy="23" r="2" fill="#ffd3e0"/>`;

/** Punten op een ellipsboog, voor schelpranden. */
const arc = (n: number, rx: number, ry: number, cy: number) => Array.from({ length: n + 1 }, (_, i) => { const a = Math.PI * (1 - i / n); return `${(60 + Math.cos(a) * rx).toFixed(1)} ${(cy - Math.sin(a) * ry).toFixed(1)}`; });
const FAN = arc(7, 49, 62, 80), LIP = [8, 24.5, 42, 60, 78, 95.5, 112].map((x) => `${x} ${(76 + 12 * Math.sin((x - 8) / 104 * Math.PI)).toFixed(1)}`);
/** Schatschelp in lagen: het open deksel achteraan, dan de parel, de onderste helft en het dichte deksel. */
export const SHELL = `<defs><linearGradient id="sh-o" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd9cf"/><stop offset=".45" stop-color="#ff93ae"/><stop offset="1" stop-color="#e2587f"/></linearGradient>
  <linearGradient id="sh-b" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#d9507f"/><stop offset="1" stop-color="#a8347a"/></linearGradient>
  <linearGradient id="sh-n" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".35" stop-color="#ffe0d6"/><stop offset=".65" stop-color="#e3d0fa"/><stop offset="1" stop-color="#c9f2ea"/></linearGradient>
  <linearGradient id="sh-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe9a0"/><stop offset="1" stop-color="#e79c36"/></linearGradient>
  <radialGradient id="sh-p" cx=".36" cy=".28" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".45" stop-color="#fff0d8"/><stop offset="1" stop-color="#f0a86a"/></radialGradient></defs>
  <g class="lid-in"><path d="M${FAN[0]} ${FAN.slice(1).map((p) => `A13 13 0 0 1 ${p}`).join(' ')} Z" fill="url(#sh-n)" stroke="url(#sh-g)" stroke-width="4" stroke-linejoin="round"/><path d="${FAN.slice(1, -1).map((p) => `M60 86 L${p}`).join(' ')}" stroke="#e9a8c4" stroke-opacity=".55" stroke-width="2.5"/></g>
  <ellipse class="mouth" cx="60" cy="80" rx="50" ry="10" fill="#8f2f6b"/><circle class="gem" cx="60" cy="72" r="17" fill="url(#sh-p)"/>
  <path d="M8 78 Q60 100 112 78 C112 98 90 116 60 116 C30 116 8 98 8 78Z" fill="url(#sh-b)" stroke="url(#sh-g)" stroke-width="3.5" stroke-linejoin="round"/><path d="M26 90 Q34 106 54 113 M43 95 Q48 106 57 113 M77 95 Q72 106 63 113 M94 90 Q86 106 66 113" fill="none" stroke="#ffb3c8" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>
  <g class="lid-out"><path d="M${LIP[0]} C6 60 12 50 22 48 C20 36 34 28 43 33 C48 23 72 23 77 33 C86 28 100 36 98 48 C108 50 114 60 ${LIP[6]} ${LIP.slice(0, 6).reverse().map((p) => `A10.500 10.500 0 0 1 ${p}`).join(' ')}Z" fill="url(#sh-o)" stroke="url(#sh-g)" stroke-width="4" stroke-linejoin="round"/>
    <path d="M58 88 Q36 66 23 50 M59 87 Q48 58 44 35 M61 87 Q72 58 76 35 M62 88 Q84 66 97 50" fill="none" stroke="#b93a70" stroke-opacity=".5" stroke-width="3.4" stroke-linecap="round"/><path d="M50 88 Q28 80 15 64 M55 84 Q40 60 33 43 M60 80 V33 M65 84 Q80 60 87 43 M70 88 Q92 80 105 64" fill="none" stroke="#fff4ee" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>
    <circle cx="60" cy="90" r="8" fill="url(#sh-p)" stroke="url(#sh-g)" stroke-width="2.5"/></g>`;

const POINTS = Array.from({ length: 28 }, (_, i) => { const a = i / 28 * Math.PI * 2, r = i % 2 ? 38 : 49; return `${(50 + Math.sin(a) * r).toFixed(1)} ${(50 - Math.cos(a) * r).toFixed(1)}`; }).join(' ');
/** Stripknal in de huidige tekstkleur. */
export const star = () => svg('0 0 100 100', 'star', `<defs><radialGradient id="st" cx=".5" cy=".42" r=".55"><stop offset="0" stop-color="#fff" stop-opacity=".75"/><stop offset=".55" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#4a1460" stop-opacity=".22"/></radialGradient></defs>
  <g stroke-linejoin="round"><polygon points="${POINTS}" fill="#f2b552" stroke="#f2b552" stroke-width="6"/><polygon points="${POINTS}" fill="currentColor" stroke="#fff8ee" stroke-width="3"/><polygon points="${POINTS}" fill="url(#st)"/></g>`);
export const versus = () => h('span', { class: 'versus' }, star(), h('b', {}, 'VS'));

const line = (d: string) => `<path d="${d}" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>`;
/** Pictogrammen op de knoppen. */
const ICON = {
  map: line('M3 6.500 L9 4 L15 6.500 L21 4 V17.500 L15 20 L9 17.500 L3 20Z M9 4 V17.500 M15 6.500 V20'),
  back: line('M10 5 L4 11 L10 17 M4 11 H15 Q20 11 20 16 V19'),
  menu: line('M4 6 H20 M4 12 H20 M4 18 H20'),
  wheel: `${Array.from({ length: 8 }, (_, i) => `<path d="M12 12 L12 2 A10 10 0 0 1 19.070 4.930Z" fill="${['#fff3dc', '#ffc94d', '#7fe3c8', '#dcbcff'][i % 4]}" transform="rotate(${i * 45} 12 12)"/>`).join('')}<circle cx="12" cy="12" r="10" fill="none" stroke="#fff8ee" stroke-width="2"/><circle cx="12" cy="12" r="3" fill="#fff8ee"/>`,
  die: '<rect x="3" y="3" width="18" height="18" rx="6" fill="#fff8ee"/><g fill="#8a2f86"><circle cx="8" cy="8" r="1.900"/><circle cx="16" cy="8" r="1.900"/><circle cx="8" cy="16" r="1.900"/><circle cx="16" cy="16" r="1.900"/></g><circle cx="12" cy="12" r="2.200" fill="#e2497a"/>',
};
const icon = (name: keyof typeof ICON) => svg('0 0 24 24', 'icon', ICON[name]);

let pen: CanvasRenderingContext2D | null = null;
/** Breedte van een tekst in het titellettertype, in em. Zo krimpt een lange naam precies genoeg om te passen (`--w` in de css). */
export function fit(text: string): string {
  pen ??= document.createElement('canvas').getContext('2d')!;
  pen.font = "100px 'Cherry Bomb One'";
  return `--w:${(pen.measureText(text).width / 100 + 0.12).toFixed(2)}`;
}

/** Drie parels die om de beurt opspringen. */
export const dots = () => h('span', { class: 'dots', 'aria-hidden': 'true' }, h('i', {}), h('i', {}), h('i', {}));

/** In-game overlay. Weet niets van spelregels: krijgt alleen kant-en-klare waarden. */
export class Hud {
  readonly root: HTMLElement;
  private cards: { el: HTMLElement; left: HTMLElement; track: HTMLElement; rank: HTMLElement; bot: HTMLElement; purse: HTMLElement }[];
  private toast = h('div', { class: 'toast', role: 'status' });
  private action = h('div', { class: 'action' });
  private count = h('div', { class: 'count', 'aria-hidden': 'true' });
  private mapBtn: HTMLButtonElement;
  private toastTimer = 0;
  private active = 0;
  /** Afstand bij de start, voor de voortgangsbalkjes. */
  private whole = 0;
  private markers: HTMLElement[];
  /** Er staat een vraag open: het spel wacht. */
  paused = false;

  constructor(players: { def: CharacterDef; name: string; human: boolean }[], private portraits: Portraits, private icons: GoodsIcons, cb: { map: () => void; leave: () => void }) {
    this.cards = players.map(({ def, name, human }) => {
      const left = h('b', {}), track = h('small', {}, left), rank = h('i', {}), bot = h('em', {}, human ? '' : 'bot'), purse = h('div', { class: 'purse' });
      return { left, track, rank, bot, purse, el: h('div', { class: 'pcard', style: `--c:${def.color};${fit(name)}` }, h('span', { class: 'pface' }, h('img', { src: portraits[def.id], alt: '' }), bot), h('div', {}, h('span', {}, name), track), rank, purse) };
    });
    this.markers = players.map(({ def }) => h('div', { class: 'marker', style: `--c:${def.color}`, 'aria-hidden': 'true' }, h('img', { src: portraits[def.id], alt: '' })));
    this.mapBtn = button('', cb.map, 'small', { 'aria-pressed': 'false' }); this.mapBtn.append(icon('map'), h('span', {}, 'Kaart'));
    const menu = button('', () => this.confirm(cb.leave), 'small'); menu.append(icon('menu'), h('span', {}, 'Menu'));
    this.root = h('section', { class: 'screen hud' }, h('div', { class: 'players' }, ...this.cards.map((c) => c.el)),
      h('div', { class: 'tools' }, this.mapBtn, menu), this.toast, this.count, ...this.markers, this.action);
  }

  setMap(on: boolean) { this.mapBtn.setAttribute('aria-pressed', String(on)); this.mapBtn.replaceChildren(icon(on ? 'back' : 'map'), h('span', {}, on ? 'Terug' : 'Kaart')); this.root.classList.toggle('mapmode', on); if (!on && !this.paused) this.refocus(); }

  /** Terug naar de vraag die openstaat, zodat spatie weer aan het rad draait. */
  private refocus(otherwise?: HTMLElement | null) { (this.action.querySelector<HTMLElement>('[data-first], button:not(:disabled)') ?? otherwise)?.focus({ preventScroll: true }); }

  setPlayers(active: number, left: number[]) {
    this.active = active; this.whole ||= Math.max(...left);
    this.cards.forEach((c, i) => {
      c.el.classList.toggle('active', i === active);
      c.left.textContent = left[i] === 0 ? 'Finish!' : `nog ${left[i]}`;
      c.track.style.setProperty('--p', (1 - left[i] / this.whole).toFixed(3));
      const rank = 1 + left.filter((l) => l < left[i]).length;
      c.rank.textContent = `${rank}e`; c.rank.dataset.rank = String(rank);
    });
  }

  /** Gems en tas van een speler, zoals ze nu in beeld horen. */
  setPurse(player: number, gems: number, bag: readonly ItemId[]) {
    this.cards[player].purse.replaceChildren(gemTag(this.icons, gems), ...bag.map((id) => h('img', { class: 'good', src: this.icons[id], alt: itemInfo(id).name })));
  }

  /** Melding boven in beeld. Op de kaart blijft die weg, behalve als hij vertelt wat er daar beweegt (`map`). */
  say(text: string, color = '#a57be6', ms = 1700, map = false) {
    this.toast.textContent = text; this.toast.style.setProperty('--c', color); this.toast.classList.toggle('map', map);
    this.toast.classList.remove('on'); void this.toast.offsetWidth; this.toast.classList.add('on');
    clearTimeout(this.toastTimer); this.toastTimer = window.setTimeout(() => this.toast.classList.remove('on'), ms);
  }

  /** `translate` en niet `transform`: anders schaalt de animatie van de bel zijn plek op het scherm mee. */
  setCount(n: number | null, x = 0, y = 0) {
    this.count.classList.toggle('on', n !== null);
    if (n !== null) {
      if (this.count.textContent !== String(n)) { this.count.textContent = String(n); if (!reducedMotion()) this.count.animate([{ scale: 1.32 }, { scale: 1 }], { duration: 260, easing: 'ease-out' }); }
      this.count.style.translate = `calc(${x}px - 50%) calc(${y}px - 100% - 6px)`;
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
  /** Sluit 'Race verlaten?' als dat openstaat. */
  dismiss: (() => void) | null = null;

  private ask(...nodes: HTMLElement[]) { this.action.replaceChildren(...nodes); this.action.classList.add('on'); if (!this.paused) (nodes[0].matches('button') ? nodes[0] : nodes[0].querySelector<HTMLElement>('[data-first], button:not(:disabled)'))?.focus({ preventScroll: true }); }
  clear() { this.action.classList.remove('on'); this.action.replaceChildren(); }

  /** Een bot heeft de plek van een speler overgenomen. */
  becomeBot(player: number) { this.cards[player].bot.textContent = 'bot'; }

  /** Grote knop onderin: aan het rad draaien of gooien. */
  private press(label: string, done: () => void) {
    const b = button('', () => { this.clear(); done(); }, 'primary roll', { style: fit(label) });
    b.append(icon(label.startsWith('Draai') ? 'wheel' : 'die'), h('span', {}, label));
    return b;
  }
  waitPress(label: string): Promise<void> { return new Promise((done) => this.ask(this.press(label, done))); }

  /** Begin van een beurt: draaien, of eerst iets uit de tas. `rivals` geeft per voorwerp wie je ermee kunt pakken. */
  waitTurn(label: string, bag: BagItem[], rivals: (id: ItemId) => Contender[]): Promise<TurnChoice> {
    return new Promise((done) => {
      const choose = (c: TurnChoice) => { audio.play('click'); this.clear(); done(c); };
      const open = (id: ItemId) => {
        const { ask, off } = itemInfo(id);
        if (!bag.some((b) => b.id === id && b.usable)) return this.ask(itemCard(this.icons, id, off ?? '', [], start));
        this.ask(itemCard(this.icons, id, id === 'slinger' ? 'In plaats van draaien.' : 'Daarna draai je gewoon.', ask === 'getal' ? [1, 2, 3, 4, 5].map((n) => button(String(n), () => choose({ item: id, steps: n }), 'small number'))
          : ask === 'speler' ? rivals(id).map((c) => h('button', { type: 'button', class: 'target', style: `--c:${c.def.color}`, onclick: () => choose({ item: id, target: c.player }) }, h('img', { src: this.portraits[c.def.id], alt: '' }), h('span', {}, h('strong', {}, c.name), h('small', {}, c.note, ...(c.loot ?? []).map((i) => h('img', { class: 'good', src: this.icons[i], alt: itemInfo(i).name }))))))
          : [button('Gebruik', () => choose({ item: id }), 'primary')], start));
      };
      const start = () => this.ask(h('div', { class: 'turn' }, this.press(label, () => done(null)), bag.length ? bagRow(this.icons, bag, open) : null));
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
        const shown = performance.now(), { price } = itemInfo(id);
        audio.play('click');
        this.ask(itemCard(this.icons, id, c.bag.includes(id) ? 'Je hebt er al een in je tas.' : '', [button(`Koop voor ${price} gems`, () => { if (performance.now() - shown > 350) leave(id); }, 'primary buy')], shelf));
        this.action.querySelector<HTMLElement>('[data-back]')?.focus({ preventScroll: true });
      };
      const shelf = () => this.ask(counter(this.icons, c, (id) => { if (rest()) { if (id) look(id); else leave(null); } }));
      shelf();
    });
  }
  /** Iemand op een ander apparaat is aan zet. Staan er al schelpen in beeld, dan vertellen die genoeg. */
  waiting(text: string) {
    if (this.action.querySelector('.treasure')) return;
    const { el } = this.cards[this.active];
    this.action.replaceChildren(h('p', { class: 'wait', style: el.style.cssText }, el.querySelector('img')!.cloneNode(), h('span', {}, text.replace(/…$/, '')), dots())); this.action.classList.add('on');
  }

  waitOpponent(list: Contender[]): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'rivals' }, h('p', { class: 'asks' }, h('span', { class: 'medal' }, this.cards[this.active].el.querySelector('img')!.cloneNode()), versus(), h('span', {}, h('strong', {}, 'Duel!'), ' Wie daag je uit?')),
      ...list.map((c, i) => h('button', { type: 'button', class: 'rival', style: `--c:${c.def.color};--i:${i};${fit(c.name)}`, onclick: () => { audio.play('click'); this.clear(); done(c.player); } },
        h('span', { class: 'medal' }, h('img', { src: this.portraits[c.def.id], alt: '' })), h('strong', {}, c.name), h('small', {}, c.note))))));
  }

  private shells: HTMLButtonElement[] = [];
  /** Drie dichte schatschelpen. Alleen wie aan de beurt is kan erop tikken. */
  waitShell(title: string, interactive: boolean): Promise<number> {
    return new Promise((done) => {
      this.shells = [0, 1, 2].map((i) => h('button', { type: 'button', class: 'shell', style: `--i:${i}`, disabled: !interactive, 'aria-label': `Schelp ${i + 1}`, onclick: () => { audio.play('click'); this.shells.forEach((s) => { s.disabled = true; }); done(i); } },
        h('span', { class: 'burst' }), svg('0 0 120 122', 'clam', SHELL), h('b', {}), h('span', { class: 'sparks' }, ...Array.from({ length: 10 }, (_, k) => h('i', { style: `--k:${k}` })))));
      this.ask(h('div', { class: 'treasure' }, h('p', { class: 'asks' }, title), ...this.shells));
    });
  }
  /** Zet de schelpen terug in beeld nadat de vraag is weggehaald. */
  keepShells() { this.ask(h('div', { class: 'treasure kept' }, h('p', { class: 'asks' }, 'En erin zit…'), ...this.shells)); }
  /** De gekozen schelp gaat open; daarna laten de andere twee zien wat erin zat. */
  revealShells(shell: number, values: number[]) {
    this.shells.forEach((s, i) => { s.disabled = true; s.querySelector('b')!.replaceChildren(String(values[i]), h('small', {}, 'stappen')); s.classList.add(i === shell ? 'picked' : 'other'); });
  }
  waitSkip(onSkip: () => void) { this.ask(button('Overslaan', () => { this.clear(); onSkip(); }, 'small skip')); }

  waitRoute(options: RouteOption[], remaining: number): Promise<number> {
    return new Promise((done) => this.ask(h('div', { class: 'routes' }, h('p', { class: 'asks' }, h('strong', {}, 'Kies je route'), ` nog ${remaining} ${remaining === 1 ? 'stap' : 'stappen'}`),
      ...options.map((o) => h('button', { type: 'button', class: 'route', style: `--c:${o.color}`, onclick: () => { audio.play('click'); this.clear(); done(o.to); } },
        h('strong', {}, o.name), h('span', {}, o.hint), h('small', {}, [`${o.steps} vakjes`, o.gems ? gemCount(o.gems) : '', o.shop ? 'winkel' : ''].filter(Boolean).join(' · ')))))));
  }

  confirm(leave: () => void) {
    const back = [...this.root.children], from = document.activeElement as HTMLElement | null;
    const close = this.dismiss = () => { this.dismiss = null; this.paused = false; this.root.classList.remove('asking'); back.forEach((el) => el.removeAttribute('inert')); box.remove(); this.refocus(from); };
    const box = h('div', { class: 'overlay leave' }, panel('', h('h2', {}, 'Race verlaten?'), h('p', {}, 'De tussenstand gaat verloren.'), h('div', { class: 'row' }, button('Doorspelen', close, 'primary large', { 'data-back': true }), button('Verlaten', leave))));
    // Tijdens een minigame is dit scherm niet het bovenste, dus Escape hier zelf afhandelen.
    box.addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } });
    this.paused = true; this.root.classList.add('asking'); back.forEach((el) => el.setAttribute('inert', ''));
    this.root.append(box); box.querySelector<HTMLElement>('[data-back]')!.focus();
  }

  results(list: Result[], portraits: Portraits, again: { label: string; run: () => void }, leave: () => void) {
    this.setCount(null);
    this.root.classList.add('done');
    this.root.append(h('div', { class: 'overlay results' }, panel('', h('div', { class: 'party', 'aria-hidden': 'true' }, ...Array.from({ length: 26 }, (_, k) => h('i', { style: `--k:${k};--x:${(k * 37) % 100}` }))),
      h('h2', { style: fit(`${list[0].name} wint!`) }, `${list[0].name} wint!`),
      h('ol', {}, ...list.map((r, i) => h('li', { style: `--c:${r.def.color};--i:${i};${fit(r.name)}` },
        h('div', { class: 'medal' }, i ? null : h('span', { class: 'burst' }), h('img', { src: portraits[r.def.id], alt: '' }), i ? null : svg('0 0 100 44', 'crown', CROWN)),
        h('strong', {}, r.name), h('div', { class: 'step' }, h('b', {}, String(i + 1)), h('small', {}, r.left ? `nog ${r.left}` : `${r.spins} ${r.spins === 1 ? 'draai' : 'draaien'}`))))),
      h('div', { class: 'row' }, button(again.label, again.run, 'primary large'), button('Hoofdmenu', leave)))));
  }
}
