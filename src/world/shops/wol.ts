import { Color, Mesh, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { MAT } from '../materials';
import { BLUE, pole, rope, shade, VIOLET, WHITE, WOOD, YELLOW } from '../props';
import { V } from '../sculpt';
import { Joiner, rounded, type Fit } from '../stationKit';
import { ball, blocks, canopy, counter, inside, lamp, shelf, STEP, WIDE, type Bench, type Thing, type Works } from './front';

const PINK = 0xfaf5ee, FLUFF = 0xfffaf4, LIME = 0xffffff;

/** Wolkje van wol. `sway` laat het aan zijn touwtje dansen. */
function cloud(j: Joiner, { x = 0, y = 0, z = 0 }: Fit, size: number, hex: number, sway = 0) {
  const high = new Color(shade(hex, 1.04)), low = new Color(shade(hex, 0.84)), paint = (t: number) => high.clone().lerp(low, t * t);
  for (const [dx, dy, r] of [[-0.42, -0.02, 0.27], [-0.12, 0.17, 0.36], [0.24, 0.1, 0.31], [0.48, -0.05, 0.22], [0.04, -0.12, 0.3]]) j.blob(V(x + dx * size, y + dy * size, z + (dx * 3 % 1) * 0.06), [r * size, r * size * 0.92, r * size * 0.8], paint, { n: 6, m: 10, sway });
}

/** Wolkje voor op de plank. */
const puff = (hex: number): Thing => (j, f) => cloud(j, { ...f, y: 0.25 }, 0.7, hex);

/** Breiwerk in steekjes: paars, met een zigzag en een rij gems. */
const knit = (g: CanvasRenderingContext2D, w: number, h: number) => {
  const rows = 14, s = h / rows, cols = Math.round(w / s), art = ['..................', '#.#.#.#.#.#.#.#.#.', '.#.#.#.#.#.#.#.#.#', '..................', '....ooo......ooo..', '...ooooo....ooooo.', '...ooooo....ooooo.', '....ooo......ooo..', '.....o........o...', '..................', '#.#.#.#.#.#.#.#.#.', '.#.#.#.#.#.#.#.#.#', '..................', '..................'];
  g.fillStyle = '#6c8da7'; g.fillRect(-w / 2, -h / 2, w, h); g.lineCap = 'round'; g.lineWidth = s * 0.44;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) { const c = art[y][x % 18]; g.strokeStyle = c === '#' ? '#fffaf0' : c === 'o' ? '#e65545' : '#8dadc7'; const px = -w / 2 + (x + 0.5) * s, py = -h / 2 + (y + 0.5) * s; g.beginPath(); g.moveTo(px - s * 0.3, py - s * 0.3); g.lineTo(px, py + s * 0.3); g.lineTo(px + s * 0.3, py - s * 0.3); g.stroke(); }
};

/** Molentje met een gebreide muts op. Aan de lijn hangen wolken te drogen, en wie er een koopt krijgt hem mee aan een touwtje. */
export function wol(b: Bench): Works {
  const { j, lit, root, kit } = b;
  // Huisje: wit pleisterwerk met paars hout; op de rand van het dak ligt een dikke laag wol.
  for (const s of [-1, 1]) { j.block(0.3, 3.7, 1.5, LIME, { x: s * 2.36, y: 1.85, z: -0.85 }, 0.09, 1.05); j.block(0.36, 0.5, 1.56, shade(VIOLET, 0.92), { x: s * 2.36, y: 0.25, z: -0.85 }, 0.07); }
  j.block(5, 3.7, 0.24, LIME, { y: 1.85, z: -1.62 }, 0.08); inside(b, { hex: 0xf4eade, seam: 0xd5e2ec, wall: blocks(6, 5, [0xffffff, 0xf1e9d8, 0xf2e7d9, 0xfcf9f5, 0xe8eef3, 0xfaf2f0, 0xc9dff0], 0, 0.06) }); j.block(5.1, 0.2, 1.75, shade(VIOLET, 1.05), { y: 3.84, z: -0.82 }, 0.06);
  for (const [x, y, z, r] of [[0.35, 4, -0.5, 0.34], [2.35, 3.98, -0.35, 0.36], [2.6, 4, -0.95, 0.4], [2.05, 4.08, -1.2, 0.42], [1.1, 4.1, -1.25, 0.44], [0.2, 4.05, -1.3, 0.4], [1.7, 4.12, -0.75, 0.46], [0.95, 4.14, -0.72, 0.44]]) j.blob(V(x, y, z), [r * 1.25, r * 0.8, r], (t) => new Color(FLUFF).lerp(new Color(0xf5f7f9), t * t), { n: 6, m: 12, wob: 0.1, seed: x });
  shelf(lit, { y: 1.78, z: -1.16 }, 4, [ball(VIOLET, 0.24), puff(0xffffff), ball(PINK, 0.2), puff(0xacd2f2), ball(0x73b3e8, 0.24)]);
  shelf(lit, { x: 0.5, y: 2.56, z: -1.16 }, 3, [ball(PINK, 0.2), ball(VIOLET, 0.17), ball(0x6ba4d3, 0.2), ball(YELLOW, 0.18)]);
  counter(j, { hex: VIOLET, wood: 0xdcbb93, front: shade(VIOLET, 0.8) }); for (const s of [-1, 1]) b.draw(knit, WIDE / 2 - 0.02, 0.6, { x: s * WIDE / 4, y: 0.32, z: 1.43 });
  canopy(lit, VIOLET); for (const s of [-1, 1]) pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: 2.52, y: 2.86, z: 0.86 }, PINK);

  // Molenromp met muts
  const mill = V(-1.5, 3.86, -0.95); j.at({ x: mill.x, y: mill.y, z: mill.z }, () => {
    j.turned([[1.3, 0], [1.26, 0.12], [1.02, 1.42], [1.02, 1.5]], [shade(LIME, 0.97), LIME, LIME], {}, 18); lit.at({ x: mill.x, y: mill.y, z: mill.z }, () => lit.slab(rounded(0.42, 0.5, 0.18), 0.1, 0xecd7b1, { x: 0.62, y: 0.62, z: 0.93, ry: 0.55 }, 0.02));
    const band = [VIOLET, VIOLET, PINK, PINK, VIOLET, VIOLET, WHITE, WHITE, VIOLET, VIOLET]; j.turned([[1.1, 1.44], [1.2, 1.72], [1.14, 1.9], [1.08, 2.02], [0.98, 2.18], [0.86, 2.32], [0.7, 2.46], [0.48, 2.58], [0.24, 2.66], [0, 2.68]], band, {}, 20);
    for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2; j.tube((t) => V(Math.sin(a) * (1.14 + 0.07 * Math.sin(t * Math.PI)), 1.42 + t * 0.4, Math.cos(a) * (1.14 + 0.07 * Math.sin(t * Math.PI))), () => 0.1, () => new Color(i % 2 ? WHITE : 0xf3f7fa), 3, 6); }
    j.blob(V(0, 2.86, 0), 0.36, (t) => new Color(FLUFF).lerp(new Color(0xf5f7f9), t), { n: 8, m: 12, wob: 0.22, seed: 4 });
  });
  // Wieken van lappen; ze draaien op windvlagen.
  const vane = new Joiner(), hub = V(mill.x, mill.y + 1.08, mill.z + 1.42), cloths = [[VIOLET, WHITE, PINK], [WHITE, YELLOW, VIOLET], [PINK, VIOLET, WHITE], [YELLOW, WHITE, VIOLET]]; vane.turned([[0.2, -0.3], [0.2, 0.1], [0.12, 0.2], [0, 0.22]], shade(WOOD, 0.9), { rx: Math.PI / 2 }, 12);
  cloths.forEach((row, i) => vane.at({ rz: i * Math.PI / 2 }, () => { vane.block(0.1, 1.5, 0.09, shade(WOOD, 0.92), { y: 0.78 }, 0.02, 1); row.forEach((hex, k) => vane.block(0.5, 0.36, 0.07, hex, { x: 0.27, y: 0.52 + k * 0.38, z: 0.02, ry: 0.16 }, 0.03, 1)); }));
  const rotor = new Mesh(vane.build(), MAT.prop); rotor.position.copy(hub); rotor.castShadow = true;
  b.sign('Wol & Wind', { x: 1.1, y: 4.3, z: 0.06, rx: -0.14, rz: -0.012 }, 2.5, 0.72, BLUE); b.gem.position.set(1.5, 4.72, -0.7);

  // Waslijn achter de klant langs: één wolk is nog nat.
  const a = V(2.5, 3.5, -0.2), z = V(5.5, 3.3, 0.35); pole(j, 3.4, { x: z.x, z: z.z, rz: -0.05 }, 0.1, VIOLET); j.blob(V(z.x + 0.17, 3.46, z.z), 0.16, () => new Color(YELLOW), { n: 5, m: 9 }); const line = rope(j, a, z, 0.35, 0.03);
  for (const [t, hex, size] of [[0.24, 0xffffff, 0.86], [0.52, PINK, 0.8], [0.8, 0xafcce4, 0.92]]) { const p = line(t); cloud(j, { x: p.x, y: p.y - 0.34 * size, z: p.z }, size, hex, 0.05); for (const s of [-1, 1]) j.block(0.05, 0.16, 0.07, YELLOW, { x: p.x + s * 0.2, y: p.y - 0.02, z: p.z }, 0.015); }
  const wet = line(0.8); b.note('nog nat', { x: 4.7, y: 0.72, z: 0.55, rz: 0.06 }, 0.86, 0.4, 0xffffff); j.block(0.08, 0.8, 0.06, WOOD, { x: 4.7, y: 0.3, z: 0.49 }, 0.02);
  // Wolken aan een touwtje, en een bol wol waar je u tegen zegt
  pole(j, 0.9, { x: -3.5, z: 0.3 }, 0.1, WHITE); for (const [x, y, q, hex, size] of [[-4.1, 2.7, 0.35, 0xffffff, 0.95], [-3.25, 3.25, -0.1, 0xfaf2f0, 0.85], [-3.6, 2.1, 0.75, 0xe6f0f8, 0.75]]) { cloud(j, { x, y, z: q }, size, hex, 0.12); j.tube((t) => V(-3.5, 0.85, 0.3).lerp(V(x, y - 0.25, q), t), () => 0.022, () => new Color(WHITE), 5, 5, (_, t) => t * 0.12); }
  ball(PINK, 0.56)(j, { x: -3.05, z: 1.35, ry: 0.4 }); for (const [rz, rx] of [[0.5, 0.3], [-0.35, 0.4]]) j.at({ x: -3.05, y: 0.62, z: 1.35, rz, rx }, () => { j.tube((t) => V(0, t * 1.15, 0), () => 0.055, () => new Color(shade(WOOD, 1.08)), 2, 7); j.blob(V(0, 1.2, 0), 0.11, () => new Color(YELLOW), { n: 5, m: 8 }); });

  let angle = 0.4, last = 0, blow = -1, fell = 0; const drop = new Vector3();
  return {
    parts: [rotor], chores: [
      { x: -1.2, act: 'work', for: 6 }, { x: 1.3, yaw: Math.PI, act: 'work', for: 5 }, { x: 0.4, act: 'work', for: 5 }, { x: 0.4, act: 'sleep', for: 12 }, { x: 1.5, act: 'idle', for: 4 }, { x: -1.4, yaw: Math.PI, act: 'work', for: 5 },
    ],
    run(time, near) {
      const calm = reducedMotion(), t = time % 10, gust = 0.12 + (calm ? 0 : t < 4 ? clamp(t * 1.4) : clamp(1 - (t - 4) / 3)); angle -= Math.min(0.1, time - last) * gust * 3.2; last = time; rotor.rotation.z = angle;
      const wind = Math.floor(time / 10); if (wind !== blow) { if (blow >= 0 && near && !calm) audio.play('whoosh', -0.7); blow = wind; }
      const beat = Math.floor(time / 2.6); if (beat !== fell) { fell = beat; if (!calm) kit.puffs.burst(root.localToWorld(drop.set(wet.x, 0.06, wet.z)), { count: 4, size: 0.12, speed: 1.1, up: 0.8, life: 0.35, ring: 0.05, color: 0xacd2f2 }); }
    },
  };
}
