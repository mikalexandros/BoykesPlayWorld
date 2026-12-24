import { Color, Group, Mesh, Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { CREAM, GREEN, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { keys, visitor } from '../kloof/ritme';

const AT = { x: 12.7, z: -24.9 }, EVERY = 13.5, GRAB = 7.3, CHECK = 0xf5574a;

/** Broodje met alles erop, en een prikker met een vlaggetje. */
function sandwich(j: Joiner, y: number) {
  for (const [dy, w, h, hex] of [[0.07, 0.66, 0.14, 0xe9b46a], [0.17, 0.74, 0.06, 0x6fc04a], [0.23, 0.64, 0.08, RED], [0.3, 0.72, 0.06, YELLOW], [0.4, 0.66, 0.16, 0xe9b46a]] as const) j.block(w, h, w * 0.8, hex, { y: y + dy }, 0.05);
  j.block(0.045, 0.42, 0.045, CREAM, { y: y + 0.66 }, 0.01); j.slab([[0, -0.1], [0.26, 0], [0, 0.1]], 0.03, RED, { x: 0.02, y: y + 0.78 }, 0.01);
}

/** Picknick op de rug. Zodra er niemand kijkt, komt het schaap een stapje dichterbij; kijken ze om, dan staat het heel onschuldig te neuriën. */
export function buildPicnic(kit: Kit) {
  const H = (x: number, z: number) => kit.terrain.height(x, z), ground = H(AT.x, AT.z), place = kit.place(AT.x + 0.4, AT.z - 0.4, 3.4), root = new Group(), j = new Joiner(), lunch = new Joiner(); root.position.set(AT.x, ground, AT.z); root.rotation.y = 0.16; place.add(root);
  for (let i = 0; i < 7; i++) for (let k = 0; k < 5; k++) j.block(0.42, 0.06, 0.42, (i + k) % 2 ? WHITE : CHECK, { x: (i - 3) * 0.42, y: 0.03 + Math.sin(i * 1.7 + k) * 0.012, z: (k - 2) * 0.42 }, 0.02);
  // Mand met een hengsel, een punt meloen en twee bekers
  j.turned([[0.3, 0], [0.4, 0.42], [0.44, 0.44], [0.44, 0.5], [0.36, 0.5], [0.33, 0.2]], [WOOD, WOOD, shade(WOOD, 0.8), shade(WOOD, 0.8), 0x7a4a2c, 0x7a4a2c], { x: -0.78, y: 0.05, z: -0.62 }, 14);
  const wicker = new Color(shade(WOOD, 0.8)); j.tube((t) => V(-0.78 + Math.cos(t * Math.PI) * 0.4, 0.52 + Math.sin(t * Math.PI) * 0.36, -0.62), () => 0.045, () => wicker, 12, 7);
  j.at({ x: 0.12, y: 0.07, z: 0.42, ry: 0.5, rx: -0.1 }, () => { const half = (r: number) => Array.from({ length: 13 }, (_, i) => [Math.cos(i / 12 * Math.PI + Math.PI) * r, Math.sin(i / 12 * Math.PI + Math.PI) * r + r] as const); j.slab(half(0.42), 0.2, GREEN, {}, 0.03); j.slab(half(0.36), 0.21, WHITE, { y: 0.07 }, 0.02); j.slab(half(0.33), 0.22, 0xff4a55, { y: 0.1 }, 0.02); for (const [x, y] of [[-0.14, 0.27], [0.02, 0.2], [0.15, 0.3]]) j.block(0.045, 0.075, 0.24, 0x3a1d33, { x, y }, 0.01); });
  for (const [x, z, hex] of [[-0.98, 0.5, YELLOW], [1.05, 0.62, GREEN]] as const) j.turned([[0.12, 0], [0.16, 0.28], [0.11, 0.28], [0, 0.2]], [hex, WHITE, 0xff8a3a, 0xff8a3a], { x, y: 0.05, z }, 12);
  j.turned([[0.3, 0], [0.46, 0.07], [0.42, 0.09], [0, 0.05]], [WHITE, 0x8fd0ff, WHITE, WHITE], { x: 0.78, y: 0.05, z: -0.5 }, 18);
  sandwich(lunch, 0); const still = new Mesh(j.build(), MAT.prop), snack = new Mesh(lunch.build(), MAT.prop); still.receiveShadow = snack.castShadow = still.castShadow = true; root.add(still); place.add(snack);

  const spot = (x: number, z: number) => root.localToWorld(V(x, 0, z)), plate = spot(0.78, -0.5).setY(ground + 0.12), kokko = kit.life.add('kokko', { at: [-1.0, 0.05, 0.0], on: root, yaw: 0.6, act: 'sit', hat: 'bloem' }), friend = kit.life.add('zaadje', { at: [0.95, 0.05, 0.25], on: root, yaw: -0.4, act: 'sit', look: 2 });
  const from = V(15.3, 0, -26.7), near = V(plate.x + 0.5, 0, plate.z - 0.62), thief = kit.life.add('schaap', { at: [from.x, from.z], yaw: -0.8, look: 3, busy: true }), seen = visitor(10, -21.5, 6), way = new Vector3(); let last = 0;
  place.animate((_, time) => {
    const t = time % EVERY, calm = reducedMotion(), at = (when: number) => !calm && last < when && t >= when;
    // Drie sluipstapjes met een schrikpauze ertussen, een hap, en dan maken dat je wegkomt.
    const k = calm ? 0 : keys(t, [1.2, 0, 2.2, 0.36, 3.7, 0.36, 4.6, 0.7, 5.9, 0.7, 6.8, 1, GRAB + 0.35, 1, GRAB + 1.5, 0]); way.lerpVectors(from, near, k); thief.position.set(way.x, H(way.x, way.z), way.z);
    const got = !calm && t > GRAB, gone = t > 9.6 && t < 12.3; snack.visible = calm || !gone;
    if (got && t < 9.6) { snack.position.copy(thief.position).add(V(-0.36, 0.42, 0.42)); snack.scale.setScalar(keys(t, [GRAB, 1, 8.8, 1, 8.95, 0.72, 9.25, 0.72, 9.4, 0.4])); } else { snack.position.copy(plate); snack.scale.setScalar(calm ? 1 : t > 12.3 || got ? keys(t, [12.3, 0.01, 12.5, 1.15, 12.7, 1]) : 1); }
    const alarm = (t > 2.4 && t < 3.6) || (t > 4.8 && t < 5.8); thief.yaw = got ? 0.5 : alarm ? 0.1 : -0.75; kokko.watch = alarm ? thief.position : t > 9.8 && t < 11.6 ? plate : null; friend.watch = t > 4.8 && t < 5.8 ? thief.position : null;
    if (at(2.5) || at(4.9)) thief.emote('noot', 1); if (at(GRAB)) { thief.hop(0.16); } if (at(9.9)) kokko.emote('vraag', 1.2); if (at(10.9)) { kokko.emote('uitroep', 1.1); kokko.hop(0.25); friend.hop(0.12); }
    if (seen(time) < 0.05) { kokko.emote('hart'); friend.hop(0.15); } last = t;
  });
}
