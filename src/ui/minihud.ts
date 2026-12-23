import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import type { MiniInfo } from '../game/minigames/list';
import { button, h } from './dom';
import type { Portraits } from './screens';

export interface MiniSeat { def: CharacterDef; name: string; /** Drukt iemand op dit apparaat zelf? */ local: boolean }

/** Toets per speler op dit apparaat. Fysieke plekken, dus ook goed op AZERTY. */
const KEYS = [['Space', 'Spatie'], ['Enter', 'Enter'], ['ArrowUp', '↑'], ['KeyX', 'X']] as const;

/** Scherm van een minigame: uitleg, aftellen, standen en per speler één grote knop. */
export class MiniHud {
  readonly root: HTMLElement;
  private pills: { el: HTMLElement; text: HTMLElement }[];
  private pads: HTMLElement[] = [];
  private center = h('div', { class: 'mini-center', role: 'status' });
  private onPress: (seat: number) => void = () => {};
  private offs: (() => void)[] = [];

  constructor(private info: MiniInfo, private seats: MiniSeat[], private portraits: Portraits, private duel: boolean) {
    this.pills = seats.map((s) => { const text = h('b', {}); return { text, el: h('div', { class: 'mini-pill', style: `--c:${s.def.color}` }, h('img', { src: portraits[s.def.id], alt: '' }), h('span', {}, s.name), text) }; });
    const mine = seats.flatMap((s, i) => (s.local ? [i] : []));
    this.pads = mine.map((seat, k) => {
      const s = seats[seat], pad = h('div', { class: 'mini-pad', style: `--c:${s.def.color}` }, mine.length > 1 ? h('img', { src: portraits[s.def.id], alt: '' }) : null, h('strong', {}, info.verb), h('kbd', {}, KEYS[k][1]));
      const press = () => { pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit'); this.onPress(seat); };
      pad.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
      const key = (e: KeyboardEvent) => { if (e.code !== KEYS[k][0] || !this.root.classList.contains('live')) return; e.preventDefault(); if (!e.repeat) press(); };
      addEventListener('keydown', key); this.offs.push(() => removeEventListener('keydown', key));
      return pad;
    });
    this.root = h('section', { class: `mini count-${mine.length}` }, h('div', { class: 'mini-pills' }, ...this.pills.map((p) => p.el)), this.center, h('div', { class: 'mini-pads' }, ...this.pads));
  }

  /** Uitleg vooraf. Klaar zodra iemand op dit apparaat op de knop tikt (of vanzelf als er alleen gekeken wordt). */
  intro(): Promise<void> {
    const s = this.seats, plays = s.some((x) => x.local);
    return new Promise((done) => {
      const face = (x: MiniSeat) => h('span', { class: 'mini-face', style: `--c:${x.def.color}` }, h('span', { class: 'medal' }, h('img', { src: this.portraits[x.def.id], alt: '' })), h('small', {}, x.name));
      const go = button(plays ? 'Klaar!' : 'Kijken', () => { go.disabled = true; go.textContent = 'Wachten op de rest…'; done(); }, 'primary large');
      this.center.replaceChildren(h('div', { class: 'mini-card' }, h('p', { class: 'mini-kicker' }, this.duel ? 'Duel' : 'Ieder voor zich'), h('h2', {}, this.info.name), h('p', {}, this.info.goal),
        h('div', { class: 'mini-faces' }, ...s.flatMap((x, i) => (this.duel && i ? [h('i', {}, 'vs'), face(x)] : [face(x)]))), go));
      go.focus({ preventScroll: true });
      if (!plays) setTimeout(() => { if (!go.disabled) go.click(); }, 3500);
    });
  }

  /** Groot woord in beeld: 3, 2, 1, Go! */
  shout(text: string) { this.center.replaceChildren(h('div', { class: 'mini-shout' }, text)); }
  clearCenter() { this.center.replaceChildren(); }

  play(onPress: (seat: number) => void) { this.onPress = onPress; this.root.classList.add('live'); }
  stop() { this.onPress = () => {}; this.root.classList.remove('live'); }

  setLabel(seat: number, text: string) { const t = this.pills[seat].text; if (t.textContent !== text) t.textContent = text; }

  /** Uitslag: winnaar bovenaan. */
  result(order: number[], line: string) {
    audio.play('fanfare');
    this.pills.forEach((p, i) => p.el.classList.toggle('winner', i === order[0]));
    const w = this.seats[order[0]];
    this.center.replaceChildren(h('div', { class: 'mini-card mini-win', style: `--c:${w.def.color}` }, h('span', { class: 'medal' }, h('img', { src: this.portraits[w.def.id], alt: '' })), h('h2', {}, `${w.name} wint!`), h('p', {}, line)));
  }

  dispose() { this.offs.forEach((f) => f()); this.root.remove(); }
}

/** Gordijn dat dichtgaat voor een wissel van decor. `open` haalt het weer weg. */
export async function curtain(): Promise<() => void> {
  const el = h('div', { class: 'curtain', 'aria-hidden': 'true' });
  document.body.append(el);
  await new Promise((r) => setTimeout(r, 480));
  return () => { el.classList.add('out'); setTimeout(() => el.remove(), 600); };
}
