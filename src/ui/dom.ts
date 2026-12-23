import { audio } from '../core/audio';
import { WHEEL } from '../game/wheel';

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

/** Opgeblazen rechthoek: ronde hoeken en een licht bollende boven- en onderkant. `lip` rekt hem naar onderen uit tot een dikke zijkant. */
function pillow(x: number, y: number, w: number, high: number, lip = 0) {
  const r = high * 0.47, k = r * 0.42, b = high * 0.045, X = x + w, Y = y + high + lip;
  return `M${x + r} ${y} Q${x + w / 2} ${y - b} ${X - r} ${y} C${X - k} ${y} ${X} ${y + k} ${X} ${y + r} V${Y - r} C${X} ${Y - k} ${X - k} ${Y} ${X - r} ${Y} Q${x + w / 2} ${Y + b} ${x + r} ${Y} C${x + k} ${Y} ${x} ${Y - k} ${x} ${Y - r} V${y + r} C${x} ${y + k} ${x + k} ${y} ${x + r} ${y}Z`;
}
const polar = (r: number, deg: number, c = 60) => `${(c + r * Math.sin(deg * Math.PI / 180)).toFixed(1)} ${(c - r * Math.cos(deg * Math.PI / 180)).toFixed(1)}`;
const around = (n: number, draw: (i: number, deg: number) => string) => Array.from({ length: n }, (_, i) => draw(i, (i * 360) / n)).join('');

const SLICES = ['#ff5c8f', '#ffc93d', '#2fb4f5', '#ff8a3d', '#3ed39a', '#a763f2', '#ff6f61', '#ffe06b', '#21c5cf'];
/** Tekentje in een vak: het aantal stappen, of een teken voor de bijzondere vakken. */
const GLYPH = {
  back: '<path d="M55 28 L62 22 V26 Q69 26 69 34 M62 34 V30" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"/>',
  double: '<rect x="50" y="21" width="11" height="11" rx="3.5" fill="#fff"/><rect x="60" y="27" width="11" height="11" rx="3.5" fill="#fff"/>',
  duel: '<path d="M60 19 L63 26 L70 27 L65 32 L66 39 L60 35 L54 39 L55 32 L50 27 L57 26Z" fill="#fff" stroke="#fff" stroke-width="1.5" stroke-linejoin="round"/>',
  party: '<circle cx="54" cy="25" r="3.6" fill="#fff"/><circle cx="66" cy="25" r="3.6" fill="#fff"/><circle cx="60" cy="34" r="3.6" fill="#fff"/>',
};
/** Klein evenbeeld van het rad in het spel, met dezelfde vakken in dezelfde volgorde. */
const PRIZE_WHEEL = `<circle cx="60" cy="62" r="59" fill="#fffaf0"/><circle cx="60" cy="63" r="54" fill="#c96a14"/><circle cx="60" cy="60" r="54" fill="url(#ic-gold)"/>
  <g class="turn">${around(9, (i, a) => `<path d="M60 60 L${polar(45, a - 20)} A45 45 0 0 1 ${polar(45, a + 20)}Z" fill="${SLICES[i]}" stroke="#fffaf0" stroke-width="1.6" stroke-linejoin="round"/>`)}
  ${WHEEL.map((s, i) => `<g transform="rotate(${i * 40} 60 60)">${s.kind === 'steps' ? `<text x="60" y="39" text-anchor="middle" font-size="22" fill="#fff" stroke="#6b2350" stroke-opacity=".55" stroke-width="3" paint-order="stroke">${s.steps}</text>` : GLYPH[s.kind]}</g>`).join('')}</g>
  <circle cx="60" cy="60" r="45" fill="none" stroke="#7a2a10" stroke-opacity=".22" stroke-width="3"/>${around(12, (i, a) => { const [x, y] = polar(49.6, a + 15).split(' '); return `<circle cx="${x}" cy="${y}" r="3" fill="${i % 2 ? '#fff' : '#ffe9f1'}"/>`; })}
  <path d="M22 44 A42 42 0 0 1 60 18 A66 60 0 0 0 22 44Z" fill="#fff" fill-opacity=".4"/>
  <circle cx="60" cy="62" r="14" fill="#a3244f" fill-opacity=".4"/><circle cx="60" cy="60" r="13.5" fill="#fffaf0"/><circle cx="60" cy="60" r="9.5" fill="url(#ic-pink)"/><circle cx="57" cy="57" r="2.8" fill="#fff"/>
  <path d="M60 27 C54 18 48 12 48 5 A12 12 0 0 1 72 5 C72 12 66 18 60 27Z" fill="url(#ic-pink)" stroke="#fffaf0" stroke-width="4" stroke-linejoin="round"/><circle cx="60" cy="4" r="4" fill="#fff"/>`;

const GEAR = Array.from({ length: 8 }, (_, i) => { const a = i * 45; return `${i ? 'L' : 'M'}${polar(36, a - 17)} L${polar(48, a - 12)} L${polar(48, a + 12)} L${polar(36, a + 17)}`; }).join(' ') + 'Z';

interface Candy {
  /** Breedte en hoogte; de hoogte is inclusief de dikke zijkant. */
  w: number; h: number; lip: number;
  /** Rand van de tekst, zijkant, vol en licht. */
  tone: [string, string, string, string];
  ring: string;
  icon: string;
}
const small = { w: 384, h: 104, lip: 13, ring: '#fffaf0' };
/** Snoepknoppen van het hoofdmenu: één bouwwijze, met per knop een eigen kleur en een sticker die eruit springt. */
export const PEBBLES = {
  play: { w: 420, h: 152, lip: 19, ring: 'url(#ic-gold)', tone: ['#9c1048', '#b8124f', '#ff3d74', '#ff8f7d'], icon: PRIZE_WHEEL },
  online: {
    ...small, tone: ['#0b4aa0', '#0f5bbd', '#1b9bff', '#5fd8ff'],
    // Lachende wereldbol met een ring van medespelers eromheen
    icon: `<path d="M14 80 C-8 96 24 104 66 86 C108 68 128 40 104 38" fill="none" stroke="#fffaf0" stroke-width="17" stroke-linecap="round"/><circle cx="60" cy="60" r="47" fill="#fffaf0"/><circle cx="60" cy="60" r="41" fill="url(#ic-sea)"/>
      <path d="M30 32 C38 22 54 18 62 22 C68 27 60 33 52 34 C50 42 40 46 32 44 C26 42 25 37 30 32Z M78 28 C90 34 99 46 100 56 C94 60 86 56 84 49 C78 46 73 34 78 28Z M46 88 C54 82 68 84 72 90 C70 97 62 101 56 100 C50 98 44 94 46 88Z" fill="#8be36b"/><path d="M25 50 A38 38 0 0 1 52 23" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="5" stroke-linecap="round"/>
      <g fill="#33285e"><ellipse cx="47" cy="60" rx="4.6" ry="6.4"/><ellipse cx="73" cy="60" rx="4.6" ry="6.4"/></g><circle cx="48.5" cy="57.5" r="1.8" fill="#fff"/><circle cx="74.5" cy="57.5" r="1.8" fill="#fff"/><path d="M52 69 Q60 79 68 69Z" fill="#d93a63" stroke="#33285e" stroke-width="3" stroke-linejoin="round"/><g fill="#ff9fc0" fill-opacity=".9"><circle cx="37" cy="69" r="4.6"/><circle cx="83" cy="69" r="4.6"/></g>
      <path d="M14 80 C-8 96 24 104 66 86 C108 68 128 40 104 38" fill="none" stroke="url(#ic-gold)" stroke-width="7" stroke-linecap="round"/><circle cx="24" cy="94" r="12" fill="#fffaf0"/><circle cx="24" cy="94" r="8.5" fill="url(#ic-pink)"/><circle cx="21.5" cy="91" r="2.4" fill="#fff"/><circle cx="106" cy="50" r="11" fill="#fffaf0"/><circle cx="106" cy="50" r="7.5" fill="url(#ic-gold)"/>`,
  },
  characters: {
    ...small, tone: ['#0c6a38', '#0f8a43', '#2fcb5e', '#a8f078'],
    // Buzz met zijn vliegbril
    icon: `<path d="M44 26 Q38 10 24 12 M76 26 Q82 10 96 12" fill="none" stroke="#fffaf0" stroke-width="15" stroke-linecap="round"/><circle cx="23" cy="13" r="13" fill="#fffaf0"/><circle cx="97" cy="13" r="13" fill="#fffaf0"/><rect x="9" y="19" width="102" height="98" rx="47" fill="#fffaf0"/>
      <path d="M44 28 Q38 11 24 13 M76 28 Q82 11 96 13" fill="none" stroke="#7a4a1e" stroke-width="5.5" stroke-linecap="round"/><circle cx="23" cy="13" r="8" fill="url(#ic-pink)"/><circle cx="97" cy="13" r="8" fill="url(#ic-pink)"/><circle cx="20.5" cy="10.5" r="2.4" fill="#fff"/><circle cx="94.5" cy="10.5" r="2.4" fill="#fff"/>
      <rect x="15" y="25" width="90" height="86" rx="41" fill="#f39a1f"/><rect x="15" y="25" width="90" height="80" rx="40" fill="#ffd23f"/><path d="M15 62 C15 40 32 25 60 25 C88 25 105 40 105 62 C92 50 28 50 15 62Z" fill="#a8622a"/><path d="M27 41 Q38 30 56 29" fill="none" stroke="#fff" stroke-opacity=".45" stroke-width="5" stroke-linecap="round"/>
      <path d="M16 50 Q60 38 104 50" fill="none" stroke="#6b3a17" stroke-width="7"/><g stroke="#ffe9a0" stroke-width="5"><circle cx="43" cy="44" r="13" fill="url(#ic-sea)"/><circle cx="77" cy="44" r="13" fill="url(#ic-sea)"/></g><path d="M36 42 Q39 36 45 36 M70 42 Q73 36 79 36" fill="none" stroke="#fff" stroke-width="3.6" stroke-linecap="round"/>
      <g fill="#33285e"><ellipse cx="42" cy="75" rx="6" ry="8"/><ellipse cx="78" cy="75" rx="6" ry="8"/></g><circle cx="44" cy="71.5" r="2.6" fill="#fff"/><circle cx="80" cy="71.5" r="2.6" fill="#fff"/><path d="M50 85 Q60 98 70 85Z" fill="#d93a63" stroke="#33285e" stroke-width="3.4" stroke-linejoin="round"/><g fill="#ff9a6b"><circle cx="30" cy="87" r="6"/><circle cx="90" cy="87" r="6"/></g>`,
  },
  settings: {
    ...small, tone: ['#4c1f9e', '#5b27b8', '#9450f7', '#dc9dff'],
    icon: `<path d="${GEAR}" fill="#fffaf0" stroke="#fffaf0" stroke-width="17" stroke-linejoin="round"/><g class="turn"><path d="${GEAR}" transform="translate(0 4)" fill="#d9731a" stroke="#d9731a" stroke-width="8" stroke-linejoin="round"/><path d="${GEAR}" fill="url(#ic-gold)" stroke="url(#ic-gold)" stroke-width="8" stroke-linejoin="round"/></g>
      <path d="M29 48 A33 33 0 0 1 52 28" fill="none" stroke="#fff" stroke-opacity=".85" stroke-width="5.5" stroke-linecap="round"/><circle cx="60" cy="61" r="22" fill="#c25f12"/><circle cx="60" cy="63" r="19" fill="#fffaf0"/><circle cx="60" cy="63" r="14" fill="url(#ic-pink)"/><circle cx="55.5" cy="58" r="4" fill="#fff"/>`,
  },
} satisfies Record<string, Candy>;

/** Verlopen die alle stickers delen; één keer in het document, want ids gelden voor de hele pagina. */
const PAINTS = `<defs><linearGradient id="ic-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff3a6"/><stop offset=".5" stop-color="#ffcb3d"/><stop offset="1" stop-color="#ff9a2e"/></linearGradient>
  <linearGradient id="ic-pink" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8fb0"/><stop offset="1" stop-color="#ec2f68"/></linearGradient><linearGradient id="ic-sea" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#8af0ff"/><stop offset="1" stop-color="#1f8dea"/></linearGradient></defs>`;
document.body.append(svg('0 0 1 1', 'paints', PAINTS));

/** Menuknop van snoep: dikke zijkant, glanzende bovenkant die indrukt, en een sticker over de linkerrand. */
export function pebbleButton(kind: keyof typeof PEBBLES, label: string, onClick: () => void) {
  const { w, h: high, lip, tone, ring, icon }: Candy = PEBBLES[kind], id = `pb-${kind}`, e = 7, W = w - 2 * e, H = high - lip - 2 * e, face = pillow(e, e, W, H), cx = high * 0.44, cy = high * 0.42;
  const b = h('button', { type: 'button', class: `pebble ${kind}`, style: `--ink:${tone[0]};--ratio:${w}/${high};--lip:${(lip / high).toFixed(3)}`,
    onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); onClick(); } });
  b.append(svg(`0 0 ${w} ${high}`, 'base', `<path d="${pillow(0, 0, w, high - lip, lip)}" fill="${ring}"/><path d="${pillow(e, e, W, H, lip)}" fill="${tone[1]}"/><path d="M${w * 0.2} ${high - e - 3} H${w * 0.8}" stroke="${tone[3]}" stroke-opacity=".5" stroke-width="3" stroke-linecap="round"/>`),
    h('span', { class: 'cap' },
      svg(`0 0 ${w} ${high}`, 'top', `<defs><linearGradient id="${id}-f" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${tone[3]}"/><stop offset=".5" stop-color="${tone[2]}"/><stop offset=".82" stop-color="${tone[2]}"/><stop offset="1" stop-color="${tone[3]}"/></linearGradient>
        <linearGradient id="${id}-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".62"/><stop offset="1" stop-color="#fff" stop-opacity=".1"/></linearGradient><clipPath id="${id}-c"><path d="${face}"/></clipPath></defs>
        <path d="${face}" fill="url(#${id}-f)"/><g clip-path="url(#${id}-c)">
          <path d="${Array.from({ length: 16 }, (_, i) => { const p = (d: number) => `${cx + w * Math.cos(d)} ${cy + w * Math.sin(d)}`, a = i * Math.PI / 8 + 0.1; return `M${cx} ${cy} L${p(a)} L${p(a + 0.2)}Z`; }).join('')}" fill="#fff" fill-opacity=".13"/>
          <path d="${face}" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="5"/></g>
        <path d="${pillow(e + 9, e + 5, W - 18, H * 0.4)}" fill="url(#${id}-s)"/><path d="M${w * 0.8} ${e + H * 0.17} H${w * 0.88}" stroke="#fff" stroke-width="${high * 0.055}" stroke-linecap="round"/><circle cx="${w * 0.925}" cy="${e + H * 0.26}" r="${high * 0.028}" fill="#fff"/>`),
      kind === 'play' && h('i', { class: 'shine' }), svg('0 0 120 120', 'motif', icon), h('span', { class: 'label' }, label)));
  if (kind === 'play') b.append(svg('0 0 420 152', 'confetti', CONFETTI));
  return b;
}
/** Slingers en snippers die van de rechterhoek van Play af vliegen. */
const CONFETTI = `<g stroke-linecap="round" fill="none" stroke-width="6"><path d="M398 -12 q9 -9 4 -19 q-3 -9 6 -15" stroke="#ffd23f"/><path d="M430 22 q11 -3 14 7 q3 8 12 5" stroke="#3ed39a"/></g>
  <rect x="364" y="-28" width="13" height="13" rx="3.5" transform="rotate(24 370 -22)" fill="#2fb4f5"/><circle cx="432" cy="-8" r="6.5" fill="#ff5c8f"/><rect x="440" y="58" width="12" height="12" rx="3" transform="rotate(-18 446 64)" fill="#a763f2"/><circle cx="338" cy="-14" r="5" fill="#fffaf0"/>`;

const SHELL = 'M50 62 C34 62 24 56 20 50 C6 46 4 30 14 24 C14 12 28 6 36 12 C42 2 58 2 64 12 C72 6 86 12 86 24 C96 30 94 46 80 50 C76 56 66 62 50 62Z';
/** Paneel van parelmoer met een schelp als sluitsteen. Een kop vooraan wordt een vaste luifel en een knoppenrij achteraan een vaste voet, zodat je altijd ziet hoe je verdergaat; wat ertussen staat kan scrollen. */
export function panel(cls: string, ...children: Child[]) {
  const head = children[0] instanceof HTMLHeadingElement ? h('div', { class: 'board-head' }, children.shift()) : null, last = children.at(-1), foot = last instanceof HTMLElement && last.matches('.row') ? children.pop() : null;
  return h('div', { class: `board ${cls}` },
    svg('0 0 180 70', 'crest', `<defs><linearGradient id="cr-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8ee"/><stop offset=".55" stop-color="#ffc0cf"/><stop offset="1" stop-color="#e8789c"/></linearGradient><radialGradient id="cr-p" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fdeaf0"/><stop offset="1" stop-color="#c9a6e0"/></radialGradient><linearGradient id="cr-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe38f"/><stop offset="1" stop-color="#e59a35"/></linearGradient></defs>
      <path d="M58 50 C40 60 22 58 13 48 C7 40 14 31 22 35 C28 39 23 46 18 43 M122 50 C140 60 158 58 167 48 C173 40 166 31 158 35 C152 39 157 46 162 43" fill="none" stroke="url(#cr-g)" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(40 2)"><path d="${SHELL}" fill="url(#cr-s)" stroke="url(#cr-g)" stroke-width="3.5"/><path d="M50 56 C44 40 28 30 20 27 M50 56 C47 36 41 22 37 16 M50 56 V10 M50 56 C53 36 59 22 63 16 M50 56 C56 40 72 30 80 27" fill="none" stroke="#fff8ee" stroke-width="3" stroke-linecap="round" opacity=".85"/><circle cx="50" cy="57" r="9.5" fill="url(#cr-p)"/></g>`),
    head, h('div', { class: 'sheet' }, h('div', { class: 'board-in' }, ...children), foot));
}

export function button(label: string, onClick: () => void, cls = '', props: Props = {}) {
  return h('button', { type: 'button', ...props, class: `btn ${cls}`, onclick: () => { audio.play('click'); onClick(); } }, label);
}

/** Kleine tekens voor in knoppen en kaarten; kleuren mee met de tekst. */
const ICONS = {
  back: '<path d="M14 5 L6.5 12 L14 19"/>',
  swap: '<path d="M5 10 A7.5 7.5 0 0 1 18.5 7.5 M19 3.5 V8.5 H14 M19 14 A7.5 7.5 0 0 1 5.5 16.5 M5 20.5 V15.5 H10"/>',
  share: '<path d="M12 14 V3.5 M7.5 7.5 L12 3 L16.5 7.5 M5 12 V18 Q5 20.5 7.5 20.5 H16.5 Q19 20.5 19 18 V12"/>',
  human: '<path d="M8 7.5 H16 C20 7.5 21.5 12 21.5 15.5 C21.5 19.5 18 19.5 16.5 16.5 L15.5 15 H8.5 L7.5 16.5 C6 19.5 2.5 19.5 2.5 15.5 C2.5 12 4 7.5 8 7.5Z M8 10 V13 M6.5 11.5 H9.5 M16 11.5 H16.1"/>',
  bot: '<rect x="4" y="8" width="16" height="12" rx="4.5"/><path d="M12 8 V4 M9 13 V14.5 M15 13 V14.5 M1.5 13 V15.5 M22.5 13 V15.5"/>',
  pad: '<path d="M7.500 6.500 H16.500 C20 6.500 22 11 22 15 C22 19 18.500 19.500 16.500 15.500 H7.500 C5.500 19.500 2 19 2 15 C2 11 4 6.500 7.500 6.500Z M8 9.500 V12.500 M6.500 11 H9.500 M16 11 V11.010"/>',
  flag: '<path d="M6 21 V4 C10 1.5 14 6.5 19 4 V13 C14 15.5 10 10.5 6 13"/>',
  check: '<path d="M5 12.5 L10 17.5 L19.5 6.5"/>',
  crown: '<path d="M4 18 L3 7.5 L8.5 11.5 L12 5 L15.5 11.5 L21 7.5 L20 18Z" fill="currentColor"/>',
  plus: '<path d="M12 5 V19 M5 12 H19"/>',
  enter: '<path d="M4 12 H15 M10.5 7 L15.5 12 L10.5 17 M14 4 H17.5 Q20 4 20 6.5 V17.5 Q20 20 17.5 20 H14"/>',
  note: '<path d="M9 18 V5.5 L19 3.5 V16"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  sound: '<path d="M4 9.5 H7.5 L12.5 5 V19 L7.5 14.5 H4Z M16 9 Q18 12 16 15 M18.8 6.5 Q22.5 12 18.8 17.5"/>',
  screen: '<rect x="3" y="4.5" width="18" height="12" rx="3"/><path d="M8.5 20.5 H15.5 M12 16.5 V20.5"/>',
  speed: '<path d="M13.5 2.5 L5 13.5 H11 L10 21.5 L19 10 H12.5Z"/>',
  name: '<circle cx="12" cy="8" r="4.5"/><path d="M4 20.5 C5 15.5 19 15.5 20 20.5"/>',
};
export const icon = (name: keyof typeof ICONS) => svg('0 0 24 24', 'ic', `<g fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</g>`);
/** Zet een teken voor de tekst van een knop. */
export const withIcon = <T extends HTMLElement>(b: T, name: keyof typeof ICONS) => { b.prepend(icon(name)); return b; };
