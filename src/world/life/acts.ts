import type { Act, Hold } from './index';
import type { Gesture } from './gestures';
import { clamp, lerp } from '../../core/noise';
import { chance, drift, ease, P, type Pose } from './pose';

/** De maat waarop iedereen danst en muziek maakt. */
export const BPM = 104;
const TAU = Math.PI * 2;

/** Wat een houding moet weten over de bewoner en dit moment. */
export interface Moment {
  /** Eigen klok, en de maat die iedereen deelt (in tellen). */
  t: number; beat: number;
  /** Vast toevalsgetal van deze bewoner, en van het groepje waar hij mee danst. */
  seed: number; troop: number;
  /** Zijn pas: +1 = linkervoet voor, −1 = rechtervoet voor; en hoe hard hij loopt (0 = staat stil). */
  stride: number; going: number;
  /** Waar hij mee bezig is, en of hij op iets zit (tak, paal, bankje): wat hangt mag dan onder zijn voeten door. */
  act: Act; perch: boolean;
  /** Hoe hoog hij boven de grond is, en hoe hard hij daalt (0 = niet). */
  air: number; fall: number;
  hold: Hold; carry: Carry | null;
  /** Hoe ver het lijf moet zakken om op de grond te zitten, en om te drijven. */
  low: number; deep: number;
  /** Slaapt staand, omdat hij te rond is om te zitten. */
  upright: boolean;
}
/** Hoe iemand iets vasthoudt: stand van de armen, en of dat twee handen kost. */
export interface Carry { up: number; fore: number; both?: boolean; dip?: number; swing?: number }

interface Routine {
  /** Doorlopende houding. */
  pose: (p: Pose, m: Moment) => void;
  /** Gebaren die er af en toe overheen komen, en hoeveel seconden rust ertussen zit. */
  gestures: readonly Gesture[]; rest: readonly [min: number, max: number];
  /** Staat met beide voeten op de grond; zo niet, dan hangen de voeten aan het lijf. */
  planted: boolean;
}

/** Zakt precies op de tel en komt rustiger weer omhoog. */
const dip = (f: number) => (0.5 + 0.5 * Math.cos(f * TAU)) ** 1.5;
const frac = (v: number) => v - Math.floor(v);
/** Snelle klap die uitdooft: 1 op het moment zelf. */
const hit = (f: number) => Math.exp(-f * 5) * ease(f / 0.06 + 0.4);

/** Rust: armen los langs het lijf, kin iets omhoog, want iedereen om hem heen is groter. */
function stand(p: Pose, m: Moment, k = 1) {
  const air = Math.sin(m.t * 1.85), w = drift(m.t, 3.7, m.seed), s = drift(m.t, 5.3, m.seed + 1);
  p[P.upL] = 0.34 + air * 0.035 + Math.max(0, s) * 0.14; p[P.upR] = 0.34 + air * 0.035 + Math.max(0, -s) * 0.14; p[P.foreL] = 0.15 - s * 0.3; p[P.foreR] = 0.15 + s * 0.3; p[P.smile] = 0.45;
  p[P.lean] = -0.03; p[P.nod] = -0.07 + air * 0.012; p[P.squash] = air * 0.016;
  p[P.x] = w * 0.05 * k; p[P.roll] = w * 0.055 * k; p[P.tilt] = drift(m.t, 4.6, m.seed + 2) * 0.09 * k - w * 0.03; p[P.twist] = s * 0.1 * k;
  p[P.sway] = Math.sin(m.t * 1.3) * 0.05; p[P.joy] = Math.max(0, air) * 0.05;
}
/** Armen zoals het voorwerp dat vraagt. */
function carry(p: Pose, m: Moment, k = 1) {
  const c = m.carry; if (!c) return;
  p[P.upR] += (c.up - p[P.upR]) * k; p[P.foreR] += (c.fore - p[P.foreR]) * k; p[P.dip] += (c.dip ?? 0) * k; p[P.swing] += (c.swing ?? 0) * k;
  if (c.both) { p[P.upL] += (c.up - p[P.upL]) * k; p[P.foreL] += (c.fore - p[P.foreL]) * k; }
}

/** Vier danspasjes van elk vier tellen; een groepje deelt de volgorde, dus wie bij elkaar staat danst samen. */
const STEPS: ((p: Pose, b: number) => void)[] = [
  // Stap opzij en tik bij; de armen zwiepen als ruitenwissers mee.
  (p, b) => {
    const n = Math.floor(b), f = b - n, s = n % 2 ? 1 : -1, go = -s + 2 * s * ease(f / 0.5) + s * 0.25 * Math.sin(Math.PI * clamp((f - 0.35) / 0.4)), tap = Math.sin(Math.PI * clamp(f / 0.55)), l = go * 0.5 + 0.5;
    p[P.x] = go * 0.15; p[P.roll] = go * 0.17; p[P.tilt] = -go * 0.16; p[P.twist] = go * 0.22; p[P.y] = -0.05 * dip(f) + 0.03 * tap; p[P.squash] = 0.07 - 0.17 * dip(f);
    p[s > 0 ? P.liftL : P.liftR] = tap * 0.1; p[s > 0 ? P.liftR : P.liftL] = f > 0.5 ? Math.sin((f - 0.5) * TAU) * 0.06 : 0;
    p[P.upL] = lerp(0.95, 2.35, l); p[P.upR] = lerp(2.35, 0.95, l); p[P.foreL] = lerp(1.7, 0.1, l); p[P.foreR] = lerp(0.1, 1.7, l); p[P.sway] = -go * 0.2;
  },
  // Handen om en om de lucht in.
  (p, b) => {
    const n = Math.floor(b), f = b - n, k = ease(f / 0.3) + 0.22 * Math.sin(Math.PI * clamp((f - 0.12) / 0.5)), l = n % 2 ? k : 1 - k, r = 1 - l, d = l - r;
    p[P.upL] = lerp(0.6, 3.1, l); p[P.upR] = lerp(0.6, 3.1, r); p[P.foreL] = lerp(1.3, 0.25, l); p[P.foreR] = lerp(1.3, 0.25, r); p[P.longL] = 0.25 * clamp(l); p[P.longR] = 0.25 * clamp(r);
    p[P.roll] = d * 0.19; p[P.x] = d * 0.09; p[P.tilt] = -d * 0.12; p[P.twist] = -d * 0.18; p[P.y] = -0.045 * dip(f); p[P.squash] = 0.09 - 0.2 * dip(f); p[P.gazeX] = d * 0.5; p[P.gazeY] = -0.5; p[P.nod] = -0.12;
    p[P.toeR] = clamp(l) * 0.6; p[P.toeL] = clamp(r) * 0.6;
  },
  // Twisten: steeds dieper door de knieën, en op de laatste tel in één keer omhoog.
  (p, b) => {
    const s = Math.sin(b * Math.PI), a = Math.sign(s) * Math.abs(s) ** 0.55, f = b % 4, low = f < 3 ? f / 3 : 1 - ease((f - 3) / 0.35), up = f > 3 ? Math.sin(Math.PI * clamp((f - 3) / 0.8)) : 0;
    p[P.twist] = a * 0.72; p[P.turn] = -a * 0.5; p[P.y] = -0.07 * low + 0.05 * up; p[P.squash] = -0.16 * low + 0.05 * Math.abs(s) + 0.14 * up; p[P.lean] = 0.1 * low - 0.1 * up; p[P.toeL] = p[P.toeR] = 0.6 * up;
    p[P.upL] = lerp(1.25, 3.1, up); p[P.upR] = lerp(1.25, 3.1, up); p[P.foreL] = 1.0 + a * 0.75; p[P.foreR] = 1.0 - a * 0.75;
  },
  // Aanloop, sprong met een draai, en dan twee keer boven het hoofd klappen.
  (p, b) => {
    const f = b % 4, up = ease((f - 0.8) / 0.25) * ease((1.75 - f) / 0.2), clap = f > 2 ? 0.5 + 0.5 * Math.cos((f - 2) * TAU) : 0;
    p[P.spin] = TAU * ease((f - 1.08) / 0.8); p[P.squash] = -0.16 * ease(f / 0.6) * ease((1 - f) / 0.25) + (f > 1.6 ? -0.12 * dip(f) + 0.05 : 0);
    p[P.y] = -0.05 * ease(f / 0.6) * ease((1.05 - f) / 0.2);
    p[P.upL] = p[P.upR] = f < 2 ? 0.5 + 1.6 * up : 2.7 + 0.3 * clap; p[P.foreL] = p[P.foreR] = f < 2 ? 0.2 : 0.5 + 0.95 * clap; p[P.longL] = p[P.longR] = f > 2 ? 0.16 : 0;
    p[P.nod] = f > 2 ? -0.2 : 0;
  },
];
/** Op deze tel van een dansje springt iedereen; de sprong zelf is echte zwaartekracht. */
export const leapsAt = (beat: number, troop: number) => danceStep(beat, troop) === 3 && ((beat % 4) + 4) % 4 === 1;
const danceStep = (beat: number, troop: number) => { const bar = Math.floor(beat / 4); return [0, 1, 0, 2, 1, 3][(bar + Math.floor(chance(troop) * 6)) % 6]; };

function dance(p: Pose, m: Moment) {
  p[P.smile] = 0.9; p[P.gape] = 0.25; p[P.nod] = -0.05; p[P.joy] = 0.5 * dip(frac(m.beat) + 0.5); p[P.tuft] = -0.25 * dip(frac(m.beat));
  // Ogen dicht van plezier, een maat per keer.
  if (chance(Math.floor(m.beat / 4) + m.seed * 91) < 0.55) { p[P.shutL] = p[P.shutR] = 1; p[P.arc] = 1; }
  STEPS[danceStep(m.beat, m.troop)](p, m.beat);
}

function music(p: Pose, m: Moment) {
  const b = m.beat, f = frac(b), s = Math.sin(b * Math.PI), step = Math.floor(b * 2);
  stand(p, m, 0.3);
  p[P.y] = -0.03 * dip(f); p[P.squash] = 0.03 - 0.075 * dip(f); p[P.roll] = s * 0.07; p[P.x] = s * 0.03; p[P.nod] = 0.12 * dip(f) - 0.05; p[P.tuft] = -0.2 * dip(f); p[P.smile] = 0.8;
  if (chance(Math.floor(b / 4) + m.seed * 37) < 0.5) { p[P.shutL] = p[P.shutR] = 1; p[P.arc] = 1; }
  switch (m.hold) {
    case 'trommel': {
      // Achtsten, om en om; de eerste tel krijgt een klap met de hele arm.
      const l = hit(frac(b)), r = hit(frac(b + 0.5)), big = Math.floor(b) % 4 === 0 ? 1.5 : 1;
      p[P.upL] = 1.5 + big * 0.2 - (0.5 + big * 0.2) * l; p[P.upR] = 1.7 - 0.7 * r; p[P.foreL] = p[P.foreR] = 1.95; p[P.longL] = p[P.longR] = 0.2; p[P.twist] = s * 0.1; p[P.gazeY] = 0.1;
      break;
    }
    case 'trompet': {
      const blow = [1, 0, 1, 1, 0, 1, 1, 0, 1, 1, 1, 0, 1, 0, 0, 0][step % 16] * hit(frac(b * 2)), phrase = Math.sin(b * Math.PI / 4);
      p[P.upL] = 1.5; p[P.upR] = 1.45; p[P.foreL] = 1.5; p[P.foreR] = 2.1; p[P.longL] = 0.25; p[P.longR] = 0.45; p[P.lean] = -0.06 - 0.08 * phrase; p[P.dip] = -0.05 - 0.28 * phrase; p[P.twist] = -0.18 + 0.1 * phrase; p[P.squash] = 0.05 - 0.07 * blow; p[P.gape] = 0.2; p[P.smile] = 0; p[P.y] = 0.02 * blow; p[P.nod] = -0.1 * phrase;
      break;
    }
    case 'maracas': {
      const l = hit(frac(b)), r = hit(frac(b + 0.5));
      p[P.upL] = 1.75 - 0.7 * l + 0.5 * Math.max(0, s); p[P.upR] = 1.75 - 0.7 * r + 0.5 * Math.max(0, -s); p[P.foreL] = p[P.foreR] = 0.9; p[P.twist] = s * 0.18; p[P.x] = s * 0.07;
      break;
    }
    default: {
      // Zingen: lange tonen met open mond, armen wijd bij de hoge.
      const note = Math.floor(b / 2), long = ease(frac(b / 2) / 0.12) * ease((1 - frac(b / 2)) / 0.25), high = chance(note + m.troop * 5);
      p[P.gape] = (0.35 + 0.6 * high) * long; p[P.smile] = 0.35; p[P.upL] = p[P.upR] = 0.5 + high * long * 1.0; p[P.foreL] = p[P.foreR] = 0.6; p[P.neck] = 0.03 * high * long; p[P.nod] = -0.1 - 0.2 * high * long; p[P.squash] += 0.05 * high * long;
      carry(p, m);
    }
  }
}

function seat(p: Pose, m: Moment) {
  p[P.y] = -m.low; p[P.stepL] = p[P.stepR] = 0.2; p[P.liftL] = p[P.liftR] = 0.05; p[P.toeL] = p[P.toeR] = -1.05;
  // Wiebelt af en toe met zijn voeten, en houdt dan weer op.
  const k = ease((Math.sin(m.t * 0.55 + m.seed * 9) - 0.1) * 2), a = Math.sin(m.t * 6.2);
  p[P.toeL] += a * 0.35 * k; p[P.toeR] -= a * 0.35 * k;
}

export const ACTS: Record<Act, Routine> = {
  idle: { pose: (p, m) => { stand(p, m); carry(p, m); }, gestures: ['krab', 'gaap', 'rek', 'tuur', 'nies', 'wip', 'voetje', 'neurie'], rest: [3.5, 9], planted: true },
  wave: { pose: (p, m) => { stand(p, m); carry(p, m); p[P.smile] = 0.9; }, gestures: ['zwaai', 'zwaai', 'dag'], rest: [1.2, 3.4], planted: true },
  cheer: {
    pose: (p, m) => { const f = frac(m.beat), k = dip(f); stand(p, m, 0.5); carry(p, m, 0.6); p[P.y] = -0.03 * k; p[P.squash] = 0.03 - 0.07 * k; p[P.upL] = Math.max(p[P.upL], 1.2 + 0.5 * k); p[P.upR] = Math.max(p[P.upR], 1.2 + 0.5 * k); p[P.foreL] = p[P.foreR] = 0.9; p[P.smile] = 1; p[P.gape] = 0.35; if (chance(Math.floor(m.beat / 3) + m.seed * 53) < 0.6) { p[P.shutL] = p[P.shutR] = p[P.arc] = 1; } },
    gestures: ['juich', 'juich', 'klap'], rest: [0.35, 1.5], planted: true,
  },
  clap: { pose: (p, m) => { stand(p, m, 0.7); carry(p, m); p[P.smile] = 0.9; }, gestures: ['klap', 'klap', 'klap', 'juich'], rest: [0.5, 1.6], planted: true },
  dance: { pose: dance, gestures: [], rest: [99, 99], planted: true },
  music: { pose: music, gestures: [], rest: [99, 99], planted: true },
  walk: {
    pose: (p, m) => {
      const { stride: s, going: k } = m; stand(p, m, 1 - k); const swing = s * 0.9;
      // Armen zwaaien tegen de benen in; bij kleine armen telt vooral de richting.
      p[P.upL] += (0.42 + Math.abs(swing) * 0.4 - p[P.upL]) * k; p[P.upR] += (0.42 + Math.abs(swing) * 0.4 - p[P.upR]) * k; p[P.foreL] += (-swing * 1.5 - p[P.foreL]) * k; p[P.foreR] += (swing * 1.5 - p[P.foreR]) * k;
      p[P.lean] += 0.09 * k; p[P.twist] += -s * 0.14 * k; p[P.turn] += s * 0.1 * k; carry(p, m);
    },
    gestures: ['tuur', 'krab', 'neurie', 'wip', 'voetje'], rest: [2.5, 6], planted: true,
  },
  work: { pose: (p, m) => { stand(p, m, 0.5); carry(p, m); p[P.lean] += 0.04; p[P.gazeY] = 0.22; p[P.smile] = 0.3; }, gestures: ['kneed'], rest: [0.8, 2.2], planted: true },
  sit: { pose: (p, m) => { stand(p, m, 0.6); p[P.upL] = p[P.upR] = 0.55; p[P.foreL] = p[P.foreR] = -0.5; p[P.x] = 0; p[P.lean] = -0.09; carry(p, m); seat(p, m); }, gestures: ['wip', 'neurie', 'zwaai', 'gaap', 'krab'], rest: [4, 10], planted: false },
  sleep: {
    pose: (p, m) => {
      const b = Math.sin(m.t * 1.45), air = ease(b * 0.5 + 0.5);
      p[P.shutL] = p[P.shutR] = 1; p[P.arc] = -1; p[P.squash] = -0.05 + air * 0.075; p[P.gape] = 0.12 + air * 0.32; p[P.fear] = 0.32 - air * 0.22; p[P.tuft] = 0.45 - air * 0.25;
      p[P.upL] = p[P.upR] = 0.18; p[P.foreL] = p[P.foreR] = 0.6; carry(p, m, 0.6);
      if (m.upright) {
        // Zakt staand langzaam opzij, en schiet dan net op tijd weer rechtop.
        const c = frac(m.t / 7.5), side = chance(Math.floor(m.t / 7.5) + m.seed) < 0.5 ? -1 : 1, slip = c < 0.82 ? (c / 0.82) ** 2.2 : 1 - ease((c - 0.82) / 0.05) * (1 + 0.35 * Math.sin((c - 0.87) * 60) * Math.exp(-(c - 0.87) * 30));
        p[P.roll] = side * 0.24 * slip; p[P.tilt] = side * 0.22 * slip; p[P.nod] = 0.3; p[P.lean] = 0.04;
      } else { seat(p, m); p[P.toeL] = -0.95; p[P.toeR] = -1.1; p[P.roll] = 0.09; p[P.tilt] = 0.16; p[P.nod] = 0.26 - air * 0.09; p[P.lean] = 0.05; }
    },
    gestures: ['schrikwakker'], rest: [11, 26], planted: false,
  },
  swim: {
    pose: (p, m) => {
      // Schoolslag: rustig uitdrijven na elke haal.
      const c = frac(m.t * 0.46), pull = ease(c / 0.3) * ease((1 - c) / 0.5), glide = ease((c - 0.25) / 0.2) * ease((1 - c) / 0.3);
      p[P.y] = -m.deep + Math.sin(m.t * 1.7) * 0.03 + pull * 0.05; p[P.lean] = 0.1 - glide * 0.12; p[P.roll] = Math.sin(m.t * 1.1) * 0.06; p[P.nod] = -0.12; p[P.squash] = pull * 0.06;
      p[P.upL] = p[P.upR] = 1.35 + 0.2 * pull; p[P.foreL] = p[P.foreR] = 1.35 - pull * 1.7; p[P.longL] = p[P.longR] = 0.15 * (1 - pull); p[P.smile] = 0.7; p[P.gape] = pull * 0.3; p[P.stepL] = Math.sin(m.t * 5) * 0.08; p[P.stepR] = -p[P.stepL]; p[P.liftL] = p[P.liftR] = p[P.y]; p[P.toeL] = p[P.toeR] = 0.8; p[P.wet] = 1;
    },
    gestures: ['zwaai', 'wip'], rest: [6, 14], planted: false,
  },
};

/** Wat iemand met zijn spullen doet als hij werkt of even niets doet. */
export const JOBS: Partial<Record<Hold, { work: readonly Gesture[]; pause?: readonly Gesture[]; rest: readonly [number, number] }>> = {
  hamer: { work: ['timmer', 'timmer', 'timmer', 'zweet'], rest: [0.5, 1.6] },
  bezem: { work: ['veeg', 'veeg', 'veeg', 'zweet'], rest: [0.4, 1.8] },
  hengel: { work: ['beet'], pause: ['beet'], rest: [6, 13] },
  dienblad: { work: ['serveer'], pause: ['serveer'], rest: [2, 5] },
  slinger: { work: ['hang'], pause: ['hang'], rest: [1.2, 3] },
  ijsje: { work: ['roep', 'roep', 'lik'], pause: ['lik', 'lik', 'wip'], rest: [1.6, 4.5] },
  friet: { work: ['roep', 'roep', 'hap'], pause: ['hap', 'hap', 'wip'], rest: [1.2, 4] },
  vlag: { work: ['roep'], pause: ['wip', 'tuur', 'juich'], rest: [2, 6] },
  koffer: { work: ['tuur', 'roep'], pause: ['tuur', 'voetje', 'zwaai', 'gaap'], rest: [2.5, 7] },
  lantaarn: { work: ['tuur'], pause: ['tuur', 'wip'], rest: [3, 7] },
};
