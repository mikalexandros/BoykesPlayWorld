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

interface Pebble {
  w: number; h: number;
  /** Eigen silhouet. */
  d: string;
  /** Nerven of ribben die in het glazuur meelopen. */
  veins?: string;
  /** Diep, vol en licht. */
  tone: [string, string, string];
  icon: string;
}

/** Geglazuurde kiezels van het hoofdmenu: elk een eigen vorm, kleurfamilie en handgetekend motief. */
export const PEBBLES = {
  play: {
    w: 372, h: 150, tone: ['#c22f60', '#f0606a', '#ffb394'],
    // Schelp op zijn kant: scharnier links, waaier met gelobde rand naar rechts
    d: 'M44 38 C62 22 96 18 134 21 C152 3 198 0 218 14 C242 -3 290 2 301 22 C332 17 356 38 346 58 C373 66 373 98 346 104 C354 126 328 144 300 134 C286 153 240 154 220 139 C198 153 154 150 136 133 C98 134 64 130 46 114 C20 112 7 95 7 76 C7 56 20 41 44 38Z',
    veins: 'M96 72 C112 48 124 34 135 21 M100 73 C142 44 184 24 218 14 M102 74 C172 52 246 32 302 22 M104 76 C190 68 280 60 348 58 M104 78 C190 86 280 98 348 104 M102 80 C172 102 246 124 301 134 M100 81 C142 112 184 130 220 139 M96 82 C112 106 124 120 137 133',
    // Dobbelsteen in een open schelp
    icon: `<path d="M42 83 L-4.8 73.8 Q-15.8 64.6 -10.2 58.9 Q-11.6 50.8 0.9 49.4 Q-5.7 35.9 1.7 33.0 Q3.7 24.8 16.0 29.0 Q15.1 13.4 23.3 14.0 Q28.3 7.1 38.3 16.6 Q43.6 1.5 51.0 5.7 Q58.4 1.5 63.7 16.6 Q73.7 7.1 78.7 14.0 Q86.9 13.4 86.0 29.0 Q98.3 24.8 100.3 33.0 Q107.7 35.9 101.1 49.4 Q113.6 50.8 112.2 58.9 Q117.8 64.6 106.8 73.8 L60 83 Q51 90 42 83Z" fill="#ffd9c4" stroke="#fff6ea" stroke-width="4" stroke-linejoin="round"/><path d="M37.1 71.5 L2.4 50.3 M41.6 66.3 L17.1 30.5 M47.7 63.4 L38.7 18.5 M54.3 63.4 L63.3 18.5 M60.4 66.3 L84.9 30.5 M64.9 71.5 L99.6 50.3" stroke="#ff8f86" stroke-width="3" stroke-linecap="round" fill="none"/>
      <g transform="rotate(-9 51 58)"><rect x="29" y="35" width="45" height="45" rx="15" fill="#d9b6ea"/><rect x="29" y="33" width="45" height="43" rx="15" fill="#fffaf2"/><path d="M36 41 Q42 37 52 37" stroke="#fff" stroke-width="3" fill="none"/>
      <g fill="#7d3aa6"><circle cx="41" cy="44" r="4.4"/><circle cx="62" cy="44" r="4.4"/><circle cx="41" cy="65" r="4.4"/><circle cx="62" cy="65" r="4.4"/></g><circle cx="51.5" cy="54.5" r="5.4" fill="#e2497a"/></g>`,
  },
  online: {
    w: 300, h: 104, tone: ['#12688f', '#1fa3b6', '#86ece0'],
    // Twee bellen die in elkaar overlopen
    d: 'M54 6 C82 6 98 18 118 19 C142 19 168 8 210 8 C262 8 293 26 293 53 C293 82 262 97 212 96 C170 95 144 86 118 87 C98 88 82 99 54 98 C26 97 7 77 7 52 C7 27 26 6 54 6Z',
    // Twee verbonden bellen
    icon: `<path d="M34 48 Q50 66 68 50" fill="none" stroke="#fff0a8" stroke-width="8" stroke-linecap="round"/>
      <circle cx="30" cy="42" r="24" fill="#d2fbe6"/><path d="M8 48 A24 24 0 0 0 52 50 A26 20 0 0 1 8 48Z" fill="#8fdcd8"/><circle cx="74" cy="54" r="19" fill="#ffd3e0"/><path d="M56 60 A19 19 0 0 0 92 60 A22 15 0 0 1 56 60Z" fill="#f49bc0"/>
      <path d="M17 34 Q22 24 32 24 M64 47 Q67 41 74 41" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/>
      <g fill="#4a2c5e"><circle cx="24" cy="42" r="3.4"/><circle cx="37" cy="42" r="3.4"/><circle cx="69" cy="54" r="2.9"/><circle cx="80" cy="54" r="2.9"/></g><path d="M27 49 Q31 53 35 49 M72 60 Q75 63 78 60" fill="none" stroke="#4a2c5e" stroke-width="2.6" stroke-linecap="round"/>`,
  },
  characters: {
    w: 350, h: 104, tone: ['#157458', '#30a56c', '#b4e986'],
    // Blad met een krullende punt
    d: 'M56 9 C120 -2 214 2 274 18 C304 26 322 32 342 25 C349 24 349 32 345 40 C334 66 300 88 250 94 C186 102 108 103 58 97 C26 93 7 76 7 54 C7 30 26 14 56 9Z',
    veins: 'M92 56 C170 62 262 58 334 34 M150 58 C164 40 184 28 206 20 M200 59 C214 44 234 34 254 28 M250 55 C262 46 274 40 290 35 M138 59 C156 74 176 82 198 87 M190 60 C208 72 226 78 246 80 M240 57 C256 66 270 69 288 69',
    // Gezichtje met bladerkroon
    icon: `<path d="M50 30 C36 30 24 22 22 8 C36 6 46 14 50 26 C50 12 56 2 66 0 C72 12 66 24 56 28 C66 16 78 12 88 16 C84 30 70 36 54 32Z" fill="#c4ee8a"/><path d="M27 12 Q40 16 48 27 M64 6 Q60 18 54 27 M82 19 Q68 22 57 29" fill="none" stroke="#5cc77a" stroke-width="3" stroke-linecap="round"/>
      <path d="M18 58 C18 36 34 27 52 27 C72 27 86 40 85 60 C84 80 70 90 51 90 C32 90 18 80 18 58Z" fill="#ffdcae"/><path d="M19 64 C24 80 38 84 52 84 C68 84 80 78 85 63 C84 81 70 90 51 90 C33 90 21 81 19 64Z" fill="#f2a878"/>
      <g fill="#4a2c5e"><ellipse cx="41" cy="54" rx="4.4" ry="5.6"/><ellipse cx="63" cy="54" rx="4.4" ry="5.6"/></g><path d="M43 66 Q52 75 61 66" fill="none" stroke="#4a2c5e" stroke-width="3.6" stroke-linecap="round"/><g fill="#ff8fb3"><circle cx="31" cy="64" r="5"/><circle cx="73" cy="64" r="5"/></g>`,
  },
  settings: {
    w: 306, h: 104, tone: ['#6a44b8', '#9a6fdc', '#dcbcff'],
    // Bloemblad: zachte lobben langs de onderkant
    d: 'M50 10 C102 2 196 1 254 10 C286 16 302 36 298 58 C295 74 284 82 268 82 C260 97 234 100 219 90 C206 102 177 102 165 92 C152 103 122 102 111 92 C98 102 70 101 60 88 C40 92 15 82 9 60 C5 36 20 15 50 10Z',
    // Zonnebloem-tandwiel
    icon: `<g fill="#ffd36a">${Array.from({ length: 8 }, (_, i) => `<ellipse cx="50" cy="19" rx="11.5" ry="15" transform="rotate(${i * 45 + 8} 50 50)"/>`).join('')}</g>
      <circle cx="50" cy="50" r="25" fill="#fff0a8"/><path d="M26 56 A25 25 0 0 0 74 56 A28 20 0 0 1 26 56Z" fill="#ffc079"/><circle cx="50" cy="50" r="11" fill="#8a5fd0"/><circle cx="47" cy="47" r="4" fill="#ecd8ff"/>`,
  },
} satisfies Record<string, Pebble>;

/** Menuknop als geglazuurde kiezel met parelmoeren rand. */
export function pebbleButton(kind: keyof typeof PEBBLES, label: string, onClick: () => void) {
  const { w, h: high, d, veins, tone, icon }: Pebble = PEBBLES[kind], id = `pb-${kind}`;
  const b = h('button', { type: 'button', class: `pebble ${kind}`, style: `--deep:${tone[0]};--ratio:${w}/${high}`,
    onpointerenter: () => audio.play('hover'), onclick: () => { audio.play('click'); onClick(); } });
  b.append(svg(`0 0 ${w} ${high}`, 'stone', `<defs>
      <linearGradient id="${id}-b" x1=".1" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="${tone[2]}"/><stop offset=".42" stop-color="${tone[1]}"/><stop offset="1" stop-color="${tone[0]}"/></linearGradient>
      <linearGradient id="${id}-r" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffdf6"/><stop offset=".4" stop-color="#ffe3d3"/><stop offset=".62" stop-color="#e6d2f7"/><stop offset=".8" stop-color="#d8f5ec"/><stop offset="1" stop-color="#ffe2b0"/></linearGradient>
      <radialGradient id="${id}-g" cx=".5" cy="1" r=".62" gradientTransform="matrix(1 0 0 .8 0 .3)"><stop offset="0" stop-color="${tone[2]}" stop-opacity=".85"/><stop offset="1" stop-color="${tone[2]}" stop-opacity="0"/></radialGradient>
      <clipPath id="${id}-c"><path d="${d}"/></clipPath></defs>
    <path d="${d}" fill="none" stroke="url(#${id}-r)" stroke-width="11" stroke-linejoin="round"/>
    <path d="${d}" fill="url(#${id}-b)"/>
    <g clip-path="url(#${id}-c)"><rect width="${w}" height="${high}" fill="url(#${id}-g)"/>
      ${veins ? `<path d="${veins}" fill="none" stroke="${tone[2]}" stroke-opacity=".42" stroke-width="3.5" stroke-linecap="round"/>` : ''}
      <path d="${d}" fill="none" stroke="#fff" stroke-opacity=".42" stroke-width="5"/></g>
    <path d="M${w * 0.62} ${high * 0.135} Q${w * 0.76} ${high * 0.12} ${w * 0.86} ${high * 0.25}" fill="none" stroke="#fff" stroke-opacity=".78" stroke-width="5" stroke-linecap="round"/><circle cx="${w * 0.9}" cy="${high * 0.36}" r="3.4" fill="#fff" fill-opacity=".8"/>`),
    svg('0 0 102 92', 'motif', icon), h('span', {}, label));
  return b;
}

const SHELL = 'M50 62 C34 62 24 56 20 50 C6 46 4 30 14 24 C14 12 28 6 36 12 C42 2 58 2 64 12 C72 6 86 12 86 24 C96 30 94 46 80 50 C76 56 66 62 50 62Z';
/** Paneel van parelmoer met een schelp als sluitsteen; de inhoud scrolt binnen de rand. */
export function panel(cls: string, ...children: Child[]) {
  return h('div', { class: `board ${cls}` },
    svg('0 0 180 70', 'crest', `<defs><linearGradient id="cr-s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff8ee"/><stop offset=".55" stop-color="#ffc0cf"/><stop offset="1" stop-color="#e8789c"/></linearGradient><radialGradient id="cr-p" cx=".36" cy=".3" r=".8"><stop offset="0" stop-color="#fff"/><stop offset=".5" stop-color="#fdeaf0"/><stop offset="1" stop-color="#c9a6e0"/></radialGradient><linearGradient id="cr-g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe38f"/><stop offset="1" stop-color="#e59a35"/></linearGradient></defs>
      <path d="M58 50 C40 60 22 58 13 48 C7 40 14 31 22 35 C28 39 23 46 18 43 M122 50 C140 60 158 58 167 48 C173 40 166 31 158 35 C152 39 157 46 162 43" fill="none" stroke="url(#cr-g)" stroke-width="5" stroke-linecap="round"/>
      <g transform="translate(40 2)"><path d="${SHELL}" fill="url(#cr-s)" stroke="url(#cr-g)" stroke-width="3.5"/><path d="M50 56 C44 40 28 30 20 27 M50 56 C47 36 41 22 37 16 M50 56 V10 M50 56 C53 36 59 22 63 16 M50 56 C56 40 72 30 80 27" fill="none" stroke="#fff8ee" stroke-width="3" stroke-linecap="round" opacity=".85"/><circle cx="50" cy="57" r="9.5" fill="url(#cr-p)"/></g>`),
    h('div', { class: 'board-in' }, ...children));
}

export function button(label: string, onClick: () => void, cls = '', props: Props = {}) {
  return h('button', { type: 'button', ...props, class: `btn ${cls}`, onclick: () => { audio.play('click'); onClick(); } }, label);
}
