import { Bone, BufferGeometry, Color, Float32BufferAttribute, FrontSide, Mesh, Vector3 } from 'three';
import { clamp, lerp } from '../../../core/noise';
import type { Kit } from '../../kit';
import { clay, MAT } from '../../materials';
import { enamel, IRON, RED, ROPE, shade, TEAL, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Print, type Label } from '../../stationKit';
import { pace, Route, type Knots } from '../../train/line';
import { assemble, frame, Works } from '../../train/works';

/** Rondje boven het water ten westen van de eilanden: op de kaart hangt hij dus nooit voor een vakje. */
const KNOTS: Knots = [[-15, 16.5], [-19, 21.5], [-32, 22.5], [-43, 20.5], [-53, 15], [-64, 8], [-76, -4], [-79, -18], [-88, -14], [-90, 4], [-80, 13], [-64, 13.6], [-46, 14], [-30, 13.6]];
/** Waar hij blijft hangen om te kijken, en hoe lang. De eerste plek is te zien vanuit het hoofdmenu. */
const LOOKOUTS = [[-34.5, 22.4, 26], [-79, -16, 9]] as const;
const HIGH = 17.6, LONG = 7.4, TALL = 1.5, TOW = 4.9;
const NEWS = { x: 0, y: 0, w: 512, h: 104, draw: enamel('Vanavond eilandfeest!', '#e55140') } satisfies Label;

/** Het doek achter het schip, aan beide kanten leesbaar. Het wappert vanaf de sleeplijn, en hoe verder naar achteren, hoe losser. */
function banner(): Mesh {
  const p = new Print(512, [NEWS]), g = new BufferGeometry(), pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [], n = 26;
  for (const s of [1, -1]) for (let i = 0; i <= n; i++) for (const k of [0, 1]) {
    const o = pos.length / 3; pos.push(s * 0.03, (k - 0.5) * TALL, -TOW - i / n * LONG); nor.push(s, 0, 0); uv.push(s > 0 ? i / n : 1 - i / n, 1 - (1 - k) * NEWS.h / 512);
    if (i < n && !k) idx.push(...(s > 0 ? [o, o + 2, o + 1, o + 1, o + 2, o + 3] : [o, o + 1, o + 2, o + 1, o + 3, o + 2]));
  }
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = clay({ textured: true, rim: 0.1, attributesGLSL: { vertex: '', fragment: '', assign: `float far = (-position.z-${TOW.toFixed(1)})/${LONG.toFixed(1)}; transformed.x += sin(far*6.5-uTime*1.7)*.4*far; transformed.y += sin(far*3.6-uTime*1.1)*.2*far-.12*far;` } });
  m.map = p.texture; m.side = FrontSide;
  return new Mesh(g, m);
}

/** Een dik luchtschipje dat reclame maakt voor vanavond. In het mandje tuurt een pinguïn door een veel te grote verrekijker. */
export function airship(kit: Kit) {
  const bones: Bone[] = [], w = new Works(bones), ship = new Bone(), basket = new Bone(), scope = new Bone(), prop = new Bone(), flat = (hex: number) => { const c = new Color(hex); return () => c; };
  ship.add(basket, prop); basket.add(scope); basket.position.set(0, -2.55, 0.3); prop.position.set(0, 0, -3.42); scope.position.set(0, 1.02, 0.86);
  w.on(ship).at({ rx: Math.PI / 2 }, () => {
    // Het lijf ligt langs z: gele bol met een brede witte band en een rode neus
    const at = (z: number) => 1.72 * Math.sqrt(Math.max(0, 1 - (z / 3.2) ** 2)) ** 0.86, strip = (a: number, b: number, hex: number, k = 1) => w.turned(Array.from({ length: 9 }, (_, i) => { const z = lerp(a, b, i / 8); return [at(z) * k, z] as [number, number]; }), hex, {}, 28);
    strip(-3.2, -0.75, YELLOW); strip(-0.75, 0.85, WHITE); strip(0.85, 2.5, YELLOW); strip(2.5, 3.2, RED);
    for (const z of [-0.75, 0.85, 2.5]) w.turned([[at(z) - 0.02, z - 0.09], [at(z) + 0.07, z - 0.05], [at(z) + 0.07, z + 0.05], [at(z) - 0.02, z + 0.09]], IRON, {}, 28);
  });
  for (let i = 0; i < 4; i++) w.at({ rz: i * Math.PI / 2 + Math.PI / 4 }, () => w.slab([[-1.5, 0.72], [-2.1, 0.5], [-3.5, 0.5], [-3.75, 1.7], [-3.4, 1.95], [-2.8, 1.84]].reverse().map(([z, y]) => [-z, y] as const), 0.2, RED, { ry: Math.PI / 2 }, 0.07));
  w.turned([[0.3, -3.05], [0.24, -3.3], [0.12, -3.42]], IRON, { rx: Math.PI / 2 }, 12);
  // Sleeplijn, met een lat die het doek strak houdt
  w.tube((t) => V(0, 0, -3.5 - t * (TOW - 3.5)), () => 0.05, flat(ROPE), 2, 6); w.block(0.16, TALL + 0.3, 0.16, WHITE, { z: -TOW }, 0.05);
  w.on(prop); for (let i = 0; i < 3; i++) w.block(0.3, 1.1, 0.1, WHITE, { x: Math.sin(i * 2.094) * 0.55, y: Math.cos(i * 2.094) * 0.55, rz: -i * 2.094, ry: 0.4 }, 0.04); w.blob(V(0, 0, 0), 0.2, flat(RED), { n: 6, m: 10 });
  // Mandje aan vier dikke touwen
  w.on(basket); for (const x of [-1, 1]) for (const z of [-1, 1]) w.tube((t) => V(x * (0.66 + t * 0.2), t * 1.25, z * (0.8 + t * 0.34)), () => 0.06, flat(ROPE), 2, 6);
  w.at({ y: -0.95 }, () => { w.block(1.3, 0.14, 1.7, shade(TEAL, 0.8), { y: 0.07 }, 0.05); for (const s of [-1, 1]) { w.block(0.16, 0.86, 1.86, TEAL, { x: s * 0.68, y: 0.48 }, 0.05, 0.88, 1.03); w.block(1.4, 0.86, 0.16, TEAL, { y: 0.48, z: s * 0.86 }, 0.05, 0.88, 1.03); w.block(0.26, 0.16, 2.02, WHITE, { x: s * 0.72, y: 0.94 }, 0.05); w.block(1.5, 0.16, 0.26, WHITE, { y: 0.94, z: s * 0.9 }, 0.05); } });
  for (const [x, z] of [[-0.86, 0.4], [0.86, -0.3]]) w.turned([[0.12, 0], [0.24, -0.1], [0.26, -0.34], [0.14, -0.5], [0, -0.52]], 0xe2d2b5, { x, y: -0.06, z }, 12);
  w.on(scope).at({ rx: Math.PI / 2 }, () => { w.turned([[0.13, -0.56], [0.15, -0.5], [0.15, -0.1], [0.19, -0.08], [0.19, 0.5], [0.25, 0.54], [0.25, 1.02], [0.29, 1.06], [0.29, 1.2], [0.2, 1.2]], [YELLOW, YELLOW, YELLOW, RED, RED, YELLOW, YELLOW, YELLOW, YELLOW, IRON], {}, 16); w.turned([[0.21, 1.14], [0, 1.16]], 0xdeebf6, {}, 14); });
  const crew = kit.life.add('pinguin', { on: basket, at: [0, -0.54, -0.1], look: 3, hat: 'pet', busy: true });

  const line = new Route(KNOTS), stops = LOOKOUTS.map(([x, z, wait]) => ({ at: line.nearest(x, z).at, wait })), place = kit.place(0, 0, 9, { y: HIGH, far: 340 }); ship.add(banner()); place.add(ship, assemble(w.build(), MAT.solid, frame(bones)));
  // Bij het titelscherm komt hij net aanvliegen
  let at = stops[0].at - 13, speed = 2, next = 0, wait = 0, swing = 0, swingV = 0, look = 0, aim = 0, turn = 3; const p = new Vector3();
  kit.animate((dt, time) => {
    if (dt) {
      const before = speed, stop = stops[next], left = line.wrap(stop.at - at);
      if (wait > 0) { speed = 0; if ((wait -= dt) <= 0) next = (next + 1) % stops.length; }
      else { speed = pace(speed, left, 2.6, 0.4, 0.35, dt); at = line.wrap(at + Math.min(speed * dt, left)); if (left < 0.05) wait = stop.wait; }
      swingV += (-swing * 5 - swingV * 0.8 - (speed - before) / dt * 0.6) * dt; swing = clamp(swing + swingV * dt, -0.2, 0.2);
      // De kijker zoekt met rukjes: draaien, kijken, en weer verder
      if ((turn -= dt) < 0) { turn = lerp(2.2, 4.6, Math.random()); aim = lerp(-1.1, 1.1, Math.random()); if (Math.random() < 0.3) crew.emote('uitroep', 1.6); } look += (aim - look) * (1 - Math.exp(-dt * 5)); crew.yaw = look;
    }
    line.spot(at, p); place.center.set(p.x, HIGH, p.z); ship.position.set(p.x, HIGH + 0.35 * Math.sin(time * 0.37), p.z); ship.rotation.set(-0.03 * speed / 2.6 + 0.02 * Math.sin(time * 0.5), line.yaw(at), 0.03 * Math.sin(time * 0.41), 'YXZ');
    basket.rotation.x = swing; prop.rotation.z = time * 1.4 + at * 3; scope.rotation.set(0.42 + 0.1 * Math.sin(look * 3), look, 0, 'YXZ'); scope.position.set(Math.sin(look) * 0.62, 0.16, -0.1 + Math.cos(look) * 0.62);
  });
}
