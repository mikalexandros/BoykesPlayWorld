const fract = (v: number) => v - Math.floor(v);
const hash = (x: number, y: number, z: number) => fract(Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453);
const fade = (t: number) => t * t * (3 - 2 * t);
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
export const smoothstep = (a: number, b: number, v: number) => fade(clamp((v - a) / (b - a)));

/** Zachte value-noise in [-1, 1]. */
export function noise3(x: number, y: number, z: number): number {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z);
  const fx = fade(x - ix), fy = fade(y - iy), fz = fade(z - iz);
  const h = (a: number, b: number, c: number) => hash(ix + a, iy + b, iz + c);
  const layer = (c: number) => lerp(lerp(h(0, 0, c), h(1, 0, c), fx), lerp(h(0, 1, c), h(1, 1, c), fx), fy);
  return lerp(layer(0), layer(1), fz) * 2 - 1;
}
export const noise2 = (x: number, y: number) => noise3(x, y, 0.5);
