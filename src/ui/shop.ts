import { audio } from '../core/audio';
import { itemInfo, type ItemId } from '../game/items';
import type { GoodsIcons } from '../world/goods';
import { button, h } from './dom';

/** Voorwerp in de tas van wie aan de beurt is. */
export interface BagItem { id: ItemId; usable: boolean }
/** Toonbank zoals hij in beeld komt. `hello` is wat de winkelier zegt. */
export interface Counter { name: string; hello: string; stock: readonly ItemId[]; special: ItemId; gems: number; bag: readonly ItemId[] }

const picture = (icons: GoodsIcons, id: ItemId | 'gem', cls = 'good') => h('img', { class: cls, src: icons[id], alt: '' });
/** Aantal gems met een gem ervoor. */
export const gemTag = (icons: GoodsIcons, n: number | string, cls = '') => h('span', { class: `gems ${cls}` }, picture(icons, 'gem', 'gemicon'), h('b', {}, String(n)));

/** Tas naast de draaiknop: tik op een voorwerp voor uitleg, en daarna op Gebruik. Wat nu niet kan is grijs, en legt uit waarom. */
export function bagRow(icons: GoodsIcons, bag: BagItem[], pick: (id: ItemId) => void): HTMLElement {
  return h('div', { class: 'bag', role: 'group', 'aria-label': 'Je tas' }, h('small', { class: 'hint' }, 'Eerst iets gebruiken? Eén per beurt.'), ...bag.map(({ id, usable }) => {
    const { name, text, kind } = itemInfo(id);
    return h('button', { type: 'button', class: `item ${kind}${usable ? '' : ' off'}`, 'aria-label': `${name}. ${text}`, onclick: () => { audio.play('click'); pick(id); } }, picture(icons, id));
  }));
}

/** Uitleg bij een voorwerp, met daaronder een kort briefje (`note`) en wat er nog te kiezen valt. */
export function itemCard(icons: GoodsIcons, id: ItemId, note: string, choices: HTMLElement[], back: () => void): HTMLElement {
  const { name, text, kind } = itemInfo(id);
  return h('div', { class: `itemcard ${kind}` }, picture(icons, id), h('div', {}, h('strong', {}, name), h('p', {}, text), h('small', { class: 'aside' }, note)), h('div', { class: 'choices' }, ...choices, button('Terug', back, 'small', { 'data-back': true })));
}

/** De winkel: vier dingen met een prijskaartje. Tik op iets om het van dichtbij te bekijken. */
export function counter(icons: GoodsIcons, c: Counter, pick: (id: ItemId | null) => void): HTMLElement {
  return h('div', { class: 'shop' }, h('p', { class: 'asks', tabindex: '-1', 'data-first': true }, h('strong', {}, c.name), gemTag(icons, c.gems)), h('p', { class: 'hello' }, c.hello),
    h('div', { class: 'wares' }, ...c.stock.map((id) => {
      const { name, text, price, kind } = itemInfo(id), poor = price > c.gems;
      return h('button', { type: 'button', class: `ware ${kind}${poor ? ' poor' : ''}${id === c.special ? ' special' : ''}`, disabled: poor, onclick: () => pick(id) },
        picture(icons, id), h('strong', {}, name), h('span', {}, text), gemTag(icons, price, 'price'));
    })), button('Klaar', () => pick(null), 'small leave-shop'));
}
