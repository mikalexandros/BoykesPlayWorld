import type { Region } from './islandMap';

/**
 * Kleuren van de hele wereld: helder speelgoed. Elke familie heeft een diepe, een volle en een lichte toon,
 * zodat elk model van diep onderaan naar licht bovenaan kan verlopen. Nooit zwart of vlak grijs: donker is altijd blauw of violet.
 */
export const PAL = {
  plum: 0x414a5a, pearl: 0xfffaf0, shell: 0xfbf7f3,
  coral: [0xca4a3c, 0xe96d60, 0xecd1b1], apricot: [0xc9924d, 0xe15647, 0xeed7bb], gold: [0xe15647, 0xf7efe0, 0xeedbba],
  mint: [0x236c87, 0x6fbe81, 0xe3f1e6], lagoon: [0x1c5d93, 0x2a90b5, 0x96cfe4], sky: [0x3a85c3, 0x73b3e8, 0xe2eef7],
  peri: [0x4f8bbc, 0x8dc1ec, 0xe5eff8], lilac: [0x7595b0, 0xbcd2e3, 0xf3f7fa], orchid: [0xb2594c, 0xe5aaa1, 0xfaf2f0], rose: [0xc37266, 0xf0998f, 0xf9e8e6],
  leaf: [0x2e6f3c, 0x60a96b, 0x8dd18f], moss: [0x4d8755, 0x70bc74, 0xa7dba6],
  wood: [0x847158, 0xbaab98, 0xeeece8], stone: [0xb9aa97, 0xf2f0ed, 0xf8f7f5],
} as const;

/** Grond per gebied, zodat paden, borden en decor bij hun omgeving passen. Gras in twee tonen, rots van licht naar donker. */
export interface LandTones { grass: readonly [number, number]; sand: number; rock: readonly [light: number, full: number, dark: number]; path: number; /** Platte stenen langs het pad. */ curb: number }
export const LAND: Record<Region, LandTones> = {
  strand: { grass: [0x6bb970, 0x5eac64], sand: 0xf5e4c3, rock: [0xedd4b5, 0xe0be93, 0xc29d6e], path: 0xfcf9f5, curb: 0xe8caa7 },
  jungle: { grass: [0x559860, 0x468350], sand: 0xebdcc1, rock: [0xa4b8a5, 0x899b8a, 0x657968], path: 0xf8f4ec, curb: 0xb5cbb5 },
  kloof: { grass: [0x74bc72, 0x63ac63], sand: 0xf2e7d9, rock: [0xe1b988, 0xe06052, 0xb64c41], path: 0xfaf7f1, curb: 0xe8c9a2 },
  grot: { grass: [0x5a9cb4, 0x4989a0], sand: 0xf6f4f4, rock: [0x78a7cd, 0x5586ae, 0x375e7e], path: 0xe4eff8, curb: 0x9bd3e8 },
  eilanden: { grass: [0x88c593, 0x75b580], sand: 0xfbf8f3, rock: [0xfbf9f5, 0xf4f0e9, 0xc9bba1], path: 0xffffff, curb: 0xdfd3bc },
  top: { grass: [0x83c787, 0x72b977], sand: 0xf9f5ed, rock: [0xc4b7a6, 0xa7947d, 0x857259], path: 0xf8f7f5, curb: 0xeae7e2 },
};
