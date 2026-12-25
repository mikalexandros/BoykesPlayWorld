import { buildWorldMap, type MapDef, type WorldMap } from '../islandMap';
import { BOYKES } from './boykes';

/** Alle kaarten waaruit je kunt kiezen, op de volgorde van de kaartkeuze. Een nieuwe kaart is één bestand met een `MapDef`, en een regel hier. */
export const MAPS: readonly MapDef[] = [BOYKES];
export const mapById = (id: string): MapDef => MAPS.find((m) => m.id === id) ?? MAPS[0];

const built = new Map<string, WorldMap>();
/** Pad, vakjes en bord van een kaart, zonder 3D. Wordt één keer uitgerekend. */
export function worldMap(id: string): WorldMap {
  const def = mapById(id); let map = built.get(def.id);
  if (!map) built.set(def.id, map = buildWorldMap(def));
  return map;
}
export const boardOf = (id: string) => worldMap(id).board;
/** Waar het menu zich afspeelt, en de kaart als er niets gekozen is. */
export const DEFAULT_MAP = MAPS[0].id;
