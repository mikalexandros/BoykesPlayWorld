import * as F from './flora';
import { STAGE, type Kit } from './kit';
import { PORCELAIN } from './models/craft';
import type { Glow } from './models/light';
import { bellLantern, LAMP, pearlShell } from './models/shore';
import { PAL } from './palette';

/** Decor op het menupodium: links palm en lantaarn, rechts de parelschelp; het midden blijft vrij voor de spelers. */
export function buildStage(kit: Kit, glow: Glow) {
  const { x, z } = STAGE, lamp = bellLantern();
  kit.add(F.palm(5.6, 2.4, 11), F.FLORA, x - 7.2, z - 1.5, { ry: 0.3 });
  kit.add(pearlShell(), PORCELAIN, x + 6.5, z - 0.9, { y: 1.05, ry: -0.45, s: 1.35 });
  kit.add(lamp, PORCELAIN, x + 4.9, z - 2.6, { ry: Math.PI - 0.5, s: 1.75 }); kit.add(lamp, PORCELAIN, x - 5.4, z - 1.2, { ry: 0.4, s: 1.3 });
  kit.add(F.hibiscus(0xff8fb3, 0xcf3f74, 3), F.FLORA, x + 6.5, z + 1.7, { s: 1 });
  for (const [lx, lz, ry, s] of [[4.9, -2.6, Math.PI - 0.5, 1.75], [-5.4, -1.2, 0.4, 1.3]]) glow.halo_(x + lx + Math.cos(ry) * LAMP[0] * s, kit.terrain.height(x + lx, z + lz) + (LAMP[1] - 0.18) * s, z + lz - Math.sin(ry) * LAMP[0] * s, 1.9, PAL.gold[1], 0.5);
  for (let i = 0; i < 22; i++) glow.mote_(x - 7 + (i * 0.618 % 1) * 15, 1.6 + (i % 4) * 0.4, z - 2.5 + (i * 0.37 % 1) * 5, 0.05 + (i % 3) * 0.02, [PAL.gold[2], PAL.rose[2], PAL.mint[2]][i % 3], 3);
}
