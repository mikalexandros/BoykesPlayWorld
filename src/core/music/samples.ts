import { DRUMS } from './drums';
import { hall } from './hall';
import { TONAL } from './instruments';
import { NATURE } from './nature';
import { NOISES } from './noises';
import { clamp, RATE, type Recipe, type Work } from './synth';
import { VOICES } from './voices';

/**
 * Alle klanken bij elkaar. Elke klank wordt één keer uitgerekend en daarna alleen nog afgespeeld: dat klinkt rijker dan losse oscillatoren
 * en kost tijdens het spelen bijna niets.
 */
export type Tonal = keyof typeof TONAL;
export type Drum = keyof typeof DRUMS;
export type Voice = Tonal | Drum | keyof typeof NOISES | keyof typeof VOICES | keyof typeof NATURE;
const RECIPES: Record<Voice, Recipe> = { ...TONAL, ...DRUMS, ...NOISES, ...VOICES, ...NATURE };

/** Zelfde luidheid voor elke opname: de sterkste 50 ms telt. */
function level(channels: Float32Array[], target: number) {
  const win = RATE / 20; let max = 0;
  for (const o of channels) for (let i = 0; i < o.length; i += win / 2) { let s = 0; for (let k = i, n = Math.min(o.length, i + win); k < n; k++) s += o[k] * o[k]; max = Math.max(max, s / win); }
  const g = target / Math.sqrt(max || 1);
  for (const o of channels) { for (let i = 0; i < o.length; i++) o[i] *= g; }
}

const STEP = 3;
/** Midi-nummer van de opname waaruit `midi` wordt gespeeld; zonder bereik is er maar één. */
export function rootOf(voice: Voice, midi: number) {
  const { low, high = 127 } = RECIPES[voice];
  return low === undefined ? 60 : clamp(low + STEP * Math.round((midi - low) / STEP), low, high);
}
/** Speelt deze klank een toon, of is het slagwerk of geluid? */
export const tuned = (voice: Voice): voice is Tonal => voice in TONAL;
export const loops = (voice: Voice) => !!RECIPES[voice].loop;

/** Rekent één opname uit: een of twee kanalen op `RATE`. */
function* record(voice: Voice, root: number): Work {
  const recipe = RECIPES[voice], data = yield* recipe.make(440 * 2 ** ((root - 69) / 12));
  level(data, 0.2 * (recipe.level ?? 1));
  // Een opname die nog niet helemaal is uitgestorven, loopt aan het eind zacht af.
  if (!recipe.loop) for (const o of data) for (let i = 0, n = Math.round(Math.min(0.2 * RATE, o.length * 0.2)); i < n; i++) o[o.length - 1 - i] *= Math.sin(i / n * Math.PI / 2) ** 2;
  return data;
}
/** Eén klank op één toonhoogte, of de galm van de zaal op een bemonsteringssnelheid. */
export type Job = [what: Voice | 'zaal', root: number];
export const compute = ([what, root]: Job): Work => what === 'zaal' ? hall(root) : record(what, root);
