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
}

/** Vakjes die de raket vliegt en die de krab je terugjaagt. */
export const ROCKET = 5, PINCH = 5;
/** Gems die de meeuw hoogstens pikt, en die je in de plakkaramel kwijtraakt aan wie hem neerlegde. */
export const LOOT = 8, STICKY = 5;
/** Zoveel voorwerpen passen er in je tas. */
export const BAG = 3;
export const START_GEMS = 5;
/** Gems per plek in een minigame, van winnaar naar laatste. */
export const PRIZE_GEMS = { duel: [8, 3], party: [10, 6, 3, 1] } as const;
/** Wie niets kan betalen, krijgt van de winkelier een handje mee. */
export const GIFT = 3;

export const ITEMS: readonly ItemInfo[] = [
  { id: 'slinger', name: 'Toverslinger', text: 'Kies zelf hoe ver je gaat: 1 tot en met 5.', price: 8, kind: 'kracht', ask: 'getal' },
  { id: 'raket', name: 'Kokosraket', text: `Vlieg ${ROCKET} vakjes vooruit. Daarna draai je gewoon.`, price: 18, kind: 'kracht', ask: 'niets' },
  { id: 'bel', name: 'Zeepbel', text: 'Houdt de eerste streek tegen die iemand met je uithaalt.', price: 10, kind: 'kracht', ask: 'niets' },
  { id: 'duel', name: 'Duelhandschoen', text: 'Daag iemand uit. Win je, dan open je een schatschelp. Daarna draai je gewoon.', price: 12, kind: 'kracht', ask: 'speler' },
  { id: 'karamel', name: 'Plakkaramel', text: `Leg hem op je vakje. Wie erin loopt, blijft plakken en geeft jou ${STICKY} gems.`, price: 5, kind: 'streek', ask: 'niets' },
  { id: 'krab', name: 'Knijpkrab', text: `Jaagt een ander ${PINCH} vakjes terug.`, price: 7, kind: 'streek', ask: 'speler' },
  { id: 'wolk', name: 'Donderwolk', text: 'Een ander slaat de volgende beurt over.', price: 9, kind: 'streek', ask: 'speler' },
  { id: 'meeuw', name: 'Brutale meeuw', text: `Pikt een voorwerp van een ander. Valt er niets te pikken? Dan ${LOOT} gems.`, price: 9, kind: 'streek', ask: 'speler' },
  { id: 'wissel', name: 'Wisselwind', text: 'Ruil van plek met wie er vlak voor je ligt.', price: 25, kind: 'streek', ask: 'speler' },
];
export const itemInfo = (id: ItemId) => ITEMS.find((i) => i.id === id)!;
/** Alleen te koop waar het de specialiteit is. */
export const RARE: readonly ItemId[] = ['wissel'];
