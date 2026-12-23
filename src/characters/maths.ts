export { clamp, lerp } from '../core/noise';

export const TAU = Math.PI * 2;
/** Hoek terug naar een halve draai links of rechts. */
export const wrap = (a: number) => a - TAU * Math.round(a / TAU);
export const between = (a: number, b: number) => a + Math.random() * (b - a);
/** Nadert `to`, bij elke beeldsnelheid even vlot. */
export const damp = (from: number, to: number, rate: number, dt: number) => to + (from - to) * Math.exp(-rate * dt);
/** Nieuwe snelheid van een veer: `w` = hoe strak, `z` = demping (1 = zonder natrillen). Blijft ook bij een haperend beeld stabiel. */
export const spring = (x: number, speed: number, goal: number, w: number, z: number, dt: number) => (speed + (goal - x) * w * w * dt) / (1 + 2 * z * w * dt + w * w * dt * dt);
