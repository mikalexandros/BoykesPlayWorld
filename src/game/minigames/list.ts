/** Naam en uitleg van elke minigame. Alle spellen spelen met één knop, zodat vier spelers één apparaat kunnen delen. */
export type MiniId = 'golf' | 'palm' | 'parel' | 'vang';
export interface MiniInfo {
  id: MiniId; name: string;
  /** Uitleg in één of twee korte zinnen. */
  goal: string;
  /** Wat de knop doet. */
  verb: string;
}
export const MINIGAMES: readonly MiniInfo[] = [
  { id: 'golf', name: 'Golfspringen', goal: 'Spring over elke golf. Wie als laatste overblijft, wint.', verb: 'Spring' },
  { id: 'palm', name: 'Palmklimmen', goal: 'Tik zo snel je kunt om te klimmen. Trilt je palm? Even niet tikken!', verb: 'Klim' },
  { id: 'parel', name: 'Parelmikken', goal: 'Stop de parel in het gouden midden. Vijf rondes, meeste punten wint.', verb: 'Stop' },
  { id: 'vang', name: 'Kokosvangen', goal: 'Tik om om te draaien. Vang kokosnoten, ontwijk de egels.', verb: 'Draai' },
];
export const miniInfo = (id: MiniId) => MINIGAMES.find((g) => g.id === id)!;
