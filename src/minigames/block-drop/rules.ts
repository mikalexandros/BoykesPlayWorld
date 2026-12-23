/** Maten en rekenregels van de torens. Los van de simulatie, zodat het beeld precies dezelfde formules gebruikt. */

/** Maten in meters: breedte van een gewoon blok, hoogte van een verdieping en hoe ver een blok valt. */
export const BASE = 2.7, LEVEL = 1.12, DROP = 2.45, GRAVITY = 26;
/** De begane grond met de winkel staat er al en telt niet mee voor de hoogte. */
export const GROUND = { x: 0, w: BASE * 1.22 };
/** Binnen deze afstand klikt een blok precies recht. */
export const PERFECT = BASE * 0.045;
/** Speeltijd in seconden, zo lang mag een blok blijven hangen, en vanaf wanneer het aftellen te zien is. */
export const PLAY = 48, PATIENCE = 5.4, WARN_LEFT = 3;
export const FALL = Math.sqrt(2 * DROP / GRAVITY);

/** Eén verdieping. `x` is de plek ten opzichte van de hartlijn van de toren, zonder wiegen. */
export interface Storey { x: number; w: number; kind: number; by: number; /** 0..1: hoe goed hij ligt. */ q: number; perfect: boolean }
export interface Block { w: number; kind: number }

export type Stage = 'hoist' | 'swing' | 'fall' | 'wait' | 'idle';
export interface Crane extends Block {
  stage: Stage;
  /** Seconden in deze stap. */
  t: number;
  /** Kant waar de zwaai begint, uitslag en hoeksnelheid van de zwaai. */
  side: number; reach: number; omega: number;
  /** Midden van het blok, en de hoogte van de onderkant boven de straat. */
  x: number; y: number; vy: number;
  /** Seconden tot het blok vanzelf valt. */
  left: number;
  wait: number;
}
export interface Tower {
  /** Seats die om de beurt aan deze toren bouwen, en wie er nu aan de beurt is. */
  builders: number[]; turn: number;
  storeys: Storey[];
  crane: Crane;
  /** Hoeveel blokken deze toren al kreeg. */
  used: number;
  /** Scheef staan en wiegen, gemeten aan de top. */
  lean: number; amp: number; sway: number;
  /** 0..1: rust door perfecte landingen. */
  calm: number; streak: number;
  /** Speling van de zwakste verdieping: 1 = precies in balans, 0 = hij kantelt. */
  margin: number; weak: number; side: number;
}

export const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
export const below = (s: Storey[], level: number) => (level ? s[level - 1] : GROUND);

/** Waar het hangende blok `t` seconden na het begin van de zwaai is. */
export const swingX = (c: Crane, t: number) => c.side * c.reach * Math.cos(c.omega * t);

/** Verschuiving van de toren op een hoogte (in verdiepingen) door scheef staan en wiegen; de voet staat stil. */
export function bend(t: Tower, level: number, sway = t.sway) {
  const n = t.storeys.length;
  return n ? (t.lean + t.amp * Math.sin(sway)) * (Math.max(0, level) / n) ** 1.6 : 0;
}
export const topX = (t: Tower, sway = t.sway) => below(t.storeys, t.storeys.length).x + bend(t, t.storeys.length, sway);

/**
 * De echte balansregel: voor elke verdieping moet het zwaartepunt van alles erboven binnen het steunvlak blijven.
 * Geeft de kleinste speling, en `fall` als er een verdieping voorbij het randje is (de bovenste daarvan, dus zo min mogelijk verlies).
 */
export function balance(s: Storey[]) {
  let mass = 0, moment = 0, margin = 1, weak = 0, side = 0, fall = -1;
  for (let k = s.length - 1; k >= 0; k--) {
    mass += s[k].w; moment += s[k].w * s[k].x;
    const a = s[k], b = below(s, k), lo = Math.max(a.x - a.w / 2, b.x - b.w / 2), hi = Math.min(a.x + a.w / 2, b.x + b.w / 2);
    const off = moment / mass - (lo + hi) / 2, m = 1 - Math.abs(off) / Math.max(0.01, (hi - lo) / 2);
    if (m < margin) { margin = m; weak = k; side = Math.sign(off); }
    if (m <= 0 && fall < 0) fall = k;
  }
  return { margin: Math.max(0, margin), weak, side, fall };
}
