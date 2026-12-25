import { Color, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { matte, metal, Toy } from '../goods/toy';
import { pole, RED, sack, shade, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { blocks, canopy, counter, inside, jar, lamp, parcel, ring, shelf, skin, STEP, tin, type Bench, type Thing, type Works } from './front';

const SKY = 0x4097df, WICKER = 0xcba476;
/** De ballon: een platgedrukt kussen van banen, vlak boven de luifel. `a` = 0 is de voorkant, `t` loopt van onder naar boven. */
const MID = V(0, 4.85, -0.7), puff = (a: number, t: number) => { const q = t * Math.PI, k = Math.sin(q) ** 0.8 * (1 + 0.035 * Math.abs(Math.sin(a * 7))); return V(MID.x + Math.sin(a) * 2.75 * k, MID.y - Math.cos(q) * 1.18, MID.z + Math.cos(a) * 2 * k); };

/** Kasteeltoren van riet met een dak als een punthoed en een wimpel. */
function tower(b: Bench, x: number, z: number, h: number, hex: number) {
  const { j } = b; j.at({ x, z }, () => {
    j.turned([[0.5, -0.25], [0.56, 0], [0.5, 0.2], [0.48, h - 0.34], [0.58, h - 0.28], [0.58, h]], WICKER, {}, 14); for (let y = 0.35; y < h - 0.4; y += 0.42) ring(j, 0.5, 0.05, shade(WICKER, 0.86), { y });
    for (let i = 0; i < 7; i++) j.block(0.2, 0.22, 0.16, WHITE, { x: Math.sin(i / 7 * TAU) * 0.52, y: h + 0.1, z: Math.cos(i / 7 * TAU) * 0.52, ry: i / 7 * TAU }, 0.04);
    j.turned([[0.62, 0], [0.6, 0.05], [0.3, 0.55], [0.05, 1.05], [0, 1.08]], [hex, hex, shade(hex, 1.06), hex, hex], { y: h + 0.12 }, 14); pole(j, 0.5, { y: h + 1.1 }, 0.04, WHITE);
    const cloth = (t: number) => new Color(t < 0.5 ? YELLOW : 0xf7efe0); j.blade(V(0.02, h + 1.48, 0), V(1, 0.05, 0), V(0, 0, 1), 0.85, 0.42, cloth, { n: 4, taper: 0.2, round: 0.1, sway: 0.16, flat: true });
  });
}

/** Vliegende vis, in blik. Voor een pinguïn het hoogst haalbare. */
const flyer = (hex: number): Thing => (j, f) => j.at(f, () => { tin(hex, WHITE, 1.35)(j, {}); for (const s of [-1, 1]) j.blade(V(s * 0.16, 0.28, 0), V(s, 0.8, 0), V(0, 0, 1), 0.3, 0.24, () => new Color(0xffffff), { n: 3, bend: -0.5, round: 0.5, flat: true }); });

/** Kasteel in de lucht: een rieten mand met torens en kantelen onder een gestreepte ballon, vastgeknoopt aan de touwbrug. */
export function ballon(b: Bench): Works {
  // Een eind van de touwbrug af,, en laag genoeg, zodat niemand op het pad achter de ballon verdwijnt.
  const { j, lit, root, kit } = b, gores = 14; root.position.x -= 2.9; root.position.z += 0.9;
  for (let i = 0; i < gores; i++) { const a = (i - 0.5) / gores * TAU; skin(j, [a, a + TAU / gores], [0.02, 0.985], 3, 14, puff, i % 2 ? 0xfffaf0 : SKY); }
  // Buikband met lussen, en touwen naar de hoeken van de mand
  for (let i = 0; i < 28; i++) { const a = i / 28 * TAU, p = puff(a, 0.42), q = puff(a + TAU / 28, 0.42), m = puff(a + TAU / 56, 0.36); j.tube((t) => (t < 0.5 ? p.clone().lerp(m, t * 2) : m.clone().lerp(q, t * 2 - 1)).add(V(Math.sin(a) * 0.05, 0, Math.cos(a) * 0.05)), () => 0.075, () => new Color(YELLOW), 4, 6); }
  for (const [x, z, a] of [[-2.45, 0.85, -0.72], [2.45, 0.85, 0.72], [-2.45, -1.7, -2.4], [2.45, -1.7, 2.4]]) { const p = puff(a, 0.4); j.tube((t) => V(x, 1.1, z).lerp(p, t), () => 0.05, () => new Color(0xf2ece1), 3, 6); }

  // De mand: vlechtwerk om staken, van binnen een kasteelzaal
  const weave = (y: number, k: number, w: number, z: number) => j.tube((t) => V((t - 0.5) * w, y, z + (Math.abs(t - 0.5) > 0.49 ? -0.1 : 0.05 * Math.sin(t * w * 9 + k * Math.PI))), () => 0.085, () => new Color(shade(WICKER, k ? 0.9 : 1.04)), 44, 6);
  for (let i = 0; i < 8; i++) weave(-0.62 + i * 0.155, i % 2, 4.7, 1.36); for (let i = 0; i < 9; i++) j.block(0.1, 1.2, 0.08, shade(WICKER, 0.78), { x: -2.2 + i * 0.55, y: -0.05, z: 1.33 }, 0.03);
  for (const s of [-1, 1]) for (let i = 0; i < 12; i++) j.tube((t) => V(s * 2.34, -0.62 + i * 0.155, 1.34 - t * 3.05), () => 0.085, () => new Color(shade(WICKER, i % 2 ? 0.9 : 1.04)), 6, 6);
  j.block(4.6, 0.2, 3.1, shade(WICKER, 0.8), { y: -0.68, z: -0.15 }, 0.08); j.block(4.6, 3.2, 0.2, shade(WICKER, 0.86), { y: 0.95, z: -1.66 }, 0.06); inside(b, { hex: 0xecdcbf, seam: 0xc0a481, top: 3.6, wall: blocks(6, 6, [0xf8f3ea, 0xf1e9da, 0xf5eee1, 0xe8d0b2], 0.5, 0.05) });
  const arch = (w: number, h: number) => [[w / 2, 0] as const, ...Array.from({ length: 11 }, (_, i) => [Math.cos(i / 10 * Math.PI) * w / 2, h - w / 2 + Math.sin(i / 10 * Math.PI) * w / 2] as const), [-w / 2, 0] as const]; lit.at({ x: -1.36, y: 1.62, z: -1.36 }, () => { lit.slab(arch(1.06, 1.24), 0.1, WHITE, { y: -0.1 }, 0.03); lit.slab(arch(0.82, 1.02), 0.14, 0x75b4e8, {}, 0.01); for (const [x, y, r] of [[-0.12, 0.36, 0.13], [0.06, 0.42, 0.17], [0.22, 0.35, 0.11]]) lit.blob(V(x, y, 0.06), [r, r * 0.8, 0.05], () => new Color(0xffffff), { n: 5, m: 9 }); });
  shelf(lit, { x: 0.68, y: 1.78, z: -1.2 }, 2.7, [flyer(RED), flyer(SKY), parcel(RED, WHITE, 0.44, 0.34), flyer(YELLOW)]); shelf(lit, { x: 0.68, y: 2.56, z: -1.2 }, 2.7, [parcel(SKY, WHITE, 0.5, 0.34), jar(0xa9d1f1), parcel(YELLOW, RED, 0.46, 0.32)]);
  counter(j, { hex: SKY, wood: 0xd8b386, front: null }); canopy(lit, SKY);
  for (const s of [-1, 1]) { pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); }
  tower(b, -2.95, 0.35, 2.2, RED); tower(b, 2.5, -1.85, 2.3, RED); lamp(b, { x: 2.56, y: 2.86, z: 0.86 }, RED);
  b.sign('Luchtkasteel', { y: 4.12, z: 1.12, rx: -0.2 }, 3, 0.7, RED);
  // De gem zit als een broche voor op de ballon.
  const n = 0.86, seat = puff(0, 0.74); b.gem.position.copy(seat).add(V(0, 0.16, 0.12)); b.gem.rotation.x = n;

  // Ballast, waar niemand aan mag komen
  for (const [x, hex, size] of [[-1.12, 0xe2d2b5, 0.66], [0, 0xf0e9dd, 0.74], [1.14, 0xe2d2b5, 0.62]]) { sack(j, { x, y: -0.95, z: 1.62 }, hex, size); j.tube((t) => V(x, -0.4 + t * 0.75, 1.62 - t * 0.05), () => 0.035, () => new Color(0xf2ece1), 2, 5); }
  // Ophaalbrug naar de touwbrug
  for (let i = 0; i < 15; i++) j.block(0.42, 0.12, 1.5, shade(WOOD, [1.05, 0.95, 1.1][i % 3]), { x: 2.62 + i * 0.44, y: -0.06, z: 1.15, rz: 0.01 * (i % 3 - 1) }, 0.03);
  for (const z of [0.42, 1.88]) { j.block(6.6, 0.12, 0.12, shade(WOOD, 0.84), { x: 5.7, y: -0.16, z }, 0.03); }
  b.note('denk om het\nafstapje', { x: 3.75, y: 0.95, z: 0.36, rz: -0.04 }, 1.1, 0.56, YELLOW); pole(j, 1.2, { x: 3.75, z: 0.3 }, 0.055, WHITE);

  // Windmolentje opzij: dat geeft de ballon een zetje.
  const fan = new Toy(), blue = matte(0x2a87d3), hub = metal(0xf7efe0); fan.at({ r: [Math.PI / 2, 0, 0] }, () => fan.turn([{ x: 0.16, y: -0.12, nx: 1, ny: 0 }, { x: 0.16, y: 0.12, nx: 1, ny: 0 }, { x: 0, y: 0.22, nx: 0, ny: 1 }], hub, 14));
  for (let i = 0; i < 3; i++) fan.at({ r: [0, 0, i / 3 * TAU] }, () => fan.sweep([[0.1, 0, 0], [0.45, 0.04, 0.03], [0.86, 0, 0.08]], (t) => 0.1 + 0.16 * Math.sin(t * 2.6), i ? blue : matte(0xffffff), { n: 6, sides: 9, flat: 0.28 }));
  const prop = fan.mesh(); prop.position.set(-3.05, 3.05, 1.1); let angle = 0, last = 0, windy = false; const vent = new Vector3(); let puffed = 0;
  return {
    parts: [prop], deck: true, chores: [
      { x: 1.2, act: 'work', for: 6 }, { x: -1.3, yaw: Math.PI, act: 'work', for: 5 }, { x: -1.6, act: 'idle', for: 4, say: 'uitroep' }, { x: 0.3, act: 'work', hold: 'bezem', for: 6 }, { x: 0.5, act: 'sleep', for: 10 }, { x: 0.5, act: 'idle', for: 3 },
    ],
    run(time, near) {
      const calm = reducedMotion(), roll = calm ? 0 : Math.sin(time * 0.7) * 0.02 + Math.sin(time * 0.41) * 0.012; root.rotation.z = roll; root.position.y = b.home.y - Math.sin(roll) * 3;
      // Vlagen: hard draaien, uitlopen, en weer stil.
      const t = time % 9, gust = calm ? 0.1 : t < 3 ? clamp(t * 2) : clamp(1 - (t - 3) / 2.5); angle -= Math.min(0.1, time - last) * gust * 15; last = time; prop.rotation.z = angle; if (t < 3 !== windy) { windy = !windy; if (windy && near) audio.play('whoosh', -0.4); }
      const beat = Math.floor(time / 5.2); if (beat !== puffed) { puffed = beat; if (!calm) for (const x of [-1.4, 1.4]) kit.puffs.burst(root.localToWorld(vent.set(x, 3.72, -1.3)), { count: 2, size: 0.34, speed: 0.5, up: 0.5, life: 1.1, ring: 0.2 }); }
    },
  };
}
