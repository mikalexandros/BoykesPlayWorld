import { isDifficulty, type Difficulty } from '../game/difficulty';
import { ROSTER } from '../characters/roster';
import { MAPS } from '../world/maps';

export type Quality = 'laag' | 'midden' | 'hoog';
export interface Settings {
  music: number; effects: number; quality: Quality; speed: number;
  difficulty: Difficulty;
  /** Id van de gekozen kaart. */
  map: string;
  /** Hoe snel je rondkijkt met muis, controller of vinger; 1 is gewoon. */
  look: number;
  tileEffects: boolean;
  /** Willekeurige vakjes met een minigame. */
  minigames: boolean;
  /** Personage-id per spelersplek en wie door een mens wordt bestuurd. */
  characters: string[]; humans: boolean[];
  /** Naam voor online kamers; leeg = de naam van het personage. */
  nickname: string;
  /** Weinig beweging, ook als het apparaat daar niet om vraagt. */
  still: boolean;
}
/** Vraag aan het apparaat. De tests draaien zonder scherm; daar is het antwoord altijd nee. */
const device = (query: string): { readonly matches: boolean } => globalThis.matchMedia?.(query) ?? { matches: false };
const KEY = 'boykesPlayWorld.settings.v1';
const defaults: Settings = {
  music: 0.5, effects: 0.7, quality: device('(pointer: coarse)').matches ? 'midden' : 'hoog', speed: 1, difficulty: 'easy', map: MAPS[0].id, look: 1, tileEffects: true, minigames: true,
  characters: ROSTER.slice(0, 4).map((c) => c.id), humans: [true, false, false, false], nickname: '', still: false,
};

function load(): Settings {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    if (s.humans?.length !== 4) s.humans = defaults.humans;
    if (!isDifficulty(s.difficulty)) s.difficulty = defaults.difficulty;
    if (!MAPS.some((m) => m.id === s.map)) s.map = defaults.map;
    s.look = Math.min(2, Math.max(0.4, Number(s.look) || 1));
    // Bewaarde keuzes met personages die niet meer bestaan vervallen; de overige instellingen blijven.
    const valid = Array.isArray(s.characters) && s.characters.length === 4 && new Set(s.characters).size === 4 && s.characters.every((id: string) => ROSTER.some((c) => c.id === id));
    return valid ? s : { ...s, characters: defaults.characters };
  } catch { return { ...defaults }; }
}
export const settings = load();
/** Vraagt het apparaat zelf om weinig beweging? */
export const calmDevice = device('(prefers-reduced-motion: reduce)');
/** Weinig beweging: de camera springt dan in plaats van te vliegen. */
export const reducedMotion = () => calmDevice.matches || settings.still;
const listeners = new Set<() => void>();
export const onSettings = (fn: () => void) => listeners.add(fn);
export function changeSettings(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privémodus: alleen deze sessie */ }
  listeners.forEach((fn) => fn());
}
