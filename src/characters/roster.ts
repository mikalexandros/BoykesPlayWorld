import buzz from '../assets/characters/buzz.glb?url';
import dollie from '../assets/characters/dollie.glb?url';
import ember from '../assets/characters/ember.glb?url';
import sprout from '../assets/characters/sprout.glb?url';
import type { TemperName } from './tempers';

/** Losse onderdelen zonder eigen botten, die de shader laat meebewegen. Zie `FLEX` in model.ts. */
export type Flex = 'bubbles' | 'top';
/** Eigen botten buiten het Mixamo-skelet, van het lijf af gezien. Vleugels: wortel, elleboog en dan de vingers van buiten naar binnen. */
export interface ExtraBones { wingL?: string[]; wingR?: string[]; tail?: string[]; gillL?: string[]; gillR?: string[] }

/** Maten van het gezicht in modelruimte, recht van voren gezien. */
export interface Face {
  /** Ogen als ellips: midden en stralen. `eyeL` is het oog aan de linkerkant van het personage zelf (+x). */
  eyeL: [x: number, y: number, rx: number, ry: number]; eyeR: [x: number, y: number, rx: number, ry: number];
  /** Tot waar het oog bij een blik als één geheel meeschuift, en waar het verschuiven ophoudt (1 = rand van het oog). */
  iris: [whole: number, still: number];
  lid: string; ink: string;
  /** Mond: midden, halve breedte, hoever de huid eromheen meeschuift, en hoe diep de mondhoeken kunnen zakken of stijgen. */
  mouth: [x: number, y: number, half: number, reach: number, bend: number];
  /** Alleen bij een gesloten mond: waar en hoe groot de lachmond opengaat. */
  maw?: [x: number, y: number, half: number, depth: number];
}

/** Een nieuw personage toevoegen = een model met Mixamo-skelet plus één object in ROSTER. */
export interface CharacterDef {
  id: string; name: string; title: string; bio: string;
  /** Hoofdkleur voor UI en vakjesaccenten. */
  color: string;
  /** GLB van circa 1,9 hoog, kijkend naar +z. */
  model: string;
  flex: Flex[]; bones?: ExtraBones;
  /** Manier van bewegen: ruststanden, geintjes, loop en overwinningsdans. */
  temper: TemperName;
  face: Face;
}

export const ROSTER: CharacterDef[] = [
  { id: 'ember', name: 'Ember', title: 'Brandweerdraak', color: '#e2402f', model: ember, flex: [], temper: 'trots',
    bones: { wingL: ['Bone_018', 'Bone_017', 'Bone_039', 'Bone_042', 'Bone_045'], wingR: ['Bone_016', 'Bone_015', 'Bone_030', 'Bone_033', 'Bone_036'], tail: ['Bone_013', 'Bone_012', 'Bone_011'] },
    face: { eyeL: [0.207, 1.3075, 0.0785, 0.083], eyeR: [-0.2043, 1.307, 0.0795, 0.0825], iris: [0.3, 1.05], lid: '#c8392c', ink: '#43100f', mouth: [0, 1.1, 0.278, 0.13, 0.055], maw: [0, 1.083, 0.1, 0.09] },
    bio: 'Blust elk brandje, ook de brandjes die Ember zelf per ongeluk heeft aangestoken.' },
  { id: 'dollie', name: 'Dollie', title: 'Diepzeeduiker', color: '#2f8fe0', model: dollie, flex: ['bubbles'], temper: 'dromerig',
    bones: { tail: ['Bone_014', 'Bone_013', 'Bone_012'], gillL: ['Bone_029', 'Bone_031', 'Bone_033'], gillR: ['Bone_030', 'Bone_032', 'Bone_034'] },
    face: { eyeL: [0.1767, 1.2736, 0.0555, 0.0643], eyeR: [-0.2187, 1.2752, 0.0515, 0.064], iris: [0.85, 1.7], lid: '#bfe9fb', ink: '#142f4d', mouth: [-0.026, 1.112, 0.13, 0.085, 0.045] },
    bio: 'Houdt de duikhelm altijd op. Je weet maar nooit wanneer het water een keer naar jou toe komt.' },
  { id: 'buzz', name: 'Buzz', title: 'Uitvinder met vleugels', color: '#f5a81c', model: buzz, flex: ['top'], temper: 'druk',
    bones: { wingL: ['Bone_012'], wingR: ['Bone_013'] },
    face: { eyeL: [0.1711, 1.2403, 0.0545, 0.0643], eyeR: [-0.167, 1.241, 0.057, 0.0636], iris: [0.85, 1.7], lid: '#f6cf42', ink: '#3b1a0a', mouth: [0.0043, 1.112, 0.089, 0.078, 0.042] },
    bio: 'Repareert alles met honing en een moersleutel. Het plakt een beetje, maar het houdt wel.' },
  { id: 'sprout', name: 'Sprout', title: 'Padvinder', color: '#5aa637', model: sprout, flex: ['top'], temper: 'relaxed',
    face: { eyeL: [0.2703, 1.379, 0.0945, 0.1], eyeR: [-0.2661, 1.3793, 0.0965, 0.0998], iris: [0.3, 1.05], lid: '#7cb043', ink: '#1f3312', mouth: [0.006, 1.185, 0.3, 0.14, 0.08], maw: [0.006, 1.2, 0.15, 0.135] },
    bio: 'Heeft voor elke situatie iets in de rugzak. Vooral boterhammen.' },
];
export const characterById = (id: string) => ROSTER.find((c) => c.id === id) ?? ROSTER[0];
