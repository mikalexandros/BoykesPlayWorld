import type { Region } from '../game/board';

/**
 * Kleuren van de hele wereld: helder speelgoed. Elke familie heeft een diepe, een volle en een lichte toon,
 * zodat elk model van diep onderaan naar licht bovenaan kan verlopen. Nooit zwart of vlak grijs: donker is altijd blauw of violet.
 */
export const PAL = {
  plum: 0x38305f, pearl: 0xfffaf0, shell: 0xffeed4,
  coral: [0xd23c34, 0xff6b4a, 0xffb48e], apricot: [0xe0702c, 0xffa448, 0xffd89a], gold: [0xdb8c12, 0xffc61a, 0xffec94],
  mint: [0x17937a, 0x55d8ac, 0xc6f7de], lagoon: [0x0f6fa0, 0x17b8c8, 0x8ceeea], sky: [0x2b66d2, 0x5cacff, 0xc6e7ff],
  peri: [0x4354c8, 0x7a92ff, 0xccd7ff], lilac: [0x6447c8, 0xab8df4, 0xe2d6ff], orchid: [0xb2308e, 0xf06cc0, 0xffc4e6], rose: [0xd1385f, 0xff809e, 0xffcfd8],
  leaf: [0x17865a, 0x48c162, 0xb8ea74], moss: [0x3a9a4a, 0x88d656, 0xdef58c],
  wood: [0x8c5238, 0xd2915c, 0xf5d19c], stone: [0x7a80b2, 0xbfc4de, 0xf3efe8],
} as const;

/** Grond per gebied, zodat paden, borden en decor bij hun omgeving passen. Gras in twee tonen, rots van licht naar donker. */
export interface LandTones { grass: readonly [number, number]; sand: number; rock: readonly [light: number, full: number, dark: number]; path: number; /** Platte stenen langs het pad. */ curb: number }
export const LAND: Record<Region, LandTones> = {
  strand: { grass: [0x78d351, 0x66c644], sand: 0xffe7b3, rock: [0xf8d09a, 0xeeb877, 0xd08f55], path: 0xfffaea, curb: 0xf3c48c },
  jungle: { grass: [0x3fae5c, 0x31984f], sand: 0xf1dfa6, rock: [0xaebf9d, 0x8aa183, 0x5f7f68], path: 0xfbedc6, curb: 0xc6d2ae },
  kloof: { grass: [0xbfd45a, 0xaac54a], sand: 0xffd9a0, rock: [0xf3a868, 0xe8794a, 0xbd4f3a], path: 0xffeccb, curb: 0xf6b585 },
  grot: { grass: [0x4fbf9c, 0x3eab8d], sand: 0xe9dfe4, rock: [0x7d6fd6, 0x5a4bb8, 0x3a2f86], path: 0xd3cbff, curb: 0x8fdcf4 },
  eilanden: { grass: [0x74d99e, 0x5fcb8c], sand: 0xfff1cf, rock: [0xfbf3dd, 0xf1e3c4, 0xcdb58c], path: 0xffffff, curb: 0xe2cda6 },
  top: { grass: [0x92de6c, 0x7fd05b], sand: 0xffe9c4, rock: [0x9d8bb8, 0x7d6a9a, 0x5a4a7c], path: 0xfff3dc, curb: 0xbba9da },
};
