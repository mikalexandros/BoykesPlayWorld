import { plantGarden } from './flora/garden';
import { Grove } from './flora/grove';
import { lampSpots } from './landmarks';
import type { Terrain } from './terrain';

/** Plant en tekent de hele begroeiing van de archipel; lantaarns langs het pad houden hun plek. */
export const buildScatter = (terrain: Terrain) => new Grove(plantGarden(terrain, lampSpots(terrain.world).map(({ x, z }) => [x, z, 0.9] as const)));
