import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial } from 'three';
import { lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import { day } from '../../daylight';
import type { Kit } from '../../kit';
import { MAT, shared } from '../../materials';
import { fence, house, PILE, RED, ROPE, TEAL, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { Joiner, type Fit } from '../../stationKit';

const GRASS = 0x67b16e, LAWN = 0x77c37c, ROCK = [0xe8dac2, 0xd2bf9f, 0xb09a77] as const, STREAM = 0x70acdd, LEAF = 0x4f9c5d, BLOOM = 0xf6f9fb;
const flat = (hex: number) => { const c = new Color(hex); return () => c; };

/** Een beekje op zo'n eilandje: welke kant het op loopt (`a`), hoe breed het is en hoe diep het valt. */
interface Brook { a: number; wide: number; long: number }

/**
 * Een kluit rots die in drie treden smaller wordt, met een grasdek dat in dikke lobben over de rand hangt.
 * Met een beekje erop krijg je de plek terug waar het over de rand valt, en de richting (`way`).
 */
function clod(w: Joiner, r: number, deep: number, seed: number, brook?: Brook) {
  const edge = (a: number) => r * (1 + 0.045 * (Math.sin(a * 3 + seed) + 0.6 * Math.sin(a * 5 + seed * 2.3))), lobes = Math.round(r * 2.6), n = lobes * 7, grass = new Color(GRASS), rows: number[][] = [];
  w.slab(Array.from({ length: 40 }, (_, i) => { const a = -i / 40 * TAU, q = edge(a) * 0.97; return [Math.cos(a) * q, -Math.sin(a) * q * 0.86] as const; }).reverse(), 0.24, LAWN, { y: 0.02, rx: -Math.PI / 2 }, 0.09);
  for (let i = 0; i <= n; i++) {
    const a = i / n * TAU, u = i / 7, lobe = Math.abs(Math.sin(u * Math.PI)) ** 0.55, hang = 0.34 + lobe * [0.62, 0.3, 0.46, 0.24][Math.floor(u) % 4], q = edge(a), c = Math.cos(a), s = Math.sin(a);
    rows.push(([[q * 0.93, 0.1, 0.9], [q + 0.02, 0.06, 0.7], [q + 0.13, -0.1, 0.25], [q + 0.13, -0.34 - hang * 0.3, 0], [q + 0.04, -hang - 0.02, -0.5], [q - 0.22, -hang + 0.02, -1]] as const).map(([k, y, up]) => { const side = Math.sqrt(1 - up * up); return w.vertex(V(c * k, y, s * k * 0.86), V(c * side, up, s * side), grass); }));
    if (i) for (let k = 0; k < 5; k++) { const [e, f] = [rows[i - 1], rows[i]]; w.triangle(e[k], f[k], e[k + 1]); w.triangle(f[k], f[k + 1], e[k + 1]); }
  }
  let y = -0.55; ROCK.forEach((hex, i) => { const h = deep * [0.3, 0.32, 0.38][i], a = 0.9 - i * 0.24; w.turned([[r * a, 0], [r * a * 0.98, -h * 0.24], [r * (a - 0.13), -h * 0.9], [r * (a - 0.2), -h * 1.06], [0, -h * (i === 2 ? 1.5 : 1.06)]].reverse() as [number, number][], hex, { x: Math.sin(seed + i) * r * 0.05, y, z: 0, ry: seed + i }, 11); y -= h * 0.84; });
  if (!brook) return null;
  // Een bronnetje midden op het gras, en vandaar in een slap bochtje naar de rand
  const { a, wide } = brook, lip = V(Math.cos(a), 0, Math.sin(a) * 0.86).multiplyScalar(edge(a) + 0.1), way = Math.atan2(lip.z, lip.x), end = lip.length(), spring = 0.3 * r;
  const bank = (side: number) => Array.from({ length: 9 }, (_, i) => { const t = i / 8; return [lerp(spring, end, t), side * wide * (0.42 + 0.12 * Math.sin(t * 5 + side)) + 0.064 * r * Math.sin(t * Math.PI)] as const; });
  const pond = Array.from({ length: 11 }, (_, i) => { const b = Math.PI * (0.62 + i / 10 * 0.76); return [spring + Math.cos(b) * wide * 0.9, Math.sin(b) * wide * 0.78] as const; });
  w.slab([...bank(-1), ...bank(1).reverse(), ...pond], 0.12, STREAM, { y: 0.13, ry: -way, rx: -Math.PI / 2 }, 0.04);
  return { x: lip.x, z: lip.z, way };
}
/** Boom met een dikke stam en een kroon van drie bollen. */
function tree(w: Joiner, x: number, z: number, s: number, hex: number) {
  w.at({ x, z, y: 0.12 }, () => { w.tube((t) => V(0.12 * s * Math.sin(t * 2), t * 1.5 * s, 0), (t) => (0.24 - t * 0.08) * s, flat(PILE), 4, 9); for (const [a, b, c, r] of [[0, 2.1, 0, 0.92], [0.66, 1.72, 0.2, 0.62], [-0.6, 1.66, 0.14, 0.6]]) { w.blob(V(a * s, b * s, c * s), [r * s, r * 0.84 * s, r * s], (t) => new Color(hex).multiplyScalar(t < 0.42 ? 0.84 : 1), { n: 9, m: 13 }); } });
}

/** Dun watervalletje vanaf (x, z) op de rand: het valt uit elkaar in slierten en lost onderweg op in nevel. */
function fall({ long, wide }: Brook, { x, z, way }: { x: number; z: number; way: number }): Mesh {
  const pos: number[] = [], uv: number[] = [], size: number[] = [], idx: number[] = [], n = 10, c = Math.cos(way), s = Math.sin(way);
  for (let i = 0; i <= n; i++) {
    const t = i / n, out = 0.75 * Math.sin(Math.min(1, t * 5) * Math.PI / 2) + t * 0.6, y = 0.14 - Math.max(0, t * long - 0.1), o = i * 2;
    for (const k of [-1, 1]) { const a = k * wide * (0.5 + t * t * 0.5); pos.push(x + s * a + c * out, y, z - c * a + s * out); uv.push(k * 0.5 + 0.5, t); size.push(wide, long); }
    if (i < n) idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('size', new Float32BufferAttribute(size, 2)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new Mesh(g, WATER); m.renderOrder = 3;
  return m;
}
const WATER = new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime, foam: day.foam, water: { value: new Color(STREAM) } },
    vertexShader: 'attribute vec2 size; varying vec2 vUv, vS; void main(){ vUv = uv; vS = size; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `varying vec2 vUv, vS; uniform float uTime; uniform vec3 foam, water;
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f*(3.-2.*f); vec4 h = fract(sin(vec4(dot(i,vec2(41.3,289.1)),dot(i+vec2(1.,0.),vec2(41.3,289.1)),dot(i+vec2(0.,1.),vec2(41.3,289.1)),dot(i+1.,vec2(41.3,289.1))))*43758.5); return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y); }
      void main(){
        // Onderaan blijven er alleen nog losse slierten over, en die worden wit
        float x = vUv.x*2.-1., y = vUv.y*vS.y, v = n(vec2(vUv.x*3.6*vS.x, y*.42-uTime*2.1)), late = smoothstep(.3,1.,vUv.y), side = 1.-abs(x)-.22*n(vec2(sign(x)*3., y*.7-uTime*2.));
        float body = smoothstep(.0,.06,side)*smoothstep(-.03,.03,v-late*.78), white = max(smoothstep(.55,.6,v), smoothstep(.2,.14,side));
        vec3 c = mix(water, foam*.93, max(white*step(.04,vUv.y), late)); float a = body*mix(1.,.55,late)*smoothstep(1.,.86,vUv.y); if (a < .02) discard;
        gl_FragColor = vec4(c, a);
        #include <colorspace_fragment>
      }`,
});

/** Zweefeilandjes rond de vulkaan en boven zee: een huisje met tuin, een appelboom met een schaap aan de rand, en twee kleintjes. */
export function islets(kit: Kit) {
  const { life } = kit;
  /** Eén eilandje dat heel langzaam deint. `dress` zet er iets op, in zijn eigen stelsel met het gras op y = 0, en geeft terug waar er rook uit een schoorsteen komt. */
  const isle = (x: number, y: number, z: number, ry: number, r: number, deep: number, seed: number, brook: Brook | undefined, dress: (j: Joiner, root: Group, lit: Joiner) => Fit | void) => {
    const place = kit.place(x, z, r + 5, { y: y - 3, far: 340 }), root = new Group(), j = new Joiner(), lit = new Joiner(), lip = clod(j, r, deep, seed, brook), v = V(0, 0, 0); let puff = 0;
    root.position.set(x, y, z); root.rotation.y = ry; place.add(root);
    const flue = dress(j, root, lit), body = new Mesh(j.build(), MAT.solid), lamps = lit.build(); body.receiveShadow = true; root.add(body);
    if (lamps.index!.count) { const m = new Mesh(lamps, MAT.lamp); place.detail(m, 150); root.add(m); }
    if (brook && lip) root.add(fall(brook, lip));
    place.animate((dt, time) => {
      // Elk in zijn eigen tempo, en zo weinig dat je het pas ziet als je blijft kijken
      if (!reducedMotion()) root.position.y = y + 0.35 * Math.sin(time * 0.23 + seed);
      if (flue && (puff -= dt) < 0) { puff = 1.5; kit.puffs.burst(root.localToWorld(v.set(flue.x ?? 0, flue.y ?? 0, flue.z ?? 0)), { count: 1, size: 0.55, speed: 0.1, up: 1, life: 2.6, ring: 0.05, drag: 0.4, color: 0xf1f5f8 }); }
    });
  };

  isle(-25, 35, -88, 0.35, 6.4, 7.4, 1, { a: 0.72, wide: 1.5, long: 13 }, (j, root, lit) => {
    const flue = house(j, lit, { x: -0.9, y: 0.14, z: -0.8, ry: 0.12 }, { w: 3.1, d: 2.5, h: 2.1, roof: RED, door: TEAL });
    tree(j, 3.4, -1.2, 1.35, LEAF); tree(j, -4.3, 0.3, 1.05, BLOOM); fence(j, [[1.6, 0.1, 3.6], [3.4, 0.1, 3], [4.8, 0.1, 1.8]]); fence(j, [[-4.6, 0.1, 2.4], [-3, 0.1, 3.5]]);
    // Een touwladder waar niemand ooit het eind van heeft gezien
    const hang = (t: number) => ({ y: 0.1 - t * 9.4, z: 4.9 + 0.7 * Math.min(1, t * 5) + 0.25 * Math.sin(t * 5) });
    for (const s of [-1, 1]) j.tube((t) => V(-1.4 + s * 0.34, hang(t).y, hang(t).z), () => 0.07, flat(ROPE), 14, 6); for (let i = 0; i < 11; i++) j.block(0.86, 0.13, 0.14, WOOD, { x: -1.4, ...hang((i + 1.2) / 12) }, 0.04);
    life.add('zaadje', { on: root, at: [1.4, 0.12, 1.4], yaw: 0.2, look: 0, act: 'wave', busy: true });
    return flue;
  });
  // De boomgaard: appels genoeg, maar het schaap kijkt liever over de rand
  isle(35.5, 32, -54, -0.3, 4.7, 5.6, 2.4, { a: 2.3, wide: 1.2, long: 10 }, (j, root) => {
    tree(j, -0.6, -0.9, 1.9, LEAF); for (const [x, y, z] of [[-1.7, 3.7, 0.4], [0.2, 3.2, 0.9], [0.9, 4.2, -0.2], [-0.9, 4.9, 0.5]]) j.blob(V(x, y, z), 0.24, flat(RED), { n: 6, m: 9 });
    life.add('schaap', { on: root, at: [1.7, 0.12, 2.9], yaw: 0.1, look: 0, busy: true }).watch = V(30, 0, -30); life.add('schaap', { on: root, at: [-2.6, 0.12, 1.2], yaw: -0.8, look: 2, act: 'sleep', busy: true });
  });
  // Een kale rots met een vlag erop: iemand was hier het eerst
  isle(-76, 24, -44, 0.5, 3.2, 4.4, 4.1, undefined, (j) => {
    j.turned([[0.12, 0], [0.1, 2.9], [0.2, 2.96], [0.16, 3.16], [0, 3.2]], [WHITE, WHITE, YELLOW, YELLOW], { x: 0.5, y: 0.1 }, 10); j.slab([[0, -0.44], [0, 0.44], [-1.3, 0.4], [-1, 0], [-1.3, -0.4]], 0.1, RED, { x: 0.42, y: 2.46 }, 0.03); tree(j, -1.4, 0.4, 0.75, LEAF);
  });
  isle(77, 23, 6, -0.6, 3.6, 4.8, 5.3, undefined, (j, root) => { tree(j, 1.2, -0.4, 1.2, BLOOM); tree(j, -1.5, 0.2, 0.85, LEAF); life.add('toekan', { on: root, at: [-0.2, 0.12, 1.7], look: 1, busy: true }); });
}
