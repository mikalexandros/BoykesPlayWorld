import { random } from './theory';

/** Bouwstenen waarmee elk instrument, elke stem en elk geluid wordt uitgerekend. */
export const RATE = 32000, TAU = Math.PI * 2;
/** Rekenwerk in hapjes: tussen twee yields zit hooguit een paar milliseconden, zodat het beeld niet hapert als er geen worker is. */
export type Work = Generator<void, Float32Array[]>;
export interface Recipe {
  /** Laagste en hoogste opname als midi-nummer. Zonder is er één opname, voor elke toonhoogte. */
  low?: number; high?: number;
  loop?: boolean; level?: number;
  make: (hz: number) => Work;
}

export const silence = (seconds: number) => new Float32Array(Math.ceil(seconds * RATE));
export const clamp = (x: number, a: number, b: number) => Math.min(b, Math.max(a, x));
/** Vloeiende lijn door punten [tijd, waarde]; voor het eerste en na het laatste punt blijft hij vlak. */
export function line(points: readonly (readonly [number, number])[], t: number) {
  let k = 0; while (k < points.length - 1 && points[k + 1][0] <= t) k++;
  const [t0, a] = points[k], [t1, b] = points[Math.min(k + 1, points.length - 1)];
  if (t <= t0 || t1 <= t0) return a;
  const x = (t - t0) / (t1 - t0);
  return a + (b - a) * x * x * (3 - 2 * x);
}

/** Uitstervende trilling: één eigentoon van een staaf, vel of pan. `tau` = tijd tot 37%. */
export function ring(o: Float32Array, f: number, amp: number, tau: number, from = 0) {
  if (f > RATE * 0.42) return;
  const w = TAU * f / RATE, r = Math.exp(-1 / (tau * RATE)), a = 2 * r * Math.cos(w), b = r * r, end = Math.min(o.length, from + Math.ceil(tau * RATE * 10));
  let y2 = 0, y1 = amp * r * Math.sin(w);
  for (let i = from + 1; i < end; i++) { o[i] += y1; const y = a * y1 - b * y2; y2 = y1; y1 = y; }
}
/** Als `ring`, maar de toon bloeit in `attack` seconden op in plaats van er meteen te zijn. */
export function bloom(o: Float32Array, f: number, amp: number, tau: number, attack: number) {
  ring(o, f, amp, tau); ring(o, f, -amp, 1 / (1 / tau + 1 / attack));
}
type Shape = 'low' | 'high' | 'band' | 'peak';
export function filter(o: Float32Array, shape: Shape, f: number, q = 0.7, gain = 0) {
  const w = TAU * Math.min(f, RATE * 0.45) / RATE, c = Math.cos(w), al = Math.sin(w) / (2 * q), g = 10 ** (gain / 40);
  let b0 = al, b1 = 0, b2 = -al, a0 = 1 + al, a2 = 1 - al;
  if (shape === 'low') { b1 = 1 - c; b0 = b2 = b1 / 2; } else if (shape === 'high') { b1 = -1 - c; b0 = b2 = -b1 / 2; } else if (shape === 'peak') { b0 = 1 + al * g; b1 = -2 * c; b2 = 1 - al * g; a0 = 1 + al / g; a2 = 1 - al / g; }
  b0 /= a0; b1 /= a0; b2 /= a0; a2 /= a0; const a1 = -2 * c / a0;
  let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
  for (let i = 0; i < o.length; i++) { const x = o[i], y = b0 * x + b1 * x1 + b2 * x2 - a1 * y1 - a2 * y2; x2 = x1; x1 = x; y2 = y1; o[i] = y1 = y; }
  return o;
}
/** Bewerkt een lus zonder naad: na de eerste ronde is het inslingeren voorbij en sluit hij weer. */
export function around(x: Float32Array, shape: (twice: Float32Array) => Float32Array) {
  const twice = new Float32Array(x.length * 2); twice.set(x); twice.set(x, x.length);
  return shape(twice).slice(x.length);
}
/** Ruis met een eigen omhulling. */
export function hiss(seconds: number, seed: number, env: (t: number) => number) {
  const o = silence(seconds), r = random(seed);
  for (let i = 0; i < o.length; i++) o[i] = (r() * 2 - 1) * env(i / RATE);
  return o;
}
/** Ruis die in elk octaaf even sterk is, als lus: het eind loopt over in het begin. */
export function* wash(seconds: number, seed: number): Generator<void, Float32Array> {
  const n = Math.ceil(seconds * RATE), m = Math.ceil(0.5 * RATE), x = new Float32Array(n + m), r = random(seed), b = [0, 0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const w = r() * 2 - 1;
    b[0] = 0.997 * b[0] + w * 0.099; b[1] = 0.963 * b[1] + w * 0.2965; b[2] = 0.57 * b[2] + w * 1.0527;
    x[i] = b[0] + b[1] + b[2] + w * 0.1848; if (i % 16384 === 0) yield;
  }
  filter(x, 'high', 45);
  for (let i = 0; i < m; i++) { const a = i / m * Math.PI / 2; x[i] = x[i] * Math.sin(a) + x[n + i] * Math.cos(a); }
  return x.slice(0, n);
}
export const add = (o: Float32Array, x: Float32Array, gain = 1, from = 0) => { for (let i = 0, n = Math.min(x.length, o.length - from); i < n; i++) o[from + i] += x[i] * gain; return o; };
/** Als `add`, maar wat over het eind valt, komt vooraan terug: voor geluid dat rondloopt. */
export const wrap = (o: Float32Array, x: Float32Array, gain: number, from: number) => { for (let i = 0; i < x.length; i++) o[(from + i) % o.length] += x[i] * gain; };
/** Tik van een klopper of vinger. */
export const strike = (o: Float32Array, seed: number, f: number, gain: number, tau = 0.004, q = 0.8, at = 0) => add(o, filter(hiss(tau * 9, seed, (t) => Math.min(1, t * 2500) * Math.exp(-t / tau)), 'band', f, q), gain, Math.round(at * RATE));
/** Trommelvel: de toon zakt iets nadat de slag het vel heeft gespannen. */
export function skin(o: Float32Array, f: number, drop: number, amp: number, tau: number, settle = 0.02, at = 0) {
  let p = 0; const from = Math.round(at * RATE);
  for (let i = 0, n = Math.min(o.length - from, tau * 9 * RATE); i < n; i++) { const t = i / RATE; o[from + i] += Math.sin(p) * amp * Math.exp(-t / tau) * Math.min(1, t * 900); p += TAU * f * (1 + drop * Math.exp(-t / settle)) / RATE; }
}
/**
 * Aangehouden of getokkelde toon met een heel boventoonspectrum: boventoon n heeft sterkte q^(n-1), dus q regelt live hoe helder hij klinkt.
 * De gesloten som kost per stem maar één sinus. `control` geeft per milliseconde [frequentie, helderheid, sterkte].
 */
export function* reed(o: Float32Array, control: (t: number) => readonly [number, number, number], phase = 0): Generator<void> {
  let p = phase, [f, q, a] = control(0);
  for (let i = 0; i < o.length; i += 32) {
    const [f1, q1, a1] = control((i + 32) / RATE), n = Math.min(32, o.length - i);
    for (let k = 0; k < n; k++) {
      const m = k / 32, h = q + (q1 - q) * m;
      o[i + k] += Math.sin(p) / (1 - 2 * h * Math.cos(p) + h * h) * (a + (a1 - a) * m);
      p += TAU * (f + (f1 - f) * m) / RATE;
    }
    f = f1; q = q1; a = a1; if (p > TAU * 64) p -= TAU * 64;
    if (i % 16384 === 0) yield;
  }
}
/** Snaar (Karplus-Strong): een tokkel loopt rond in een vertragingslijn en verliest elke ronde wat glans. `pick` = waar je tokkelt, als deel van de snaar. */
export function string(f: number, seconds: number, t60: number, dull: number, tone: number, seed: number, pick = 0.22) {
  const o = silence(seconds), period = RATE / f - dull, n = Math.floor(period), frac = period - n, r = random(seed), line = new Float32Array(n + 1);
  for (let i = 0; i <= n; i++) line[i] = r() * 2 - 1;
  filter(line, 'low', tone, 0.6);
  // De plek waar je tokkelt dempt een deel van de boventonen.
  const away = Math.max(1, Math.round(n * pick)), pluck = line.map((x, i) => x - line[(i + n + 1 - away) % (n + 1)] * 0.8);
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
/** Nagalm van een metalen veer: hoge tonen reizen er sneller doorheen dan lage, dat geeft het bekende "drup". */
export function* spring(x: Float32Array, seconds: number): Generator<void, Float32Array> {
  const y = new Float32Array(x), a = 0.6, d = Math.round(seconds * RATE);
  for (let k = 0; k < 70; k++) {
    let x1 = 0, y1 = 0;
    for (let i = 0; i < y.length; i++) { const v = y[i], w = -a * v + x1 + a * y1; x1 = v; y1 = w; y[i] = w; }
    if (k % 12 === 0) yield;
  }
  for (let i = d; i < y.length; i++) y[i] += y[i - d] * 0.62;
  return filter(filter(y, 'low', 3000, 0.6), 'high', 220);
}
export const spread = (o: Float32Array, delay: number) => { const r = new Float32Array(o.length); r.set(o.subarray(0, o.length - delay), delay); return r; };

/** Mondstanden: de drie klanktoppen van een stem, in hertz. */
const MOUTH = { a: [850, 1350, 2800], e: [560, 1950, 2700], i: [310, 2450, 3200], o: [480, 880, 2600], u: [340, 760, 2400], m: [240, 1000, 2100] } as const;
export type Vowel = keyof typeof MOUTH;
export interface Speech {
  /** Toonhoogte (hertz), mondstand en sterkte door de tijd, als punten [seconde, waarde]. */
  pitch: readonly (readonly [number, number])[]; mouth: readonly (readonly [number, Vowel])[]; loud: readonly (readonly [number, number])[];
  /** Hoe klein het keeltje is: 1 = een volwassene, 1,6 = een kabouter. */
  size: number;
  /** Boventonen en lucht in de stem, van 0 tot 1. `voice` 0 = fluisteren. */
  edge?: number; breath?: number; voice?: number;
  /** Trilling op de stem: [keer per seconde, diepte]. */
  flutter?: readonly [number, number];
}
/** Een stemmetje: een brom uit de keel die door drie klankholtes gaat, en die veranderen mee met de mond. */
export function* speak(seconds: number, { pitch, mouth, loud, size, edge = 0.7, breath = 0.12, voice = 1, flutter }: Speech, seed: number): Generator<void, Float32Array> {
  const o = silence(seconds), r = random(seed), wobble = r() * 6, low = [0, 0, 0], band = [0, 0, 0], damp = [0.24, 0.2, 0.2], gain = [1, -0.75, 0.45];
  // Geen stem staat helemaal stil: een beetje zwalken houdt hem levend.
  yield* reed(o, (t) => [line(pitch, t) * (1 + 0.009 * Math.sin(TAU * 5.6 * t + wobble) + 0.005 * Math.sin(TAU * 12.7 * t)), edge, (1 - edge) * voice]);
  const force = (t: number) => line(loud, t) * (flutter ? 1 - flutter[1] * (0.5 + 0.5 * Math.sin(TAU * flutter[0] * t)) : 1);
  let v = force(0);
  for (let i = 0, k = 0; i < o.length; i += 32) {
    const t = i / RATE; while (k < mouth.length - 1 && mouth[k + 1][0] <= t) k++;
    const [t0, a] = mouth[k], [t1, b] = mouth[Math.min(k + 1, mouth.length - 1)], m = t1 > t0 ? clamp((t - t0) / (t1 - t0), 0, 1) : 0;
    const c = [0, 1, 2].map((j) => 2 * Math.sin(Math.PI * Math.min(5000, (MOUTH[a][j] * (1 - m) + MOUTH[b][j] * m) * size) / RATE));
    const end = Math.min(o.length, i + 32), step = (force(t + 32 / RATE) - v) / 32;
    for (let s = i; s < end; s++) {
      const x = o[s] + (r() * 2 - 1) * breath; let y = 0;
      for (let j = 0; j < 3; j++) { low[j] += c[j] * band[j]; band[j] += c[j] * (x - low[j] - damp[j] * band[j]); y += band[j] * damp[j] * gain[j]; }
      o[s] = y * v; v += step;
    }
    if (i % 8192 === 0) yield;
  }
  return filter(o, 'low', 6200, 0.6);
}
