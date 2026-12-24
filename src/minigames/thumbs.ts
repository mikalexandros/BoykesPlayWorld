import { h } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import type { Pads } from './flow';
import { touchFirst } from './input';
import { hintLines, KEYS, padNames } from './keys';
import type { Cast } from './types';

/** Controllers op volgorde van aansluiten: de eerste is voor de eerste mens. */
const gamepads = () => (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected);

/**
 * Bediening van de strandspellen: één grote knop per mens op dit apparaat, in zijn eigen kleur. Anders dan bij de grote games telt hier elke
 * druk los mee, ook als er twee in één beeld vallen: bij Palmklimmen is snel tikken het hele spel.
 */
export class Thumbs implements Pads {
  readonly root: HTMLElement;
  private on = false; private humans: Cast[]; private keys: string[][]; private tops: HTMLElement[] = [];
  private held: boolean[]; private life = new AbortController();

  constructor(cast: Cast[], private verb: string, portraits: Portraits, surface: HTMLElement, /** Geeft terug of de druk iets deed. */ private press: (seat: number) => boolean) {
    const humans = this.humans = cast.filter((c) => c.human), solo = humans.length === 1, { signal } = this.life;
    // Speelt er één mens, dan werken de eerste twee toetsensets allebei.
    this.keys = humans.map((_, k) => (solo ? KEYS.slice(0, 2) : [KEYS[k]]).flatMap((s) => [...s.a, ...s.up])); this.held = humans.map(() => true);
    this.root = h('div', { class: `mg-thumbs of-${humans.length}` }, ...humans.map((c, k) => {
      const top = h('span', { class: 'mg-top' }, h('img', { src: portraits[c.def.id], alt: '' }), h('strong', {}, verb), h('kbd', { 'aria-hidden': 'true' }, solo ? 'spatie' : KEYS[k].aName));
      this.tops.push(top);
      // De rand eromheen blijft liggen, zodat een duim die net naast het bordje komt ook raak is.
      return h('button', { type: 'button', class: 'mg-thumb', tabindex: '-1', style: `--c:${c.color}`, 'aria-label': `${c.name}: ${verb}`, onpointerdown: (e: Event) => { e.preventDefault(); this.hit(k); }, oncontextmenu: (e: Event) => e.preventDefault() }, top);
    }));
    this.root.classList.toggle('touch', touchFirst());
    addEventListener('pointerdown', (e) => { if (e.pointerType === 'touch') this.root.classList.add('touch'); }, { signal });
    // Alleen spelen? Dan mag je tikken waar je wilt.
    if (solo) surface.addEventListener('pointerdown', () => this.hit(0), { signal });
    addEventListener('keydown', (e) => { const k = this.on ? this.keys.findIndex((set) => set.includes(e.code)) : -1; if (k < 0) return; e.preventDefault(); if (!e.repeat) this.hit(k); }, { signal });
  }

  get active() { return this.on; }
  set active(on: boolean) { this.on = on; this.root.classList.toggle('live', on); }

  private hit(k: number) {
    if (!this.on) return;
    const did = this.press(this.humans[k].seat);
    this.tops[k].animate(did ? [{ translate: '0 var(--diep)' }, { translate: '0 var(--diep)', offset: 0.4 }, { translate: '0 -6%', offset: 0.75 }, { translate: '0 0' }] : [{ translate: '0 0' }, { translate: '-2% 25%' }, { translate: '2% 25%' }, { translate: '0 0' }], { duration: did ? 190 : 170, easing: 'ease-out' });
  }

  /** Elk beeld: controllers melden zelf niets, dus kijken we of er een knop bij is gekomen. */
  poll() {
    const pads = gamepads();
    this.humans.forEach((_, k) => { const down = !!pads[k]?.buttons.slice(0, 4).some((b) => b.pressed); if (down && !this.held[k]) this.hit(k); this.held[k] = down; });
  }
  /** Wie niet meer meedoet krijgt een grijze knop. */
  rest(seat: number, off: boolean) { const k = this.humans.findIndex((c) => c.seat === seat); if (k >= 0) this.root.children[k].classList.toggle('off', off); }
  release() { this.held.fill(true); }
  hints() {
    const touch = this.root.classList.contains('touch'), pads = gamepads();
    return this.humans.map((cast, k) => ({ cast, lines: hintLines(k, this.humans.length, { stick: 'none', a: this.verb }, { touch, pad: pads[k] && padNames(pads[k].id) }) }));
  }
  dispose() { this.life.abort(); this.root.remove(); }
}
