import { random } from './theory';

/**
 * Alle instrumenten. Elke klank wordt één keer uitgerekend en daarna alleen nog afgespeeld: dat klinkt rijker dan losse oscillatoren
 * en kost tijdens het spelen bijna niets. Melodische instrumenten krijgen om de drie halve tonen een eigen opname.
 */
export type Tonal = 'marimba' | 'kalimba' | 'pan' | 'bell' | 'uke' | 'nylon' | 'bass' | 'flute' | 'strings' | 'brass';
export type Drum = 'kick' | 'congaLow' | 'congaHigh' | 'slap' | 'bongo' | 'block' | 'rim' | 'shaker' | 'hat' | 'clap' | 'snare' | 'crash' | 'swell';
export type Effect = 'shell' | 'knock' | 'coconut' | 'drop' | 'splash' | 'whoosh' | 'applause' | 'shimmer';
export type Voice = Tonal | Drum | Effect;

export const RATE = 32000;
const TAU = Math.PI * 2;
/** Rekenwerk in hapjes: tussen twee yields zit hooguit een paar milliseconden, zodat het beeld niet hapert. */
export type Work = Generator<void, Float32Array[]>;
interface Recipe { low?: number; high?: number; loop?: boolean; level?: number; make: (hz: number) => Work }

const silence = (seconds: number) => new Float32Array(Math.ceil(seconds * RATE));
const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));

/** Uitstervende trilling: één eigentoon van een staaf, vel of pan. `tau` = tijd tot 37%. */
function ring(o: Float32Array, f: number, amp: number, tau: number, from = 0) {
  if (f > RATE * 0.42) return;
  const w = TAU * f / RATE, r = Math.exp(-1 / (tau * RATE)), a = 2 * r * Math.cos(w), b = r * r, end = Math.min(o.length, from + Math.ceil(tau * RATE * 10));
  let y2 = 0, y1 = amp * r * Math.sin(w);
  for (let i = from + 1; i < end; i++) { o[i] += y1; const y = a * y1 - b * y2; y2 = y1; y1 = y; }
}
/** Als `ring`, maar de toon bloeit in `attack` seconden op in plaats van er meteen te zijn. */
function bloom(o: Float32Array, f: number, amp: number, tau: number, attack: number) {
  ring(o, f, amp, tau); ring(o, f, -amp, 1 / (1 / tau + 1 / attack));
}
type Shape = 'low' | 'high' | 'band' | 'peak';
function filter(o: Float32Array, shape: Shape, f: number, q = 0.7, gain = 0) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), g = 10 ** (gain / 40);
  let b0 = al, b1 = 0, b2 = -al, a0 = 1 + al, a2 = 1 - al;
  if (shape === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (shape === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (shape === 'peak') { b0 = 1 + al * g; b1 = -2 * c; b2 = 1 - al * g; a0 = 1 + al / g; a2 = 1 - al / g; }
  b0 /= a0; b1 /= a0; b2 /= a0; a2 /= a0; const a1 = -2 * c / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < o.length; i++) { const x = o[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; o[i] = y1 = y; }
  return o;
}
/** Ruis met een eigen omhulling. */
function hiss(seconds: number, seed: number, env: (t: number) => number) {
  const o = silence(seconds), r = random(seed);
  for (let i = 0; i < o.length; i++) o[i] = (r() * 2 - 1) * env(i / RATE);
  return o;
}
const add = (o: Float32Array, x: Float32Array, gain = 1, from = 0) => { for (let i = 0, n = Math.min(x.length, o.length - from); i < n; i++) o[from + i] += x[i] * gain; return o; };
/** Tik van een klopper of vinger. */
const strike = (o: Float32Array, seed: number, f: number, gain: number, tau = 0.004, q = 0.8) => add(o, filter(hiss(tau * 9, seed, (t) => Math.min(1, t * 2500) * Math.exp(-t / tau)), 'band', f, q), gain);
/** Trommelvel: de toon zakt iets nadat de slag het vel heeft gespannen. */
function skin(o: Float32Array, f: number, drop: number, amp: number, tau: number, settle = 0.02) {
  let p = 0;
  for (let i = 0, n = Math.min(o.length, tau * 9 * RATE); i < n; i++) { const t = i / RATE; o[i] += Math.sin(p) * amp * Math.exp(-t / tau) * Math.min(1, t * 900); p += TAU * f * (1 + drop * Math.exp(-t / settle)) / RATE; }
}
/**
 * Aangehouden of getokkelde toon met een heel boventoonspectrum: boventoon n heeft sterkte q^(n-1), dus q regelt live hoe helder hij klinkt.
 * De gesloten som kost per stem maar één sinus. `control` geeft per milliseconde [frequentie, helderheid, sterkte].
 */
function* reed(o: Float32Array, control: (t: number) => readonly [number, number, number], phase = 0): Generator<void> {
  let p = phase, [f, q, a] = control(0);
  for (let i = 0; i < o.length; i += 32) {
    const [f1, q1, a1] = control((i + 32) / RATE), n = Math.min(32, o.length - i);
    for (let k = 0; k < n; k++) {
      const m = k / 32, h = q + (q1 - q) * m;
      o[i + k] += Math.sin(p) / (1 - 2 * h * Math.cos(p) + h * h) * (a + (a1 - a) * m);
      p += TAU * (f + (f1 - f) * m) / RATE;
    }
    f = f1; q = q1; a = a1; if (p > TAU * 64) p -= TAU * 64;
    if (i % 24576 === 0) yield;
  }
}
/** Snaar (Karplus-Strong): een tokkel loopt rond in een vertragingslijn en verliest elke ronde wat glans. */
function string(f: number, seconds: number, t60: number, dull: number, tone: number, seed: number) {
  const o = silence(seconds), period = RATE / f - dull, n = Math.floor(period), frac = period - n, r = random(seed), line = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) line[i] = r() * 2 - 1;
  filter(line, 'low', tone, 0.6);
  // De plek waar je tokkelt dempt een deel van de boventonen.
  const pick = Math.round(n * 0.22), pluck = line.map((x, i) => x - line[(i + n + 1 - pick) % (n + 1)] * 0.8);
  const mean = pluck.reduce((s, x) => s + x) / (n + 1);
  for (let i = 0; i <= n; i++) line[i] = pluck[i] - mean;
  const keep = 10 ** (-3 / (f * t60)); let w = 0, last = 0;
  for (let i = 0; i < o.length; i++) {
    const a = line[w], b = line[(w + 1) % (n + 1)], x = a * frac + b * (1 - frac), y = keep * (x * (1 - dull) + last * dull);
    last = x; o[i] = y; line[w] = y; w = (w + 1) % (n + 1);
  }
  for (let i = 0; i < 40; i++) o[i] *= i / 40;
  return o;
}
const spread = (o: Float32Array, delay: number) => { const r = new Float32Array(o.length); r.set(o.subarray(0, o.length - delay), delay); return r; };

const RECIPES: Record<Voice, Recipe> = {
  // Staaf op een klankbuis: de boventonen zijn op 4x en 10x gestemd en sterven veel sneller uit.
  marimba: { low: 48, high: 93, *make(f) {
    const o = silence(1.6), k = clamp((330 / f) ** 0.55, 0.35, 1.6);
    bloom(o, f, 1, 0.42 * k, 0.002); ring(o, f * 1.003, 0.25, 0.3 * k); ring(o, f * 2.01, 0.09, 0.16 * k); ring(o, f * 3.98, 0.42, 0.115 * k); ring(o, f * 9.7, 0.14, 0.03); ring(o, f * 0.5, 0.05, 0.05);
    strike(o, 11, 1100, 0.8, 0.005); strike(o, 12, 260, 0.7, 0.012); yield;
    return [o];
  } },
  // Metalen tong op een houten kistje.
  kalimba: { low: 55, high: 93, *make(f) {
    const o = silence(2), k = clamp((440 / f) ** 0.5, 0.4, 1.5);
    bloom(o, f, 1, 0.55 * k, 0.003); ring(o, f * 1.0025, 0.3, 0.7 * k); ring(o, f * 2, 0.24, 0.32 * k); ring(o, f * 3.01, 0.12, 0.18 * k); ring(o, f * 5.42, 0.22, 0.085); ring(o, f * 6.3, 0.12, 0.05);
    strike(o, 21, 1500, 0.6, 0.004); strike(o, 22, 320, 0.8, 0.014, 1.6); yield;
    return [o];
  } },
  // Steelpan: octaaf en duodeciem worden pas door de slag aangestoten en bloeien na de grondtoon op; licht ontstemde paren zweven.
  pan: { low: 60, high: 93, *make(f) {
    const o = silence(1.9), k = clamp((440 / f) ** 0.4, 0.5, 1.3);
    bloom(o, f, 1, 0.3 * k, 0.003); ring(o, f * 1.004, 0.22, 0.5 * k); yield;
    bloom(o, f * 2.001, 0.55, 0.26 * k, 0.016); bloom(o, f * 1.993, 0.22, 0.4 * k, 0.02); bloom(o, f * 3.005, 0.2, 0.17 * k, 0.024); bloom(o, f * 4.03, 0.1, 0.11, 0.014); bloom(o, f * 5.1, 0.04, 0.06, 0.008); bloom(o, f * 6.4, 0.03, 0.035, 0.004);
    strike(o, 31, 1100, 0.4, 0.005); strike(o, 32, 380, 0.5, 0.016, 1.4); yield;
    return [filter(o, 'low', 5200, 0.6)];
  } },
  bell: { low: 72, high: 105, *make(f) {
    const o = silence(2.2);
    bloom(o, f, 1, 0.6, 0.002); ring(o, f * 1.002, 0.35, 0.8); ring(o, f * 2.756, 0.22, 0.2); ring(o, f * 5.4, 0.06, 0.05);
    strike(o, 41, 2400, 0.15, 0.002); yield;
    return [filter(o, 'low', 6500, 0.6)];
  } },
  uke: { low: 55, high: 88, *make(f) {
    const o = string(f, 1.5, 1.5, 0.42, 3600, 51); yield;
    filter(o, 'peak', 420, 1.6, 6); filter(o, 'peak', 860, 1.4, 3); filter(o, 'high', 160); strike(o, 52, 1300, 0.06, 0.004);
    return [filter(o, 'low', 4600, 0.6)];
  } },
  nylon: { low: 40, high: 84, *make(f) {
    const o = string(f, 2.2, 2.6, 0.46, 2300, 61); yield;
    filter(o, 'peak', 115, 2, 5); filter(o, 'peak', 230, 1.8, 4); strike(o, 62, 700, 0.08, 0.006);
    return [filter(o, 'low', 3600, 0.6)];
  } },
  // Contrabas: een vingertokkel die snel donker wordt, met een beetje "mwah" erin.
  bass: { low: 28, high: 55, *make(f) {
    const o = silence(1.7);
    yield* reed(o, (t) => [f * (1 + 0.012 * Math.exp(-t / 0.02)), 0.34 + 0.28 * Math.exp(-t / 0.12) + 0.06 * Math.exp(-(((t - 0.22) / 0.12) ** 2)), Math.min(1, t * 160) * (0.35 * Math.exp(-t / 0.12) + 0.65 * Math.exp(-t / 0.75))]);
    strike(o, 71, 700, 0.35, 0.007); strike(o, 72, 160, 0.6, 0.012);
    return [filter(filter(filter(o, 'peak', 240, 0.8, 4), 'high', 48, 0.6), 'low', 2400, 0.6)];
  } },
  // Houten fluit: een zucht vooraf, de toon komt van iets onder de noot en het vibrato begint pas als hij ligt.
  flute: { low: 59, high: 92, *make(f) {
    const len = 2.6, o = silence(len), wave = (t: number) => clamp((t - 0.22) / 0.5, 0, 1) * Math.sin(TAU * (4.9 + 0.25 * Math.sin(t * 1.7)) * t);
    const env = (t: number) => Math.min(1, (t / 0.055) ** 1.4) * (0.86 + 0.14 * Math.exp(-t / 0.12)) * clamp((len - t) / 0.3, 0, 1);
    yield* reed(o, (t) => { const v = wave(t); return [f * (1 - 0.022 * Math.exp(-t / 0.028) + v * 0.0062), 0.27 + v * 0.05 + 0.08 * Math.exp(-t / 0.06), env(t) * (1 + v * 0.09)]; });
    const breath = hiss(len, 81, (t) => env(t) * (0.35 + 1.2 * Math.exp(-t / 0.05)));
    yield; add(o, filter(breath.slice(), 'band', f * 2, 2.2), 0.09); yield; add(o, filter(breath, 'band', 2600, 0.7), 0.03);
    return [filter(o, 'low', 4800, 0.6)];
  } },
  // Zachte strijkers. Alle frequenties passen precies in de lus van twee seconden, dus de lus heeft geen naad.
  strings: { low: 48, high: 84, loop: true, level: 0.75, *make(f) {
    const L = silence(2), R = silence(2), fit = (x: number) => Math.round(x * 2) / 2;
    for (const [i, cents] of [-9, -3, 4, 10].entries()) {
      const hz = fit(f * 2 ** (cents / 1200)), rate = [0.5, 1, 1.5, 0.5][i], o = silence(2);
      yield* reed(o, (t) => [hz, 0.5 + 0.05 * Math.sin(TAU * 0.5 * t + i), 0.8 + 0.2 * Math.sin(TAU * rate * t + i * 2)], i * 1.9);
      add(L, o, [1, 0.35, 0.75, 0.5][i]); add(R, o, [0.45, 0.8, 0.35, 1][i]); yield;
    }
    // Twee rondes filteren: na de eerste is het inslingeren voorbij en sluit de lus weer.
    return [L, R].map((x) => { const twice = new Float32Array(x.length * 2); twice.set(x); twice.set(x, x.length); return filter(filter(twice, 'low', 1900, 0.6), 'high', 140).slice(x.length); });
  } },
  // Koperblazers met drie man: wie harder blaast klinkt helderder, dus de klank opent in de aanzet.
  brass: { low: 55, high: 84, level: 0.85, *make(f) {
    const len = 2.4, L = silence(len), R = silence(len);
    for (const [i, cents] of [-6, 1, 8].entries()) {
      const late = i * 0.009, o = silence(len);
      yield* reed(o, (s) => { const t = Math.max(0, s - late), v = clamp((t - 0.3) / 0.5, 0, 1) * Math.sin(TAU * (5 + i * 0.3) * t); return [f * 2 ** (cents / 1200) * (1 - 0.02 * Math.exp(-t / 0.03) + v * 0.004), 0.34 + 0.3 * Math.min(1, t / 0.05) * (0.45 + 0.55 * Math.exp(-t / 0.22)) + v * 0.02, Math.min(1, t / 0.035) * (0.75 + 0.25 * Math.exp(-t / 0.15)) * clamp((len - t) / 0.3, 0, 1)]; }, i * 2);
      add(L, o, [1, 0.7, 0.4][i]); add(R, o, [0.4, 0.7, 1][i]); yield;
    }
    return [L, R].map((x) => filter(filter(x, 'peak', 1100, 0.9, 3), 'low', 3400, 0.6));
  } },

  kick: { *make() { const o = silence(0.45); skin(o, 52, 1.5, 1, 0.1, 0.022); skin(o, 104, 0.6, 0.15, 0.04); strike(o, 101, 1400, 0.12, 0.004); yield; return [filter(o, 'low', 2600)]; } },
  congaLow: { *make() { const o = silence(0.7); skin(o, 176, 0.12, 1, 0.13); skin(o, 176 * 1.52, 0.1, 0.35, 0.06); skin(o, 176 * 2.1, 0.1, 0.16, 0.035); strike(o, 111, 850, 0.5, 0.006); strike(o, 112, 2300, 0.12, 0.003); yield; return [o]; } },
  congaHigh: { *make() { const o = silence(0.6); skin(o, 238, 0.1, 1, 0.1); skin(o, 238 * 1.55, 0.1, 0.35, 0.05); skin(o, 238 * 2.2, 0.1, 0.18, 0.03); strike(o, 121, 1050, 0.5, 0.005); strike(o, 122, 2600, 0.12, 0.003); yield; return [o]; } },
  slap: { level: 0.8, *make() { const o = silence(0.3); skin(o, 262, 0.15, 0.5, 0.028); ring(o, 720, 0.25, 0.018); ring(o, 1130, 0.18, 0.014); strike(o, 131, 1900, 1.1, 0.008); yield; return [filter(o, 'low', 5200)]; } },
  bongo: { *make() { const o = silence(0.4); skin(o, 392, 0.12, 1, 0.055, 0.012); skin(o, 392 * 1.6, 0.1, 0.4, 0.03); strike(o, 141, 1700, 0.6, 0.004); yield; return [filter(o, 'low', 5600)]; } },
  block: { *make() { const o = silence(0.3); ring(o, 830, 1, 0.028); ring(o, 1270, 0.4, 0.018); ring(o, 2150, 0.12, 0.009); strike(o, 151, 1200, 0.5, 0.004); yield; return [filter(o, 'low', 4200)]; } },
  rim: { *make() { const o = silence(0.2); ring(o, 470, 0.7, 0.014); ring(o, 1640, 0.6, 0.012); ring(o, 2300, 0.2, 0.007); strike(o, 161, 2100, 0.7, 0.004); yield; return [filter(o, 'low', 5000)]; } },
  // De korrels rollen eerst en vallen dan pas tegen de wand: zacht begin, geen tik.
  shaker: { level: 0.7, *make() { const o = hiss(0.16, 171, (t) => t < 0.03 ? (t / 0.03) ** 2 : Math.exp(-(t - 0.03) / 0.022)); filter(o, 'band', 5600, 0.9); yield; return [filter(o, 'low', 8200)]; } },
  hat: { level: 0.7, *make() { const o = hiss(0.18, 181, (t) => Math.min(1, t * 900) * Math.exp(-t / 0.028)); filter(o, 'high', 5200, 0.8); for (const [i, f] of [3470, 4910, 6130, 7480].entries()) ring(o, f, 0.05, 0.02 - i * 0.002); yield; return [filter(o, 'low', 9500)]; } },
  clap: { *make() { const o = silence(0.4); for (const [i, at] of [0, 0.011, 0.019, 0.028].entries()) add(o, hiss(0.3, 191 + i, (t) => Math.min(1, t * 1800) * Math.exp(-t / (i === 3 ? 0.055 : 0.006))), 0.8, Math.round(at * RATE)); filter(o, 'band', 1350, 0.9); yield; return [filter(o, 'low', 5000), spread(o, 90)]; } },
  snare: { *make() { const o = hiss(0.35, 201, (t) => Math.min(1, t * 700) * (0.6 * Math.exp(-t / 0.03) + 0.4 * Math.exp(-t / 0.09))); filter(o, 'band', 2400, 0.5); skin(o, 196, 0.2, 0.5, 0.045); skin(o, 310, 0.1, 0.2, 0.03); yield; return [filter(o, 'low', 6500)]; } },
  crash: { level: 0.8, *make() { const o = hiss(2.2, 211, (t) => Math.min(1, t * 260) * (0.4 * Math.exp(-t / 0.12) + 0.6 * Math.exp(-t / 0.6))); filter(o, 'high', 2600, 0.6); yield; filter(o, 'low', 7000, 0.6); return [o, spread(o, 210)]; } },
  swell: { level: 0.8, *make() { const o = hiss(1.9, 221, (t) => t < 1.5 ? (t / 1.5) ** 2.6 : Math.exp(-(t - 1.5) / 0.09)); filter(o, 'band', 3400, 0.5); yield; filter(o, 'low', 6500, 0.6); return [o, spread(o, 260)]; } },

  // Schelpje tegen schelpje.
  shell: { *make() { const o = silence(0.12); ring(o, 1180, 0.7, 0.011); ring(o, 1890, 0.5, 0.008); ring(o, 3050, 0.2, 0.005); ring(o, 520, 0.35, 0.012); strike(o, 301, 1700, 0.5, 0.003); yield; return [filter(o, 'low', 5000)]; } },
  knock: { *make() { const o = silence(0.35); skin(o, 132, 0.35, 1, 0.05); ring(o, 345, 0.45, 0.03); ring(o, 610, 0.25, 0.018); strike(o, 311, 900, 0.6, 0.006); yield; return [o]; } },
  coconut: { *make() { const o = silence(0.4); skin(o, 410, 0.25, 1, 0.045, 0.03); skin(o, 655, 0.2, 0.55, 0.035); ring(o, 1060, 0.25, 0.018); skin(o, 105, 0.4, 0.7, 0.06); strike(o, 321, 1100, 0.5, 0.005); yield; return [filter(o, 'low', 4200)]; } },
  // Luchtbel onder water: hoe dichter bij het oppervlak, hoe hoger de toon.
  drop: { *make() {
    const o = silence(0.3); let p = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; o[i] = (Math.sin(p) + 0.12 * Math.sin(p * 2)) * Math.min(1, t * 260) * Math.exp(-t / 0.042); p += TAU * 430 * (1 + 7 * t) / RATE; }
    yield; return [o];
  } },
  splash: { *make() {
    const L = silence(1.3), R = silence(1.3), r = random(341);
    for (const [k, o] of [L, R].entries()) {
      const wash = hiss(1.3, 342 + k, (t) => Math.min(1, t * 140) * (Math.exp(-t / 0.09) + 0.3 * Math.exp(-t / 0.35)));
      filter(wash, 'band', 1500, 0.45); add(o, filter(wash, 'low', 4800), 0.9); skin(o, 95, 0.8, 0.5, 0.07); yield;
    }
    for (let b = 0; b < 16; b++) {
      const at = 0.06 + r() ** 1.5 * 0.75, f = 380 + r() * 850, tau = 0.018 + r() * 0.03, side = r(), gain = 0.2 * (1 - at * 0.8), from = Math.round(at * RATE); let p = 0;
      for (let i = 0, n = Math.min(tau * 7 * RATE, L.length - from); i < n; i++) { const t = i / RATE, y = Math.sin(p) * gain * Math.min(1, t * 400) * Math.exp(-t / tau); L[from + i] += y * (1 - side); R[from + i] += y * side; p += TAU * f * (1 + 8 * t) / RATE; }
    }
    return [L, R];
  } },
  whoosh: { *make() {
    const make = (seed: number, shift: number) => {
      const o = hiss(0.85, seed, () => 1), r = [0, 0]; let low = 0;
      for (let i = 0; i < o.length; i++) {
        const t = i / RATE, x = t / 0.85, s = Math.sin(Math.PI * clamp(x + shift, 0, 1)), f = 2 * Math.sin(Math.PI * (320 + 1500 * s * s) / RATE);
        r[0] += f * r[1]; r[1] += f * (o[i] - r[0] - 0.75 * r[1]); low += (r[1] - low) * 0.5;
        o[i] = low * Math.sin(Math.PI * Math.min(1, x)) ** 2;
      }
      return o;
    };
    const L = make(351, 0.05); yield; return [L, make(352, -0.05)];
  } },
  // Klappende handen, elk op een eigen plek en met een eigen toon.
  applause: { *make() {
    const L = silence(3), R = silence(3), r = random(361);
    for (let i = 0; i < 150; i++) {
      const at = r() * 2.8, gain = Math.min(1, at * 4) * clamp((3 - at) / 1.8, 0, 1) * (0.3 + r() * 0.7), side = r(), hand = filter(hiss(0.05, 400 + i, (t) => Math.min(1, t * 1500) * Math.exp(-t / 0.009)), 'band', 850 + r() * 1300, 1.3);
      add(L, hand, gain * (1 - side), Math.round(at * RATE)); add(R, hand, gain * side, Math.round((at + 0.004) * RATE)); if (i % 25 === 0) yield;
    }
    return [L, R];
  } },
  shimmer: { *make() {
    const L = silence(1.6), R = silence(1.6), r = random(371);
    for (let i = 0; i < 14; i++) { const at = Math.round((i * 0.045 + r() * 0.02) * RATE), f = 1046.5 * 2 ** ([0, 2, 4, 7, 9, 12, 14][Math.floor(i / 2)] / 12) * (i % 2 ? 1.5 : 1), side = r(); ring(L, f, (1 - side) * 0.5, 0.22, at); ring(R, f, side * 0.5, 0.22, at); }
    yield; return [L, R].map((x) => filter(x, 'low', 4500));
  } },
};

/** Zelfde luidheid voor elke opname: de sterkste 50 ms telt. */
function level(channels: Float32Array[], target: number) {
  const win = RATE / 20; let max = 0;
  for (const o of channels) for (let i = 0; i < o.length; i += win / 2) { let s = 0; for (let k = i, n = Math.min(o.length, i + win); k < n; k++) s += o[k] * o[k]; max = Math.max(max, s / win); }
  const g = target / Math.sqrt(max || 1);
  for (const o of channels) { for (let i = 0; i < o.length; i++) o[i] *= g; }
}

const STEP = 3;
/** Midi-nummer van de opname waaruit `midi` wordt gespeeld; slagwerk en effecten hebben er maar één. */
export function rootOf(voice: Voice, midi: number) {
  const { low, high = 127 } = RECIPES[voice];
  return low === undefined ? 60 : clamp(low + STEP * Math.round((midi - low) / STEP), low, high);
}
export const loops = (voice: Voice) => !!RECIPES[voice].loop;

/** Rekent één opname uit: een of twee kanalen op `RATE`. */
export function* record(voice: Voice, root: number): Work {
  const recipe = RECIPES[voice], data = yield* recipe.make(440 * 2 ** ((root - 69) / 12));
  level(data, 0.2 * (recipe.level ?? 1));
  // Een opname die nog niet helemaal is uitgestorven, loopt aan het eind in een paar milliseconden af.
  if (!recipe.loop) for (const o of data) for (let i = 0; i < 640; i++) o[o.length - 1 - i] *= i / 640;
  return data;
}
