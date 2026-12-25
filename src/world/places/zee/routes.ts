import type { Hat, Species } from '../../life';
import type { Knots } from '../../motion/route';
import { BLUE, RED, TEAL, WHITE, YELLOW } from '../../props';

export interface Trip {
  knots: Knots; hull: number; cloth: number; band: number;
  crew: readonly (readonly [who: Species, look: number, hat: Hat, z: number, x?: number])[];
  /** Waar hij stilligt, en hoe lang. */ calls: readonly (readonly [x: number, z: number, seconds: number])[];
  /** Het grote jacht met kajuit en passagiers, in plaats van een zeilbootje. */ big?: boolean; fishing?: boolean; cargo?: boolean;
}
/** Wie er vaart en waarom: vissen in het westen, de post naar de vuurtoren, een rondje om de eilandjes, met zijn allen door de lagune, voor de lol langs START, en de grote ronde om het zuiden. */
export const TRIPS: readonly Trip[] = [
  { knots: [[-65, -14], [-64, -24], [-66, -40], [-63, -56], [-57, -72], [-45, -84], [-36, -98], [-46, -112], [-66, -110], [-82, -92], [-90, -66], [-88, -38], [-81, -19]], hull: RED, cloth: WHITE, band: RED, crew: [['kokko', 1, 'pet', -1.1], ['krab', 0, 'geen', 0.7]], calls: [[-64, -26, 14], [-60, -66, 9]], fishing: true },
  { knots: [[-14, 71], [0, 66.5], [12, 67], [28, 68], [44, 72], [60, 74], [70, 82], [56, 90], [30, 89], [6, 85], [-10, 80]], hull: BLUE, cloth: YELLOW, band: WHITE, crew: [['pinguin', 1, 'kapitein', -1.1]], calls: [[8.6, 66.8, 12]], cargo: true },
  { knots: [[58, 34], [64, 32.5], [72, 27], [79, 28], [80, 38], [74, 42], [65, 40], [58.5, 38]], hull: TEAL, cloth: WHITE, band: TEAL, crew: [['zeehond', 1, 'strohoed', -1]], calls: [[62, 33, 8]] },
  { knots: [[-27, 18.5], [-34, 18], [-41, 15.8], [-52, 14.6], [-64, 13.6], [-74, 15], [-83, 12], [-84, 2], [-78, -8.5], [-68, -10], [-59, -5], [-54, 4], [-46, 10.6], [-36, 12], [-27, 12], [-23, 15]], hull: RED, cloth: WHITE, band: BLUE, crew: [['pinguin', 0, 'kapitein', 1.1, 0.55], ['schaap', 1, 'geen', 1.5, -0.6], ['mol', 0, 'geen', 2.6, 0.1]], calls: [[-35, 12, 9]], big: true },
  { knots: [[-43, 59], [-55, 56.4], [-66, 53.4], [-77, 48], [-82, 36], [-90, 36], [-90, 52], [-79, 63], [-62, 67], [-47, 66]], hull: WHITE, cloth: WHITE, band: RED, crew: [['kokko', 2, 'strohoed', -1]], calls: [[-51, 57, 11]] },
  { knots: [[8, 46.5], [20, 47.5], [33, 51], [46, 57], [60, 61], [74, 57], [84, 46], [88, 32], [96, 30], [98, 48], [88, 62], [70, 67], [52, 66], [36, 60], [20, 53]], hull: BLUE, cloth: WHITE, band: RED, crew: [['toekan', 0, 'geen', 1.4, 0.55], ['zaadje', 1, 'geen', 1.7, -0.55]], calls: [[33, 51, 6]], big: true },
];
