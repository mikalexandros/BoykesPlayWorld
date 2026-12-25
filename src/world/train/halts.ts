import { Color, Mesh, Object3D, Vector3 } from 'three';
import type { Kit, Place } from '../kit';
import { clay, MAT } from '../materials';
import { bench, BLUE, board, crate, deck, enamel, IRON, post, RED, shade, STONE, WHITE, YELLOW } from '../props';
import { disc, Joiner, Print, rounded, spot, type Label } from '../stationKit';
import { AFLOAT, lay, type Way } from './track';
import { RAIL, type Line } from './line';

/** Bovenkant van het perronnetje bij START, en hoe ver het van het spoor af ligt. */
export const START_DECK = 1.5;
const EDGE = 1.74, DEEP = 2.8, LONG = 10;
const SIGN = { name: { x: 0, y: 0, w: 512, h: 160, draw: enamel('Start', '#2a87d3') }, two: { x: 0, y: 160, w: 128, h: 128, draw: enamel('2', '#2a87d3') } } satisfies Record<string, Label>;

const MILK = new Color(0xfcf9f5);

/** Armsein: de arm staat dwars tot de trein mag. Geeft terug hoe je hem omzet. */
function signal(place: Place, j: Joiner, lit: Joiner, x: number, y: number, z: number, ry: number, h: number) {
  j.at({ x, y, z, ry }, () => {
    j.turned([[0.32, 0], [0.32, 0.16], [0.2, 0.26]], IRON, {}, 14);
    // Rood-wit geblokte paal
    for (let i = 0; i < 4; i++) j.turned([[0.13, 0.2 + i * (h - 0.4) / 4], [0.13, 0.2 + (i + 1) * (h - 0.4) / 4]], i % 2 ? RED : WHITE, {}, 12);
    j.turned([[0.13, h - 0.2], [0.24, h - 0.14], [0.24, h], [0.1, h + 0.16], [0, h + 0.18]], YELLOW, {}, 14);
  });
  const arm = new Joiner(), pivot = new Object3D();
  arm.slab([[1.32, 0.2], [-0.2, 0.17], [-0.2, -0.17], [1.32, -0.2]], 0.14, RED, {}, 0.05); arm.slab(disc(0.33, 20), 0.15, RED, { x: 1.36 }, 0.05); arm.slab(disc(0.2, 18), 0.17, WHITE, { x: 1.36 }, 0.02); arm.slab([[0.72, 0.18], [0.5, 0.17], [0.5, -0.17], [0.72, -0.18]], 0.15, WHITE, {}, 0.02); arm.slab(disc(0.17, 14), 0.22, YELLOW, {}, 0.04);
  const m = new Mesh(arm.build(), MAT.prop); m.castShadow = true; m.position.z = 0.24; pivot.position.set(x, y + h - 0.5, z); pivot.rotation.y = ry; pivot.add(m); place.detail(pivot, 120);
  lit.at({ x, y, z, ry }, () => lit.turned([[0, -0.1], [0.16, -0.06], [0.16, 0.06], [0, 0.1]], 0xecd7b1, { y: h - 1.02, z: 0.16, rx: Math.PI / 2 }, 14)); j.at({ x, y, z, ry }, () => j.slab(disc(0.23, 16), 0.12, IRON, { y: h - 1.02, z: 0.1 }, 0.03));
  let at = 0, v = 0;
  return (dt: number, free: boolean) => { for (let k = 0; k < 2; k++) { v += (((free ? 0.8 : 0) - at) * 90 - v * 7) * dt / 2; at += v * dt / 2; } if (at < 0) { at = 0; v *= -0.35; } m.rotation.z = at; };
}

/** Stootblok: dikke rood-witte balk op twee schoren. */
function stopBlock(j: Joiner, lit: Joiner) {
  for (const s of [-1, 1]) { j.block(0.3, 1.3, 0.34, IRON, { x: s * 0.72, y: 0.6, z: 0.1 }, 0.06); j.block(0.26, 1.5, 0.26, IRON, { x: s * 0.72, y: 0.5, z: -0.5, rx: 0.7 }, 0.06); j.turned([[0.12, 0], [0.12, 0.16], [0.3, 0.18], [0.3, 0.3], [0, 0.34]], [IRON, IRON, YELLOW, YELLOW], { x: s * 0.72, y: 0.94, z: 0.42, rx: Math.PI / 2 }, 16); }
  for (let i = 0; i < 5; i++) j.block(0.5, 0.56, 0.32, i % 2 ? WHITE : RED, { x: (i - 2) * 0.5, y: 0.96, z: 0.28 }, 0.06);
  j.turned([[0.2, 0], [0.2, 0.08], [0.14, 0.1]], IRON, { y: 1.24, z: 0.28 }, 12); lit.turned([[0.14, 0.08], [0.22, 0.18], [0.22, 0.34], [0.12, 0.44]], RED, { y: 1.24, z: 0.28 }, 14); j.turned([[0.22, 0.42], [0.22, 0.48], [0, 0.58]], IRON, { y: 1.24, z: 0.28 }, 12);
}

/** Een lorrie met een kist, geparkeerd op het zijspoor. */
function trolley(j: Joiner) {
  for (const z of [-0.7, 0.7]) { j.block(1.44, 0.14, 0.14, IRON, { y: 0.34, z }, 0.04); for (const s of [-1, 1]) j.at({ x: s * 0.72, y: 0.34, z, ry: Math.PI / 2 }, () => { j.slab(disc(0.34, 18), 0.16, IRON, {}, 0.04); j.slab(disc(0.2, 14), 0.2, YELLOW, {}, 0.03); }); }
  j.block(2.1, 0.18, 2.5, shade(RED, 1), { y: 0.62 }, 0.06); j.block(2.2, 0.1, 2.6, WHITE, { y: 0.52 }, 0.03); crate(j, { x: -0.2, y: 0.71, z: -0.42, ry: 0.12 }, { w: 1.3, h: 0.8, d: 1 }); j.block(0.6, 0.5, 0.5, BLUE, { x: 0.5, y: 0.96, z: 0.72, ry: 0.4 }, 0.08); j.block(0.64, 0.1, 0.54, WHITE, { x: 0.5, y: 1.02, z: 0.72, ry: 0.4 }, 0.03);
}

/**
 * Het perronnetje bij START, met het naambord, een zijspoor dat doodloopt op een stootblok, en een armsein bij beide haltes.
 * `open` zegt per halte of de trein mag vertrekken; `middle` is waar de open wagen bij START stilstaat.
 */
export function buildHalts(kit: Kit, line: Line, middle: number, open: { station: () => boolean; start: () => boolean }) {
  const yaw = line.yaw(middle), side = (s: number, off: number, y = 0) => { const a = line.yaw(s), o = line.spot(s); return new Vector3(o.x - Math.cos(a) * off, y, o.z + Math.sin(a) * off); };
  // Het perron ligt rechts van het spoor; daar kijkt zijn voorkant (+z) naar de rails
  const at = side(middle, EDGE + DEEP / 2), ry = yaw + Math.PI / 2, place = kit.place(at.x - 3, at.z, 11, { y: 1, far: 120 }), j = new Joiner(), lit = new Joiner(), print = new Print(512, Object.values(SIGN));
  const base = { x: at.x, y: START_DECK, z: at.z, ry };
  deck(j, base, LONG, DEEP, 5);
  j.at(base, () => {
    j.block(LONG, 0.13, 0.36, WHITE, { y: 0.045, z: DEEP / 2 - 0.16 }, 0.05); j.block(LONG - 0.2, 0.03, 0.2, YELLOW, { y: 0.012, z: DEEP / 2 - 0.56 }, 0.01);
    // Naambord met de voeten achterop, zodat het perron zelf vrij blijft om op te landen
    for (const x of [-1.5, 1.5]) post(j, 2.95, { x: x + 0.4, z: -DEEP / 2 + 0.24 }); board(j, { x: 0.4, y: 2.3, z: -DEEP / 2 + 0.24 }, 3.3, 1.12);
    bench(j, { x: 3.7, z: -DEEP / 2 + 0.5 }, 1.7);
    post(j, 2.5, { x: -4.5, z: -DEEP / 2 + 0.4 }, 0.11); j.turned([[0.12, 0], [0.24, 0.05], [0.27, 0.12], [0.16, 0.16]], IRON, { x: -4.5, y: 2.5, z: -DEEP / 2 + 0.4 }); j.turned([[0.2, 0], [0.17, 0.07], [0.05, 0.16], [0, 0.2]], RED, { x: -4.5, y: 3.14, z: -DEEP / 2 + 0.4 });
    lit.at(base, () => lit.blob(new Vector3(-4.5, 2.92, -DEEP / 2 + 0.4), 0.28, () => MILK, { n: 8, m: 14 }));
    // Trapje naar het strand
    for (const [i, y] of [[0, -0.32], [1, -0.66]] as const) j.block(2.6, 0.2, 0.62, i ? 0xe6caa8 : 0xf3e9dd, { x: 2.6, y, z: -DEEP / 2 - 0.3 - i * 0.56 }, 0.05);
    for (const x of [1.24, 3.96]) j.block(0.18, 0.24, 1.5, STONE, { x, y: -0.62, z: -DEEP / 2 - 0.62, rx: -0.52 }, 0.05);
  });
  for (const s of [-1, 1]) print.put(SIGN.name, rounded(3.1, 0.94, 0.15), spot(base, { x: 0.4, y: 2.3, z: -DEEP / 2 + 0.24 + s * 0.086, ry: s < 0 ? Math.PI : 0 }));
  // Zijspoor: loopt naast de hoofdlijn en buigt er verderop in uit
  const end = middle + LONG / 2 + 1.9, away = 3.5, branch: Way = { spot: (s) => { const k = Math.min(1, Math.max(0, (s - end - 5) / 11)); return side(s, away * (1 - k * k * (3 - 2 * k))); }, yaw: (s) => { const a = branch.spot(s - 0.3), b = branch.spot(s + 0.3); return Math.atan2(b.x - a.x, b.z - a.z); } };
  const siding = new Mesh(lay(branch, Array.from({ length: 11 }, (_, i) => end + i * 0.98), end, end + 16), AFLOAT); siding.receiveShadow = true; place.add(siding);
  for (const [s, make] of [[end + 0.5, () => stopBlock(j, lit)], [end + 3.6, () => trolley(j)]] as const) { const q = branch.spot(s); j.at({ x: q.x, y: RAIL, z: q.z, ry: branch.yaw(s) }, make); }
  const post0 = side(middle + LONG / 2 - 0.4, EDGE + 0.5), swing = signal(place, j, lit, post0.x, START_DECK, post0.z, yaw + Math.PI, 3.5);
  const wood = new Mesh(j.build(), MAT.prop), lamps = new Mesh(lit.build(), MAT.lamp), ink = clay({ textured: true, rim: 0.2, colorGLSL: '' }); ink.map = print.texture;
  wood.castShadow = wood.receiveShadow = true; place.add(wood); place.detail(lamps, 120); place.detail(new Mesh(print.build(), ink), 80);
  place.animate((dt) => swing(dt, open.start()));

  // Bij station Boykes staat alleen het sein: het perron is er al
  const far = kit.place(-20.4, 59.2, 4, { y: 2, far: 60 }), k = new Joiner(), glow = new Joiner(), move = signal(far, k, glow, -20.2, 0, 59.3, 0, 5.2);
  k.turned([[0.5, -5], [0.5, 0.02], [0.4, 0.06]], [shade(STONE, 0.8), STONE], { x: -20.2, z: 59.3 }, 14);
  const stand = new Mesh(k.build(), MAT.prop); stand.castShadow = stand.receiveShadow = true; far.detail(stand, 60); far.detail(new Mesh(glow.build(), MAT.lamp), 60); far.animate((dt) => move(dt, open.station()));
}
