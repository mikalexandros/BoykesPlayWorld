import type { Region } from './islandMap';

/**
 * Kleuren van de hele wereld: helder speelgoed. Elke familie heeft een diepe, een volle en een lichte toon,
 * zodat elk model van diep onderaan naar licht bovenaan kan verlopen. Wit is de basis, blauw de hoofdkleur, rood het accent; groen, zand en hout alleen als natuur. Nooit zwart of vlak grijs: donker is altijd blauw.
 */
export const PAL = {
  plum: 0x414a5a, pearl: 0xfffaf0, shell: 0xfbf7f3,
  coral: [0xca4a3c, 0xe96d60, 0xecd1b1], apricot: [0xc29d6e, 0xe65545, 0xf5e4c3], gold: [0xe15647, 0xf7efe0, 0xeedbba],
  mint: [0x1c5d93, 0x5aa9e4, 0xe6f1fa], lagoon: [0x1c5d93, 0x2a87d3, 0x9acbef], sky: [0x3a85c3, 0x73b3e8, 0xe2eef7],
  peri: [0x4f8bbc, 0x8dc1ec, 0xe5eff8], lilac: [0x7595b0, 0xbcd2e3, 0xf3f7fa], orchid: [0x6f9cc4, 0xb8d5ec, 0xf4f8fb], rose: [0xca4a3c, 0xe65545, 0xfbf1ec],
  leaf: [0x2e6f3c, 0x60a96b, 0x8dd18f], moss: [0x4d8755, 0x70bc74, 0xa7dba6],
  wood: [0x847158, 0xbaab98, 0xeeece8], stone: [0xb9aa97, 0xf2f0ed, 0xf8f7f5],
} as const;

/** Grond per gebied, zodat paden, borden en decor bij hun omgeving passen. Gras in twee tonen, rots van licht naar donker. */
export interface LandTones { grass: readonly [number, number]; sand: number; rock: readonly [light: number, full: number, dark: number]; path: number; /** Platte stenen langs het pad. */ curb: number }
export const LAND: Record<Region, LandTones> = {
  strand: { grass: [0x6bb970, 0x5eac64], sand: 0xf5e4c3, rock: [0xedd4b5, 0xe0be93, 0xc29d6e], path: 0xfcf9f5, curb: 0xf0dcc0 },
  jungle: { grass: [0x559860, 0x468350], sand: 0xebdcc1, rock: [0xe2d6bf, 0xccbc9d, 0xaa9673], path: 0xfbf8f2, curb: 0xeee4d0 },
  kloof: { grass: [0x74bc72, 0x63ac63], sand: 0xf2e7d9, rock: [0xf3e2c6, 0xe5c89d, 0xc7a474], path: 0xfcf9f5, curb: 0xf0dcc0 },
  grot: { grass: [0x5b94bd, 0x4a82ab], sand: 0xf6f4f4, rock: [0x78a7cd, 0x5586ae, 0x375e7e], path: 0xe4eff8, curb: 0xb9d9f0 },
  eilanden: { grass: [0x7abd81, 0x69ae71], sand: 0xfbf8f3, rock: [0xfbf9f5, 0xf4f0e9, 0xc9bba1], path: 0xffffff, curb: 0xdfd3bc },
  top: { grass: [0x72b878, 0x62a969], sand: 0xf9f5ed, rock: [0xddd0ba, 0xc4b295, 0x9f8b69], path: 0xf8f7f5, curb: 0xeae7e2 },
};
