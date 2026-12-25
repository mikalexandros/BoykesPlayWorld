import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import type { MapDef } from '../world/islandMap';
import { h, svg } from './dom';
import './wipe.css';

/** Plaatje van een kaart. Zonder eigen plaatje een vlakke tekening van een eilandje in de twee kleuren van de kaart. */
export function mapArt({ preview, colors: [near, far] }: MapDef): HTMLElement {
  if (preview) return h('img', { class: 'art', src: preview, alt: '', draggable: 'false' });
  const el = svg('0 0 640 400', 'art', `<path fill="color-mix(in srgb, ${near} 18%, #fffaf1)" d="M0 0H640V400H0Z"/><circle cx="486" cy="104" r="42" fill="#fffaf1"/><path fill="color-mix(in srgb, ${near} 40%, #fffaf1)" d="M0 252C90 206 150 200 236 238S430 268 640 214V400H0Z"/><path fill="${far}" d="M96 316C150 232 214 186 306 188S470 248 548 316Z"/><path fill="${near}" d="M0 316C120 292 210 296 320 312S520 330 640 306V400H0Z"/>`);
  el.setAttribute('preserveAspectRatio', 'xMidYMid slice');
  return el;
}

const EDGE = '<path d="M0 41V20C100 0 200 0 300 20S500 40 600 20S800 0 900 20S1100 40 1200 20V41Z" fill="currentColor"/>';
const edge = (cls: string) => { const el = svg('0 0 1200 40', cls, EDGE); el.setAttribute('preserveAspectRatio', 'none'); return el; };
const after = (ms: number) => new Promise((r) => setTimeout(r, ms));
const drawn = () => Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), after(2000)]);
/** Klaar als de animatie is uitgespeeld; de klok is er voor een tabblad op de achtergrond, waar animaties stilstaan. */
const played = (el: Element, frames: Keyframe[], duration: number, easing: string) => Promise.race([el.animate(frames, { duration, easing, fill: 'both' }).finished, after(duration + 200)]);

/**
 * De enige overgang van het spel: een golf in zeekleur spoelt omhoog over het scherm en trekt aan de bovenkant weer weg. Klaar zodra alles
 * bedekt is; de teruggegeven functie opent weer. Met een kaart staat er ondertussen waar je heen gaat. Alles beweegt met `transform`
 * en `opacity`: dat loopt gewoon door terwijl de hoofdthread een kaart bouwt.
 */
export async function wipe(map?: MapDef): Promise<() => Promise<void>> {
  const sheet = h('div', { class: 'golf' }, edge('boven'), edge('onder'));
  const root = h('div', { class: 'wipe', role: 'status' }, sheet, map ? h('div', { class: 'heen' }, mapArt(map), h('strong', {}, map.name), h('span', {}, map.tagline), h('i', { class: 'laden' })) : null), calm = reducedMotion();
  const [low, high]: Keyframe[] = calm ? [{ opacity: 0 }, { opacity: 0 }] : [{ transform: 'translateY(112%)' }, { transform: 'translateY(-112%)' }], shut: Keyframe = calm ? { opacity: 1 } : { transform: 'none' };
  document.body.append(root);
  audio.play('wipe');
  await played(sheet, [low, shut], calm ? 150 : 420, 'cubic-bezier(.4, .1, .2, 1)');
  root.classList.add('dicht');
  // De volle golf en het laadbeeld moeten echt getekend zijn voordat er zwaar werk begint.
  if (map) await after(calm ? 60 : 260);
  await drawn();
  return async () => {
    // De nieuwe plek tekent zijn eerste, trage beeld nog achter de dichte overgang.
    await drawn(); await drawn();
    root.classList.replace('dicht', 'open');
    audio.play('unwipe');
    await played(sheet, [shut, high], calm ? 200 : 480, 'cubic-bezier(.5, 0, .4, 1)');
    root.remove();
  };
}
