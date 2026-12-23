/** Woorden en volgorde bij wat er op het bord gebeurt. Los van het beeld, zodat het te testen is. */

/** Met een vaste spatie, zodat een smalle melding niet tussen het getal en het woord afbreekt. */
export const steps = (n: number) => `${n}\u00a0${n === 1 ? 'stap' : 'stappen'}`;

export interface Award { name: string; /** Plaats in de minigame. */ place: number; /** Verdiende stappen; `moved` kan minder zijn, want bij de start en de finish houdt het pad op. */ amount: number; moved: number; finish: boolean }
/** Wie loopt er, waarom en hoe ver: "Ember is 1e: 3 stappen vooruit". */
export function awardLine({ name, place, amount, moved, finish }: Award): string {
  if (finish) return `${name} is ${place}e en haalt de finish!`;
  return moved ? `${name} is ${place}e: ${steps(moved)} ${amount > 0 ? 'vooruit' : 'terug'}` : `${name} is ${place}e, maar staat al op de start`;
}

/** Eindstand. De winnaar staat altijd vooraan, ook als er na een minigame meer spelers op de finish staan. */
export const standings = (left: readonly number[], winner: number) => left.map((_, i) => i).sort((a, b) => Number(b === winner) - Number(a === winner) || left[a] - left[b]);
