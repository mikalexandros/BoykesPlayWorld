export type Quality = 'laag' | 'midden' | 'hoog';
export interface Settings {
  music: number; effects: number; quality: Quality; speed: number;
  tileEffects: boolean;
  /** Personage-id per spelersplek en wie door een mens wordt bestuurd. */
  characters: string[]; humans: boolean[];
}
const KEY = 'boykesPlayWorld.settings.v1';
const defaults: Settings = {
  music: 0.5, effects: 0.7, quality: matchMedia('(pointer: coarse)').matches ? 'midden' : 'hoog', speed: 1, tileEffects: true,
  characters: ['kokko', 'tuka', 'krabbel', 'lavi'], humans: [true, false, false, false],
};

function load(): Settings {
  try {
    const s = { ...defaults, ...JSON.parse(localStorage.getItem(KEY) ?? '{}') };
    return s.characters?.length === 4 && s.humans?.length === 4 ? s : { ...defaults };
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
