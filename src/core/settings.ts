import { isDifficulty, type Difficulty } from '../game/difficulty';
import { ROSTER } from '../characters/roster';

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
}
const KEY = 'boykesPlayWorld.settings.v1';
const defaults: Settings = {
  music: 0.5, effects: 0.7, quality: matchMedia('(pointer: coarse)').matches ? 'midden' : 'hoog', speed: 1, difficulty: 'easy', map: 'kokos', look: 1, tileEffects: true, minigames: true,
  characters: ROSTER.slice(0, 4).map((c) => c.id), humans: [true, false, false, false], nickname: '',
};

function load(): Settings {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    if (s.humans?.length !== 4) s.humans = defaults.humans;
    if (!isDifficulty(s.difficulty)) s.difficulty = defaults.difficulty;
    if (typeof s.map !== 'string') s.map = defaults.map;
    // Bewaarde keuzes met personages die niet meer bestaan vervallen; de overige instellingen blijven.
    const valid = Array.isArray(s.characters) && s.characters.length === 4 && new Set(s.characters).size === 4 && s.characters.every((id: string) => ROSTER.some((c) => c.id === id));
    return valid ? s : { ...s, characters: defaults.characters };
  } catch { return { ...defaults }; }
}
export const settings = load();
/** Systeemvoorkeur voor weinig beweging: de camera springt dan in plaats van te vliegen. */
const still = matchMedia('(prefers-reduced-motion: reduce)');
export const reducedMotion = () => still.matches;
const listeners = new Set<() => void>();
export const onSettings = (fn: () => void) => listeners.add(fn);
export function changeSettings(patch: Partial<Settings>) {
  Object.assign(settings, patch);
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* privémodus: alleen deze sessie */ }
  listeners.forEach((fn) => fn());
}
