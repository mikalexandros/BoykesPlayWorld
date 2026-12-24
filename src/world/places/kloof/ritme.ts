import { lerp } from '../../../core/noise';
import { ease } from '../../life/pose';
import { clay, shared } from '../../materials';

/** Zacht van stand naar stand: `[tijd, stand, tijd, stand, …]`. Tussen twee gelijke standen staat het stil, en juist die rust maakt een beweging leesbaar. */
export function keys(t: number, k: readonly number[]): number {
  if (t <= k[0]) return k[1];
  for (let i = 2; i < k.length; i += 2) if (t < k[i]) return lerp(k[i - 1], k[i + 1], ease((t - k[i - 2]) / (k[i] - k[i - 2])));
  return k[k.length - 1];
}
/** Naveren na een klap op t = 0: meteen op zijn hardst, daarna snel uitdovend. */
export const spring = (t: number, speed = 16, fade = 5) => (t < 0 ? 0 : Math.sin(t * speed) * Math.exp(-t * fade));

/** Hoeveel seconden geleden de speler die aan de beurt is hier kwam aanlopen. Wie blijft staan, telt niet opnieuw. */
export function visitor(x: number, z: number, radius: number) {
  let since = -1e3, near = false;
  return (time: number) => { const { x: px, z: pz } = shared.uCut.value, now = Math.hypot(px - x, pz - z) < radius; if (now && !near) since = time; near = now; return time - since; };
}

/** Klei die in de shader vervormt: `move` verzet `transformed` met de draaiknoppen uit `knobs`. `sway` zegt per punt hoever het langs het voorwerp zit. */
export function puppet(knobs: Record<string, { value: number }>, move: string) {
  const m = clay({ rim: 0.5, attributesGLSL: { vertex: `attribute float sway; ${Object.keys(knobs).map((k) => `uniform float ${k};`).join(' ')}`, fragment: '', assign: move } }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { base.call(m, s, r); Object.assign(s.uniforms, knobs); };
  return m;
}
