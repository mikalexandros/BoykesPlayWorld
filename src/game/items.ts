/** Wat er in de winkeltjes te koop is. Een kracht helpt jezelf, met een streek plaag je een ander. */
export type ItemId = 'slinger' | 'raket' | 'bel' | 'duel' | 'karamel' | 'krab' | 'wolk' | 'meeuw' | 'wissel';
export interface ItemInfo {
  id: ItemId; name: string;
  /** Uitleg in één of twee korte zinnen. */
  text: string;
  price: number;
  kind: 'kracht' | 'streek';
  /** Wat je kiest als je het gebruikt. */
  ask: 'niets' | 'getal' | 'speler';
  /** Waarom het nu even niet kan, voor als het in je tas grijs is. */
  off?: string;
}

/** Vakjes die de krab je terugjaagt. De raket vliegt zo ver als het hoogste getal op het rad. */
export const PINCH = 5;
/** Gems die de meeuw hoogstens pikt, en die je in de plakkaramel kwijtraakt aan wie hem neerlegde. */
export const LOOT = 8, STICKY = 5;
/** Zoveel voorwerpen passen er in je tas. */
export const BAG = 3;
export const START_GEMS = 8;
/** Gems per plaats in een minigame, van winnaar naar laatste. Op een minigamevakje (`steps`) zijn het er minder: daar zijn ook stappen te winnen. */
export const PRIZE_GEMS = { steps: [6, 4, 2, 1], duel: [8, 3] } as const;
export const prizeGems = (prize: keyof typeof PRIZE_GEMS, place: number): number => PRIZE_GEMS[prize][Math.min(place, PRIZE_GEMS[prize].length) - 1];
/** Wie niets kan betalen, krijgt van de winkelier een handje mee. */
export const GIFT = 3;

export const ITEMS: readonly ItemInfo[] = [
  { id: 'slinger', name: 'Toverslinger', text: 'Kies zelf een getal van het rad.', price: 8, kind: 'kracht', ask: 'getal' },
  { id: 'raket', name: 'Turboraket', text: 'Vlieg het hoogste getal van het rad vooruit, over alles heen.', price: 18, kind: 'kracht', ask: 'niets' },
  { id: 'bel', name: 'Zeepbel', text: 'Houdt één keer een krab, wolk, meeuw, wissel of karamel tegen.', price: 10, kind: 'kracht', ask: 'niets', off: 'Je zit al in een zeepbel.' },
  { id: 'duel', name: 'Duelhandschoen', text: 'Daag iemand uit. Win je, dan open je een schatschelp.', price: 12, kind: 'kracht', ask: 'speler' },
  { id: 'karamel', name: 'Plakkaramel', text: `Leg hem op je vakje. Wie erin loopt, blijft plakken en geeft jou ${STICKY} gems.`, price: 5, kind: 'streek', ask: 'niets', off: 'Op dit vakje kan geen karamel. Probeer het straks ergens anders.' },
  { id: 'krab', name: 'Knijpkrab', text: `Jaagt een ander ${PINCH} vakjes terug.`, price: 7, kind: 'streek', ask: 'speler', off: 'De anderen staan nog op de start.' },
  { id: 'wolk', name: 'Donderwolk', text: 'Een ander slaat de volgende beurt over.', price: 9, kind: 'streek', ask: 'speler', off: 'De anderen zijn al nat genoeg.' },
  { id: 'meeuw', name: 'Brutale meeuw', text: `Pikt iets uit de tas van een ander. Is die leeg, dan hoogstens ${LOOT} gems.`, price: 9, kind: 'streek', ask: 'speler', off: 'Bij de anderen valt niets te pikken.' },
  { id: 'wissel', name: 'Wisselwind', text: 'Ruil van plek met de speler net voor je, ook als die ver weg is.', price: 18, kind: 'streek', ask: 'speler', off: 'Er ligt niemand voor je.' },
];
/** "1 gem", "3 gems". */
export const gemCount = (n: number) => `${n} ${n === 1 ? 'gem' : 'gems'}`;
export const itemInfo = (id: ItemId) => ITEMS.find((i) => i.id === id)!;
/** Alleen te koop waar het de specialiteit is. */
export const RARE: readonly ItemId[] = ['wissel'];
