import { Color, Mesh, Vector3 } from 'three';
import { lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { MAT } from '../materials';
import { crate, GREEN, IRON, pole, RED, shade, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import { disc, Joiner } from '../stationKit';
import { canopy, counter, inside, lamp, parcel, skin, STEP, type Bench, type Wall, type Works } from './front';

const SHELL = 0xf2c27a, STRIPE = 0xc9743a, CREAM = 0xfff0d2;
/** De krul boven op het huis: een buis die bij elke omgang groter wordt. `t` = 0 is het hart; bij `END` verdwijnt hij in het huis. */
const TURNS = 1.8, END = 0.86, HEART = V(-0.5, 4.72, 0.12), reach = (t: number) => 0.2 * Math.exp(t * 2.2), fat = (t: number) => 0.15 * Math.exp(t * 2.05);
const curl = (t: number) => { const a = t * TURNS * TAU + 0.4; return V(HEART.x + Math.cos(a) * reach(t), HEART.y + Math.sin(a) * reach(t) * 0.94, HEART.z - 1.35 * t); };

/** Sorteerkast met overal post, behalve in het vak voor vandaag. */
const pigeonholes: Wall = (j, w, h, hex) => {
  const cols = 5, rows = 3, foot = 0.5, s = w / cols, t = (h - foot) / rows; j.block(w, foot, 0.5, shade(hex, 0.92), { y: foot / 2, z: 0.2 }, 0.04);
  for (let i = 0; i <= cols; i++) j.block(0.09, h - foot, 0.5, shade(hex, 1.04), { x: i * s - w / 2, y: foot + (h - foot) / 2, z: 0.2 }, 0.025); for (let r = 0; r <= rows; r++) j.block(w + 0.06, 0.09, 0.54, shade(hex, 1.1), { y: foot + r * t, z: 0.21 }, 0.025);
  const post: readonly (readonly [x: number, w: number, h: number, hex: number, ribbon: number, lean?: number])[][] = [
    [[-0.13, 0.4, 0.3, 0xd9a066, RED], [0.24, 0.24, 0.44, 0xfff1d4, 0x1789e6]], [[0, 0.62, 0.24, 0xc98b52, WHITE], [0.05, 0.42, 0.22, 0xef4a3c, YELLOW, 0.24]], [[-0.2, 0.26, 0.5, 0x5a8dee, WHITE], [0.13, 0.36, 0.3, 0xd9a066, GREEN]], [], [[0, 0.56, 0.42, 0xe2b27a, RED]],
    [[0.02, 0.5, 0.36, 0xe2b27a, GREEN]], [[-0.16, 0.34, 0.42, 0x35b45a, WHITE], [0.2, 0.24, 0.3, 0xd9a066, RED]], [[-0.08, 0.5, 0.24, 0xd9a066, RED], [-0.04, 0.34, 0.2, 0xffc61a, RED, 0.24]], [[0, 0.6, 0.4, 0xc98b52, YELLOW]], [[-0.15, 0.3, 0.3, 0xef4a3c, WHITE], [0.19, 0.28, 0.46, 0xe2b27a, 0x1789e6]],
  ];
  post.forEach((list, i) => { for (const [x, pw, ph, box, ribbon, up = 0] of list) parcel(box, ribbon, pw, ph)(j, { x: (i % cols + 0.5) * s - w / 2 + x * 0.94, y: foot + Math.floor(i / cols) * t + 0.045 + up, z: 0.26 + 0.05 * ((i * 3) % 4), ry: 0.12 * ((i * 5) % 3 - 1) }); });
};

/** Spoedbezorging in een slakkenhuis. Alles belooft haast, en niets heeft het. */
export function spoed(b: Bench): Works {
  const { j, lit, root, kit } = b;
  // De grootste winding is het winkeltje zelf; strepen lopen met de groei mee.
  const dome = (a: number, t: number) => { const q = t * Math.PI * 0.5, w = 3.05 + 0.22 * Math.sin(a * 0.5 + 0.6); return V(Math.sin(a) * w * Math.max(0, Math.cos(q)) ** 0.72 * (1 + 0.05 * Math.sin(t * 9)), t < 0.02 ? 0 : 4.5 * Math.sin(q) ** 0.92, -0.75 + Math.cos(a) * 1.7 * Math.max(0, Math.cos(q)) ** 0.72); };
  const MOUTH = 0.98; for (let i = 0; i < 14; i++) { const w = (TAU - MOUTH * 2) / 14, a = MOUTH + i * w; skin(j, [a, a + w + 0.01], [0, 1], 2, 10, dome, i % 4 === 1 ? STRIPE : i % 4 === 3 ? CREAM : SHELL); }
  for (const s of [-1, 1]) j.tube((t) => { const p = dome(s * MOUTH, t * 0.72); return p; }, () => 0.2, () => new Color(CREAM), 14, 9);
  skin(j, [-MOUTH, MOUTH], [0.66, 1], 8, 5, dome, SHELL);
  // De krul, om en om karamel en room
  const cells = 30; for (let i = 0; i < cells; i++) { const c = new Color(i % 5 === 0 ? STRIPE : i % 5 === 2 ? CREAM : SHELL), t0 = i / cells * END, t1 = (i + 1.03) / cells * END; j.tube((t) => curl(lerp(t0, t1, t)), (t) => fat(lerp(t0, t1, t)), () => c, 3, 12); }
  j.blob(curl(0), 0.2, () => new Color(STRIPE), { n: 6, m: 10 });
  inside(b, { hex: 0xf0b860, seam: 0x8a5a36, w: 4.2, wall: pigeonholes }); b.note('vandaag', { x: 0.84, y: 1.42, z: -0.98 }, 0.72, 0.24);
  counter(j, { hex: GREEN, wood: 0xe8b06a, front: CREAM }); canopy(lit, GREEN); for (const s of [-1, 1]) pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: 2.52, y: 2.86, z: 0.86 }, RED);
  b.sign('Haast & Spoed', { x: 0.62, y: 4.12, z: 0.5, rx: -0.2, rz: -0.03 }, 2.9, 0.66, RED); b.gem.position.set(1.75, 4.5, -0.55);

  // Racestrepen, startnummer en een uitlaat
  for (const z of [0, 1]) j.block(4.46, 0.1, 0.05, z ? GREEN : RED, { y: 0.2 + z * 0.16, z: 1.44 }, 0.02, 1); b.draw((g, w, h) => { g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#ef4a3c'; g.beginPath(); g.arc(0, 0, h * 0.46, 0, 7); g.fill(); g.fillStyle = '#fffaf0'; g.font = `${h * 0.72}px "Cherry Bomb One", sans-serif`; g.fillText('1', 0, h * 0.04); }, 0.52, 0.52, { x: 0, y: 0.32, z: 1.5 });
  const pipe = V(-3.7, 2.62, -0.35); for (const q of [0, 1]) { j.tube((t) => V(-2.7 - t * 0.95, 1.9 - q * 0.42 + 0.66 * t * t, -0.5 + q * 0.12), (t) => 0.12 + 0.03 * t, () => new Color(0xa9b4d8), 7, 10); j.at({ x: pipe.x + 0.06, y: pipe.y - q * 0.42 - 0.06, z: -0.5 + q * 0.12, rz: 0.72 }, () => j.turned([[0.15, -0.06], [0.23, 0.2], [0.23, 0.26], [0.15, 0.25], [0.1, 0]], [0xa9b4d8, 0xd5dcf2, 0xd5dcf2, 0x2c2f52], {}, 14)); }
  // Bezorgd worden ze niet: de stapel pakjes groeit al jaren.
  crate(j, { x: -4.05, z: 0.95, ry: 0.15 }, { w: 1.05, h: 0.8, d: 0.8, hex: 0xd9a066 }); parcel(0xc98b52, RED, 0.82, 0.56)(j, { x: -4.0, y: 0.8, z: 0.95, ry: -0.2 }); parcel(0xe2b27a, GREEN, 0.6, 0.42)(j, { x: -4.12, y: 1.36, z: 0.93, ry: 0.35 }); j.blob(V(-4.35, 0.98, 1.34), [0.2, 0.13, 0.05], () => new Color(0x7ed957), { n: 4, m: 8 });
  b.note('vandaag besteld,\nooit in huis', { x: 4.25, y: 1.3, z: 0.1, rz: 0.04 }, 1.7, 0.72, WHITE, '#c23a2b'); pole(j, 1.2, { x: 4.25, z: 0.02 }, 0.07, WOOD);

  // Stopwatch waarvan de wijzer amper vooruitkomt
  const clock = V(-2.05, 3.55, 0.95); j.at({ x: clock.x, y: clock.y, z: clock.z, rx: -0.1 }, () => { j.slab(disc(0.62, 24), 0.2, YELLOW, {}, 0.06); j.slab(disc(0.5, 24), 0.22, WHITE, {}, 0.01); j.block(0.2, 0.2, 0.16, YELLOW, { y: 0.7 }, 0.04); j.block(0.32, 0.12, 0.2, RED, { y: 0.84 }, 0.03); for (let i = 0; i < 12; i++) j.block(0.05, i % 3 ? 0.08 : 0.14, 0.02, IRON, { x: Math.sin(i / 12 * TAU) * 0.4, y: Math.cos(i / 12 * TAU) * 0.4, z: 0.115, rz: -i / 12 * TAU }, 0.005); });
  const needle = new Joiner(); needle.block(0.08, 0.46, 0.05, RED, { y: 0.15 }, 0.02); needle.slab(disc(0.08, 12), 0.08, RED, {}, 0.02); const hand = new Mesh(needle.build(), MAT.prop); hand.position.copy(clock).add(V(0, 0.02, 0.15)); hand.rotation.x = -0.1; let puffed = 0; const smoke = new Vector3();
  return {
    parts: [hand], pace: 0.45, chores: [
      { x: -0.9, act: 'work', for: 9 }, { x: 0.8, act: 'idle', for: 7 }, { x: 0.8, act: 'sleep', for: 14 }, { x: -0.2, yaw: Math.PI, act: 'work', for: 9 },
    ],
    run(time) {
      // Aarzelt, tikt één streepje verder, en moet daar weer van bijkomen.
      const n = Math.floor(time / 6), t = time % 6; hand.rotation.z = -(n + (t > 5.2 ? 1 - Math.exp(-(t - 5.2) * 9) * Math.cos((t - 5.2) * 22) : -0.06 * Math.max(0, t - 4.2))) * TAU / 12;
      const beat = Math.floor(time / 4.6); if (beat !== puffed) { puffed = beat; if (!reducedMotion()) kit.puffs.burst(root.localToWorld(smoke.set(pipe.x - 0.14, pipe.y + 0.16, pipe.z)), { count: 1, size: 0.34, speed: 0.12, up: 0.35, life: 2.6, ring: 0.02, drag: 0.4 }); }
    },
  };
}
