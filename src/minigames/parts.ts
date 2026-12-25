import { h, svg } from '../ui/dom';
import './posters.css';
import type { Meta } from './catalog';

/** Onderdelen die de loting, de uitleg, de uitslag en het oefenmenu delen. */
export const emblem = (m: Meta, cls = 'mg-emblem') => svg('0 0 100 100', cls, m.emblem);
export const paint = ({ colors: [deep, full, light] }: Meta) => {
  const [red, green, blue] = [1, 3, 5].map((i) => parseInt(full.slice(i, i + 2), 16));
  return `--g0:${deep};--g1:${full};--g2:${light};--g1-ink:${red * 0.3 + green * 0.59 + blue * 0.11 > 165 ? '#22304a' : '#fffaf1'}`;
};
/** Affiche van een game: een vlak in zijn kleur, het embleem en de titel. */
export const poster = (m: Meta) => h('div', { class: 'mg-poster', 'data-poster': m.id, style: paint(m) }, emblem(m), h('b', {}, m.title));

/** Wacht in echte tijd, zodat een overgang ook in een verborgen tabblad afloopt. */
export const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Kort opveren van iets dat verandert. */
export const bump = (el: HTMLElement, by = 1.06) => void el.animate([{ scale: 1 }, { scale: by, offset: 0.3 }, { scale: 1 }], { duration: 280, easing: 'ease-out' });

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
