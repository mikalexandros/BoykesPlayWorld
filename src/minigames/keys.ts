import type { ControlSpec } from './types';

/** Toetsen per menselijke speler, op volgorde. Wie niet vrij loopt heeft omlaag over en drukt daarmee ook op knop b (`bName`); anders is het `bKey`. Speelt er één mens, dan werken de eerste twee sets allebei. De cijfers werken ook zonder numeriek blok. */
export const KEYS = [
  { up: ['KeyW'], left: ['KeyA'], down: ['KeyS'], right: ['KeyD'], a: ['Space'], b: ['KeyQ', 'KeyE'], move: 'W A S D', sides: 'A en D', aName: 'spatie', bName: 'S', bKey: 'Q' },
  { up: ['ArrowUp'], left: ['ArrowLeft'], down: ['ArrowDown'], right: ['ArrowRight'], a: ['Enter', 'ShiftRight'], b: ['Backspace'], move: 'pijltjes', sides: '← en →', aName: 'Enter', bName: '↓', bKey: 'Backspace' },
  { up: ['KeyI'], left: ['KeyJ'], down: ['KeyK'], right: ['KeyL'], a: ['KeyO'], b: ['KeyU'], move: 'I J K L', sides: 'J en L', aName: 'O', bName: 'K', bKey: 'U' },
  { up: ['Numpad8', 'Digit8'], left: ['Numpad4', 'Digit4'], down: ['Numpad5', 'Digit5'], right: ['Numpad6', 'Digit6'], a: ['Numpad0', 'Digit0', 'NumpadEnter'], b: ['NumpadDecimal', 'Period'], move: '8 4 5 6', sides: '4 en 6', aName: '0', bName: '5', bKey: 'punt' },
];
/** Losse toetsdoppen voor op de introkaart, in de volgorde omhoog, links, omlaag, rechts. */
const CAPS = [['W', 'A', 'S', 'D'], ['↑', '←', '↓', '→'], ['I', 'J', 'K', 'L'], ['8', '4', '5', '6']];
/** Eén regel uitleg. `caps` zijn dezelfde toetsen als losse doppen (meer sets = kies zelf), `icon` is het gebaar bij aanraken. */
export interface Hint { key: string; does: string; caps?: string[][]; icon?: 'drag' | 'stick' | 'tap' }

/** Wat de toetsen van de `k`-de mens doen. Wie niet vrij loopt, drukt met omhoog en omlaag ook op de twee knoppen. */
export function readKeys(k: number, humans: number, { stick, look }: ControlSpec, hit: (codes: string[]) => boolean) {
  const sets = humans === 1 ? KEYS.slice(0, 2) : [KEYS[k]], on = (key: 'up' | 'left' | 'down' | 'right' | 'a' | 'b') => sets.some((s) => hit(s[key])), press = stick !== 'free';
  if (look) {
    // Alleen: W A S D loopt en stapt opzij, de pijltjes lopen en draaien. Samen: elke set loopt en draait.
    const turn = (s: (typeof KEYS)[number]) => +hit(s.right) - +hit(s.left);
    return { x: humans === 1 ? turn(KEYS[0]) : 0, y: +on('up') - +on('down'), turn: turn(humans === 1 ? KEYS[1] : KEYS[k]), a: on('a'), b: on('b') };
  }
  return { turn: 0, x: +on('right') - +on('left'), y: +on('up') - +on('down'), a: on('a') || (press && on('up')), b: on('b') || (press && on('down')) };
}

/** Opschrift van de onderste en de rechter knop; dat verschilt per merk. */
export const padNames = (id: string): [string, string] => (/sony|dualshock|dualsense|playstation|054c/i.test(id) ? ['✕', '○'] : /nintendo|joy-con|057e/i.test(id) ? ['B', 'A'] : ['A', 'B']);

/** Bedieningsuitleg van de `k`-de mens. `pad` zijn de knopnamen van zijn controller. Alles wat hier staat, moet ook echt werken. */
export function hintLines(k: number, humans: number, { stick, a, b, move = stick === 'sides' ? 'Kiezen' : 'Lopen', look }: ControlSpec, o: { touch?: boolean; pad?: [string, string] } = {}): Hint[] {
  const { touch, pad } = o, s = KEYS[k], solo = humans === 1, lines: Hint[] = [], sides = (n: number) => [CAPS[n][1], CAPS[n][3]];
  // Alleen spelen kan met toetsen én controller. Met meer mensen is er per speler maar plek voor één van de twee.
  const add = (key: string, does: string, caps: string[][], name = '') => lines.push(!name ? { key, does, caps } : solo ? { key: `${key} of ${name} op de controller`, does, caps: [...caps, [name]] } : { key: `${name} op de controller`, does, caps: [[name]] });
  if (look) {
    if (touch && solo) lines.push({ key: 'Sleep links op het scherm', does: `Links: ${move.toLowerCase()}`, icon: 'drag' }, { key: 'Sleep rechts op het scherm', does: 'Rechts: kijken', icon: 'drag' });
    else if (touch) lines.push({ key: 'Je eigen stick', does: `${move} en draaien`, icon: 'stick' });
    else if (solo) { add('W A S D', move, [CAPS[0]], pad && 'linkerstick'); add('Muis', 'Rondkijken', [['muis']], pad && 'rechterstick'); }
    else add(s.move, `${move} en draaien`, [CAPS[k]], pad && 'sticks');
    const act = (label: string, key: string, name?: string) => { if (touch) lines.push({ key: `Knop ${label}`, does: label, icon: 'tap' }); else add(key, label, [[key]], name); };
    if (a) act(a, solo ? 'klik' : s.aName, pad && 'RT'); if (b) act(b, solo ? 'rechtsklik' : s.bKey, pad && 'LT');
    return lines;
  }
  if (stick === 'free') { const does = move; if (touch) lines.push({ key: solo ? 'Sleep over het scherm' : 'Je eigen stick', does, icon: solo ? 'drag' : 'stick' }); else add(solo ? 'W A S D of pijltjes' : s.move, does, solo ? CAPS.slice(0, 2) : [CAPS[k]], pad && 'stick'); }
  if (stick === 'sides') { if (touch) lines.push({ key: 'Links en rechts', does: move, caps: [['←', '→']] }); else add(solo ? '← en →' : s.sides, move, [sides(solo ? 1 : k)], pad && 'stick'); }
  if (a) { if (touch) lines.push({ key: solo && !b && stick === 'none' ? 'Tik op het scherm' : `Knop ${a}`, does: a, icon: 'tap' }); else add(solo && stick !== 'free' ? 'spatie of klik' : s.aName, a, solo && stick !== 'free' ? [['spatie'], ['klik']] : [[s.aName]], pad?.[0]); }
  if (b) { if (touch) lines.push({ key: `Knop ${b}`, does: b, icon: 'tap' }); else if (stick === 'free') add(s.bKey, b, [[s.bKey]], pad?.[1]); else add(solo ? '↓ of S' : s.bName, b, solo ? [['↓'], ['S']] : [[s.bName]], pad?.[1]); }
  return lines;
}
