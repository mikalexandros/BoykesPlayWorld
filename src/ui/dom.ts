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

/** Veelhoek met ronde hoeken als SVG-pad. Een derde getal geeft een punt zijn eigen straal. */
export const rounded = (points: number[][], r: number) => points.map(([x, y, own = r], i) => {
  const from = points.at(i - 1)!, to = points[(i + 1) % points.length];
  const near = ([tx, ty]: number[]) => { const d = Math.hypot(tx - x, ty - y), k = Math.min(own, d / 2) / d; return `${(x + (tx - x) * k).toFixed(1)} ${(y + (ty - y) * k).toFixed(1)}`; };
  return `${i ? 'L' : 'M'}${near(from)} Q${x} ${y} ${near(to)}`;
}).join(' ') + 'Z';

/** Wegwijzer van emaille: witte rand, dikke zijkant van `lip` en een punt naar rechts (of links). Kleurt mee met `--tone` en `--side`. */
function arrowSign(w: number, high: number, lip: number, left = false) {
  const e = 6, x = w - e, y = high - lip - e, mid = (e + y) / 2, tip = (y - e) * 0.46, m = 7;
  const d = (p: number[][], r: number) => rounded(left ? p.map(([px, py, own]) => [w - px, py, own ?? r]) : p, r);
  const body = d([[e, e], [x - tip, e], [x, mid, 12], [x, mid + lip, 12], [x - tip, y + lip], [e, y + lip]], 16);
  return {
    base: svg(`0 0 ${w} ${high}`, 'base', `<path d="${body}" transform="translate(0 8)" fill="#22334e" stroke="#22334e" stroke-width="${2 * e}" stroke-linejoin="round" opacity=".25"/><path class="ring" d="${body}"/><path d="${body}" fill="#fff" stroke="#fff" stroke-width="${2 * e}" stroke-linejoin="round"/><path d="${body}" fill="var(--side)"/>`),
    face: svg(`0 0 ${w} ${high}`, 'top', `<path d="${d([[e, e], [x - tip, e], [x, mid, 12], [x - tip, y], [e, y]], 16)}" fill="var(--tone)"/><path d="${d([[e + m, e + m], [x - tip - m * 0.4, e + m], [x - m * 1.5, mid, 8], [x - tip - m * 0.4, y - m], [e + m, y - m]], 10)}" fill="none" stroke="#fff" stroke-width="3"/>`),
  };
}

const GEAR = Array.from({ length: 8 }, (_, i) => { const p = (r: number, deg: number) => `${(50 + r * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(50 - r * Math.cos(deg * Math.PI / 180)).toFixed(1)}`, a = i * 45; return `${i ? 'L' : 'M'}${p(27, a - 14)} L${p(39, a - 10)} L${p(39, a + 10)} L${p(27, a + 14)}`; }).join(' ') + 'Z';
interface Post { w: number; h: number; lip: number; tone: string; icon: string }
const small = { h: 86, lip: 10 };
/** De borden aan de wegwijzer: elk zo lang als zijn woord nodig heeft, met een vlak pictogram op een wit schildje. */
const PEBBLES = {
  // De zeetrein van voren
  play: { w: 440, h: 138, lip: 14, tone: 'rood', icon: `<g fill="#22334e"><path d="M38 78 L30 91 M62 78 L70 91" stroke="#22334e" stroke-width="6" stroke-linecap="round"/><path d="M27 88 H73" stroke="#22334e" stroke-width="5" stroke-linecap="round"/><rect x="41" y="10" width="18" height="16" rx="3"/><rect x="36" y="8" width="28" height="9" rx="4.5"/><rect x="19" y="68" width="62" height="12" rx="6"/></g>
    <rect x="24" y="21" width="52" height="52" rx="15" fill="#e55140"/><path d="M24 58 H76 V60 A13 13 0 0 1 63 73 H37 A13 13 0 0 1 24 60Z" fill="#ac3a2d"/><rect x="32" y="29" width="36" height="21" rx="8" fill="#22334e"/><path d="M37 45 L46 33 H53 L44 45Z" fill="#fff" fill-opacity=".9"/><circle cx="35" cy="61" r="6.5" fill="#f7efe0"/><circle cx="65" cy="61" r="6.5" fill="#f7efe0"/><rect x="45" y="56" width="10" height="10" rx="5" fill="#fff"/>` },
  // Beker met een ster
  games: { ...small, w: 412, tone: 'wit', icon: `<g fill="none" stroke="#b1832c" stroke-width="7" stroke-linejoin="round"><path d="M31 27 H16 C15 44 23 54 37 55"/><path d="M69 27 H84 C85 44 77 54 63 55"/></g><path d="M29 17 H71 V38 C71 54 62 63 50 63 C38 63 29 54 29 38Z" fill="#f7efe0"/><path d="M60 17 H71 V38 C71 54 62 63 50 63 C58 58 60 49 60 38Z" fill="#f7efe0"/><path d="M45 61 H55 L58 75 H42Z" fill="#b1832c"/><rect x="31" y="74" width="38" height="12" rx="4" fill="#22334e"/><rect x="26" y="12" width="48" height="9" rx="4.5" fill="#f7efe0"/>
    <path d="M50 25 L53.800 33.200 L62.800 34.200 L56.100 40.200 L58 49 L50 44.500 L42 49 L43.900 40.200 L37.200 34.200 L46.200 33.200Z" fill="#fff" stroke="#fff" stroke-width="2.500" stroke-linejoin="round"/>` },
  // Wereldbol met twee kaartprikkers
  online: { ...small, w: 326, tone: 'wit', icon: `<circle cx="50" cy="54" r="33" fill="#2a87d3"/><path d="M24 41 C30 29 44 22 53 24 C57 30 48 35 42 36 C42 44 35 49 28 47Z M62 27 C73 31 81 41 82 52 C76 57 68 53 66 46 C60 43 57 33 62 27Z M36 71 C44 64 58 65 63 71 C62 79 54 85 46 83 C40 82 34 77 36 71Z" fill="#4a9957"/>
    <g stroke="#fff" stroke-width="3.5" stroke-linejoin="round"><path d="M32 58 C24 46 20 41 20 34 A12 12 0 0 1 44 34 C44 41 40 46 32 58Z" fill="#e55140"/><path d="M69 72 C62 61 58 57 58 50 A11 11 0 0 1 80 50 C80 57 76 61 69 72Z" fill="#f7efe0"/></g><circle cx="32" cy="34" r="4.5" fill="#fff"/><circle cx="69" cy="50" r="4" fill="#fff"/>` },
  // Sprout, de kikker
  characters: { ...small, w: 424, tone: 'wit', icon: `<path d="M50 36 C74 36 86 47 86 60 C86 76 70 85 50 85 C30 85 14 76 14 60 C14 47 26 36 50 36Z" fill="#4a9957"/><circle cx="29" cy="35" r="16" fill="#4a9957"/><circle cx="71" cy="35" r="16" fill="#4a9957"/><circle cx="29" cy="35" r="10" fill="#fff"/><circle cx="71" cy="35" r="10" fill="#fff"/><circle cx="31" cy="36" r="5.5" fill="#22334e"/><circle cx="69" cy="36" r="5.5" fill="#22334e"/>
    <path d="M31 62 Q50 80 69 62" fill="none" stroke="#22334e" stroke-width="5.5" stroke-linecap="round"/><circle cx="24" cy="60" r="5" fill="#e15647"/><circle cx="76" cy="60" r="5" fill="#e15647"/>` },
  settings: { ...small, w: 352, tone: 'wit', icon: `<path d="${GEAR}" fill="#7ea0bd" stroke="#7ea0bd" stroke-width="4" stroke-linejoin="round"/><circle cx="50" cy="50" r="13" fill="#fff"/>` },
} satisfies Record<string, Post>;

/** Bord aan de wegwijzer van het hoofdmenu. Het zwaait om de paal en drukt echt in. */
export function pebbleButton(kind: keyof typeof PEBBLES, label: string, onClick: () => void) {
  const { w, h: high, lip, tone, icon }: Post = PEBBLES[kind], sign = arrowSign(w, high, lip);
  const b = h('button', { type: 'button', class: `pebble ${kind} ${tone}`, style: `--w:${w / 10};--h:${high / 10};--lip:${(lip / high).toFixed(3)}`, onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); onClick(); } });
  b.append(sign.base, h('span', { class: 'vlak' }, sign.face, svg('0 0 100 100', 'motif', `<circle cx="50" cy="50" r="50" fill="#fff"/><g>${icon}</g>`), h('span', { class: 'label' }, label)));
  return b;
}

/** Paneel als stationsbord: een gekleurde kop aan twee stangen, papier eronder. Een kop vooraan en een knoppenrij achteraan staan vast, zodat je altijd ziet hoe je verdergaat; wat ertussen staat kan scrollen. */
export function panel(cls: string, ...children: Child[]) {
  const head = children[0] instanceof HTMLHeadingElement ? h('div', { class: 'board-head' }, children.shift()) : null, last = children.at(-1), foot = last instanceof HTMLElement && last.matches('.row') ? children.pop() : null;
  return h('div', { class: `board ${cls}` }, h('i', { class: 'crest' }), head, h('div', { class: 'sheet' }, h('div', { class: 'board-in' }, ...children), foot));
}
/** Los emaille bord dat van boven in beeld hangt: de titel van een scherm. */
export const sign = (tone: string, ...children: Child[]) => h('div', { class: `bord ${tone}` }, h('i', { class: 'crest' }), ...children);
/** Treinkaartje: kop, papier en onder de perforatie een strook. */
export const ticket = (cls: string, body: Child[], stub: Child[]) => h('div', { class: `kaart ${cls}` }, h('div', { class: 'romp' }, ...body), h('div', { class: 'strook' }, ...stub));

export function button(label: string, onClick: () => void, cls = '', props: Props = {}) {
  return h('button', { type: 'button', ...props, class: `btn ${cls}`, onclick: () => { audio.play('click'); onClick(); } }, label);
}
/** Terugknop: een klein wegwijzertje dat naar links wijst. */
export function backButton(label: string, onClick: () => void) {
  const w = Math.max(200, 92 + label.length * 12), { base, face } = arrowSign(w, 66, 8, true), b = h('button', { type: 'button', class: 'terug wit', style: `--w:${w}`, 'data-back': true, onclick: () => { audio.play('back'); onClick(); } });
  b.append(base, h('span', { class: 'vlak' }, face, h('span', {}, label)));
  return b;
}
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

/** Kleine tekens voor in knoppen en kaarten; kleuren mee met de tekst. */
const ICONS = {
  left: '<path d="M15.5 5 L7 12 L15.5 19Z" fill="currentColor"/>',
  right: '<path d="M8.5 5 L17 12 L8.5 19Z" fill="currentColor"/>',
  share: '<path d="M12 14 V3.5 M7.5 7.5 L12 3 L16.5 7.5 M5 12 V18 Q5 20.5 7.5 20.5 H16.5 Q19 20.5 19 18 V12"/>',
  human: '<path d="M8 7.5 H16 C20 7.5 21.5 12 21.5 15.5 C21.5 19.5 18 19.5 16.5 16.5 L15.5 15 H8.5 L7.5 16.5 C6 19.5 2.5 19.5 2.5 15.5 C2.5 12 4 7.5 8 7.5Z M8 10 V13 M6.5 11.5 H9.5 M16 11.5 H16.100"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="4.5"/><path d="M12 8 V4 M9 13 V14.5 M15 13 V14.5"/>',
  whistle: '<path d="M3 9 H13 V6.5 H17 V9 C20 10 21 12.5 21 14.5 A6 6 0 0 1 9 14.5 V13.5 L3 12.5Z" fill="currentColor"/><circle cx="15" cy="14.5" r="1.200" fill="var(--tone, #fff)" stroke="none"/>',
  check: '<path d="M5 12.5 L10 17.5 L19.5 6.5"/>',
  crown: '<path d="M4 18 L3 7.5 L8.5 11.5 L12 5 L15.5 11.5 L21 7.5 L20 18Z" fill="currentColor"/>',
  plus: '<path d="M12 5 V19 M5 12 H19"/>',
  enter: '<path d="M4 12 H15 M10.5 7 L15.5 12 L10.5 17 M14 4 H17.5 Q20 4 20 6.5 V17.5 Q20 20 17.5 20 H14"/>',
  note: '<path d="M9 18 V5.5 L19 3.5 V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  sound: '<path d="M4 9.5 H7.5 L12.5 5 V19 L7.5 14.5 H4Z M16 9 Q18 12 16 15 M18.800 6.5 Q22.5 12 18.800 17.5"/>',
  screen: '<rect x="3" y="4.5" width="18" height="12" rx="3"/><path d="M8.5 20.5 H15.5 M12 16.5 V20.5"/>',
  look: '<path d="M2.5 12 C6 6.5 9 5 12 5 C15 5 18 6.5 21.5 12 C18 17.5 15 19 12 19 C9 19 6 17.5 2.5 12Z"/><circle cx="12" cy="12" r="2.6"/>',
  calm: '<path d="M3 9 Q7.5 5 12 9 T21 9 M3 16 Q7.5 12 12 16 T21 16"/>',
  speed: '<path d="M13.5 2.5 L5 13.5 H11 L10 21.5 L19 10 H12.5Z"/>',
};
export type IconName = keyof typeof ICONS;
export const icon = (name: IconName) => svg('0 0 24 24', 'ic', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`);
/** Zet een teken voor de tekst van een knop. */
export const withIcon = <T extends HTMLElement>(b: T, name: IconName) => { b.prepend(icon(name)); return b; };
