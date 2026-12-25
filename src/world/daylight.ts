import { Color, MathUtils, Vector3, type DirectionalLight, type Fog, type HemisphereLight, type Scene } from 'three';
import { clamp, lerp } from '../core/noise';
import { shared } from './materials';

/** Vaste lichtstanden. Eén race is één dag: van `ochtend` bij de start tot `avond` op het eilandfeest. */
export type LightName = 'ochtend' | 'dag' | 'goud' | 'avond' | 'onderwater';

/** Lucht van boven naar de horizon, zonneschijf en gloed, wolken van licht naar donker, zee van strand naar einder, mist, licht, en de kleur waar alles 's avonds naartoe trekt. */
const TINTS = ['zenith', 'high', 'low', 'horizon', 'disc', 'glare', 'cloudLit', 'cloudMid', 'cloudShade', 'shallow', 'lagoon', 'open', 'deep', 'far', 'foam', 'glint', 'fog', 'sun', 'sky', 'ground', 'veil'] as const;
/**
 * Getallen: sterkte van zon en hemellicht, schaduwtint, richting van het zonlicht, plek van de schijf aan de hemel (graden vanaf het noorden, hoogte),
 * plek van de maan, sterren, lampen, begin en eind van de mist, spiegeling, baan van licht over het water, golvend licht en hoe sterk `veil` meetelt.
 */
const DIALS = ['beam', 'fill', 'shadeR', 'shadeG', 'shadeB', 'dirX', 'dirY', 'dirZ', 'sunAz', 'sunEl', 'moonAz', 'moonEl', 'stars', 'dusk', 'near', 'reachTo', 'mirror', 'trail', 'deepLight', 'veiled'] as const;
type Tint = (typeof TINTS)[number]; type Dial = (typeof DIALS)[number];
type Mood = Record<Tint, number> & Record<Dial, number>;

const MOODS: Record<LightName | 'schemer' | 'grot', Mood> = {
  ochtend: {
    zenith: 0x5da5e0, high: 0x84bce9, low: 0xbad8f0, horizon: 0xfaf6f0, disc: 0xfcf9f5, glare: 0xecd7b1, cloudLit: 0xfcf9f5, cloudMid: 0xedf3f7, cloudShade: 0xb2cde3,
    shallow: 0x96cfe4, lagoon: 0x4aa5c7, open: 0x3f91d4, deep: 0x3982be, far: 0x7fb4df, foam: 0xffffff, glint: 0xecf5f9, fog: 0xdbe8f2, sun: 0xf4ecde, sky: 0xe2eef7, ground: 0xbcc9d3, veil: 0xffffff,
    beam: 2.5, fill: 1.6, shadeR: 0.95, shadeG: 1.01, shadeB: 1.05, dirX: 0.66, dirY: 0.53, dirZ: 0.5, sunAz: 36, sunEl: 11, moonAz: -20, moonEl: -14, stars: 0, dusk: 0, near: 70, reachTo: 420, mirror: 0.5, trail: 0.35, deepLight: 0, veiled: 0,
  },
  dag: {
    zenith: 0x3c93db, high: 0x50a0e2, low: 0x8dc2ed, horizon: 0xdbeaf5, disc: 0xffffff, glare: 0xfbf8f3, cloudLit: 0xffffff, cloudMid: 0xebf3f9, cloudShade: 0xaacce8,
    shallow: 0x88c8df, lagoon: 0x40a2c5, open: 0x3f93d8, deep: 0x3a86c6, far: 0x4995d3, foam: 0xffffff, glint: 0xdfeff4, fog: 0xb1d5f2, sun: 0xfbf9f5, sky: 0xe1edf7, ground: 0x9ebbd2, veil: 0xffffff,
    beam: 2.42, fill: 1.6, shadeR: 0.95, shadeG: 1.01, shadeB: 1.07, dirX: -0.36, dirY: 0.8, dirZ: 0.48, sunAz: 8, sunEl: 52, moonAz: -20, moonEl: -14, stars: 0, dusk: 0, near: 80, reachTo: 440, mirror: 0.45, trail: 0, deepLight: 0, veiled: 0,
  },
  goud: {
    zenith: 0x3984c1, high: 0x6bb0de, low: 0xd6e6ee, horizon: 0xf5e4c3, disc: 0xf9f5ed, glare: 0xf7efe0, cloudLit: 0xf9f5ee, cloudMid: 0xe9cca8, cloudShade: 0x9fbad1,
    shallow: 0xa3d3ea, lagoon: 0x4a9fbe, open: 0x3798bc, deep: 0x3674a6, far: 0x70acc2, foam: 0xfcf9f5, glint: 0xf5efe3, fog: 0xe1e9e2, sun: 0xe8caa4, sky: 0xdde9f3, ground: 0xa9b9c6, veil: 0xeed7bb,
    beam: 2.95, fill: 1.46, shadeR: 0.97, shadeG: 1.03, shadeB: 1.13, dirX: -0.76, dirY: 0.5, dirZ: 0.42, sunAz: -28, sunEl: 9, moonAz: 24, moonEl: -10, stars: 0, dusk: 0.35, near: 75, reachTo: 420, mirror: 0.55, trail: 1, deepLight: 0, veiled: 0.08,
  },
  // Zonsondergang, alleen onderweg van goud naar avond: rechtstreeks gemengd wordt die lucht grijs.
  schemer: {
    zenith: 0x3874a6, high: 0x669bc7, low: 0xc9d9e6, horizon: 0xf3dcc0, disc: 0xfbf5ea, glare: 0xf0cfae, cloudLit: 0xf5ede2, cloudMid: 0xe6e4e2, cloudShade: 0x83a9c8,
    shallow: 0x88bfd3, lagoon: 0x459cbb, open: 0x367fba, deep: 0x3672a4, far: 0x739ec2, foam: 0xfbf7f3, glint: 0xf7f0e8, fog: 0xa0bdd4, sun: 0xeed8bd, sky: 0xd9e8f5, ground: 0x9db2c3, veil: 0xe7eef5,
    beam: 2.1, fill: 1.5, shadeR: 0.95, shadeG: 1.01, shadeB: 1.09, dirX: -0.62, dirY: 0.6, dirZ: 0.48, sunAz: -36, sunEl: 2, moonAz: 22, moonEl: 4, stars: 0.3, dusk: 0.7, near: 68, reachTo: 410, mirror: 0.58, trail: 1, deepLight: 0, veiled: 0.05,
  },
  avond: {
    zenith: 0x1f375d, high: 0x346892, low: 0x5b8ab1, horizon: 0xd9cdbc, disc: 0xf1dcbc, glare: 0xe9c8a4, cloudLit: 0x8eb5d4, cloudMid: 0x618caf, cloudShade: 0x426a8a,
    shallow: 0x64aac3, lagoon: 0x3e95b5, open: 0x3779af, deep: 0x326691, far: 0x577b98, foam: 0xeff5fb, glint: 0xe3eef8, fog: 0x527a9a, sun: 0xf8f3ec, sky: 0xb1d5f2, ground: 0x6696be, veil: 0xabd2f1,
    beam: 1.5, fill: 1.5, shadeR: 0.92, shadeG: 0.98, shadeB: 1.07, dirX: -0.42, dirY: 0.74, dirZ: 0.52, sunAz: -44, sunEl: -7, moonAz: 21, moonEl: 15, stars: 1, dusk: 1, near: 60, reachTo: 400, mirror: 0.6, trail: 0.9, deepLight: 0, veiled: 0.08,
  },
  onderwater: {
    zenith: 0x8bcce4, high: 0x449fc0, low: 0x2c8db0, horizon: 0x257e9f, disc: 0xf5faf6, glare: 0xdcedf3, cloudLit: 0x449fc0, cloudMid: 0x3a95b6, cloudShade: 0x2c8db0,
    shallow: 0x7bc1da, lagoon: 0x40a2c5, open: 0x2f95bb, deep: 0x215f92, far: 0x257e9f, foam: 0xedf6f9, glint: 0xdcedf3, fog: 0x2b86a7, sun: 0xe9f4f8, sky: 0xa3d5e7, ground: 0x3671a2, veil: 0x8acce4,
    beam: 1.7, fill: 1.7, shadeR: 0.87, shadeG: 1.02, shadeB: 1.03, dirX: -0.18, dirY: 0.95, dirZ: 0.26, sunAz: 0, sunEl: 80, moonAz: -20, moonEl: -40, stars: 0, dusk: 0.25, near: 12, reachTo: 78, mirror: 0.2, trail: 0, deepLight: 1, veiled: 0.22,
  },
  grot: {
    zenith: 0x223a61, high: 0x38688f, low: 0x517fa5, horizon: 0x6594bb, disc: 0xffffff, glare: 0x8eb5d4, cloudLit: 0x8eb5d4, cloudMid: 0x618caf, cloudShade: 0x426a8a,
    shallow: 0x59a4bf, lagoon: 0x398ead, open: 0x3270a3, deep: 0x2e618a, far: 0x467397, foam: 0xebf3fa, glint: 0xd7e7f4, fog: 0x48769b, sun: 0xdbe9f5, sky: 0xb1d5f2, ground: 0x91aec6, veil: 0x9ccaef,
    beam: 1.3, fill: 1.55, shadeR: 0.93, shadeG: 0.99, shadeB: 1.07, dirX: -0.3, dirY: 0.88, dirZ: 0.36, sunAz: 0, sunEl: 52, moonAz: -20, moonEl: -14, stars: 0, dusk: 1, near: 45, reachTo: 260, mirror: 0.4, trail: 0, deepLight: 0, veiled: 0.1,
  },
};
/** De dag als opeenvolging van standen, met hun plek op de schaal van 0 tot 1. */
const DAY: readonly (readonly [number, keyof typeof MOODS])[] = [[0, 'ochtend'], [0.35, 'dag'], [0.7, 'goud'], [0.86, 'schemer'], [1, 'avond']];

/** Uniforms voor lucht, wolken en zee. */
export const day = {
  ...(Object.fromEntries(TINTS.map((k) => [k, { value: new Color() }])) as Record<Tint, { value: Color }>),
  /** Richting naar het zonlicht (na zonsondergang: het maanlicht), voor de lichte kant van wolken en golven. */
  uBeam: { value: new Vector3() }, uSun: { value: new Vector3() }, uMoon: { value: new Vector3() },
  /** Sterren, spiegeling van de lucht in zee, en de lichtbaan op het water. */
  uStars: { value: 0 }, uMirror: { value: 0 }, uTrail: { value: 0 },
};

const N = TINTS.length * 3, SIZE = N + DIALS.length, tmp = new Color();
/** Kleuren mengen we in Oklab: daar blijft een overgang van blauw naar goud helder in plaats van grauw. */
function encode(m: Mood): Float32Array {
  const out = new Float32Array(SIZE);
  TINTS.forEach((k, i) => {
    const { r, g, b } = tmp.setHex(m[k]), l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), a = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
    out.set([0.2104542553 * l + 0.793617785 * a - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * a + 0.4505937099 * s, 0.0259040371 * l + 0.7827717662 * a - 0.808675766 * s], i * 3);
  });
  DIALS.forEach((k, i) => { out[N + i] = m[k]; });
  return out;
}
const decode = (v: Float32Array, i: number, to: Color) => {
  const L = v[i], A = v[i + 1], B = v[i + 2], l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3, m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3, s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
  return to.setRGB(Math.max(0, 4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s), Math.max(0, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s), Math.max(0, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s));
};
const CODE = Object.fromEntries(Object.entries(MOODS).map(([k, m]) => [k, encode(m)])) as Record<keyof typeof MOODS, Float32Array>;
const blend = (v: Float32Array, to: Float32Array, k: number) => { if (k > 0) for (let i = 0; i < SIZE; i++) v[i] += (to[i] - v[i]) * k; };
const aim = (to: Vector3, az: number, el: number) => to.set(Math.sin(az * MathUtils.DEG2RAD) * Math.cos(el * MathUtils.DEG2RAD), Math.sin(el * MathUtils.DEG2RAD), -Math.cos(az * MathUtils.DEG2RAD) * Math.cos(el * MathUtils.DEG2RAD));

/** Zon, lucht, mist en zee veranderen samen, zodat elk moment van de dag één sfeer heeft. */
export class Daylight {
  /** 0 = overdag, 1 = avond: dan branden de lampen, ramen en lantaarns. */
  dusk = 0;
  /** 0 = buiten, 1 = in de grot. */
  dim = 0;
  /** Zicht: 1 = gewoon, groter = de mist wijkt, voor de kaart en verre vluchten. */
  reach = 1;
  /** Richting naar het licht dat schaduw geeft. */
  readonly beam = new Vector3();
  private moment = 0.35; private wet = 0;
  private from = [0.35, 0]; private goal = [0.35, 0]; private age = 1; private span = 0;
  private now = new Float32Array(SIZE);
  constructor(private sun: DirectionalLight, private hemi: HemisphereLight, private scene: Scene) { this.apply(); }

  /** Vloeiend naar een vaste stand, of naar een moment van de dag (0 = ochtend, 1 = avond). */
  to(target: LightName | number, seconds = 3) {
    this.from = [this.moment, this.wet];
    this.goal = target === 'onderwater' ? [this.goal[0], 1] : [typeof target === 'number' ? clamp(target) : DAY.find(([, name]) => name === target)![0], 0];
    this.age = 0; this.span = seconds;
    if (seconds <= 0) this.update(0);
  }
  /** Meteen, voor achter een overgang. */
  snap(target: LightName | number) { this.to(target, 0); }

  update(dt: number) {
    if (this.age < 1) {
      this.age = this.span > 0 ? Math.min(1, this.age + dt / this.span) : 1;
      const k = this.age * this.age * (3 - 2 * this.age);
      this.moment = lerp(this.from[0], this.goal[0], k); this.wet = lerp(this.from[1], this.goal[1], k);
    }
    this.apply();
  }

  private apply() {
    const v = this.now; let i = 0;
    while (i < DAY.length - 2 && this.moment > DAY[i + 1][0]) i++;
    v.set(CODE[DAY[i][1]]);
    blend(v, CODE[DAY[i + 1][1]], (this.moment - DAY[i][0]) / (DAY[i + 1][0] - DAY[i][0]));
    blend(v, CODE.onderwater, this.wet); blend(v, CODE.grot, this.dim);
    TINTS.forEach((k, n) => decode(v, n * 3, day[k].value));
    const at = (k: number) => v[N + k], fog = this.scene.fog as Fog;
    this.sun.color.copy(day.sun.value); this.sun.intensity = at(0);
    this.hemi.color.copy(day.sky.value); this.hemi.groundColor.copy(day.ground.value); this.hemi.intensity = at(1);
    shared.uShade.value.setRGB(at(2), at(3), at(4));
    this.beam.set(at(5), at(6), at(7)).normalize(); day.uBeam.value.copy(this.beam);
    aim(day.uSun.value, at(8), at(9)); aim(day.uMoon.value, at(10), at(11));
    day.uStars.value = at(12); this.dusk = shared.uDusk.value = at(13);
    fog.color.copy(day.fog.value); fog.near = at(14) * this.reach; fog.far = at(15) * this.reach;
    day.uMirror.value = at(16); day.uTrail.value = at(17); shared.uDeep.value = at(18);
    // Alleen de tint telt: de helderheid van het beeld blijft gelijk.
    const { r, g, b } = day.veil.value; shared.uVeil.value.set(r, g, b).multiplyScalar(1 / Math.max(0.01, r * 0.3 + g * 0.6 + b * 0.1)); shared.uVeiled.value = at(19);
    this.scene.environmentIntensity = 0.32 * at(1);
  }
}
