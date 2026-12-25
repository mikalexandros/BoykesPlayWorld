import { audio } from '../core/audio';

type Child = Node | string | null | false | undefined;
type Props = Record<string, string | number | boolean | EventListener | undefined>;

export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (k === 'style') el.style.cssText = String(v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v !== undefined) el.setAttribute(k, String(v));
  }
  el.append(...children.filter((c): c is Node | string => !!c));
  return el;
}

/** Decoratieve SVG; altijd onzichtbaar voor hulptechnologie. */
export function svg(viewBox: string, cls: string, body: string): HTMLElement {
  const t = document.createElement('template');
  t.innerHTML = `<svg class="${cls}" viewBox="${viewBox}" aria-hidden="true">${body}</svg>`;
  return t.content.firstElementChild as HTMLElement;
}

/** Kleine tekens voor in knoppen en kaarten; kleuren mee met de tekst. */
const ICONS = {
  left: '<path d="M14.5 5.5 L8 12 L14.5 18.5"/>',
  right: '<path d="M9.5 5.5 L16 12 L9.5 18.5"/>',
  share: '<path d="M12 14 V3.5 M7.5 7.5 L12 3 L16.5 7.5 M5 12 V18 Q5 20.5 7.5 20.5 H16.5 Q19 20.5 19 18 V12"/>',
  human: '<circle cx="12" cy="7.5" r="4"/><path d="M4.5 20 C4.5 15.5 8 14 12 14 C16 14 19.500 15.5 19.500 20"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="4.5"/><path d="M12 8 V4 M9 13 V14.5 M15 13 V14.5"/>',
  check: '<path d="M5 12.5 L10 17.5 L19.500 6.5"/>',
};
export type IconName = keyof typeof ICONS;
export const icon = (name: IconName) => svg('0 0 24 24', 'ic', `<g fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`);
/** Zet een teken voor de tekst van een knop. */
export const withIcon = <T extends HTMLElement>(b: T, name: IconName) => { b.prepend(icon(name)); return b; };

/** Paneel. Een kop vooraan en een knoppenrij (`.row`) achteraan staan vast, zodat je altijd ziet hoe je verdergaat; wat ertussen staat kan scrollen. */
export function panel(cls: string, ...children: Child[]) {
  const head = children[0] instanceof HTMLHeadingElement ? h('div', { class: 'board-head' }, children.shift()) : null, last = children.at(-1), foot = last instanceof HTMLElement && last.matches('.row') ? children.pop() : null;
  return h('div', { class: `panel board ${cls}` }, head, h('div', { class: 'sheet' }, h('div', { class: 'board-in' }, ...children), foot));
}
export function button(label: string, onClick: () => void, cls = '', props: Props = {}) {
  return h('button', { type: 'button', ...props, class: `btn ${cls}`, onclick: () => { audio.play('click'); onClick(); } }, label);
}
/** Terugknop. Escape en B op een controller drukken hem in. */
export const backButton = (label: string, onClick: () => void) => withIcon(h('button', { type: 'button', class: 'btn terug', 'data-back': true, onclick: () => { audio.play('back'); onClick(); } }, label), 'left');
/** Rij knoppen waarvan er één aan staat. `show` zet ze op de stand van nu. */
export function segments<T>(label: string, options: readonly (readonly [T, string])[], current: () => T, set: (v: T) => void) {
  const buttons = options.map(([v, text]) => button(text, () => { set(v); show(); })), show = () => buttons.forEach((b, i) => b.setAttribute('aria-pressed', String(options[i][0] === current())));
  show();
  return { show, buttons, el: h('div', { class: 'seg', role: 'group', 'aria-label': label }, ...buttons) };
}
/** Schakelaar met tekst. */
export function toggle(label: string, on: boolean, set: (on: boolean) => void, props: Props = {}) {
  const box = h('input', { type: 'checkbox', role: 'switch', checked: on, ...props, onchange: () => { audio.play('letter', box.checked ? 2 : 0); set(box.checked); } });
  return { box, el: h('label', { class: 'check' }, box, h('span', {}, label)) };
}
