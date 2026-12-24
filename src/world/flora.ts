import type { Family } from './sculpt';
import { blossom } from './flora/trees';

/**
 * De plantenkist van de archipel. Modellen staan met hun voet op y = 0 en hebben de attributen position, normal, color en sway, dus ze zijn
 * met `merge()` te combineren. Losse planten in een tafereel: neem een model en `FLORA`. Alles wat vast in het land groeit staat in `flora/garden.ts`.
 */
export { FLORA, FLORA_GLOW, FLORA_HILL, FLORA_SHADE, FLORA_SOLID } from './flora/leaf';
export { giant, mangrove, palm, parasol, pine, roundTree, toadstool } from './flora/trees';
export { agave, bananaPlant, bloom, bush, carpet, coral, fern, flowers, grassTuft, heliconia, hibiscus, mushroom, seagrass, shell, starfish, taro, vine } from './flora/plants';
export { boulders, cairn, crystal, rock } from './flora/stones';
export { FREE } from './flora/garden';

/** Bloesemboom in eigen kleuren; `shape` 1 waait breed uit. */
export const blossomTree = ({ bloom }: { bloom: Family; accent?: Family; heart?: Family }, seed: number, shape: 0 | 1 = 0) => blossom(bloom, seed, shape);
