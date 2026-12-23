import { Group, Mesh, OctahedronGeometry, SphereGeometry, type Object3D, type WebGLRenderer } from 'three';
import { ITEMS, type ItemId } from '../game/items';
import { part } from './geo';
import { MAT } from './materials';
import { PAL } from './palette';

/** Plaatje van elk voorwerp en van een gem, getekend naar hetzelfde model als in de wereld. */
export type GoodsIcons = Record<ItemId | 'gem', string>;

const TONE: Record<ItemId, readonly [number, number, number]> = {
  slinger: PAL.gold, raket: PAL.coral, bel: PAL.sky, duel: PAL.rose, karamel: PAL.apricot, krab: PAL.coral, wolk: PAL.peri, meeuw: PAL.lagoon, wissel: PAL.orchid,
};
const models = new Map<string, Object3D>();
const make = (key: string, build: () => Object3D) => { if (!models.has(key)) models.set(key, build()); return models.get(key)!.clone(); };

/** Voorwerp uit de winkel, ongeveer één eenheid groot, met het midden op de oorsprong. */
export const goods = (id: ItemId): Object3D => make(id, () => {
  const g = new Group(); g.add(new Mesh(part(new SphereGeometry(0.42, 24, 18), TONE[id][0], TONE[id][2]), MAT.glaze));
  g.children.forEach((m) => { m.castShadow = true; }); return g;
});
/** Eén gem, ongeveer een halve eenheid hoog. */
export const gemModel = (): Object3D => make('gem', () => new Mesh(part(new OctahedronGeometry(0.27), PAL.orchid[1], PAL.orchid[2]), MAT.glaze));

/** Tekent alle plaatjes één keer, bij het opstarten. */
export function makeGoodsIcons(_renderer: WebGLRenderer): GoodsIcons {
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!, hex = (n: number) => `#${n.toString(16).padStart(6, '0')}`;
  const draw = (tone: readonly number[], letter: string) => {
    g.clearRect(0, 0, 128, 128);
    const f = g.createRadialGradient(48, 40, 6, 64, 64, 62); f.addColorStop(0, '#fff'); f.addColorStop(0.4, hex(tone[2])); f.addColorStop(1, hex(tone[0]));
    g.fillStyle = f; g.beginPath(); g.arc(64, 64, 56, 0, 7); g.fill();
    g.fillStyle = '#fff'; g.strokeStyle = hex(tone[0]); g.lineWidth = 12; g.lineJoin = 'round'; g.font = "72px 'Cherry Bomb One'"; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.strokeText(letter, 64, 68); g.fillText(letter, 64, 68);
    return c.toDataURL();
  };
  return { ...Object.fromEntries(ITEMS.map((i) => [i.id, draw(TONE[i.id], i.name[0])])), gem: draw(PAL.orchid, '') } as GoodsIcons;
}
