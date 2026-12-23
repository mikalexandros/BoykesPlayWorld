import { Color, Group, InstancedMesh, Matrix4, Object3D, Quaternion, Vector3, type BufferGeometry, type Material } from 'three';
import { noise2 } from '../core/noise';
import { makeRandom } from '../core/rng';
import { onSettings, settings } from '../core/settings';
import type { Region } from '../game/board';
import * as F from './flora';
import { lampSpots } from './landmarks';
import { SPOTS } from './setpieces';
import { MAT } from './materials';
import { PAL } from './palette';
import type { Family } from './sculpt';
import { BOUNDS, type Terrain } from './terrain';

/** `size`: 3 = boom, 2 = manshoog, 1 = laag bij de grond. `foot`: straal waarbinnen de grond vlak moet zijn, `reach`: hoe ver de plant voor de camera naar het noorden afdekt. */
interface Kind { geo: BufferGeometry; mat?: Material; size: 1 | 2 | 3; scale: [number, number]; foot: number; shadow?: boolean; reach?: number; crown?: boolean }
type Mix = [kind: string, weight: number][];
/** Plantengemeenschap van een streek: een held, haar gezelschap, het tapijt eronder en de bloemrand langs het pad. */
interface Garden { hero: Mix; friends: Mix; ground: Mix; edge: Mix; density: number }

const GARDENS: Record<Region, Garden> = {
  strand: { density: 1, hero: [['palmA', 5], ['palmB', 5], ['treeRose', 1.6]], friends: [['hibRose', 3], ['pebble', 1.2], ['cairn', 1.4], ['fern', 2], ['tulipWarm', 2]], ground: [['carpetWarm', 4], ['tuft', 3]], edge: [['tuft', 4], ['carpetWarm', 4], ['pebble', 0.5], ['cairn', 0.7], ['tulipWarm', 2], ['shell', 1.2]] },
  jungle: { density: 1.15, hero: [['treeJade', 5], ['treeApricot', 4], ['palmB', 2]], friends: [['bigleaf', 5], ['fern', 5], ['hibOrchid', 3], ['bloomOrchid', 2], ['mushCoral', 1.5]], ground: [['carpetCool', 3], ['tuft', 3], ['carpetWarm', 1]], edge: [['carpetCool', 4], ['fern', 2], ['tuft', 3], ['mushCoral', 1.2], ['bloomOrchid', 1]] },
  kloof: { density: 1.1, hero: [['treeApricot', 5], ['treeLilac', 4]], friends: [['hibGold', 3], ['fern', 3], ['pebble', 1.3], ['cairn', 1.2], ['tulipCool', 3]], ground: [['carpetLilac', 4], ['tuft', 3]], edge: [['carpetLilac', 4], ['tulipCool', 2], ['tuft', 3], ['cairn', 0.8]] },
  grot: { density: 0.95, hero: [['willowLilac', 5], ['treeLilac', 2]], friends: [['bells', 5], ['drops', 2.5], ['mushNight', 3], ['bigNight', 3], ['pebble', 1]], ground: [['carpetLilac', 3], ['bells', 1.5], ['tuft', 2]], edge: [['bells', 3], ['carpetLilac', 4], ['mushNight', 2], ['drops', 1], ['tuft', 2]] },
  eilanden: { density: 1, hero: [['palmA', 3], ['treeMint', 5], ['palmB', 3]], friends: [['hibRose', 3], ['bloomCoral', 2.5], ['pebble', 1], ['cairn', 1], ['fern', 2]], ground: [['carpetWarm', 3], ['tuft', 3]], edge: [['carpetWarm', 4], ['tuft', 3], ['tulipWarm', 2], ['cairn', 0.7]] },
  top: { density: 1.3, hero: [['treeRose', 7], ['treeCream', 3], ['willowRose', 3]], friends: [['hibRose', 3], ['bloomCoral', 2.5], ['tulipWarm', 3], ['hibOrchid', 2], ['pebble', 1]], ground: [['carpetRose', 5], ['tuft', 2]], edge: [['carpetRose', 5], ['tulipWarm', 2.5], ['bloomCoral', 1], ['tuft', 3], ['hibOrchid', 0.6]] },
};

const CHERRY: Family = [0xb9559f, 0xff9fbd, 0xffe4e4], WISTERIA: Family = [0x6a5bd0, 0xb79bf7, 0xf0dcff], PETAL: Family = [PAL.rose[1], PAL.rose[2], 0xffffff], NIGHT: Family = [0x2a4aa8, 0x3fb4d8, 0xa8f5e6];

function makeKinds(): Record<string, Kind> {
  const palm = (geo: BufferGeometry, lo: number, hi: number): Kind => ({ geo, size: 3, scale: [lo, hi], foot: 0.7, shadow: true });
  // Kronen vangen zelf geen slagschaduw: hun schaduw is ingeschilderd en blijft zo wolkzacht
  const tree = (geo: BufferGeometry, lo = 0.82, hi = 1.2): Kind => ({ ...palm(geo, lo, hi), crown: true });
  const mid = (geo: BufferGeometry, lo: number, hi: number, foot = 0.6, mat?: Material): Kind => ({ geo, mat, size: 2, scale: [lo, hi], foot, shadow: true });
  const low = (geo: BufferGeometry, lo: number, hi: number, foot = 0.4, mat?: Material): Kind => ({ geo, mat, size: 1, scale: [lo, hi], foot });
  return {
    palmA: palm(F.palm(5.4, 1.3, 1), 0.9, 1.3), palmB: palm(F.palm(4.3, 2.1, 2, PAL.gold), 0.85, 1.25),
    treeRose: tree(F.blossomTree({ bloom: CHERRY, accent: PAL.rose, heart: PETAL }, 3)), treeCream: tree(F.blossomTree({ bloom: [0xd87a9a, 0xffd0c4, 0xfffaf0], accent: PAL.rose, heart: PAL.coral }, 12, 1), 0.75, 1),
    treeApricot: tree(F.blossomTree({ bloom: [0xd8607c, 0xffa878, 0xffe6b8], accent: PAL.rose, heart: PETAL }, 21, 1)), treeLilac: tree(F.blossomTree({ bloom: WISTERIA, accent: PAL.orchid, heart: PETAL }, 31), 0.75, 1.1),
    treeMint: tree(F.blossomTree({ bloom: [0x1f8f98, 0x74dcc4, 0xe2fce0], accent: PAL.coral, heart: PAL.coral }, 8, 1), 0.75, 1.05), treeJade: tree(F.blossomTree({ bloom: [0x147a72, 0x4cc488, 0xd0f08c], accent: PAL.moss, heart: PAL.orchid }, 17), 0.9, 1.3),
    willowLilac: tree(F.willow({ bloom: WISTERIA, accent: [0x4a6fc8, 0x8f9df5, 0xd8ccff] }, 5), 0.8, 1.1), willowRose: tree(F.willow({ bloom: PETAL, accent: CHERRY }, 9), 0.8, 1.1),
    bigleaf: { ...mid(F.bananaPlant(4), 0.8, 1.2), reach: 4.4 }, bigNight: { ...mid(F.bananaPlant(14, NIGHT, PAL.peri), 0.75, 1.1), reach: 4 }, fern: mid(F.fern(5), 0.75, 1.3),
    hibRose: mid(F.hibiscus(0xff8fb3, 0xcf3f74, 6), 0.8, 1.3), hibGold: mid(F.hibiscus(0xffc45e, 0xf07a4e, 7), 0.8, 1.3), hibOrchid: mid(F.hibiscus(0xd89bff, 0x9a4fc4, 8, [0x147a72, 0x4cc488, 0xd0f08c]), 0.8, 1.25),
    bloomCoral: { ...mid(F.bloom(PAL.coral, PAL.apricot, 4), 0.75, 1.35, 0.3), reach: 3.4 }, bloomOrchid: { ...mid(F.bloom(PAL.orchid, PAL.rose, 5), 0.75, 1.4, 0.3), reach: 3.4 },
    pebble: mid(F.rock(3), 0.35, 0.85, 1), cairn: mid(F.cairn(5), 0.7, 1.25, 0.5), mushCoral: low(F.mushroom(0xdc5f8a, 0xffb59c), 0.7, 1.25), mushNight: low(F.mushroom(0x5560c8, 0x8ff0e4), 0.7, 1.3, 0.4, F.FLORA_GLOW),
    bells: low(F.bells([0x4f6fe0, 0x86c8ff, 0xe6fbff], 2), 0.7, 1.15, 0.4, F.FLORA_GLOW), drops: mid(F.crystal(0x4a3fb8, 0x35bfe6, 1), 0.55, 1.05, 0.6, MAT.jewel),
    tulipWarm: low(F.tulips(PAL.coral, PAL.gold, 2), 0.8, 1.2), tulipCool: low(F.tulips(PAL.lilac, PAL.apricot, 6), 0.8, 1.2),
    carpetWarm: low(F.carpet(PAL.rose, PAL.gold, 3), 0.7, 1.25, 0.8), carpetCool: low(F.carpet(PAL.orchid, PAL.sky, 4), 0.7, 1.25, 0.8), carpetLilac: low(F.carpet(PAL.peri, PAL.apricot, 5), 0.7, 1.25, 0.8), carpetRose: low(F.carpet(PETAL, PAL.rose, 6), 0.7, 1.3, 0.8),
    tuft: low(F.grassTuft(2), 0.7, 1.25, 0.2), star: low(F.starfish(), 0.8, 1.4, 0.3), shell: low(F.shell(2), 0.65, 1.1, 0.4),
    coralA: mid(F.coral(PAL.coral, 4), 0.8, 1.5, 0.5), coralB: mid(F.coral(PAL.orchid, 9), 0.7, 1.3, 0.5),
  };
}

/** Groeit ook in los zand. */
const SAND = new Set(['palmA', 'palmB', 'pebble', 'cairn', 'star', 'shell', 'tuft', 'bloomCoral']);

/** Plekken waar al iets staat of waar het zicht vrij moet blijven: [x, z, straal]. */
const KEEP: readonly (readonly [number, number, number])[] = [
  [-30, 68, 9.5], ...Object.values(SPOTS), [-59.2, 30.9, 5], [-52, 38.5, 7], [-46.5, 47.2, 2.4], [-33.5, 31, 2.4], [-20, 33.6, 2.4], [5.5, 27.6, 2.2], [18.5, 30, 2.2], [35.2, 27, 2.2], [47, 31, 4], [-47, -41, 2.2], [6, -55, 12], [51, 15, 4], [-30, -20, 3], [-22, -48, 3.5],
];

/** Tuiniert de archipel: eerst bomen en bloemranden langs het pad, dan groepen met ademruimte ertussen, dan het strand. */
export function buildScatter(terrain: Terrain): Group {
  const kinds = makeKinds(), r = makeRandom(2024), o = new Object3D(), cells = new Map<string, { m: Matrix4; c: Color }[]>(), placed: { x: number; z: number; r: number }[] = [];
  const keep = [...KEEP, ...lampSpots(terrain.world).map(({ x, z }) => [x, z, 0.9] as const)], CELL = 60, up = new Vector3(0, 1, 0), nrm = new Vector3(), tilt = new Quaternion();
  const pick = (mix: Mix) => { let w = r() * mix.reduce((a, [, k]) => a + k, 0); for (const [k, v] of mix) if ((w -= v) <= 0) return k; return mix[0][0]; };
  const gardenAt = (x: number, z: number) => GARDENS[terrain.nearest(x, z)?.s.region ?? (z < -20 ? 'top' : x < -50 ? 'eilanden' : z > 40 ? 'strand' : 'jungle')];

  /** Zet één plant als de plek deugt: vlak, vrij van pad en buren, niet in de zichtlijn van de camera. */
  const plant = (name: string, x: number, z: number, o2: { gap?: number; sea?: boolean; clear?: number; shrink?: number } = {}): boolean => {
    const k = kinds[name], y = terrain.height(x, z), s = (k.scale[0] + r() ** 1.4 * (k.scale[1] - k.scale[0])) * (o2.shrink ?? 1), foot = k.foot * s, room = k.size === 1 ? 0.65 : (o2.shrink ?? 1) ** 2;
    if (y < (o2.sea ? -1 : SAND.has(name) ? 0.85 : 1.25)) return false;
    // Vulkaan, grottunnel en vaste decorstukken
    if (Math.hypot(x - 14, z + 92) < 32 || (x > 0 && x < 30 && z > -16 && z < 5) || keep.some(([u, v, d]) => Math.hypot(x - u, z - v) < d + (k.size - 1) * 0.6)) return false;
    const e = terrain.height(x + foot, z), w = terrain.height(x - foot, z), a = terrain.height(x, z + foot), b = terrain.height(x, z - foot), steep = Math.max(Math.abs(e - w), Math.abs(a - b)) / (2 * foot);
    if (o2.sea ? steep > 1.3 : steep > (o2.shrink ? 0.7 : k.size === 1 ? 0.5 : 0.45) || Math.abs(e + w - 2 * y) + Math.abs(a + b - 2 * y) > 0.4 * foot + 0.1) return false;
    if (!o2.sea && [[0, 1.1], [1.1, 0], [-1.1, 0], [0, -1.1]].some(([u, v]) => Math.abs(terrain.height(x + u * room, z + v * room) - y) > (k.size > 1 ? 0.8 : 0.6))) return false;
    const near = terrain.nearest(x, z), clear = o2.clear ?? [0, 2.65, 3.1, 3.9][k.size];
    if (near && near.d < clear + (k.size === 2 ? foot * 0.5 : 0)) return false;
    // Vrij zicht: niets hoogs direct ten zuiden van een pad.
    if (k.size > 1 && [0.25, 0.5, 0.75, 1].some((f) => { const n = terrain.nearest(x, z - f * (k.reach ?? (k.size === 3 ? 10 * s : 2.4))); return n && n.d < (k.size === 3 ? 2.9 : 1.9) && y > n.s.y - 4; })) return false;
    const gap = o2.gap ?? [0, 0.55, 1.1, 2.9][k.size];
    if (placed.some((q) => Math.hypot(q.x - x, q.z - z) < (gap + q.r) * 0.5)) return false;
    placed.push({ x, z, r: gap });
    nrm.set((w - e) / (2 * foot), 1, (b - a) / (2 * foot)).normalize();
    o.position.set(x, y - 0.03 - steep * foot * (k.size > 1 ? 0.6 : 0.1), z);
    o.quaternion.setFromAxisAngle(up, r() * 6.283);
    if (k.size === 1 || name === 'pebble') o.quaternion.premultiply(tilt.setFromUnitVectors(up, nrm)); else o.rotateX((r() - 0.5) * 0.1);
    o.scale.set(s, s * (0.93 + r() * 0.16), s); o.updateMatrix();
    // Elke plant een eigen zweem: iets warmer, koeler of lichter
    const warm = r() - 0.5, light = 0.94 + r() * 0.12, key = `${name}|${Math.floor((x + 100) / CELL)}|${Math.floor((z + 130) / CELL)}`;
    (cells.get(key) ?? cells.set(key, []).get(key)!).push({ m: o.matrix.clone(), c: new Color(light * (1 + warm * 0.12), light * (1 - Math.abs(warm) * 0.05), light * (1 - warm * 0.14)) });
    return true;
  };

  // 1. Bomen vlak langs het pad, ook (kleiner) op de smalle eilandjes.
  const heroes: { x: number; z: number }[] = [];
  for (const s of terrain.world.samples) {
    if (s.style !== 'ground' || r() > 0.5) continue;
    const small = s.region === 'eilanden', off = (small ? 2.9 + r() * 1.4 : 3.5 + r() * 1.6) * (r() > 0.5 ? 1 : -1), x = s.x - s.dz * off, z = s.z + s.dx * off;
    if (heroes.some((h) => Math.hypot(h.x - x, h.z - z) < (small ? 4.5 : 6.5))) continue;
    if (plant(pick(GARDENS[s.region].hero), x, z, { clear: small ? 2.8 : 3.3, gap: 1.6, shrink: small ? 0.66 : undefined })) heroes.push({ x, z });
  }
  // 2. Bloemranden: dichte stukken afgewisseld met rust, nooit in de maat.
  let skip = 0;
  for (const s of terrain.world.samples) {
    if (s.style !== 'ground') continue;
    for (const side of [-1, 1]) {
      const lush = noise2(s.x * 0.16 + side * 9, s.z * 0.16 + 3) + 0.12;
      if (r() > 0.42 + lush * 0.8 || (skip = (skip + 1) % 7) === 0) continue;
      const off = 2.7 + r() ** 1.7 * 1.9;
      plant(pick(GARDENS[s.region].edge), s.x - s.dz * off * side + (r() - 0.5) * 0.7, s.z + s.dx * off * side + (r() - 0.5) * 0.7, { gap: 0.75 });
    }
  }
  // 3. Groepen: held, gezelschap en tapijt.
  for (let i = 0; i < 9000; i++) {
    const x = BOUNDS.minX + r() * (BOUNDS.maxX - BOUNDS.minX), z = BOUNDS.minZ + r() * (BOUNDS.maxZ - BOUNDS.minZ), g = gardenAt(x, z), space = (3.4 + r() * 3) / g.density;
    if (terrain.height(x, z) < 0.85 || heroes.some((h) => Math.hypot(h.x - x, h.z - z) < space)) continue;
    // Eerst de bomen; waar die niet mogen staan (zichtlijn) draagt daarna een manshoge plant de groep
    if (!plant(pick(g.hero), x, z) && (i < 5000 || !plant(pick(g.friends), x, z))) continue;
    heroes.push({ x, z });
    const n = 2 + Math.floor(r() * 4), a0 = r() * 6.283;
    for (let k = 0; k < n; k++) { const a = a0 + k * (0.9 + r() * 0.8), d = 1.3 + r() * 1.5; plant(pick(g.friends), x + Math.cos(a) * d, z + Math.sin(a) * d); }
    for (let k = 0; k < 7 + r() * 5; k++) { const a = a0 + (r() - 0.4) * 4, d = 1.1 + r() * 2.8; plant(pick(g.ground), x + Math.cos(a) * d, z + Math.sin(a) * d, { gap: 0.8 }); }
  }
  // 4. Strand en branding: schelpen en sterren op het droge, koraal en keien in het ondiepe.
  for (let i = 0; i < 2600; i++) {
    const x = BOUNDS.minX + r() * (BOUNDS.maxX - BOUNDS.minX), z = BOUNDS.minZ + r() * (BOUNDS.maxZ - BOUNDS.minZ), y = terrain.height(x, z);
    if (y > 1.5 || y < -0.9 || noise2(x * 0.12 + 5, z * 0.12) < 0) continue;
    if (y > 0.35) plant(r() > 0.45 ? 'star' : 'shell', x, z, { sea: true, gap: 2.6 });
    else if (y < 0.05) plant(pick([['coralA', 3], ['coralB', 2], ['pebble', 2]]), x, z, { sea: true, gap: 2.2 });
  }

  // Eén InstancedMesh per soort per cel: weinig draw calls én frustum culling.
  const group = new Group(), thin: (() => void)[] = [];
  for (const [key, list] of cells) {
    const k = kinds[key.split('|')[0]];
    // Om en om: bij lage beeldkwaliteit valt de tweede helft weg, gelijkmatig over het land.
    if (k.size === 1) list.splice(0, list.length, ...list.filter((_, i) => i % 2 === 0), ...list.filter((_, i) => i % 2));
    const mesh = new InstancedMesh(k.geo, k.mat ?? F.FLORA, list.length);
    list.forEach(({ m, c }, i) => { mesh.setMatrixAt(i, m); mesh.setColorAt(i, c); });
    mesh.castShadow = !!k.shadow; mesh.receiveShadow = !k.crown;
    mesh.computeBoundingSphere();
    if (k.size === 1) thin.push(() => { mesh.count = settings.quality === 'laag' ? Math.ceil(list.length / 2) : list.length; });
    group.add(mesh);
  }
  const fit = () => thin.forEach((f) => f());
  fit(); onSettings(fit);
  return group;
}
