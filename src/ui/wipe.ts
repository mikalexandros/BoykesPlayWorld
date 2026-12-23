import { h, svg } from './dom';
import { SHELL } from './hud';

/** Overgangen, elk met een reden: `iris` = op één plek dicht en open, `golf` = de zee spoelt over, `blad` = junglebladeren, `stoom` = rook van de zeetrein. */
export type WipeKind = 'iris' | 'golf' | 'blad' | 'stoom';
export interface WipeOptions {
  /** Middelpunt van een iris op het scherm, van 0 tot 1. */
  x?: number; y?: number;
}

/** Bedekt het scherm. Klaar zodra er niets meer te zien is; roep de teruggegeven functie aan om weer te openen. */
export async function wipe(_kind: WipeKind = 'golf', _o: WipeOptions = {}): Promise<(o?: WipeOptions) => void> {
  const waves = [0, 1, 2, 3].map((i) => h('i', { style: `--i:${i}` }));
  const el = h('div', { class: 'curtain', 'aria-hidden': 'true' }, ...waves);
  waves[3].append(svg('0 0 120 122', 'emblem', SHELL));
  document.body.append(el);
  // Wachten tot de laatste golf echt boven is; de klok is er voor een tabblad op de achtergrond, waar animaties stilstaan.
  await Promise.race([Promise.all(waves.map((w) => w.getAnimations()[0]?.finished.catch(() => {}))), new Promise((r) => setTimeout(r, 900))]);
  return () => { el.classList.add('out'); setTimeout(() => el.remove(), 600); };
}
