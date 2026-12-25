import preview from '../../assets/maps/kokos.webp';
import type { MapDef } from '../islandMap';

/** Een halve maan van strand om een lagune, met de vuurtoren op een eilandje in het midden. */
export const KOKOS: MapDef = {
  id: 'kokos', name: 'Kokosbaai', tagline: 'Rond de lagune naar de vuurtoren.', preview, colors: ['#43b6b8', '#f2dcae'],
  main: [
    [-30, 1.3, 33], [-43, 1.3, 34], [-53, 1.3, 25], [-55, 1.4, 11], [-50, 1.6, -3], [-39, 2.2, -14], [-25, 2.8, -22], [-9, 3, -25], [6, 3, -22], [20, 3, -26], [33, 2.6, -22],
    [45, 2.1, -12], [52, 1.6, 1], [54, 1.3, 15], [47, 1.3, 28], [34, 1.3, 35], [19, 1.3, 35], [7, 1.3, 29], [1, 1.7, 19],
  ],
  tileCount: 59,
  spans: [{ from: 48.4, to: 55.4, style: 'pier' }],
  branches: [
    { id: 'steiger', name: 'Lagunesteiger', hint: 'Kort, maar spekglad', main: { name: 'Strandpad', hint: 'Rustig om de lagune' }, from: 2, to: 17, surface: 'pier',
      via: [[-38, 1.3, 23], [-36, 1.3, 11], [-32, 1.3, -1], [-26, 1.6, -11]], count: 10, effects: { 3: -3, 7: -3 }, gems: [5] },
    { id: 'duinpad', name: 'Duinpad', hint: 'Langer, met wind mee en gems', main: { name: 'Baaipad', hint: 'Korter, zonder verrassingen' }, from: 25, to: 33, surface: 'ground',
      via: [[12, 4.6, -35], [24, 5.6, -40], [37, 5, -37], [46, 3.6, -26]], count: 11, effects: { 2: 3, 7: 3 }, gems: [1, 5, 9] },
    { id: 'rif', name: 'Zandbank', hint: 'Kort, pas op voor de golven', main: { name: 'Oostkust', hint: 'Veilig over het strand' }, from: 39, to: 55, surface: 'pier',
      via: [[42, 1.3, 9], [31, 1.3, 16], [19, 1.3, 23]], count: 10, effects: { 3: -4, 7: -3 }, gems: [5] },
  ],
  shops: [
    { id: 'toko', name: 'De Strandtent', hello: 'Zin in een slinger? Dan kies je zelf hoe ver je gaat.', special: 'slinger', tiles: [20, 21] },
    { id: 'boot', name: 'Boot en Buit', hello: 'Wat de meeuw pikt, mag jij houden.', special: 'meeuw', tiles: [29, 30] },
    { id: 'molen', name: 'Wind en Weer', hello: 'De wind draait vandaag alle kanten op.', special: 'wissel', tiles: [46, 47] },
  ],
  gems: [4, 7, 10, 13, 18, 23, 27, 35, 37, 42, 49, 52, 57],
  land: {
    floor: -5, radius: 6.5, edge: 9, roll: 1.1,
    hills: [{ x: -68, z: -12, r: 18, h: 5 }, { x: -42, z: -38, r: 24, h: 7 }, { x: -6, z: -48, r: 26, h: 7.5 }, { x: 32, z: -56, r: 24, h: 9 }, { x: 66, z: -24, r: 20, h: 6 }, { x: 8, z: 11, r: 13, h: 2.4 }, { x: -72, z: 40, r: 12, h: 2.6 }, { x: 74, z: 34, r: 12, h: 2.8 }],
  },
  theme: {
    ground: 0x9cc873, patch: 0x8dbd68, shore: 0xf3ddb0, shoreTop: 2.1, rock: [0xe9cfa2, 0xd6b283], path: 0xecd09c,
    water: { near: 0x9fe0d3, mid: 0x4dbdbd, deep: 0x2f9dae, foam: 0xffffff },
    sky: { top: 0x7cc7dd, low: 0xe3f3ee },
    sun: 0xfff0d0, power: 2.45, from: [-0.45, 0.82, 0.42], above: 0xd5ecf2, below: 0xc9b58f, fill: 1.65, shade: 0xe9f0f6,
    wood: 0xc99a68, green: [0x4f9a5a, 0x8cc26a],
  },
  groves: [
    { kind: 'palm', x: -66, z: -4, r: 6, n: 6 }, { kind: 'palm', x: -44, z: -27, r: 7, n: 8 }, { kind: 'palm', x: -8, z: -39, r: 8, n: 8 }, { kind: 'palm', x: 25, z: -56, r: 9, n: 9 }, { kind: 'palm', x: 63, z: -18, r: 7, n: 8 }, { kind: 'palm', x: 14, z: 8, r: 3, n: 3 }, { kind: 'palm', x: -72, z: 39, r: 4, n: 3 }, { kind: 'palm', x: 74, z: 33, r: 5, n: 4 },
    { kind: 'bush', x: -34, z: -31, r: 7, n: 7 }, { kind: 'bush', x: 12, z: -50, r: 8, n: 7 }, { kind: 'bush', x: 52, z: -26, r: 7, n: 6 }, { kind: 'bush', x: -62, z: 14, r: 6, n: 5 },
    { kind: 'rock', x: -14, z: 6, r: 4, n: 3 }, { kind: 'rock', x: 2, z: 7, r: 4, n: 4, size: 1.3 }, { kind: 'rock', x: 62, z: 4, r: 4, n: 3 }, { kind: 'rock', x: -64, z: 28, r: 4, n: 3 },
  ],
  landmarks: [{ kind: 'lighthouse', x: 9.5, z: 9.5, y: 2.3, flat: 3 }, { kind: 'sailboat', x: -16, z: 24, y: 0, yaw: 0.6 }],
};
