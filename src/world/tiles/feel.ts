import { Vector3, type InstancedBufferAttribute } from 'three';
import type { Tile } from '../../game/board';
import type { TileWheel } from '../../game/wheel';

/** Een vakje als veer: `sink` is hoe diep de knop nu ligt, `load` waar hij onder het gewicht tot rust komt, `lit` hoeveel licht hij geeft. */
export interface Button { tile: Tile; at: Vector3; /** Hoe ver van het midden een voet hem nog raakt. */ reach: number; feel: InstancedBufferAttribute; i: number; sink: number; speed: number; load: number; lit: number; on: boolean }
/** Pak dat een gewoon vakje een race lang draagt: hier begint een minigame, of hangt een gouden of rood rad. */
export type Suit = 'mini' | TileWheel;
/** `kaal`: een stroming of glijbaan die deze race uit staat en eruitziet als een gewoon vakje. */
export type Wear = Suit | 'kaal';
let buttons: readonly Button[] = [], wear: (b: Button, suit: Wear | null) => void = () => {};
const awake = new Set<Button>();
/** Zo diep ligt een knop waar iemand op staat. */
const REST = 0.045;

/** Een vakje op een helling leunt mee met het pad, zodat de rand nergens loskomt. `from` en `to` zijn de vakjes ervoor en erna. */
export function lean(from: Vector3, to: Vector3): Vector3 {
  const dx = to.x - from.x, dz = to.z - from.z, run = Math.hypot(dx, dz) || 1, k = 0.65 * (to.y - from.y) / run / run;
  return new Vector3(-dx * k, 1, -dz * k).normalize();
}

/** Drukt vakje `id` in, van een zacht stapje (0.3) tot een harde landing (1), en houdt het ingedrukt; 0 laat het weer opspringen. */
export function press(id: number, strength: number) {
  const b = buttons[id]; if (!b) return;
  b.load = strength > 0 ? REST : 0; b.speed += strength > 0 ? strength * 3.6 : -0.75; awake.add(b);
}
/** Zet het licht van vakje `id` aan of uit: de rand kleurt geel en de knop komt uitnodigend omhoog. Voor een keuze van de speler. */
export function glow(id: number, on: boolean) { const b = buttons[id]; if (b && b.on !== on) { b.on = on; awake.add(b); } }
/** Hoeveel vakje `id` op dit moment is ingezakt; trek dit van de hoogte van een held af en hij blijft er met zijn voeten op staan. */
export const sink = (id: number) => buttons[id]?.sink ?? 0;
/** Trekt vakjes een pak aan, of met `null` hun eigen kleren weer. */
export function dress(ids: readonly number[], suit: Wear | null) { for (const id of ids) if (buttons[id]) wear(buttons[id], suit); }

const under: number[] = [], height: number[] = [];
/** Laat vakjes vanzelf indrukken onder de helden. Roep elk beeld aan; een lege lijst laat alles los. */
export function tread(heroes: readonly { position: Vector3 }[], dt: number) {
  for (let k = 0; k < Math.max(heroes.length, under.length); k++) {
    const p = heroes[k]?.position, was = under[k] ?? -1; let id = -1;
    if (p) for (const b of buttons) { const x = p.x - b.at.x, z = p.z - b.at.z, y = p.y - b.at.y; if (y > -0.3 && y < 0.42 && x * x + z * z < b.reach * b.reach) { id = b.tile.id; break; } }
    const fall = p ? ((height[k] ?? p.y) - p.y) / Math.max(dt, 1e-3) : 0;
    under[k] = id; height[k] = p?.y ?? 0;
    if (id === was) continue;
    if (was >= 0 && !under.includes(was)) press(was, 0);
    if (id >= 0) press(id, Math.min(1, 0.35 + Math.max(0, fall) * 0.09));
  }
  under.length = height.length = heroes.length;
}

/** Neemt de vakjes van een nieuw bord over. `clothes` tekent er één in een pak, of in zijn eigen kleren. */
export function wire(list: readonly Button[], clothes: typeof wear) { buttons = list; wear = clothes; awake.clear(); under.length = height.length = 0; }
/** Veert alles uit wat in beweging is. */
export function settle(dt: number) {
  for (const b of awake) {
    const goal = b.load - b.lit * 0.05;
    for (let left = Math.min(dt, 0.1); left > 1e-5; left -= 1 / 120) { const s = Math.min(left, 1 / 120); b.speed += ((goal - b.sink) * 760 - b.speed * 19) * s; b.sink += b.speed * s; }
    b.lit += (+b.on - b.lit) * Math.min(1, dt * 9);
    if (Math.abs(b.speed) < 0.002 && Math.abs(b.sink - goal) < 0.0005 && Math.abs(+b.on - b.lit) < 0.004) { b.sink = goal; b.speed = 0; b.lit = +b.on; awake.delete(b); }
    b.feel.setXY(b.i, b.sink, b.lit); b.feel.needsUpdate = true;
  }
}
