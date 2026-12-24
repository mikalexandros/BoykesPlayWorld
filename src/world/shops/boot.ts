import { Color, Vector3 } from 'three';
import { clamp, lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { goods } from '../goods';
import { barrel, deck, IRON, PILE, pole, rope, shade, WHITE, WOOD, YELLOW } from '../props';
import { V } from '../sculpt';
import { disc } from '../stationKit';
import { canopy, counter, inside, jar, lamp, parcel, packed, ring, shelf, skin, tin, WARM, type Bench, type Thing, type Works } from './front';

const DARK = 0x7d4a2d, SEA = -1;
/** De romp: `u` van de boeg links naar de spiegel rechts, `v` van onder water tot het boord, `s` van bakboord naar stuurboord. */
const beam = (u: number) => 1.62 * Math.min(1, u / 0.34) ** 0.6, sheer = (u: number) => 0.58 + 1.5 * Math.max(0, 1 - u / 0.36) ** 1.7 + 0.24 * Math.max(0, (u - 0.8) / 0.2) ** 1.5;
const hull = (u: number, v: number, s: number) => V(lerp(lerp(-3, -4.6, v), 2.44, u), lerp(SEA - 0.5, sheer(u), v), -0.13 + s * beam(u) * (0.72 + 0.28 * v ** 0.7));

const GOUD = 0xffc61a;
/** Buit voor op de plank: een beker, stapeltjes munten en opgerolde kaarten. */
const cup: Thing = (j, f) => j.turned([[0.14, 0], [0.13, 0.04], [0.04, 0.08], [0.045, 0.16], [0.16, 0.24], [0.18, 0.4], [0.15, 0.4], [0.11, 0.26], [0, 0.24]], GOUD, f, 12);
const coins: Thing = (j, f) => j.at(f, () => [[-0.17, 0.02, 3], [0, -0.04, 6], [0.16, 0.05, 4]].forEach(([x, z, n]) => { for (let i = 0; i < n; i++) j.turned([[0.09, 0], [0.09, 0.05], [0, 0.05]], [0xffb81a, 0xffd84a][i % 2], { x: x + 0.012 * Math.sin(i * 2.6), y: i * 0.052, z }, 10); }));
const maps: Thing = (j, f) => j.at(f, () => [[-0.1, 0.09], [0.1, 0.09], [0.01, 0.255]].forEach(([x, y], i) => { j.turned([[0.09, -0.2], [0.09, 0.2], [0.055, 0.2], [0.05, 0.17], [0, 0.17]], [0xfff1d4, 0xfff1d4, 0xfff1d4, 0xd9b98a, 0xd9b98a], { x, y, rx: Math.PI / 2 }, 12); j.turned([[0.096, -0.03], [0.096, 0.03]], [0xef4a3c, 0x1789e6, 0x35b45a][i], { x, y, z: 0.09, rx: Math.PI / 2 }, 12); }));

/** Handelsbootje aan de steiger: links de boeg met een zeil, rechts het achterdek waar de klant aan boord kijkt, en op het dak de buit. */
export function boot(b: Bench): Works {
  const { j, lit, root, kit } = b; root.position.y += -SEA;
  for (const s of [-1, 1]) for (const [v0, v1, hex] of [[0, 0.5, DARK], [0.5, 0.66, YELLOW], [0.66, 1, shade(DARK, 1.18)]] as const) skin(j, [0, 1], [v0, v1], 18, 2, (u, v) => hull(u, v, s), hex, -s);
  for (const s of [-1, 1]) j.tube((t) => hull(t, 1, s), () => 0.11, () => new Color(WHITE), 20, 8);
  skin(j, [-1, 1], [0, 1], 6, 3, (s, v) => hull(1, v, s), shade(DARK, 1.1), -1); j.tube((t) => hull(1, 1, t * 2 - 1), () => 0.11, () => new Color(WHITE), 8, 8);
  // Voordek
  for (let i = 0; i < 5; i++) skin(j, [i * 0.074 + 0.02, (i + 1) * 0.074 + 0.012], [-1, 1], 1, 4, (u, s) => hull(u, 1, s * 0.94).add(V(0, -0.08, 0)), shade(WOOD, [1.06, 0.96, 1.1][i % 3]), -1);

  // Kajuit
  inside(b, { hex: 0x9ad6c6 }); for (const s of [-1, 1]) j.block(0.14, 3.2, 1.3, shade(DARK, 1.35), { x: s * 2.22, y: 2.15, z: -0.86 }, 0.04, 1);
  j.block(4.9, 0.17, 1.75, shade(WOOD, 1.04), { y: 3.88, z: -0.78 }, 0.05);
  shelf(lit, { y: 1.78, z: -1.16 }, 4.1, [maps, cup, jar(0x5ec8e0), parcel(0xff7a4d, WHITE), coins, jar(0xff9ab8), cup]);
  shelf(lit, { x: -0.75, y: 2.52, z: -1.16 }, 2.6, [parcel(0x7ed957, WHITE, 0.5, 0.36), tin(0x1789e6), parcel(GOUD, 0xef4a3c, 0.46, 0.3)]);
  // Door de patrijspoort kijkt een vis wat het allemaal kost.
  const port = { x: 1.34, y: 2.72, z: -1.37 }; lit.slab(disc(0.44, 22), 0.07, 0x55c4f0, port, 0.01); ring(lit, 0.46, 0.08, GOUD, { ...port, rx: Math.PI / 2 });
  lit.at({ ...port, z: -1.33, rz: 0.12 }, () => { const orange = () => new Color(0xff8a3c); lit.blob(V(-0.05, 0, 0), [0.24, 0.19, 0.06], orange, { n: 7, m: 12 }); for (const s of [-1, 1]) lit.blob(V(0.24, s * 0.09, 0), [0.11, 0.08, 0.03], orange, { n: 4, m: 7 }); lit.blob(V(-0.13, 0.05, 0.05), 0.075, () => new Color(WHITE), { n: 5, m: 8 }); lit.blob(V(-0.14, 0.05, 0.11), 0.038, () => new Color(0x1d2b53), { n: 4, m: 7 }); });
  counter(j, { hex: YELLOW, front: null }); canopy(lit, YELLOW);
  for (const s of [-1, 1]) pole(j, 2.5, { x: s * 2.2, y: 0.72, z: 0.8 }, 0.09, WHITE); lamp(b, { x: 2.52, y: 2.86, z: 0.86 }, 0x1789e6);
  b.sign('Boot & Buit', { x: -0.35, y: 4.26, z: 0.02, rx: -0.16 }, 2.7, 0.7, 0x1789e6);
  // Schatkist met het deksel open; de gem is de buit.
  const chest = { x: 1.55, y: 3.97, z: -0.78, ry: -0.12 };
  j.at(chest, () => {
    j.block(1.5, 0.66, 0.92, 0xb06a35, { y: 0.33 }, 0.06, 0.96); j.at({ y: 0.66, z: -0.44, rx: -1.15 }, () => { j.block(1.5, 0.3, 0.92, 0xb06a35, { y: 0.15, z: 0.46 }, 0.12); for (const x of [-0.6, 0.6]) j.block(0.16, 0.34, 0.96, YELLOW, { x, y: 0.15, z: 0.46 }, 0.05); });
    for (const x of [-0.6, 0.6]) j.block(0.16, 0.7, 0.98, YELLOW, { x, y: 0.33 }, 0.04, 0.97); j.block(0.26, 0.3, 0.08, YELLOW, { y: 0.52, z: 0.48 }, 0.04);
    lit.at(chest, () => { for (let i = 0; i < 13; i++) lit.turned([[0.13, 0], [0.13, 0.05], [0, 0.05]], [0xffb81a, 0xffd84a][i % 2], { x: Math.sin(i * 2.4) * 0.54, y: 0.62 + (i % 3) * 0.05, z: Math.cos(i * 1.7) * 0.28, rx: Math.sin(i) * 0.5, rz: Math.cos(i * 2.1) * 0.5 }, 10); });
  }); b.gem.position.set(1.55, 4.86, -0.78);

  // Mast met een loggerzeil boven de boeg; erop de vlag van de zaak.
  pole(j, 5.5, { x: -1.75, y: 0.8, z: -1.12, rz: 0.03 }, 0.13, shade(WOOD, 0.95));
  const sail: readonly Vector3[] = [V(-4.55, 3.5, -0.42), V(-2.0, 3.98, -0.5), V(-1.5, 6.2, -0.5), V(-4.0, 5.35, -0.42)], cloth = (u: number, v: number) => sail[0].clone().lerp(sail[1], u).lerp(sail[3].clone().lerp(sail[2], u), v).add(V(0, 0, 0.42 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI)));
  for (let i = 0; i < 4; i++) skin(j, [i / 4, (i + 1) / 4 - 0.006], [0, 1], 3, 8, cloth, [0xfff6e2, 0xffeccb][i % 2]);
  for (const [p, q, r] of [[sail[0], sail[1], 0.07], [sail[3], sail[2], 0.09]] as const) j.tube((t) => p.clone().lerp(q, t * 1.12 - 0.06).add(V(0, 0, -0.06)), () => r, () => new Color(shade(WOOD, 0.9)), 3, 8);
  const mid = cloth(0.52, 0.52), face = disc(0.5, 20); j.at({ x: mid.x, y: mid.y, z: mid.z + 0.01, rz: 0.2 }, () => {
    for (const s of [-1, 1]) j.slab([[-0.86, -0.07], [0.86, -0.07], [0.86, 0.07], [-0.86, 0.07]], 0.05, YELLOW, { rz: s * 0.62, y: -0.1 }, 0.02);
    j.slab(face.map(([x, y]) => [x, y * 0.94] as const), 0.07, 0x9a6238, { z: 0.02 }, 0.02); for (const [x, y, r] of [[-0.18, 0.1, 0.1], [0.18, 0.1, 0.1], [0, -0.16, 0.07]]) j.slab(disc(r, 10), 0.03, 0x3c2117, { x, y, z: 0.07 }, 0.005);
  });
  // Kachelpijp
  const pipe = V(-0.75, 5.05, -1.2); j.turned([[0.13, 0], [0.13, 0.85], [0.22, 0.85], [0.22, 0.98], [0.12, 1]], IRON, { x: pipe.x, y: 4, z: pipe.z }, 12);

  // De steiger waar de klant op staat, met een meerpaal
  deck(j, { x: 3.25, z: 2.05 }, 1.5, 3.1, 1.7); pole(j, 2.3, { x: 3.86, y: -1.5, z: 0.62 }, 0.17, PILE); rope(j, V(3.86, 0.62, 0.62), V(2.44, 0.72, 0.3), 0.22, 0.05); ring(j, 0.19, 0.05, 0xf3dfb4, { x: 3.86, y: 0.6, z: 0.62 });
  // Patrijspoorten, vlak op de romp
  for (const u of [0.13, 0.24]) { const at = hull(u, 0.8, 1), to = hull(u + 0.01, 0.8, 1).sub(hull(u - 0.01, 0.8, 1)), f = { x: at.x, y: at.y, z: at.z, ry: Math.atan2(to.x, to.z) - Math.PI / 2, rx: 0.12 }; j.slab(disc(0.25, 16), 0.12, YELLOW, f, 0.03); lit.slab(disc(0.17, 14), 0.14, WARM, f, 0.02); }
  barrel(j, { x: -2.75, y: 1.12, z: -0.5 }, { r: 0.34, h: 0.8, hex: shade(WOOD, 0.94) });
  // Gezocht: de meeuw, die er zelf bovenop zit.
  const post = { x: -3.42, y: 1.22, z: 0.36, ry: 0.16 }; j.at(post, () => { pole(j, 1.2, { z: -0.08 }, 0.07, WOOD); });
  b.note('GEZOCHT', { ...post, y: 2.62 }, 1.14, 0.38, 0xffe9bd, '#c23a2b'); b.note('beloning:\n1 vis', { ...post, y: 1.98 }, 1.14, 0.8, 0xffe9bd);
  const [gull] = packed(goods('meeuw')), perch = new Vector3(post.x, 3.14, post.z); gull.position.copy(perch);

  const smoke = new Vector3(); let puffed = 0;
  return {
    parts: [gull], deck: true, chores: [
      { x: -1.2, act: 'work', for: 5 }, { x: 1.3, yaw: Math.PI, act: 'work', for: 5 }, { x: 0.4, act: 'work', hold: 'bezem', for: 6 }, { x: 1.7, act: 'idle', for: 5 }, { x: -1.5, act: 'sleep', for: 10 }, { x: 0, act: 'dance', for: 4 },
    ],
    run(time) {
      // De boot wiegt om zijn loopplank: daar staat de klant stil.
      const calm = reducedMotion(), roll = calm ? 0 : Math.sin(time * 0.9) * 0.016 + Math.sin(time * 0.53) * 0.008; root.rotation.z = roll; root.position.y = b.home.y - Math.sin(roll) * 3.1;
      // De meeuw kijkt links, rechts, en verzet dan een pootje.
      const t = time % 7, turn = t < 2.4 ? -0.5 : t < 4.6 ? 0.6 : 0.1; gull.rotation.y += (turn - gull.rotation.y) * 0.14; const k = clamp((t - 6.3) / 0.5); gull.position.y = perch.y + (calm ? 0 : Math.sin(k * Math.PI) * 0.22);
      const beat = Math.floor(time / 3.4); if (beat !== puffed) { puffed = beat; if (!calm) kit.puffs.burst(root.localToWorld(smoke.copy(pipe)), { count: 2, size: 0.3, speed: 0.25, up: 1, life: 1.7, ring: 0.06, drag: 0.4 }); }
    },
  };
}
