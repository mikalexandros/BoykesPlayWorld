import { Color, Group, InstancedMesh, Matrix4, Mesh, Quaternion } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { clay, MAT } from '../../materials';
import { boat, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner, Print, rounded, type Label } from '../../stationKit';
import { keys, visitor } from './ritme';

const AT = { x: 51.2, z: 15.8, ry: 0.38 }, EVERY = 12, SCOOP = 0.62, FIRST = 5.4, SCOOPS = 5, DROPS = 5;
const NAME: Label = { x: 0, y: 0, w: 512, h: 160, draw(g, w, h) { g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#cf4435'; g.font = '112px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif'; g.fillText('DE LEK', 0, 8); } };

/** Bootje DE LEK, met een kokko die hoost. Zodra hij even gaat zitten, begint het weer te zinken. */
export function buildLeak(kit: Kit) {
  const place = kit.place(AT.x, AT.z, 3), root = new Group(), hull = new Group(), j = new Joiner(), print = new Print(512, [NAME]), sign = clay({ textured: true, rim: 0.2 }); sign.map = print.texture; root.position.set(AT.x, 0, AT.z); root.rotation.y = AT.ry; root.add(hull); place.add(root);
  boat(j, {}, { l: 3.4, w: 1.5, h: 0.8, hex: YELLOW, trim: RED, seats: 2 });
  // Naambord op de zijkant, en twee pleisters: hij is al vaker gemaakt
  const side = 0.84; j.block(1.36, 0.46, 0.08, RED, { y: 0.5, z: side }, 0.03); print.put(NAME, rounded(1.26, 0.38, 0.06), new Matrix4().makeTranslation(0, 0.5, side + 0.05));
  for (const [x, rz] of [[-1.02, 0.5], [1.05, -0.4]]) { j.block(0.42, 0.15, 0.07, 0xf5ece1, { x, y: 0.36, z: side - 0.1, rz, ry: x > 0 ? 0.35 : -0.35 }, 0.03); j.block(0.42, 0.15, 0.07, 0xecd3b4, { x, y: 0.36, z: side - 0.09, rz: rz + 1.57, ry: x > 0 ? 0.35 : -0.35 }, 0.03); }
  const water = new Joiner(), drop = new Joiner(), pail = new Joiner(), wet = new Color(0x52b3d7); water.blob(V(0, 0, 0), [1.35, 0.05, 0.56], () => wet, { n: 5, m: 20 }); drop.blob(V(0, 0, 0), 0.17, (t) => wet.clone().lerp(new Color(WHITE), Math.max(0, t * 1.6 - 1)), { n: 6, m: 10 });
  pail.turned([[0.15, 0], [0.22, 0.32], [0.24, 0.34], [0.18, 0.33], [0.14, 0.08], [0, 0.08]], [RED, RED, WHITE, shade(WOOD, 0.6), shade(WOOD, 0.6), wet.getHex()], {}, 14);
  const body = new Mesh(j.build(), MAT.prop), pool = new Mesh(water.build(), MAT.prop), bucket = new Mesh(pail.build(), MAT.prop), splash = new InstancedMesh(drop.build(), MAT.prop, DROPS), m = new Matrix4(), q = new Quaternion(), nil = V(0, 0, 0); splash.frustumCulled = false; body.castShadow = body.receiveShadow = bucket.castShadow = true;
  hull.add(body, new Mesh(print.build(), sign), place.detail(pool, 90), place.detail(bucket, 90)); root.add(place.detail(splash, 90));
  const sailor = kit.life.add('kokko', { at: [0.45, 0.3, 0], on: hull, yaw: 0.2, look: 2, hat: 'pet' }), seen = visitor(45, 18, 6); let last = 0;
  place.animate((_, time) => {
    const t = (time + 2) % EVERY, calm = reducedMotion(), at = (when: number) => !calm && last < when && t >= when, busy = !calm && t > FIRST && t < FIRST + SCOOPS * SCOOP, n = Math.floor((t - FIRST) / SCOOP), f = ((t - FIRST) / SCOOP) % 1;
    // Langzaam zakken, schrikken, en dan emmer voor emmer weer omhoog.
    const full = calm ? 0.3 : keys(t, [0.4, 0, 4.6, 1, FIRST, 1, FIRST + SCOOPS * SCOOP, 0.05, FIRST + SCOOPS * SCOOP + 0.8, 0]); hull.position.y = -0.1 - full * 0.36 + Math.sin(time * 1.3) * 0.03; hull.rotation.set(Math.sin(time * 0.9) * 0.025, 0, 0.03 + full * 0.06); pool.position.set(0, 0.24 + full * 0.3, 0); pool.scale.set(0.72 + full * 0.28, 1, 0.72 + full * 0.28);
    const swing = busy ? keys(f, [0, 0, 0.3, 0.1, 0.62, 1, 0.8, 1, 1, 0]) : 0; bucket.position.set(0.45 - swing * 0.3, 0.62 + swing * 0.62, 0.42 + swing * 0.25); bucket.rotation.z = swing * 1.9; if (busy && f < 0.1 && last < t) sailor.hop(0.06);
    for (let i = 0; i < DROPS; i++) { const k = (t - FIRST - n * SCOOP - 0.36 - i * 0.022) / 0.55, on = busy && k > 0 && k < 1, s = on ? (1 - k * 0.4) * (0.75 + (i * 3 % 4) * 0.14) : 0; splash.setMatrixAt(i, m.compose(on ? V(-0.1 - k * (1.5 + i * 0.12), 1.15 + hull.position.y + k * 1.5 - k * k * 2.7, 0.75 + k * (0.7 + (i % 3) * 0.22)) : nil, q, V(s, s, s))); }
    splash.instanceMatrix.needsUpdate = true; sailor.act = busy ? 'idle' : t < 4.7 || t > FIRST + SCOOPS * SCOOP + 0.6 ? 'sit' : 'idle'; if (at(4.7)) { sailor.emote('uitroep', 1); sailor.hop(0.22); } if (at(FIRST + SCOOPS * SCOOP + 0.5)) sailor.emote('druppel'); if (seen(time) < 0.05) sailor.emote('lach'); last = t;
  });
}
