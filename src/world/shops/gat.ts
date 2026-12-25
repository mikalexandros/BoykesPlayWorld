import { Color, Mesh, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp, lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { MAT } from '../materials';
import { BEAM, BLUE, crate, IRON, shade, TEAL, WHITE, WOOD } from '../props';
import { V } from '../sculpt';
import { Joiner, type Fit } from '../stationKit';
import { canopy, counter, crystal, FLOOR, inside, jar, shelf, skin, type Bench, type Thing, type Wall, type Works } from './front';

const CYAN = 0x6aa9dc, PINK = 0xd6e7f4, DIRT = 0x8a7257;
/** Van zijn plek in de grot naar de heuvel erboven: daar staat hij zolang de kaart open is, want dan zit het dak dicht. */
const HILL = V(3.6, 7.8, 1.2);

/** Molshoop met een gat erin. Zo gaat dat als je op de gok graaft. */
function hole(j: Joiner, f: Fit, r: number) {
  j.at(f, () => {
    j.turned([[r * 1.7, -0.05], [r * 1.35, 0.16], [r * 1.12, 0.34], [r * 0.95, 0.36], [r * 0.84, 0.26], [r * 0.8, 0]], [shade(DIRT, 0.9), DIRT, shade(DIRT, 1.12), shade(DIRT, 1.05), 0x473431], {}, 16); j.turned([[r * 0.86, 0.1], [0, 0.1]], 0x22272e, {}, 14);
    for (let i = 0; i < 8; i++) { const a = i * 2.4; j.blob(V(Math.sin(a) * r * (1.3 + (i % 3) * 0.2), 0.12, Math.cos(a) * r * (1.3 + (i % 3) * 0.2)), 0.12 + (i % 3) * 0.05, () => new Color(shade(DIRT, 0.92 + (i % 3) * 0.1)), { n: 4, m: 7, wob: 0.3, seed: i }); }
  });
}

/** Trosje kristal voor op de plank. */
const gem = (hex: number, s = 1): Thing => (j, f) => j.at(f, () => { for (const [x, h, lean] of [[0, 0.5, 0.04], [0.13, 0.32, -0.35], [-0.12, 0.26, 0.4]]) crystal(j, { x: x * s, rz: lean }, 0.1 * s, h * s, hex); });
/** Doorsnee van de grond: golvende lagen, met een ammoniet en een visgraat die hij onderweg tegenkwam. */
const strata: Wall = (j, w, h) => {
  const hexes = [0xad8453, 0xd1a46d, 0xe2bc8d, 0xc79a63, 0xecd7b1, 0xd6a871], edge = (k: number, x: number) => (k === 0 ? 0 : k === hexes.length ? h : h * (k / hexes.length) + 0.09 * Math.sin(x * 1.3 + k * 2.1) + 0.04 * Math.sin(x * 3.1 + k)); hexes.forEach((hex, k) => skin(j, [-w / 2, w / 2], [0, 1], 14, 2, (x, v) => V(x, lerp(edge(k, x), edge(k + 1, x), v), 0.05 + 0.03 * Math.sin(v * Math.PI)), hex));
  const bone = () => new Color(0xfcf9f5); j.at({ x: 1.38, y: 1.2, z: 0.1, rz: 0.4 }, () => j.tube((t) => { const a = t * 13, r = 0.06 + 0.42 * t; return V(Math.cos(a) * r, Math.sin(a) * r, 0); }, (t) => 0.035 + 0.075 * t, (t) => new Color(Math.floor(t * 26) % 2 ? 0xf6eee5 : 0xe4c6a1), 44, 6));
  j.at({ x: -1.15, y: 0.62, z: 0.09, rz: -0.12 }, () => { j.tube((t) => V(-0.42 + t * 0.8, 0, 0), () => 0.03, bone, 2, 6); for (let i = 0; i < 4; i++) j.tube((t) => V(-0.2 + i * 0.15 - Math.abs(t - 0.5) * 0.16, (t - 0.5) * (0.42 - i * 0.07), 0), () => 0.024, bone, 4, 5); j.blob(V(-0.46, 0, 0), [0.14, 0.13, 0.05], bone, { n: 5, m: 9 }); j.blob(V(-0.5, 0.03, 0.04), 0.035, () => new Color(0x82623b), { n: 3, m: 6 }); for (const s of [-1, 1]) j.tube((t) => V(0.36 + t * 0.16, s * t * 0.16, 0), () => 0.03, bone, 2, 5); });
};

/** Winkel in de grotwand: mijnhout, twee volle kratten als toonbank en kristallen als lamp. De mol groef er een paar keer naast. */
export function gat(b: Bench): Works {
  const { j, lit, root, kit } = b, rock = (hex: number) => { const low = new Color(shade(hex, 0.72)), high = new Color(shade(hex, 1.22)); return (t: number) => high.clone().lerp(low, t); };
  // Rotsblokken rond de opening, elk een beetje anders
  for (const [x, y, z, w, h, d, hex] of [[-3.15, 1.3, -1, 1.15, 1.9, 1.15, 0x6192ba], [-2.95, 3.5, -1.05, 1.2, 1.15, 1.1, 0x5484ab], [3.2, 1.2, -1.15, 1.05, 1.8, 1.05, 0x5a8ab1], [3, 3.4, -1.05, 1.15, 1.2, 1.1, 0x6496be], [-1.75, 4.6, -1, 1.35, 1, 1.05, 0x6192ba], [0.3, 4.3, -1.25, 1.5, 0.85, 1, 0x5484ab], [2.2, 4.45, -1, 1.2, 0.95, 1, 0x5d8db5]] as const) j.blob(V(x, y, z), [w, h, d], rock(hex), { n: 9, m: 14, wob: 0.13, seed: x * 3 + y });
  // Mijnhout
  for (const s of [-1, 1]) { j.block(0.36, 3.75, 0.38, BEAM, { x: s * 2.42, y: 1.87, z: -0.05, rz: s * 0.025 }, 0.07, 1.06); j.block(0.24, 1.1, 0.24, shade(BEAM, 0.88), { x: s * 2.02, y: 3.32, z: -0.05, rz: s * -0.8 }, 0.05, 1); }
  j.block(5.7, 0.42, 0.46, shade(BEAM, 1.06), { y: 3.86, z: -0.02, rz: -0.012 }, 0.08, 1); for (const x of [-2.4, 2.4]) j.block(0.12, 0.5, 0.52, IRON, { x, y: 3.86, z: -0.02 }, 0.03, 1);
  inside(b, { hex: 0xe15647, wall: strata });
  shelf(lit, { x: -0.72, y: 1.78, z: -1.2 }, 2.7, [gem(CYAN, 1.1), jar(PINK), gem(PINK), gem(0xb3cfe6, 0.9)]);

  // Twee mijnkratten dragen de toonbank; er past net geen kristal meer in
  counter(j, { hex: TEAL, wood: 0xcea97b, front: null });
  for (const x of [-1.1, 1.1]) { crate(j, { x, y: -0.04, z: 0.98 }, { w: 2.1, h: 0.68, d: 1, hex: 0xc69a62 }); j.slab([[-0.26, 0.16], [0, -0.2], [0.26, 0.16], [0.15, 0.26], [-0.15, 0.26]], 0.05, WHITE, { x, y: 0.3, z: 1.47 }, 0.02); }
  crate(j, { x: 3.1, y: -0.06, z: 1.35, ry: -0.22 }, { w: 1.05, h: 0.6, d: 0.8, hex: 0xb98a55 });
  for (const [x, z, r, h, hex, lean] of [[2.82, 1.35, 0.13, 0.62, CYAN, 0.3], [3.1, 1.25, 0.16, 0.8, PINK, -0.05], [3.36, 1.42, 0.12, 0.55, CYAN, -0.35]] as const) crystal(lit, { x, y: 0.42, z, rz: lean }, r, h, hex);
  canopy(lit, TEAL); for (const s of [-1, 1]) j.block(0.15, 2.5, 0.15, BEAM, { x: s * 2.2, y: 1.98, z: 0.8 }, 0.03, 1);
  b.sign('Het Gat in de Markt', { y: 4.36, z: 0.24, rx: -0.12, rz: 0.012 }, 4.1, 0.7, BLUE);
  // Kristallen op de rots en in lantaarns; ze geven het licht van de winkel
  for (const [x, y, z, r, h, hex, lean] of [[-3.5, 4.3, -0.5, 0.2, 0.9, CYAN, 0.35], [-3.15, 4.45, -0.7, 0.26, 1.25, CYAN, 0.12], [-2.85, 4.5, -0.45, 0.16, 0.7, 0xb3cfe6, -0.2], [3.15, 4.3, -0.6, 0.24, 1.05, PINK, -0.2], [3.5, 4.15, -0.4, 0.17, 0.75, PINK, -0.45], [3.95, 0, -0.2, 0.26, 1.1, CYAN, -0.2], [4.25, 0, 0.1, 0.18, 0.7, CYAN, -0.45], [3.75, 0, 0.15, 0.15, 0.5, 0xb3cfe6, 0.2]] as const) crystal(lit, { x, y, z, rz: lean, rx: 0.12 }, r, h, hex);
  for (const [s, hex] of [[-1, PINK], [1, CYAN]] as const) j.at({ x: s * 2.62, y: 2.42, z: 0.86 }, () => { j.block(0.3, 0.06, 0.3, IRON, { y: 0.42 }, 0.02); j.block(0.34, 0.07, 0.34, IRON, { y: -0.08 }, 0.02); j.block(0.05, 0.34, 0.05, IRON, { y: 0.6 }, 0.015); for (const [p, q] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) j.block(0.03, 0.46, 0.03, IRON, { x: p * 0.13, y: 0.17, z: q * 0.13 }, 0.01); lit.at({ x: s * 2.62, y: 2.42, z: 0.86 }, () => crystal(lit, { y: -0.04 }, 0.1, 0.42, hex)); });
  b.gem.position.set(0.3, 5.1, -0.62);

  // Mis, en ook mis
  hole(j, { x: -3.75, z: 1.55 }, 0.56); hole(j, { x: -5, z: 0.5 }, 0.46);
  for (const [text, x, z, w, tilt] of [['mis', -4.55, 1.75, 0.66, 0.08], ['ook mis', -5.75, 0.75, 0.92, -0.1]] as const) { j.block(0.1, 1, 0.08, WOOD, { x, y: 0.45, z: z - 0.07, rz: tilt }, 0.02); b.note(text, { x: x - tilt * 0.8, y: 0.95, z, rz: tilt }, w, 0.42, 0xf8f3ea); }

  // De pijl hangt aan één spijker, en wijst dus geregeld de verkeerde kant op.
  const arrow = new Joiner(), outline = [[-0.62, -0.17], [0.2, -0.17], [0.2, -0.38], [0.68, 0], [0.2, 0.38], [0.2, 0.17], [-0.62, 0.17]] as const;
  arrow.slab(outline, 0.12, WHITE, {}, 0.04); arrow.slab(outline.map(([x, y]) => [x * 0.86 - 0.02, y * 0.7] as const), 0.14, PINK, {}, 0.02); arrow.turned([[0.06, 0], [0.05, 0.05], [0, 0.06]], IRON, { x: -0.4, z: 0.07, rx: Math.PI / 2 }, 8);
  const sign = new Mesh(arrow.build(), MAT.prop); sign.position.set(-2.95, 3.05, 0.5); sign.castShadow = true; let last = 0, thrown = 0, up = 0, seen = 0; const dirt = new Vector3();
  return {
    parts: [sign], chores: [
      { x: 1.2, act: 'work', for: 5 }, { x: -1.2, yaw: Math.PI, act: 'work', for: 4 }, { x: -3.75, z: 1.55, up: -FLOOR, act: 'idle', for: 7, say: 'vraag' }, { x: 0.3, act: 'work', for: 5 }, { x: 0.3, act: 'sleep', for: 9 }, { x: -5, z: 0.5, up: -FLOOR, act: 'idle', for: 7, say: 'vraag' }, { x: 0, act: 'idle', for: 3 },
    ],
    run(time, near) {
      // Als een mol: door het dak omhoog, en weer weg zodra de kaart dichtgaat.
      up = kit.wide ? (reducedMotion() || time - seen > 0.3 ? 1 : Math.min(1, up + (time - seen) * 2.4)) : 0; seen = time; root.position.copy(b.home).addScaledVector(HILL, up * up * (3 - 2 * up));
      // Los: hij zwaait omlaag en blijft bungelen, tot hij een duw terug krijgt.
      const t = reducedMotion() ? 0 : time % 13, fall = 1 - Math.exp(-(t - 6) * 1.5) * Math.cos((t - 6) * 5.4), back = clamp((t - 11) / 0.25); sign.rotation.z = t < 6 ? 0.05 : (-2.5 * fall) * (1 - back) + 0.05; sign.rotation.z += back * 0.3 * Math.exp(-(t - 11.2) * 6) * Math.sin((t - 11.2) * 26);
      const beat = t < 6 ? 0 : t < 11 ? 1 : 2; if (beat !== last) { last = beat; if (beat && near) audio.play(beat > 1 ? 'tick' : 'bonk', -0.3); }
      const dig = Math.floor(time / 4.3); if (dig !== thrown) { thrown = dig; if (!reducedMotion()) kit.puffs.burst(root.localToWorld(dirt.set(-5, 0.4, 0.5)), { count: 4, size: 0.24, speed: 1.4, up: 2.2, life: 0.7, ring: 0.15, drag: 0.6, color: DIRT }); }
    },
  };
}
