import type { PlayerInput } from './sim';
import type { ControlSpec } from './types';

/** Toetsen per menselijke speler, op volgorde. Speelt er één mens, dan werken de eerste twee sets allebei. De cijfers werken ook zonder numeriek blok. */
export const KEYS = [
  { up: ['KeyW'], left: ['KeyA'], down: ['KeyS'], right: ['KeyD'], a: ['Space'], b: ['KeyQ'], move: 'W A S D', sides: 'A en D', aName: 'spatie', bName: 'S' },
  { up: ['ArrowUp'], left: ['ArrowLeft'], down: ['ArrowDown'], right: ['ArrowRight'], a: ['Enter', 'ShiftRight'], b: ['Backspace'], move: 'pijltjes', sides: '← en →', aName: 'Enter', bName: '↓' },
  { up: ['KeyI'], left: ['KeyJ'], down: ['KeyK'], right: ['KeyL'], a: ['KeyO'], b: ['KeyU'], move: 'I J K L', sides: 'J en L', aName: 'O', bName: 'K' },
  { up: ['Numpad8', 'Digit8'], left: ['Numpad4', 'Digit4'], down: ['Numpad5', 'Digit5'], right: ['Numpad6', 'Digit6'], a: ['Numpad0', 'Digit0', 'NumpadEnter'], b: ['NumpadDecimal'], move: '8 4 5 6', sides: '4 en 6', aName: '0', bName: '5' },
];
/** Losse toetsdoppen voor op de introkaart, in de volgorde omhoog, links, omlaag, rechts. */
const CAPS = [['W', 'A', 'S', 'D'], ['↑', '←', '↓', '→'], ['I', 'J', 'K', 'L'], ['8', '4', '5', '6']];
/** Eén regel uitleg. `caps` zijn dezelfde toetsen als losse doppen (meer sets = kies zelf), `icon` is het gebaar bij aanraken. */
export interface Hint { key: string; does: string; caps?: string[][]; icon?: 'drag' | 'stick' | 'tap' }

/** Wat de toetsen van de `k`-de mens doen. Wie niet vrij loopt, drukt met omhoog en omlaag ook op de twee knoppen. */
export function readKeys(k: number, humans: number, stick: ControlSpec['stick'], hit: (codes: string[]) => boolean): PlayerInput {
  const sets = humans === 1 ? KEYS.slice(0, 2) : [KEYS[k]], on = (key: 'up' | 'left' | 'down' | 'right' | 'a' | 'b') => sets.some((s) => hit(s[key])), press = stick !== 'free';
  return { x: +on('right') - +on('left'), y: +on('up') - +on('down'), a: on('a') || (press && on('up')), b: on('b') || (press && on('down')) };
}

/** Opschrift van de onderste en de rechter knop; dat verschilt per merk. */
export const padNames = (id: string): [string, string] => (/sony|dualshock|dualsense|playstation|054c/i.test(id) ? ['✕', '○'] : /nintendo|joy-con|057e/i.test(id) ? ['B', 'A'] : ['A', 'B']);

/** Bedieningsuitleg van de `k`-de mens. `pad` zijn de knopnamen van zijn controller. Alles wat hier staat, moet ook echt werken. */
export function hintLines(k: number, humans: number, { stick, a, b, move = 'Lopen', boss }: ControlSpec, o: { touch?: boolean; boss?: boolean; pad?: [string, string] } = {}): Hint[] {
  const { touch, pad } = o, s = KEYS[k], solo = humans === 1, lines: Hint[] = [], sides = (n: number) => [CAPS[n][1], CAPS[n][3]];
  // Alleen spelen kan met toetsen én controller. Met meer mensen is er per speler maar plek voor één van de twee.
  const add = (key: string, does: string, caps: string[][], name = '') => lines.push(!name ? { key, does, caps } : solo ? { key: `${key} of ${name} op de controller`, does, caps: [...caps, [name]] } : { key: `${name} op de controller`, does, caps: [[name]] });
  if (stick === 'free') { const does = (o.boss && boss) || move; if (touch) lines.push({ key: solo ? 'Sleep over het scherm' : 'Je eigen stick', does, icon: solo ? 'drag' : 'stick' }); else add(solo ? 'W A S D of pijltjes' : s.move, does, solo ? CAPS.slice(0, 2) : [CAPS[k]], pad && 'stick'); }
  if (stick === 'sides') { if (touch) lines.push({ key: 'Links en rechts', does: 'Kiezen', caps: [['←', '→']] }); else add(solo ? '← en →' : s.sides, 'Kiezen', [sides(solo ? 1 : k)], pad && 'stick'); }
  if (a) { if (touch) lines.push({ key: solo && !b && stick === 'none' ? 'Tik op het scherm' : `Knop ${a}`, does: a, icon: 'tap' }); else add(solo && stick !== 'free' ? 'spatie of klik' : s.aName, a, solo && stick !== 'free' ? [['spatie'], ['klik']] : [[s.aName]], pad?.[0]); }
  if (b) { if (touch) lines.push({ key: `Knop ${b}`, does: b, icon: 'tap' }); else add(solo ? '↓ of S' : s.bName, b, solo ? [['↓'], ['S']] : [[s.bName]], pad?.[1]); }
  return lines;
}
