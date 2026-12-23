import buzz from '../assets/characters/buzz.glb?url';
import dollie from '../assets/characters/dollie.glb?url';
import ember from '../assets/characters/ember.glb?url';
import sprout from '../assets/characters/sprout.glb?url';

/** Losse onderdelen zonder eigen botten, die de shader laat meebewegen. Zie `flexGLSL` in model.ts. */
export type Flex = 'wings' | 'tail' | 'gills' | 'bubbles' | 'top';

/** Een nieuw personage toevoegen = een model met Mixamo-skelet plus één object in ROSTER. */
export interface CharacterDef {
  id: string; name: string; title: string; bio: string;
  /** Hoofdkleur voor UI en vakjesaccenten. */
  color: string;
  /** GLB van circa 1,9 hoog, kijkend naar +z, met de clips `Walking` en `Running`. */
  model: string;
  flex: Flex[];
}

export const ROSTER: CharacterDef[] = [
  { id: 'ember', name: 'Ember', title: 'Brandweerdraak', color: '#e2402f', model: ember, flex: ['wings', 'tail'],
    bio: 'Blust elk brandje, ook de brandjes die Ember zelf per ongeluk heeft aangestoken.' },
  { id: 'dollie', name: 'Dollie', title: 'Diepzeeduiker', color: '#2f8fe0', model: dollie, flex: ['tail', 'gills', 'bubbles'],
    bio: 'Houdt de duikhelm altijd op. Je weet maar nooit wanneer het water een keer naar jou toe komt.' },
  { id: 'buzz', name: 'Buzz', title: 'Uitvinder met vleugels', color: '#f5a81c', model: buzz, flex: ['wings', 'top'],
    bio: 'Repareert alles met honing en een moersleutel. Het plakt een beetje, maar het houdt wel.' },
  { id: 'sprout', name: 'Sprout', title: 'Padvinder', color: '#5aa637', model: sprout, flex: ['top'],
    bio: 'Heeft voor elke situatie iets in de rugzak. Vooral boterhammen.' },
];
export const characterById = (id: string) => ROSTER.find((c) => c.id === id) ?? ROSTER[0];
