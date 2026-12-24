import { CatmullRomCurve3, Color, Group, Mesh, type Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { gloss, MAT } from '../../materials';
import { CREAM, DARK, RED, stool, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner, rounded } from '../../stationKit';
import { bench, during, ease, raise } from './bench';
import { cloth } from './theater';

/** Warm water: een heldere rand, trage lichtvlekken, en strepen waar het over de rand valt. */
const WATER = gloss(0.14, 0, { glow: 0.16, colorGLSL: `if (abs(vWN.y) > .6) { float w = sin(vWP.x*2.6 + uTime*.7 + sin(vWP.z*2.1))*sin(vWP.z*3.1 - uTime*.55 + vWP.x); diffuseColor.rgb += vec3(.16,.13,.10)*smoothstep(.52,.58,w); }
  else diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .75*smoothstep(.55,.62, sin(vWP.y*5. + uTime*5. + sin(vWP.x*7. + vWP.z*7.)*1.6)*.5+.5)); ` });
const FOAM = 0xf2fffa, PALE = 0xa6f5dc, POOL = 0x4fdcbc, DEEP = 0x26c0aa, BAMBOO = 0xd8e06a;

interface Basin { x: number; y: number; z: number; rx: number; rz: number; foot: number; turn: number }
/** Eén keer rond: hoeveel de rand op hoek `a` van een ovaal afwijkt. */
const bulge = (b: Basin, a: number) => 1 + 0.07 * Math.sin(2 * a + b.turn) + 0.04 * Math.sin(3 * a + b.turn * 2);
/** Bekken van kalksteen met een dikke, gladde lip, zoals warm water het zelf maakt. */
function basin(j: Joiner, water: Joiner, b: Basin) {
  const down = b.y - b.foot, side = new CatmullRomCurve3([[-0.24, -0.3], [-0.16, -0.02], [-0.03, 0.12], [0.12, 0.13], [0.24, 0.02], [0.27, -0.14], [0.19, -0.32], [0.27, -0.5], [0.3, -0.68], [0.2, -0.92], [0.28, -1.12], [0.34, -1.4], [0.3, -down]].filter(([, y]) => y >= -down).map(([o, y]) => V(o, y, 0)));
  const ring = (a: number, o: number, y: number) => V(b.x + Math.cos(a) * (b.rx * bulge(b, a) + o), b.y + y, b.z + Math.sin(a) * (b.rz * bulge(b, a) + o));
  cloth(j, 44, 22, (u, v) => { const p = side.getPoint(Math.min(1, Math.max(0, v))); return ring(-u * Math.PI * 2, p.x, p.y); }, (_, v) => { const y = -side.getPoint(v).y; return y < 0.12 ? 0xfffbf0 : y < 0.42 ? CREAM : y < 0.8 ? 0xf6dfcf : 0xe6c8d0; });
  const up = V(0, 1, 0), rings = [[1.02, FOAM], [0.93, FOAM], [0.925, PALE], [0.82, PALE], [0.815, POOL], [0.55, POOL], [0.545, DEEP], [0, DEEP]] as const, n = 40, ids = rings.map(([k, hex]) => Array.from({ length: n }, (_, i) => water.vertex(ring(i / n * Math.PI * 2, 0, -0.03).sub(V(b.x, 0, b.z)).multiply(V(k, 1, k)).add(V(b.x, 0, b.z)), up, new Color(hex))));
  for (let r = 0; r < ids.length - 1; r++) for (let i = 0; i < n; i++) { const k = (i + 1) % n; water.triangle(ids[r][i], ids[r + 1][i], ids[r][k]); water.triangle(ids[r][k], ids[r + 1][i], ids[r + 1][k]); }
}
/** Een brede tong water die over de lip van het ene bekken in het andere zakt. */
function spill(water: Joiner, points: readonly Vector3[], wide: number) {
  const path = new CatmullRomCurve3([...points]), flow = points[points.length - 1].clone().sub(points[0]).setY(0).normalize(), across = V(flow.z, 0, -flow.x), c = new Color(PALE), n = 16, m = 12, d = V(0, 0, 0), out = V(0, 0, 0); let last: number[] | null = null;
  for (let i = 0; i <= n; i++) {
    const p = path.getPoint(i / n), w = wide * (0.86 + 0.2 * i / n); path.getTangent(i / n, d); out.crossVectors(across, d).normalize();
    const row = Array.from({ length: m }, (_, k) => { const a = k / m * Math.PI * 2; return water.vertex(p.clone().addScaledVector(across, Math.cos(a) * w).addScaledVector(out, Math.sin(a) * 0.09), across.clone().multiplyScalar(Math.cos(a) * 0.09).addScaledVector(out, Math.sin(a) * w).normalize(), c); });
    if (last) for (let k = 0; k < m; k++) { const q = (k + 1) % m; water.triangle(last[k], last[q], row[k]); water.triangle(row[k], last[q], row[q]); }
    last = row;
  }
}

/** Zoveel seconden duurt het tot het bamboe vol is en kantelt; alles eromheen telt vanaf dat moment. */
const ROUND = 11.5, TIP = 7;

/**
 * De warme bron: drie bekkens van kalk tegen de rots, met een vonk die het water op temperatuur houdt. Een kokko doezelt
 * onder een kantelend bamboe, en krijgt elke ronde de volle laag.
 */
export function buildSpring(kit: Kit) {
  const o = V(-36.4, 6, -45.9), p = kit.place(o.x, o.z, 5, { y: 7.5 }), b = bench(), { j, lit } = b, water = new Joiner(), at = (x: number, y: number, z: number) => V(x, y, z).add(o);
  const low: Basin = { x: -1.5, y: 0.8, z: 0.3, rx: 1.95, rz: 1.02, foot: -0.8, turn: 0.4 }, mid: Basin = { x: 1.55, y: 1.7, z: -0.2, rx: 1.3, rz: 0.92, foot: -0.6, turn: 2 }, top: Basin = { x: -0.35, y: 2.85, z: -1.45, rx: 0.95, rz: 0.68, foot: 0.4, turn: 4 };
  for (const q of [low, mid, top]) basin(j, water, q);
  spill(water, [V(0.1, 2.84, -1.35), V(0.42, 2.99, -1.05), V(0.62, 2.72, -0.86), V(0.8, 1.68, -0.62)], 0.3);
  spill(water, [V(-0.62, 2.84, -1.2), V(-0.7, 2.99, -0.78), V(-0.74, 2.7, -0.56), V(-0.78, 0.76, -0.4)], 0.36);
  spill(water, [V(0.85, 1.69, 0.3), V(0.62, 1.84, 0.56), V(0.42, 1.55, 0.68), V(0.2, 0.76, 0.72)], 0.32);

  // Bord met drie sliertjes stoom, krukje met handdoeken, en een stenen lantaarn
  j.turned([[0.15, -0.3], [0.13, 1.1], [0, 1.12]], WOOD, { x: 0.75, z: 1.35 }, 10); j.slab(rounded(1.24, 1.06, 0.34), 0.14, WOOD, { x: 0.75, y: 1.5, z: 1.4, rx: -0.08 }, 0.05); j.slab(rounded(1.04, 0.86, 0.26), 0.2, CREAM, { x: 0.75, y: 1.5, z: 1.4, rx: -0.08 }, 0.03);
  for (const x of [-0.26, 0, 0.26]) j.tube((t) => V(0.75 + x + 0.055 * Math.sin(t * 6.3), 1.24 + t * (x ? 0.44 : 0.54), 1.53 - t * 0.045), (t) => 0.055 * Math.sin(Math.PI * (0.12 + 0.76 * t)) + 0.012, () => new Color(RED), 10, 7);
  stool(j, { x: -0.55, y: -0.18, z: 1.45 }, WOOD); [WHITE, RED, WHITE].forEach((hex, i) => j.block(0.46 - i * 0.03, 0.12, 0.34, hex, { x: -0.55 + (i - 1) * 0.02, y: 0.35 + i * 0.115, z: 1.45, ry: i * 0.16 - 0.1 }, 0.05));
  j.at({ x: 3, y: 0.18, z: 0.85 }, () => { j.turned([[0.36, -0.4], [0.34, 0.1], [0.2, 0.2], [0.18, 0.5], [0.36, 0.6], [0.36, 0.7], [0, 0.71]], [0x8a7bb0, 0x9d8bb8, 0x9d8bb8, 0xb3a3cc], {}, 14); for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) j.block(0.09, 0.5, 0.09, 0x9d8bb8, { x: x * 0.25, y: 0.94, z: z * 0.25 }, 0.02); j.turned([[0.54, 1.16], [0.56, 1.24], [0.32, 1.44], [0.1, 1.54], [0, 1.66]], [0x8a7bb0, 0x9d8bb8, 0xb3a3cc], {}, 14); });
  lit.block(0.46, 0.46, 0.46, 0xffd884, { x: 3, y: 1.12, z: 0.85 }, 0.05);

  // Bamboe: twee palen met een as, en een vaste goot die het vult
  const knots = (path: (t: number) => Vector3, r: number, n: number, to: Joiner) => to.tube(path, (t) => r * (1 + 0.2 * Math.max(0, 1 - Math.abs((t * n) % 1 - 0.5) * 14)), (t) => new Color(BAMBOO).multiplyScalar(0.9 + 0.14 * ((t * n | 0) % 2)), n * 7, 10), axle = V(3.05, 3.05, -0.55);
  for (const z of [-0.26, 0.26]) knots((t) => V(axle.x, -0.3 + t * (axle.y + 0.55), axle.z + z), 0.1, 4, j); j.turned([[0.06, -0.34], [0.06, 0.34]], DARK, { x: axle.x, y: axle.y, z: axle.z, rx: Math.PI / 2 }, 8);
  knots((t) => V(4.5 - t * 1.15, 4.75 - t * 0.87, -2.5 + t * 1.9), 0.15, 3, j); water.tube((t) => V(3.36 - t * 0.02, 3.86 - t * 0.6, -0.62), () => 0.06, () => new Color(PALE), 4, 8);
  raise(p, b, o); const pools = new Mesh(water.build(), WATER); pools.position.copy(o); pools.receiveShadow = true; p.add(pools);

  const pipe = new Group(), cane = new Joiner(); knots((t) => V(0.62 - t * 1.98, 0, 0), 0.17, 3, cane); cane.slab(disc(0.12, 12), 0.05, DARK, { x: -1.37, ry: Math.PI / 2 }, 0.02);
  const tube = new Mesh(cane.build(), MAT.prop); tube.castShadow = true; pipe.add(tube); pipe.position.copy(o).add(axle); p.add(pipe);
  const gush = new Joiner(); gush.turned([[0, -0.5], [0.13, -0.44], [0.2, -0.2], [0.17, 0.05], [0.07, 0.4], [0, 0.55]], [PALE, FOAM, PALE, PALE, PALE], {}, 12); const blob = new Mesh(gush.build(), WATER); p.add(blob);
  const fowl = new Joiner(); fowl.blob(V(0, 0.13, 0), [0.24, 0.17, 0.3], () => new Color(YELLOW), { n: 7, m: 12 }); fowl.blob(V(0, 0.38, 0.14), 0.17, () => new Color(YELLOW), { n: 7, m: 12 }); fowl.blob(V(0, 0.35, 0.32), [0.09, 0.04, 0.1], () => new Color(0xff8a1f), { n: 5, m: 8 }); fowl.blob(V(0, 0.24, -0.28), [0.09, 0.06, 0.13], () => new Color(YELLOW), { n: 5, m: 8 }); for (const s of [-1, 1]) fowl.blob(V(s * 0.075, 0.43, 0.275), 0.028, () => new Color(0x1d2b53), { n: 4, m: 6 });
  const duck = p.detail(new Mesh(fowl.build(), MAT.solid), 34);

  const { life, puffs } = kit, dozer = life.add('kokko', { at: at(1.62, mid.y - 0.3, -0.12), yaw: 0.1, act: 'sleep', look: 0, scale: 0.95 }), guests = [life.add('pinguin', { at: at(-2.35, low.y - 0.5, 0.2), yaw: 0.45, act: 'sit', look: 0 }), life.add('zeehond', { at: at(-0.62, low.y - 0.34, 0.42), yaw: -0.15, act: 'sit', look: 1, scale: 0.92 })];
  life.add('vonk', { at: at(-0.2, top.y + 0.1, -0.86), yaw: 0.15, act: 'sit', look: 0, scale: 0.8 });
  const crown = at(1.62, mid.y + 0.75, -0.12), steam = [at(-0.6, 3.1, -1.3), at(-1.9, 1, 0.1), at(1.4, 1.95, -0.4)]; let was = 0, puff = 0;
  p.animate((dt, time) => {
    const t = time % ROUND, calm = reducedMotion(), hit = TIP + 0.42;
    // Vullen gaat in hapjes, kantelen in één keer, en terug met een tik en twee stuiters
    const fill = Math.floor(during(t, 0, TIP) * 7) + ease(during((t * 7 / TIP) % 1, 0, 0.3)), tip = ease(during(t, TIP, TIP + 0.26)), back = during(t, TIP + 1.05, TIP + 1.4), knock = t > TIP + 1.4 ? Math.exp(-(t - TIP - 1.4) * 5) * Math.abs(Math.sin((t - TIP - 1.4) * 9)) * 0.16 : 0;
    pipe.rotation.z = -0.36 + Math.min(7, fill) * 0.026 + (tip - back * back) * 0.86 - (back ? 0.182 * back : 0) + knock;
    const fall = during(t, TIP + 0.16, hit); blob.visible = fall > 0 && fall < 1; blob.position.copy(crown).add(V(0, 0.9 * (1 - fall * fall), 0)); blob.scale.set(1, 0.8 + fall * 0.7, 1);
    if (was < hit && t >= hit) { puffs.burst(crown, { count: 8, size: 0.16, speed: 2, up: 1.6, ring: 0.2, life: 0.5, color: 0xbdf5ee }); dozer.act = 'idle'; dozer.emote('uitroep', 1.2); if (!calm) dozer.hop(0.3); }
    if (was < hit + 0.7 && t >= hit + 0.7) for (const g of guests) g.emote('lach', 1.6);
    if (t < 0.6 && was > t) dozer.act = 'sleep'; else if (was < hit + 1.8 && t >= hit + 1.8) dozer.act = 'sit';
    for (const g of guests) g.watch = t > TIP - 1.6 && t < hit + 1.6 ? crown : null;
    duck.position.copy(o).add(V(-1.68 + Math.cos(time * 0.13) * 0.36, low.y - 0.06 + Math.sin(time * 1.7) * 0.02, 0.62 + Math.sin(time * 0.21) * 0.16)); duck.rotation.set(Math.sin(time * 1.3) * 0.06, time * 0.13 + 1.2, Math.sin(time * 1.7) * 0.06);
    if ((puff -= dt) < 0) { puff = 1.1 + Math.random() * 0.9; const n = Math.random() < 0.6 ? 0 : 1 + Math.floor(Math.random() * 2); puffs.burst(steam[n], { count: n ? 2 : 3, size: 0.32, speed: 0.12, up: 0.6, life: 2.2, ring: 0.2, drag: 0.3 }); }
    was = t;
  });
}
