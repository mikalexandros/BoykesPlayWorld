import { BufferGeometry, Mesh, PointLight, Vector3 } from 'three';
import { smoothstep } from '../../../core/noise';
import { rock } from '../../flora';
import { merge, placed } from '../../geo';
import type { Kit } from '../../kit';
import { MAT, shared } from '../../materials';
import { V } from '../../sculpt';
import { Joiner } from '../../joiner';
import { butte } from '../kloof/land';
import { Crystals, CRYSTAL, CYAN, CORAL, AQUA, type Look } from './kristal';
import { AMBER, bracket, Glow, LILAC, PINK, TEAL, type Beam } from './licht';
import { NIGHTLIGHT } from './wekker';

/** Grote trossen tegen de achterwand, één per nis: [x, z, hoogte, kleur, bijkleur, licht, richting]. */
const HEROES: [number, number, number, Look, Look, Beam, [number, number, number]][] = [
  [28.5, -9.0, 4.7, CYAN, AQUA, TEAL, [0.2, 1, 0.32]], [20.1, -10.7, 4.2, CORAL, AQUA, PINK, [0.16, 1, 0.3]], [0.1, -10.7, 4.2, CYAN, CYAN, TEAL, [0.2, 1, 0.3]], [-4.6, -11.1, 3, CORAL, AQUA, PINK, [-0.2, 1, 0.3]],
];
/** Laag groeisel aan de kant van de camera: nooit hoger dan het pad breed is. */
const LOW: [number, number, number, Look, Beam][] = [[27.2, -2.6, 1.25, CORAL, PINK], [19.3, -3.2, 1.35, CYAN, TEAL], [8.2, -2.4, 1.1, AQUA, LILAC], [-1.6, -2.7, 1.2, CYAN, TEAL]];
/** Zuilen verdelen de wand in nissen; in elke nis gebeurt één ding. */
const PILLARS: [x: number, z: number, w: number, seed: number, lamp: number][] = [[29.6, -9.7, 1.0, 1, 10.1], [18.9, -11.5, 1.5, 5, 8.3], [6.1, -11.7, 0.9, 9, 8.3]];

/** De zaal van de Kristalgrot: een paar heel grote kristallen, zuilen, en warme mijnlampen in het koele indigo. */
export function buildHall(kit: Kit) {
  const gems = new Crystals(), stones: BufferGeometry[] = [], j = new Joiner(), lit = new Joiner(), H = (x: number, z: number) => kit.terrain.height(x, z);
  const place = kit.place(13, -7, 22, { y: 6 }), lamps: Vector3[] = [], pillars = PILLARS.map(([x, z, w, seed]) => butte(kit, x, z, { top: x === 6.1 ? 10.3 : 13.2, foot: H(x, z + w) - 0.8, w, d: w * 0.9, seed, waist: 0.34 }));
  // De zuilen staan binnen, dus ook zij zijn van blauwe grotrots
  for (const { geometry: { attributes: { aWay } } } of pillars) for (let i = 0; i < aWay.count; i++) aWay.setZ(i, 1);
  const glow = new Glow([...kit.terrain.mesh.children.map((m) => (m as Mesh).geometry), ...pillars.map((m) => m.geometry)], [kit.map.positions.slice(29, 44), [32, 83, 84].map((i) => kit.map.positions[i])], [-9, 34, -15, 1]);
  for (const [i, [x, z, h, look, side, beam, axis]] of HEROES.entries()) {
    const at = V(x, H(x, z) - 0.35, z); gems.cluster(at, h, look, i + 2, { axis: V(...axis), side }); glow.add(V(x, at.y + 1.7, z + 1.1), beam, 3.4);
    for (const [dx, dz, s] of [[-1.25, 0.75, 1], [0.95, 0.95, 0.75], [1.5, 0.3, 0.9]]) stones.push(placed(rock(i + 2, 0x325d81, 0x6a9ec8), [x + dx, H(x + dx, z + dz) - 0.2, z + dz], i * 2 + dx, s));
  }
  for (const [i, [x, z, h, look, beam]] of LOW.entries()) {
    const at = V(x, H(x, z) - 0.12, z); gems.cluster(at, h, look, i + 11, { n: 4, axis: V(i % 2 ? 0.2 : -0.2, 1, 0.1), wide: 0.21 }); glow.add(V(x, at.y + 0.7, z), beam, 2.1);
    stones.push(placed(rock(i + 5, 0x325d81, 0x6a9ec8), [x + 0.62, H(x + 0.62, z + 0.2) - 0.16, z + 0.2], i, 0.6));
  }
  // Aan elke zuil hangt een lamp
  for (const [x, z, w, seed, y] of PILLARS) {
    const at = bracket(j, lit, V(x, y, z + w * 0.72), seed % 2 ? 0.25 : -0.25); lamps.push(at); glow.add(at, AMBER, 5);
  }
  glow.add(V(NIGHTLIGHT.x, H(NIGHTLIGHT.x, NIGHTLIGHT.z) + NIGHTLIGHT.y, NIGHTLIGHT.z), AMBER, 3.2);
  const wood = new Mesh(j.build(), MAT.prop), floor = new Mesh(merge(stones), MAT.solid); wood.castShadow = true; floor.receiveShadow = floor.castShadow = true;
  place.add(...pillars, new Mesh(gems.build(), CRYSTAL), glow.build(), wood, new Mesh(lit.build(), MAT.lamp), floor);

  // Twee echte lampen lopen mee: ze branden bij de mijnlampen die het dichtst bij de speler hangen, zodat ook de bewoners warm licht vangen.
  const walkers = [0, 1].map((k) => { const l = new PointLight(0xffe2bd, 0, 10, 1.3); kit.scene.add(l); return { l, near: lamps.filter((_, i) => i % 2 === k) }; });
  kit.animate(() => {
    const { x } = shared.uCut.value;
    for (const { l, near } of walkers) { const best = near.reduce((a, b) => (Math.abs(b.x - x) < Math.abs(a.x - x) ? b : a)); l.position.copy(best).z += 0.7; l.intensity = 1.5 * smoothstep(13, 6, Math.abs(best.x - x)) * kit.light.dim; }
  });
}
