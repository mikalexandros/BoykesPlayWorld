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
  return h('div', { class: 'bag', role: 'group', 'aria-label': 'Je tas' }, ...bag.map(({ id, usable }) => {
    const { name, text } = itemInfo(id);
    return h('button', { type: 'button', class: `item${usable ? '' : ' off'}`, 'aria-label': `${name}. ${text}`, onclick: () => { audio.play('click'); pick(id); } }, picture(icons, id), h('span', {}, name));
  }));
}

/** Uitleg bij een voorwerp, met daaronder een kort briefje (`note`) en wat er nog te kiezen valt. */
export function itemCard(icons: GoodsIcons, id: ItemId, note: string, choices: HTMLElement[], back: () => void): HTMLElement {
  const { name, text } = itemInfo(id);
  return h('div', { class: 'itemcard' }, picture(icons, id), h('div', { class: 'told' }, h('strong', { class: 'kop' }, name), h('p', {}, text), h('small', {}, note)), h('div', { class: 'choices' }, ...choices), button('Terug', back, 'small', { 'data-back': true }));
}

/** De winkel: vier dingen met een prijskaartje. Tik op iets om te lezen wat het doet, ook als het nog te duur is. */
export function counter(icons: GoodsIcons, c: Counter, pick: (id: ItemId | null) => void): HTMLElement {
  return h('div', { class: 'shop' }, h('header', { tabindex: '-1', 'data-first': true }, h('strong', { class: 'kop' }, c.name), h('p', {}, c.hello), gemTag(icons, c.gems, 'mine'), button('Klaar', () => pick(null), 'small leave-shop')),
    h('div', { class: 'wares' }, ...c.stock.map((id) => {
      const { name, price } = itemInfo(id), poor = price > c.gems;
      return h('button', { type: 'button', class: `ware${poor ? ' poor' : ''}`, 'aria-label': `${name}, ${price} gems${poor ? ', te duur' : ''}`, onclick: () => pick(id) },
        picture(icons, id), h('strong', {}, name), gemTag(icons, price, 'price'));
    })));
}
