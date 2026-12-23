import { h, svg } from '../ui/dom';
import { NO_INPUT, type PlayerInput } from './sim';
import type { Cast, ControlSpec } from './types';

/** Toetsen per menselijke speler, op volgorde. Speelt er één mens, dan werken de eerste twee sets allebei. */
const KEYS = [
  { up: ['KeyW'], left: ['KeyA'], down: ['KeyS'], right: ['KeyD'], a: ['Space'], b: ['KeyQ'], move: 'W A S D', sides: 'A en D', aName: 'spatie', bName: 'S' },
  { up: ['ArrowUp'], left: ['ArrowLeft'], down: ['ArrowDown'], right: ['ArrowRight'], a: ['Enter', 'ShiftRight'], b: ['Backspace'], move: 'pijltjes', sides: '← en →', aName: 'Enter', bName: '↓' },
  { up: ['KeyI'], left: ['KeyJ'], down: ['KeyK'], right: ['KeyL'], a: ['KeyO'], b: ['KeyU'], move: 'I J K L', sides: 'J en L', aName: 'O', bName: 'K' },
  { up: ['Numpad8'], left: ['Numpad4'], down: ['Numpad5'], right: ['Numpad6'], a: ['Numpad0', 'NumpadEnter'], b: ['NumpadDecimal'], move: '8 4 5 6 (numeriek)', sides: '4 en 6 (numeriek)', aName: '0 (numeriek)', bName: '5' },
];
/** Losse toetsdoppen voor op de introkaart, in de volgorde omhoog, links, omlaag, rechts. */
const CAPS = [['W', 'A', 'S', 'D'], ['↑', '←', '↓', '→'], ['I', 'J', 'K', 'L'], ['8', '4', '5', '6']];
const chevron = (d: string) => svg('0 0 24 24', 'mg-chevron', `<path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
/** Eén regel uitleg. `caps` zijn dezelfde toetsen als losse doppen (meer sets = kies zelf), `icon` is het gebaar bij aanraken. */
export interface Hint { key: string; does: string; caps?: string[][]; icon?: 'drag' | 'stick' | 'tap' }
type Dir = 'up' | 'left' | 'down' | 'right';
interface Pad { stick: { id: number; x: number; y: number; dx: number; dy: number } | null; a: boolean; b: boolean; left: boolean; right: boolean }

export const touchFirst = () => matchMedia('(pointer: coarse)').matches;

/** Verzamelt toetsenbord, controllers en aanrakingen tot één invoer per seat. */
export class Controls {
  readonly root = h('div', { class: 'mg-pads' });
  /** Aan zodra er gespeeld wordt; daarbuiten telt geen enkele druk. */
  active = false;
  private down = new Set<string>(); private taps = new Set<string>();
  private pads: Pad[]; private knobs: (HTMLElement | null)[];
  private offs: (() => void)[] = [];
  private humans: Cast[];

  constructor(private cast: Cast[], private spec: ControlSpec, private surface: HTMLElement, /** Seat van de uitdager bij 1 tegen 3, anders -1. */ private boss = -1) {
    this.humans = cast.filter((c) => c.human);
    this.pads = this.humans.map(() => ({ stick: null, a: false, b: false, left: false, right: false }));
    this.knobs = this.humans.map(() => null);
    const on = (t: EventTarget, k: string, fn: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, fn as EventListener, o); this.offs.push(() => t.removeEventListener(k, fn as EventListener, o)); };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (!this.active || e.repeat || !this.uses(e.code)) return;
      e.preventDefault(); this.down.add(e.code); this.taps.add(e.code);
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.down.delete(e.code); });
    on(window, 'blur', () => this.release());
    if (this.humans.length === 1) this.single(on);
    this.buildPads();
    // Een aanraking op een laptop met touchscreen zet de knoppen alsnog aan.
    on(window, 'pointerdown', (e: PointerEvent) => { if (e.pointerType === 'touch') this.root.classList.add('touch'); });
    this.root.classList.toggle('touch', touchFirst());
  }

  private uses(code: string) { return KEYS.slice(0, Math.max(2, this.humans.length)).some((k) => [...k.up, ...k.down, ...k.left, ...k.right, ...k.a, ...k.b].includes(code)); }
  release() { this.down.clear(); this.taps.clear(); this.pads.forEach((p) => Object.assign(p, { stick: null, a: false, b: false, left: false, right: false })); this.knobs.forEach((k) => k?.style.removeProperty('transform')); }

  /** Eén mens: het hele beeld is de bediening. Slepen is lopen, tikken is de actieknop. */
  private single(on: (t: EventTarget, k: string, fn: (e: never) => void) => void) {
    const pad = this.pads[0], free = this.spec.stick === 'free', ring = h('div', { class: 'mg-stick float' }, h('i', {}));
    if (free) { this.root.append(ring); this.knobs[0] = ring.firstElementChild as HTMLElement; }
    on(this.surface, 'pointerdown', (e: PointerEvent) => {
      if (!this.active) return;
      if (!free) { this.taps.add('tap'); pad.a = true; return; }
      if (pad.stick) return;
      pad.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
      ring.style.left = `${e.clientX}px`; ring.style.top = `${e.clientY}px`; ring.classList.add('on');
    });
    on(window, 'pointermove', (e: PointerEvent) => { if (pad.stick?.id === e.pointerId) this.drag(0, e); });
    const up = (e: PointerEvent) => { if (!free) { pad.a = false; return; } if (pad.stick?.id !== e.pointerId) return; pad.stick = null; ring.classList.remove('on'); this.knobs[0]!.style.removeProperty('transform'); };
    on(window, 'pointerup', up as (e: never) => void); on(window, 'pointercancel', up as (e: never) => void);
  }

  private drag(k: number, e: PointerEvent) {
    const s = this.pads[k].stick!, R = 52, x = e.clientX - s.x, y = e.clientY - s.y, d = Math.hypot(x, y), f = d > R ? R / d : 1;
    s.dx = x * f / R; s.dy = y * f / R;
    this.knobs[k]!.style.transform = `translate(${x * f}px, ${y * f}px)`;
  }

  /** Knoppen op het scherm: bij meer mensen elk een eigen hoek (alleen bij aanraken), bij één mens alleen wat tikken niet kan. */
  private buildPads() {
    const solo = this.humans.length === 1, { stick, a, b } = this.spec;
    this.root.classList.toggle('solo', solo);
    this.humans.forEach((c, k) => {
      const pad = this.pads[k], hold = (key: 'a' | 'b' | 'left' | 'right', label: string, cls: string, face: Node | null = null) => {
        const set = (v: boolean) => (e: Event) => { e.preventDefault(); if (this.active) { pad[key] = v; if (v) this.taps.add(`${k}${key}`); el.classList.toggle('down', v); } };
        const el = h('button', { type: 'button', class: `mg-key ${cls}`, tabindex: '-1', 'aria-label': `${c.name}: ${label}`, onpointerdown: set(true), onpointerup: set(false), onpointercancel: set(false), onpointerleave: set(false) }, face ?? label, solo && (key === 'a' || key === 'b') ? h('kbd', { 'aria-hidden': 'true' }, key === 'a' ? KEYS[0].aName : KEYS[1].bName) : null);
        return el;
      };
      const parts: HTMLElement[] = [];
      if (stick === 'free' && !solo) {
        const base = h('div', { class: 'mg-stick', onpointerdown: ((e: PointerEvent) => {
          if (!this.active || pad.stick) return;
          const r = base.getBoundingClientRect(); base.setPointerCapture(e.pointerId);
          pad.stick = { id: e.pointerId, x: r.left + r.width / 2, y: r.top + r.height / 2, dx: 0, dy: 0 }; this.drag(k, e);
        }) as EventListener, onpointermove: ((e: PointerEvent) => { if (pad.stick?.id === e.pointerId) this.drag(k, e); }) as EventListener,
        onpointerup: (() => { pad.stick = null; this.knobs[k]!.style.removeProperty('transform'); }) as EventListener, onpointercancel: (() => { pad.stick = null; this.knobs[k]!.style.removeProperty('transform'); }) as EventListener }, h('i', {}));
        this.knobs[k] = base.firstElementChild as HTMLElement; parts.push(base);
      }
      if (stick === 'sides') parts.push(hold('left', 'links', 'side', chevron('M15 5 L8 12 L15 19')), hold('right', 'rechts', 'side', chevron('M9 5 L16 12 L9 19')));
      if (a && (!solo || stick !== 'none' || b)) parts.push(hold('a', a, 'a'));
      if (b) parts.push(hold('b', b, 'b'));
      if (parts.length) this.root.append(h('div', { class: `mg-pad at-${solo ? 'solo' : k}`, style: `--c:${c.color}` }, h('span', {}, c.name), ...parts));
    });
  }

  /** Leest de invoer van dit beeld. Korte tikken tussen twee beelden in gaan niet verloren. */
  read(): PlayerInput[] {
    if (!this.active) return this.cast.map(() => NO_INPUT);
    const gamepads = (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected);
    const hit = (codes: string[]) => codes.some((c) => this.down.has(c) || this.taps.has(c));
    const out = this.cast.map((c) => {
      const k = this.humans.indexOf(c);
      if (k < 0) return NO_INPUT;
      const sets = this.humans.length === 1 ? [KEYS[0], KEYS[1]] : [KEYS[k]], dir = (d: Dir) => sets.some((s) => hit(s[d])), pad = this.pads[k], g = gamepads[k];
      const buttonsOnly = this.spec.stick !== 'free';
      let x = +dir('right') - +dir('left') + +(pad.right || this.taps.has(`${k}right`)) - +(pad.left || this.taps.has(`${k}left`)), y = +dir('up') - +dir('down');
      if (pad.stick) { x += pad.stick.dx; y -= pad.stick.dy; }
      let a = sets.some((s) => hit(s.a)) || pad.a || this.taps.has(`${k}a`) || (k === 0 && this.taps.has('tap')) || (buttonsOnly && dir('up'));
      let b = sets.some((s) => hit(s.b)) || pad.b || this.taps.has(`${k}b`) || (buttonsOnly && dir('down'));
      if (g) {
        const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
        x += dead(g.axes[0] ?? 0) + +!!g.buttons[15]?.pressed - +!!g.buttons[14]?.pressed; y += -dead(g.axes[1] ?? 0) + +!!g.buttons[12]?.pressed - +!!g.buttons[13]?.pressed;
        a ||= !!g.buttons[0]?.pressed; b ||= !!g.buttons[1]?.pressed || !!g.buttons[2]?.pressed;
      }
      const d = Math.hypot(x, y);
      if (d > 1) { x /= d; y /= d; }
      return { x, y, a, b };
    });
    this.taps.clear();
    return out;
  }

  /** Bedieningsuitleg per mens, voor de introkaart. */
  hints(): { cast: Cast; lines: Hint[] }[] {
    const touch = this.root.classList.contains('touch'), solo = this.humans.length === 1, { stick, a, b } = this.spec;
    return this.humans.map((c, k) => {
      const s = KEYS[k], lines: Hint[] = [], sides = (n: number) => [CAPS[n][1], CAPS[n][3]], walk = (this.boss === c.seat && this.spec.boss) || this.spec.move || 'Lopen';
      if (stick === 'free') lines.push(touch ? { key: solo ? 'Sleep over het scherm' : 'Je eigen stick', does: walk, icon: solo ? 'drag' : 'stick' } : { key: solo ? 'W A S D of pijltjes' : s.move, does: walk, caps: solo ? CAPS.slice(0, 2) : [CAPS[k]] });
      if (stick === 'sides') lines.push(touch ? { key: 'Links en rechts', does: 'Kiezen', caps: [['←', '→']] } : { key: solo ? '← en →' : s.sides, does: 'Kiezen', caps: [sides(solo ? 1 : k)] });
      if (a) lines.push(touch ? (solo && !b && stick === 'none' ? { key: 'Tik op het scherm', does: a, icon: 'tap' } : { key: `Knop ${a}`, does: a, icon: 'tap' }) : { key: solo ? 'spatie of klik' : s.aName, does: a, caps: solo && stick !== 'free' ? [['spatie'], ['klik']] : [[solo ? 'spatie' : s.aName.replace(' (numeriek)', '')]] });
      if (b) lines.push(touch ? { key: `Knop ${b}`, does: b, icon: 'tap' } : { key: solo ? '↓ of S' : s.bName, does: b, caps: solo ? [['↓'], ['S']] : [[s.bName]] });
      return { cast: c, lines };
    });
  }

  dispose() { this.offs.forEach((f) => f()); this.root.remove(); }
}
