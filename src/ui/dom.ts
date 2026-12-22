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

/** Vier uitgesneden plankvormen, zodat geen twee knoppen naast elkaar hetzelfde silhouet hebben. */
const SHAPES = [
  'M6 9 Q50 3 118 7 T236 4 L276 34 Q290 41 275 49 L238 81 Q150 86 90 80 T8 82 Q1 60 5 44 T6 9Z',
  'M8 5 Q70 9 130 4 T234 8 L277 36 Q289 43 276 50 L236 82 Q160 78 96 83 T5 79 Q9 56 4 40 T8 5Z',
  'M5 7 Q60 2 124 8 T238 5 L278 35 Q287 42 277 48 L235 80 Q144 84 82 79 T7 83 Q2 58 7 42 T5 7Z',
  'M7 8 Q58 5 112 5 T235 7 L275 33 Q290 42 274 51 L239 83 Q152 80 98 82 T6 80 Q8 62 3 43 T7 8Z',
];
let shape = 0;

/** Beschilderde houten wegwijzer als knop. */
export function plankButton(label: string, colors: [face: string, edge: string], onClick: () => void, props: Props = {}) {
  const d = SHAPES[shape++ % SHAPES.length];
  const b = h('button', { type: 'button', ...props, class: `plank ${props.class ?? ''}`, style: `--face:${colors[0]};--edge:${colors[1]}`,
    onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); onClick(); } });
  b.innerHTML = `<svg viewBox="0 0 292 98" preserveAspectRatio="none" aria-hidden="true">
    <path class="edge" d="${d}" transform="translate(0 9)"/><path class="face" d="${d}"/>
    <path class="grain" d="M18 24 Q90 18 150 25 T246 22 M14 47 Q60 52 110 46 M176 50 Q220 45 262 46 M20 68 Q100 63 160 69 T236 66"/>
    <path class="shine" d="M12 13 Q60 8 118 11 T232 9"/>
  </svg><span></span>`;
  b.querySelector('span')!.textContent = label;
  return b;
}

export function button(label: string, onClick: () => void, cls = '', props: Props = {}) {
  return h('button', { type: 'button', ...props, class: `btn ${cls}`, onclick: () => { audio.play('click'); onClick(); } }, label);
}
