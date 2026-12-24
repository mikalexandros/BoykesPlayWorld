import { h, svg } from '../ui/dom';
import type { Meta } from './catalog';

/** Onderdelen die de loting, de uitleg, de uitslag en het oefenmenu delen. */
export const emblem = (m: Meta, cls = 'mg-emblem') => svg('0 0 100 100', cls, m.emblem);
export const paint = ({ colors: [deep, full, light] }: Meta) => `--g0:${deep};--g1:${full};--g2:${light}`;
/** Affiche van een game: een vlak patroon, het embleem en een eigen belettering in twee regels. De opmaak per game staat in posters.css. */
export const poster = (m: Meta) => h('div', { class: 'mg-poster', 'data-poster': m.id, style: paint(m), 'aria-hidden': 'true' }, h('i', {}), emblem(m), h('b', {}, ...(m.logo ?? m.title.split(' ')).map((word) => h('span', {}, word))));

/** Wacht in echte tijd, zodat een overgang ook in een verborgen tabblad afloopt. */
export const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Kort opveren van iets dat verandert. */
export const bump = (el: HTMLElement, by = 1.1) => void el.animate([{ scale: 1 }, { scale: by, offset: 0.3 }, { scale: 1 }], { duration: 280, easing: 'ease-out' });

/** Snippers in de kleuren van het feestje; puur CSS. */
export const confetti = (n: number, colors: readonly string[]) => h('div', { class: 'mg-confetti', 'aria-hidden': 'true' }, ...Array.from({ length: n }, (_, i) => h('i', { style: `--x:${Math.round(Math.sin(i * 12.9) * 52)};--y:${Math.round(30 + Math.abs(Math.sin(i * 78.2)) * 45)};--r:${(i * 137) % 720 - 360}deg;--d:${(i % 7) * 25}ms;background:${colors[i % colors.length]}` })));

/** Ster met `n` punten, voor de knal achter wat er net gekozen is. */
export const star = (n: number, r: number, inner: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, d = i % 2 ? inner : r; return `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`; }).join('L')}Z`;

/** Laat een titel krimpen tot hij op één regel past, wat het lettertype van de game ook is. Wordt hij dan te klein, dan mag hij over twee regels. */
function fit(el: HTMLElement, scale: number) {
  const share = () => { el.style.fontSize = ''; return Math.min(1, el.clientWidth / Math.max(1, el.scrollWidth)); };
  el.classList.remove('two'); let k = share();
  if (k < 0.62 && /\s/.test(el.textContent ?? '')) { el.classList.add('two'); k = Math.min(0.8, share()); }
  if (k * scale < 1) el.style.fontSize = `${Math.floor(parseFloat(getComputedStyle(el).fontSize) * k * scale * 0.985)}px`;
}
/**
 * Past een heel venster op het scherm: eerst de titel, en als het dan nog te hoog is krimpt alles een beetje mee. Scrollen hoeft zo nooit.
 * De hoogte komt uit de plek van de onderdelen en niet uit `scrollHeight`, want daarin telt een knop die nog aan komt vliegen ook mee.
 */
export function fitCard(card: HTMLElement) {
  card.style.fontSize = '';
  const base = parseFloat(getComputedStyle(card).fontSize), high = () => Math.max(...[...card.children].map((e) => (e as HTMLElement).offsetTop + (e as HTMLElement).offsetHeight)) + parseFloat(getComputedStyle(card).paddingBottom), titles = card.querySelectorAll<HTMLElement>('.mg-fit');
  for (let s = 1; s > 0.66; s -= 0.04) {
    if (s < 1) card.style.fontSize = `${base * s}px`;
    titles.forEach((t) => fit(t, s));
    if (high() <= card.clientHeight + 1) return;
  }
}
