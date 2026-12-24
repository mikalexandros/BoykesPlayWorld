import { Color, ConeGeometry, Float32BufferAttribute, type BufferGeometry, type Vector3 } from 'three';
import { merge } from '../../geo';
import { BEAM, deck, IRON, lampions, PLANK, pole, rope, shade, WHITE, WOOD, YELLOW, RED } from '../../props';
import { TAU, V } from '../../sculpt';
import { disc, Joiner, rounded, spot, type Fit } from '../../stationKit';
import { CHALK, CHALK_LOW, COBALT, CORAL, cottage, MINT, palmlet, SHORE } from '../eilanden/huis';
import { Shaper, type Skin } from '../eilanden/shaper';
import { shell } from './lijf';

/** Het dorp staat er op ruim de helft van de gewone maat, met bewoners die even klein zijn. Daardoor is zij pas echt reusachtig. */
export const MINI = 0.56;
const TURF = 0.23;

/** Hoogte van het gras op haar rug. */
export function back(x: number, z: number): number {
  const long = z > 0 ? 3.78 : 4.1, a = Math.atan2(x / 3.3, z / long), r = Math.hypot(x / (3.3 * (1 + 0.05 * Math.cos(a))), z / long);
  return 0.42 + TURF + 2 * Math.max(0, 1 - r ** 2.4) ** 0.56;
}
/** Laag aarde over het schild met een golvende rand. `s` telt vooral bij die rand, waar de laag rond afloopt. */
const layer = (thick: number, reach: number): Skin => (s, a) => {
  const k = 1 - (1 - s) ** 2.4, e = (reach + 0.034 * Math.sin(3 * a + 0.8) + 0.026 * Math.sin(5 * a + 2.1)) * k, p = shell(e, a), n = shell(e + 0.01, a).sub(shell(Math.max(0, e - 0.01), a)).cross(shell(Math.max(0.05, e), a + 0.03).sub(shell(Math.max(0.05, e), a - 0.03))).normalize();
  return p.addScaledVector(s < 0.02 ? V(0, 1, 0) : n.y < 0 ? n.negate() : n, k < 0.84 ? thick : thick * Math.sqrt(Math.max(0, 1 - ((k - 0.84) / 0.16) ** 2)) - 0.03);
};
const turf = layer(TURF, 0.49);

/** Vuurtoren in drie banen; de kamer bovenin staat in `lit` en brandt 's avonds. */
function tower(j: Joiner, lit: Joiner, f: Fit) {
  j.at(f, () => {
    j.turned([[0.9, 0], [0.9, 0.2], [0.8, 0.28], [0, 0.28]], CHALK, {}, 16);
    j.turned([[0.74, 0.2], [0.68, 1.1]], WHITE, {}, 18); j.turned([[0.69, 1.08], [0.64, 1.68]], COBALT, {}, 18); j.turned([[0.63, 1.66], [0.55, 2.5]], WHITE, {}, 18);
    j.turned([[0.54, 2.44], [0.84, 2.52], [0.86, 2.66], [0.8, 2.7], [0, 2.7]], [CHALK, WHITE, WHITE, WHITE, CHALK], {}, 18);
    j.tube((t) => V(Math.cos(t * TAU) * 0.76, 3.02, Math.sin(t * TAU) * 0.76), () => 0.05, () => IVORY, 22, 6); for (let i = 0; i < 7; i++) j.block(0.08, 0.36, 0.08, WHITE, { x: Math.cos(i / 7 * TAU) * 0.76, y: 2.84, z: Math.sin(i / 7 * TAU) * 0.76 }, 0.02);
    j.turned([[0.62, 3.36], [0.64, 3.46], [0.46, 3.74], [0.16, 4.02], [0, 4.06]], [shade(CORAL, 0.85), CORAL, CORAL, CORAL, CORAL], {}, 16); j.turned([[0.05, 0], [0.14, 0.08], [0.1, 0.2], [0, 0.24]], YELLOW, { y: 4.03 }, 10);
    j.block(0.62, 1.02, 0.14, shade(COBALT, 0.8), { y: 0.72, z: 0.7, rx: -0.06 }, 0.05); j.slab(rounded(0.44, 0.84, 0.14), 0.2, CORAL, { y: 0.7, z: 0.71, rx: -0.06 }, 0.03);
  });
  lit.at(f, () => { lit.turned([[0.4, 2.7], [0.44, 2.84], [0.44, 3.24], [0.4, 3.38]], 0xffe07a, {}, 14); for (const a of [0.9, -1.9, 2.6]) lit.slab(disc(0.15, 14), 0.1, 0xffe9a8, { x: Math.sin(a) * 0.6, y: 2.08, z: Math.cos(a) * 0.6, ry: a }, 0.02); });
}
const IVORY = new Color(WHITE);

/** Bundel van de vuurtoren: een dikke kegel licht naar voren en een korte naar achteren, bij de lamp fel en aan het eind op. */
export function beam(): BufferGeometry {
  const cone = (long: number, turn: number) => {
    const g = new ConeGeometry(long * 0.15, long, 24, 6, true).translate(0, -long / 2, 0).rotateX(-Math.PI / 2 + turn), at = g.getAttribute('position');
    return g.setAttribute('color', new Float32BufferAttribute(Array.from({ length: at.count }, (_, i) => { const k = 1 - Math.hypot(at.getX(i), at.getY(i), at.getZ(i)) / Math.hypot(long, long * 0.15), l = k * k; return [l, l * 0.8, l * 0.42]; }).flat(), 3));
  };
  return merge([cone(9, 0.05), cone(3.4, Math.PI - 0.05)]);
}

export interface Village { /** Waar het 's avonds licht is; de eerste is de lamp van de vuurtoren. */ lamps: Vector3[]; stone: BufferGeometry; light: BufferGeometry; helm: BufferGeometry; /** Waar de rook uitkomt, waar het stuurwiel zit, en waar je kunt staan. */ smoke: Vector3; wheel: Vector3; jetty: Vector3 }
export function village(): Village {
  const land = new Shaper(), j = new Joiner(), lit = new Joiner(), up = (x: number, z: number, lift = 0): Fit => ({ x: x / MINI, y: (back(x, z) + lift) / MINI, z: z / MINI });
  // Haar rug is een eilandje: een strandje rondom, dan gras, en een pad van platte stenen
  land.skin(layer(TURF - 0.06, 0.535), 10, 48, new Color(SHORE), { side: -1 }); land.skin(turf, 12, 48, new Color(MINT), { side: -1 });
  const k = (s: number) => 1 - (1 - s / 0.49) ** (1 / 2.4);
  for (const [s, a, r] of [[0.41, Math.PI, 0.15], [0.34, 3.0, 0.13], [0.3, 2.5, 0.14], [0.27, 1.95, 0.12], [0.24, 1.3, 0.14], [0.2, 0.6, 0.13], [0.26, 0.12, 0.15], [0.34, -0.1, 0.13], [0.3, -0.75, 0.13], [0.33, -1.5, 0.12]] as const) land.plate(turf, k(s), a, r * 0.55, r / (s * 3.4), 0.035, new Color(CHALK), { side: -1, square: 2.6, m: 12 });

  /** Zet iets rechtop op een plint die diep genoeg in de helling steekt. */
  const seat = (x: number, z: number, ry: number, w: number, d: number): Fit => {
    const c = Math.cos(ry), n = Math.sin(ry), ys = [[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([u, v]) => back(x + (u * w * c + v * d * n) * MINI / 2, z + (-u * w * n + v * d * c) * MINI / 2) / MINI), top = Math.max(...ys) - 0.06, low = Math.min(...ys) - 0.3;
    j.block(w + 0.34, top - low, d + 0.34, CHALK_LOW, { x: x / MINI, y: (top + low) / 2, z: z / MINI, ry }, 0.08);
    return { x: x / MINI, y: top - 0.04, z: z / MINI, ry };
  };
  const homes = ([
    [1.42, 0.5, 0.95, { w: 2.3, d: 2, h: 1.7, buoy: 1 }], [-1.36, 0.86, -0.7, { w: 1.9, d: 1.7, h: 1.4, door: YELLOW, side: 1, chimney: false }],
    [-1.4, -1.0, -2.0, { w: 1.9, d: 1.7, h: 2, chimney: false, buoy: -1 }], [1.28, -1.55, 2.35, { w: 1.8, d: 1.6, h: 1.35, roof: CORAL, door: COBALT, side: 1, chimney: false }],
  ] as const).map(([x, z, ry, look]) => { const f = seat(x, z, ry, look.w, look.d), { smoke, lamp } = cottage(j, lit, f, look); return [smoke, lamp].map((p) => V(p.x!, p.y!, p.z!).applyMatrix4(spot(f)).multiplyScalar(MINI)); });
  // De vuurtoren op zijn rots, met een trapje
  const rock = up(0.12, -0.72); j.turned([[1.75, -0.3], [1.66, 0.3], [1.42, 0.62], [1.1, 0.72], [0, 0.74]], [CHALK_LOW, CHALK_LOW, CHALK, CHALK, CHALK], { ...rock, ry: 0.3 }, 9);
  for (let i = 0; i < 3; i++) j.block(0.9 - i * 0.08, 0.26, 0.4, CHALK, { x: rock.x, y: rock.y! + 0.1 + i * 0.23, z: rock.z! + 1.9 - i * 0.3 }, 0.06);
  tower(j, lit, { ...rock, y: rock.y! + 0.68 });
  palmlet(j, { ...up(0.75, 1.75, -0.1), ry: 0.4 }, 2.3, 0.7); palmlet(j, { ...up(-0.35, -2.35, -0.1), ry: 2.6 }, 2.7, 0.8); palmlet(j, { ...up(2.1, -0.55, -0.1), ry: -0.5 }, 1.9, 0.5, 6);
  // Waslijntje met sokken tussen twee huizen
  const line = rope(j, V(-2.05 / MINI, (back(-2, 0) + 0.75) / MINI, 0.42 / MINI), V(-2.1 / MINI, (back(-2, -0.4) + 0.95) / MINI, -0.55 / MINI), 0.18, 0.03);
  [RED, WHITE, YELLOW, COBALT].forEach((hex, i) => { const p = line((i + 0.8) / 4.6); j.slab([[0.09, 0], [-0.09, 0], [-0.09, -0.34], [0.02, -0.44], [0.2, -0.44], [0.22, -0.34], [0.09, -0.26]], 0.07, hex, { x: p.x, y: p.y, z: p.z, ry: Math.PI / 2 }, 0.02, 0.05); });
  // Lampionnen van de toren naar het voorplein
  const top = V(rock.x!, rock.y! + 3.2, rock.z! + 0.7), mast = up(-0.62, 1.95); pole(j, 2.2, mast, 0.1);
  lampions(j, lit, top, V(mast.x!, mast.y! + 2.1, mast.z!), { sag: 0.7, n: 4, size: 0.9 });
  // Steiger over haar staart, met een trapje van tussen de platen omhoog
  const pier = { y: 1.0 / MINI, z: -4.25 / MINI }; deck(j, pier, 1.5, 3.2); for (const x of [-0.6, 0.6]) { pole(j, 1.5, { x, y: pier.y - 1.1, z: pier.z - 1.35 }, 0.13); j.block(0.18, 0.2, 2.2, BEAM, { x, y: pier.y - 0.62, z: pier.z + 0.4, rx: 0.42 }, 0.04); }
  for (let i = 0; i < 5; i++) { const z = -3.86 + i * 0.26; j.block(1.1, 0.34, 0.42, shade(PLANK, i % 2 ? 0.94 : 1.03), { y: (back(0, z) - TURF) / MINI + 0.2, z: z / MINI }, 0.05); }
  // Verhoging voor het stuurwiel
  const bow = up(0, 2.42), wheel = V(0, back(0, 2.42) + 0.5, 2.5); j.turned([[0.62, -0.4], [0.62, 0.1], [0.54, 0.16], [0, 0.17]], [WOOD, WOOD, PLANK, PLANK], bow, 14); j.block(0.18, 0.95, 0.2, IRON, { ...bow, y: bow.y! + 0.5, z: bow.z! + 0.02 }, 0.05);
  const helm = new Joiner(); helm.tube((t) => V(Math.cos(t * TAU) * 0.26, Math.sin(t * TAU) * 0.26, 0), () => 0.034, () => OAK, 22, 7); helm.slab(disc(0.07, 12), 0.1, YELLOW, {}, 0.02);
  for (let i = 0; i < 4; i++) helm.block(0.8, 0.042, 0.04, WOOD, { rz: i * Math.PI / 4 }, 0.012);

  const beacon = V(rock.x!, rock.y! + 0.68 + 3.04, rock.z!).multiplyScalar(MINI), small = j.build().scale(MINI, MINI, MINI);
  return { lamps: [beacon, ...homes.map(([, lamp]) => lamp), V(-0.3, back(-0.3, 1.1) + 0.9, 1.1)], stone: merge([land.build(), small]), light: lit.build().scale(MINI, MINI, MINI), helm: helm.build(), wheel, jetty: V(0, 1.0, -4.95), smoke: homes[0][0] };
}
const OAK = new Color(WOOD);
