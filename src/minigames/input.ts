import { h, svg } from '../ui/dom';
import { hintLines, KEYS, padNames, readKeys, type Hint } from './keys';
import { NO_INPUT, type PlayerInput } from './sim';
import type { Cast, ControlSpec } from './types';
import { settings } from '../core/settings';
import { clamp } from '../core/noise';

/** Rondkijken: radialen per beeldpunt van de muis en van een vinger, radialen per seconde voor toetsen en stick, en hoe ver je omhoog en omlaag kunt. */
const MOUSE = 0.0022, FINGER = 0.0058, TURN = 2.7, STICK = 3.1, UP = 1.25;

const chevron = (d: string) => svg('0 0 24 24', 'mg-chevron', `<path d="${d}" fill="none" stroke="currentColor" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`);
interface Pad { stick: { id: number; x: number; y: number; dx: number; dy: number } | null; a: boolean; b: boolean; left: boolean; right: boolean }

export const touchFirst = () => matchMedia('(pointer: coarse)').matches;

/** Controllers op volgorde van aansluiten: de eerste is voor de eerste mens. */
const gamepads = () => (navigator.getGamepads?.() ?? []).filter((g): g is Gamepad => !!g?.connected);

/** Verzamelt toetsenbord, controllers en aanrakingen tot één invoer per seat. */
export class Controls {
  readonly root = h('div', { class: 'mg-pads' });
  /** Aan zodra er gespeeld wordt; daarbuiten telt geen enkele druk. */
  active = false;
  private down = new Set<string>(); private taps = new Set<string>();
  private pads: Pad[]; private knobs: (HTMLElement | null)[];
  private offs: (() => void)[] = [];
  private humans: Cast[];
  /** Waar elke mens heen kijkt. Het beeld leest dit rechtstreeks, zodat rondkijken nooit achterloopt. */
  private eyes: { yaw: number; pitch: number; rate: number }[];
  private locked = false; private clickHint = h('p', { class: 'mg-relock', hidden: true }, 'Klik om rond te kijken');
  /** De speler heeft de muis losgelaten met Escape. */
  onEscape: () => void = () => {};

  constructor(private cast: Cast[], private spec: ControlSpec, private surface: HTMLElement) {
    this.humans = cast.filter((c) => c.human);
    this.pads = this.humans.map(() => ({ stick: null, a: false, b: false, left: false, right: false }));
    this.knobs = this.humans.map(() => null); this.eyes = this.humans.map(() => ({ yaw: 0, pitch: 0, rate: 0 }));
    const on = (t: EventTarget, k: string, fn: (e: never) => void, o?: AddEventListenerOptions) => { t.addEventListener(k, fn as EventListener, o); this.offs.push(() => t.removeEventListener(k, fn as EventListener, o)); };
    on(window, 'keydown', (e: KeyboardEvent) => {
      if (!this.active || e.repeat || !this.uses(e.code)) return;
      e.preventDefault(); this.down.add(e.code); this.taps.add(e.code);
    });
    on(window, 'keyup', (e: KeyboardEvent) => { this.down.delete(e.code); });
    on(window, 'blur', () => this.release());
    if (this.humans.length === 1) if (spec.look) this.gaze(on); else this.single(on);
    this.buildPads();
    // Een aanraking op een laptop met touchscreen zet de knoppen alsnog aan.
    on(window, 'pointerdown', (e: PointerEvent) => { if (e.pointerType === 'touch') this.root.classList.add('touch'); });
    this.root.classList.toggle('touch', touchFirst());
  }

  /** Kijkrichting van een speler op dit apparaat, of null voor wie hier niet speelt. */
  view(seat: number) { return this.eyes[this.humans.findIndex((c) => c.seat === seat)] ?? null; }
  /** Zet iemands blik recht vooruit in deze richting, bijvoorbeeld bij de start of als hij ergens opnieuw begint. */
  aim(seat: number, yaw: number) { const e = this.view(seat); if (e) Object.assign(e, { yaw, pitch: 0, rate: 0 }); }

  private get mouse() { return !!this.spec.look && this.humans.length === 1 && !this.root.classList.contains('touch'); }
  /** Vraagt om de muis. De browser mag dat weigeren; dan staat er dat je moet klikken, en slepen werkt intussen ook. */
  grab() {
    if (!this.mouse || this.locked) return;
    this.clickHint.hidden = false;
    try { void (this.surface.requestPointerLock?.() as Promise<void> | undefined)?.catch?.(() => {}); } catch { /* dan met slepen */ }
  }
  /** Geeft de muis terug, voor een venster met knoppen. */
  private free() { this.clickHint.hidden = true; if (this.locked) { this.locked = false; document.exitPointerLock(); } }

  /** Eén mens die rondkijkt. Muis: vastgepakt of slepend. Vinger: links op het scherm lopen, rechts kijken. */
  private gaze(on: (t: EventTarget, k: string, fn: (e: never) => void) => void) {
    const pad = this.pads[0], eye = this.eyes[0], ring = h('div', { class: 'mg-stick float' }, h('i', {})); let drag: { id: number; x: number; y: number } | null = null;
    this.root.append(ring, this.clickHint); this.knobs[0] = ring.firstElementChild as HTMLElement;
    const turn = (dx: number, dy: number, k: number) => { eye.yaw += dx * k * settings.look; eye.pitch = clamp(eye.pitch - dy * k * settings.look, -UP, UP); };
    on(document, 'pointerlockchange', () => {
      const mine = document.pointerLockElement === this.surface;
      if (mine) { this.locked = true; this.clickHint.hidden = true; } else if (this.locked) { this.locked = false; this.release(); this.onEscape(); }
    });
    // Sommige browsers melden bij het vastpakken één wilde sprong; die telt niet.
    on(document, 'mousemove', (e: MouseEvent) => { if (this.locked && Math.abs(e.movementX) < 400 && Math.abs(e.movementY) < 400) turn(e.movementX, e.movementY, MOUSE); });
    on(this.surface, 'contextmenu', (e: Event) => e.preventDefault());
    on(this.surface, 'pointerdown', (e: PointerEvent) => {
      if (!this.active) return;
      if (e.pointerType === 'mouse') {
        if (!this.locked) { this.grab(); drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; return; }
        const key = e.button === 2 ? 'b' : 'a'; pad[key] = true; this.taps.add(`0${key}`); return;
      }
      if (e.clientX < innerWidth * 0.45 && !pad.stick) {
        pad.stick = { id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0 };
        ring.style.left = `${e.clientX}px`; ring.style.top = `${e.clientY}px`; ring.classList.add('on');
      } else drag ??= { id: e.pointerId, x: e.clientX, y: e.clientY };
    });
    // Met twee muisknoppen tegelijk komt de tweede niet als `pointerdown` binnen, vandaar de losse muisgebeurtenissen.
    on(document, 'mousedown', (e: MouseEvent) => { if (!this.active || !this.locked) return; const key = e.button === 2 ? 'b' : 'a'; pad[key] = true; this.taps.add(`0${key}`); });
    on(document, 'mouseup', (e: MouseEvent) => { if (e.button === 2) pad.b = false; else pad.a = false; });
    on(window, 'pointermove', (e: PointerEvent) => {
      if (pad.stick?.id === e.pointerId) this.drag(0, e);
      else if (drag?.id === e.pointerId && !this.locked) { turn(e.clientX - drag.x, e.clientY - drag.y, FINGER); drag.x = e.clientX; drag.y = e.clientY; }
    });
    const up = (e: PointerEvent) => { if (drag?.id === e.pointerId) drag = null; if (pad.stick?.id === e.pointerId) { pad.stick = null; ring.classList.remove('on'); this.knobs[0]!.style.removeProperty('transform'); } };
    on(window, 'pointerup', up as (e: never) => void); on(window, 'pointercancel', up as (e: never) => void);
    this.look = (e: PointerEvent, from: { x: number; y: number }) => turn(e.clientX - from.x, e.clientY - from.y, FINGER);
  }
  /** Kijken met de vinger die op een actieknop ligt: zo kun je tegelijk schieten en richten. */
  private look: ((e: PointerEvent, from: { x: number; y: number }) => void) | null = null;

  private uses(code: string) { return KEYS.slice(0, Math.max(2, this.humans.length)).some((k) => [...k.up, ...k.down, ...k.left, ...k.right, ...k.a, ...k.b].includes(code)); }
  release() { this.free(); this.down.clear(); this.taps.clear(); this.pads.forEach((p) => Object.assign(p, { stick: null, a: false, b: false, left: false, right: false })); this.knobs.forEach((k) => { k?.style.removeProperty('transform'); k?.parentElement!.classList.remove('on'); }); }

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
        const set = (v: boolean) => (e: Event) => { e.preventDefault(); if (this.active) { pad[key] = v; if (v) this.taps.add(`${k}${key}`); el.classList.toggle('down', v); } }; let from: { x: number; y: number } | null = null;
        const el = h('button', { type: 'button', class: `mg-key ${cls}`, tabindex: '-1', 'aria-label': `${c.name}: ${label}`, onpointerdown: ((e: PointerEvent) => { set(true)(e); if (this.look) { el.setPointerCapture(e.pointerId); from = { x: e.clientX, y: e.clientY }; } }) as EventListener, onpointermove: ((e: PointerEvent) => { if (from && this.look) { this.look(e, from); from = { x: e.clientX, y: e.clientY }; } }) as EventListener, onpointerup: set(false), onpointercancel: set(false), onpointerleave: set(false) }, face ?? label, solo && (key === 'a' || key === 'b') ? h('kbd', { 'aria-hidden': 'true' }, key === 'a' ? (this.spec.look ? 'klik' : KEYS[0].aName) : this.spec.look ? 'rechts' : KEYS[1].bName) : null);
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
  read(dt = 0): PlayerInput[] {
    if (!this.active) return this.cast.map(() => NO_INPUT);
    const connected = gamepads(), hit = (codes: string[]) => codes.some((c) => this.down.has(c) || this.taps.has(c));
    const out = this.cast.map((c) => {
      const k = this.humans.indexOf(c);
      if (k < 0) return NO_INPUT;
      const keys = readKeys(k, this.humans.length, this.spec, hit), pad = this.pads[k], g = connected[k];
      let x = keys.x + +(pad.right || this.taps.has(`${k}right`)) - +(pad.left || this.taps.has(`${k}left`)), { y } = keys;
      if (pad.stick) { x += pad.stick.dx; y -= pad.stick.dy; }
      let a = keys.a || pad.a || this.taps.has(`${k}a`) || (k === 0 && this.taps.has('tap')), b = keys.b || pad.b || this.taps.has(`${k}b`);
      let turn = keys.turn, tilt = 0;
      if (g) {
        const dead = (v: number) => (Math.abs(v) < 0.18 ? 0 : v);
        x += dead(g.axes[0] ?? 0) + +!!g.buttons[15]?.pressed - +!!g.buttons[14]?.pressed; y += -dead(g.axes[1] ?? 0) + +!!g.buttons[12]?.pressed - +!!g.buttons[13]?.pressed;
        a ||= !!g.buttons[0]?.pressed; b ||= !!g.buttons[1]?.pressed || !!g.buttons[2]?.pressed;
        if (this.spec.look) { a ||= !!g.buttons[7]?.pressed; b ||= !!g.buttons[6]?.pressed; const soft = (v: number) => dead(v) * Math.abs(v); turn += soft(g.axes[2] ?? 0) * STICK / TURN; tilt = -soft(g.axes[3] ?? 0); }
      }
      if (this.spec.look) {
        const eye = this.eyes[k];
        // Samen op één apparaat draai je met links en rechts, want er zijn te weinig toetsen om ook nog opzij te stappen.
        if (this.humans.length > 1 && pad.stick) { turn += pad.stick.dx * Math.abs(pad.stick.dx); x -= pad.stick.dx; }
        // Kort tikken is precies richten, vasthouden draait door.
        eye.rate += (turn - eye.rate) * (1 - Math.exp(-dt * (turn ? 9 : 26)));
        eye.yaw += eye.rate * TURN * settings.look * dt; eye.pitch = clamp(eye.pitch + tilt * 2 * settings.look * dt, -UP, UP);
        if (this.humans.length > 1 && !tilt) eye.pitch *= Math.exp(-dt * 3);
      }
      const d = Math.hypot(x, y);
      if (d > 1) { x /= d; y /= d; }
      return this.spec.look ? { x, y, a, b, yaw: this.eyes[k].yaw, pitch: this.eyes[k].pitch } : { x, y, a, b };
    });
    this.taps.clear();
    return out;
  }

  /** Bedieningsuitleg per mens, voor de introkaart. */
  hints(): { cast: Cast; lines: Hint[] }[] {
    const touch = this.root.classList.contains('touch'), connected = gamepads();
    return this.humans.map((cast, k) => ({ cast, lines: hintLines(k, this.humans.length, this.spec, { touch, pad: connected[k] && padNames(connected[k].id) }) }));
  }

  dispose() { this.free(); this.offs.forEach((f) => f()); this.root.remove(); }
}
