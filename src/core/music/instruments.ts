import { add, around, bloom, clamp, filter, hiss, RATE, reed, ring, silence, skin, spring, strike, string, TAU, type Recipe } from './synth';

/** Lussen duren twee seconden: elke toon past daar precies in, dus de lus heeft geen naad. */
const LOOP = 2, fit = (hz: number) => Math.round(hz * LOOP) / LOOP;
const cents = (c: number) => 2 ** (c / 1200);

/** Melodische instrumenten. Ze krijgen om de drie halve tonen een eigen opname. */
export const TONAL = {
  // Staaf op een klankbuis: de boventonen zijn op 4x en 10x gestemd en sterven veel sneller uit.
  marimba: { low: 45, high: 93, *make(f) {
    const o = silence(1.6), k = clamp((330 / f) ** 0.55, 0.35, 1.6);
    bloom(o, f, 1, 0.42 * k, 0.002); ring(o, f * 1.003, 0.25, 0.3 * k); ring(o, f * 2.01, 0.09, 0.16 * k); ring(o, f * 3.98, 0.46, 0.115 * k); ring(o, f * 9.7, 0.16, 0.03); ring(o, f * 0.5, 0.05, 0.05);
    strike(o, 11, 1400, 0.8, 0.005); strike(o, 12, 260, 0.7, 0.012); yield;
    return [o];
  } },
  // Metalen tong op een houten kistje.
  kalimba: { low: 55, high: 93, *make(f) {
    const o = silence(2), k = clamp((440 / f) ** 0.5, 0.4, 1.5);
    bloom(o, f, 1, 0.55 * k, 0.003); ring(o, f * 1.0025, 0.3, 0.7 * k); ring(o, f * 2, 0.24, 0.32 * k); ring(o, f * 3.01, 0.13, 0.18 * k); ring(o, f * 5.42, 0.24, 0.085); ring(o, f * 6.3, 0.14, 0.05);
    strike(o, 21, 1900, 0.6, 0.004); strike(o, 22, 320, 0.8, 0.014, 1.6); yield;
    return [o];
  } },
  // Steelpan: octaaf en duodeciem worden pas door de slag aangestoten en bloeien na de grondtoon op; licht ontstemde paren zweven.
  pan: { low: 60, high: 93, *make(f) {
    const o = silence(1.9), k = clamp((440 / f) ** 0.4, 0.5, 1.3);
    bloom(o, f, 1, 0.3 * k, 0.003); ring(o, f * 1.004, 0.22, 0.5 * k); yield;
    bloom(o, f * 2.001, 0.58, 0.26 * k, 0.016); bloom(o, f * 1.993, 0.24, 0.4 * k, 0.02); bloom(o, f * 3.005, 0.23, 0.17 * k, 0.024); bloom(o, f * 4.03, 0.13, 0.11, 0.014); bloom(o, f * 5.1, 0.06, 0.06, 0.008); bloom(o, f * 6.4, 0.045, 0.035, 0.004);
    strike(o, 31, 1300, 0.4, 0.005); strike(o, 32, 380, 0.5, 0.016, 1.4); yield;
    return [filter(o, 'low', 6400, 0.6)];
  } },
  bell: { low: 72, high: 105, *make(f) {
    const o = silence(2.2);
    bloom(o, f, 1, 0.6, 0.002); ring(o, f * 1.002, 0.35, 0.8); ring(o, f * 2.756, 0.22, 0.2); ring(o, f * 5.4, 0.06, 0.05);
    strike(o, 41, 2400, 0.15, 0.002); yield;
    return [filter(o, 'low', 6500, 0.6)];
  } },
  uke: { low: 55, high: 88, *make(f) {
    const o = string(f, 1.5, 1.5, 0.4, 4600, 51); yield;
    filter(o, 'peak', 420, 1.6, 6); filter(o, 'peak', 860, 1.4, 3); filter(o, 'high', 160); strike(o, 52, 1500, 0.07, 0.004);
    return [filter(o, 'low', 6200, 0.6)];
  } },
  nylon: { low: 40, high: 84, *make(f) {
    const o = string(f, 2.2, 2.6, 0.44, 3000, 61); yield;
    filter(o, 'peak', 115, 2, 5); filter(o, 'peak', 230, 1.8, 4); strike(o, 62, 900, 0.09, 0.006);
    return [filter(o, 'low', 4800, 0.6)];
  } },
  // Gitaar uit een strandfilm: fel getokkeld vlak bij de kam, een warm versterkertje en de veergalm erachter.
  twang: { low: 40, high: 85, *make(f) {
    const L = string(f, 2, 3.4, 0.2, 7000, 65, 0.1); yield;
    filter(L, 'peak', 2100, 1.1, 5); filter(L, 'high', 90);
    for (let i = 0; i < L.length; i++) L[i] = Math.tanh(L[i] * 3) * 0.55;
    const wet = yield* spring(L, 0.043), R = L.slice();
    add(L, wet, 0.5); add(R, wet, -0.42); yield;
    return [L, R].map((x) => filter(x, 'low', 4600, 0.7));
  } },
  // Een paar violen en altviolen die met de vinger tokkelen: kort, hol en net niet gelijk.
  pizz: { low: 40, high: 88, *make(f) {
    const L = silence(0.9), R = silence(0.9), k = clamp((300 / f) ** 0.35, 0.6, 1.5);
    for (const [i, c] of [-5, 2, 6].entries()) {
      const o = string(f * cents(c), 0.85, 0.62 * k, 0.5, 3200, 71 + i, 0.17), at = Math.round(i * 0.005 * RATE);
      add(L, o, [1, 0.6, 0.25][i], at); add(R, o, [0.25, 0.6, 1][i], at); yield;
    }
    return [L, R].map((x) => { filter(x, 'peak', 290, 1.4, 6); filter(x, 'peak', 560, 1.6, 4); strike(x, 75, 480, 0.12, 0.008); return filter(filter(x, 'high', 80), 'low', 4200, 0.6); });
  } },
  // Contrabas: een vingertokkel die snel donker wordt, met een beetje "mwah" erin.
  bass: { low: 28, high: 55, *make(f) {
    const o = silence(1.7);
    yield* reed(o, (t) => [f * (1 + 0.012 * Math.exp(-t / 0.02)), 0.36 + 0.3 * Math.exp(-t / 0.12) + 0.06 * Math.exp(-(((t - 0.22) / 0.12) ** 2)), Math.min(1, t * 160) * (0.35 * Math.exp(-t / 0.12) + 0.65 * Math.exp(-t / 0.75))]);
    strike(o, 81, 900, 0.35, 0.007); strike(o, 82, 160, 0.6, 0.012);
    return [filter(filter(filter(o, 'peak', 240, 0.8, 4), 'high', 48, 0.6), 'low', 3000, 0.6)];
  } },
  // Sousafoon van het dweilorkest: bol en rond, met een hoorbare aanzet.
  tuba: { low: 28, high: 58, *make(f) {
    const len = 1.8, o = silence(len);
    yield* reed(o, (t) => [f * (1 - 0.03 * Math.exp(-t / 0.025)), 0.3 + 0.34 * Math.min(1, t / 0.03) * Math.exp(-t / 0.16), Math.min(1, t / 0.022) * (0.7 + 0.3 * Math.exp(-t / 0.12)) * clamp((len - t) / 0.4, 0, 1)]);
    add(o, filter(hiss(0.12, 85, (t) => Math.min(1, t * 200) * Math.exp(-t / 0.02)), 'band', 420, 0.8), 0.25);
    return [filter(filter(o, 'peak', 330, 0.9, 5), 'low', 1700, 0.6)];
  } },
  // Houten fluit: een zucht vooraf, de toon komt van iets onder de noot en het vibrato begint pas als hij ligt.
  flute: { low: 59, high: 92, *make(f) {
    const len = 2.6, o = silence(len), wave = (t: number) => clamp((t - 0.22) / 0.5, 0, 1) * Math.sin(TAU * (4.9 + 0.25 * Math.sin(t * 1.7)) * t);
    const env = (t: number) => Math.min(1, (t / 0.055) ** 1.4) * (0.86 + 0.14 * Math.exp(-t / 0.12)) * clamp((len - t) / 0.3, 0, 1);
    yield* reed(o, (t) => { const v = wave(t); return [f * (1 - 0.022 * Math.exp(-t / 0.028) + v * 0.0062), 0.29 + v * 0.05 + 0.1 * Math.exp(-t / 0.06), env(t) * (1 + v * 0.09)]; });
    const breath = hiss(len, 91, (t) => env(t) * (0.35 + 1.4 * Math.exp(-t / 0.05)));
    yield; add(o, filter(breath.slice(), 'band', f * 2, 2.2), 0.11); yield; add(o, filter(breath, 'band', 3200, 0.7), 0.045);
    return [filter(o, 'low', 6400, 0.6)];
  } },
  // Iemand die fluit met zijn handen in zijn zakken: bijna een zuivere toon, die van onder naar de noot glijdt. Een tweede fluiter loopt er zacht omheen.
  whistler: { low: 72, high: 99, level: 0.8, *make(f) {
    const len = 2.6, [M, S] = [silence(len), silence(len)];
    for (const [i, o] of [M, S].entries()) {
      const wave = (t: number) => clamp((t - 0.2) / 0.35, 0, 1) * Math.sin(TAU * (5.3 + i * 0.4) * t + i);
      const env = (t: number) => Math.min(1, (t / 0.045) ** 1.5) * (0.9 + 0.1 * Math.exp(-t / 0.2)) * clamp((len - t) / 0.3, 0, 1);
      yield* reed(o, (t) => { const v = wave(t); return [f * cents(i * 5) * (1 - 0.05 * Math.exp(-t / 0.03) + v * 0.013), 0.045 + v * 0.02, env(t) * (1 + v * 0.12)]; }, i * 2);
      const breath = hiss(len, 95 + i, (t) => env(t) * (0.5 + Math.exp(-t / 0.06)));
      yield; add(o, filter(breath.slice(), 'band', f, 5), 0.15); add(o, filter(breath, 'band', 3600, 0.8), 0.02); yield;
    }
    return [add(M.slice(), S, 0.3), add(M, S, -0.3)];
  } },
  // Trekzak: twee tongen die net niet gelijk zijn en daardoor zweven, plus een octaaf eronder.
  accordion: { low: 48, high: 88, loop: true, level: 0.8, *make(f) {
    const L = silence(LOOP), R = silence(LOOP), beat = 1.6 * (f / 440) ** 0.5;
    for (const [i, hz] of [fit(f - beat * 0.5), fit(f + beat), fit(f / 2)].entries()) {
      const o = silence(LOOP);
      yield* reed(o, (t) => [hz, [0.74, 0.77, 0.6][i], (1 - [0.74, 0.77, 0.6][i]) * [1, 0.85, 0.4][i] * (1 + 0.04 * Math.sin(TAU * 0.5 * t + i))], i * 2.3);
      add(L, o, [1, 0.45, 0.8][i]); add(R, o, [0.45, 1, 0.8][i]); yield;
    }
    return [L, R].map((x) => around(x, (y) => filter(filter(filter(filter(y, 'peak', 720, 0.9, 5), 'peak', 1800, 1.1, 3), 'high', 170), 'low', 4600, 0.6)));
  } },
  // Zachte strijkers voor op de achtergrond.
  strings: { low: 48, high: 84, loop: true, level: 0.75, *make(f) {
    const L = silence(LOOP), R = silence(LOOP);
    for (const [i, c] of [-9, -3, 4, 10].entries()) {
      const hz = fit(f * cents(c)), rate = [0.5, 1, 1.5, 0.5][i], o = silence(LOOP);
      yield* reed(o, (t) => [hz, 0.54 + 0.05 * Math.sin(TAU * 0.5 * t + i), 0.8 + 0.2 * Math.sin(TAU * rate * t + i * 2)], i * 1.9);
      add(L, o, [1, 0.35, 0.75, 0.5][i]); add(R, o, [0.45, 0.8, 0.35, 1][i]); yield;
    }
    return [L, R].map((x) => around(x, (y) => filter(filter(y, 'low', 2800, 0.6), 'high', 140)));
  } },
  // Violen die vooraan zitten: met vibrato, en met het randje van de strijkstok.
  violins: { low: 48, high: 90, loop: true, level: 0.75, *make(f) {
    const L = silence(LOOP), R = silence(LOOP);
    for (const [i, c] of [-7, -2, 3, 8].entries()) {
      const hz = fit(f * cents(c)), rate = [5, 5.5, 6, 4.5][i], o = silence(LOOP);
      yield* reed(o, (t) => { const v = Math.sin(TAU * rate * t + i * 1.7); return [hz * (1 + v * 0.0042), 0.68 + v * 0.02, 0.32 * (0.9 + 0.1 * Math.sin(TAU * t + i * 2))]; }, i * 2.1);
      add(L, o, [1, 0.4, 0.8, 0.3][i]); add(R, o, [0.3, 0.85, 0.4, 1][i]); yield;
    }
    return [L, R].map((x) => around(x, (y) => filter(filter(filter(filter(y, 'peak', 480, 1, 3), 'peak', 2700, 1.2, 3), 'high', 190), 'low', 5200, 0.6)));
  } },
  // Koperblazers met drie man: wie harder blaast klinkt helderder, dus de klank opent in de aanzet.
  brass: { low: 52, high: 84, level: 0.85, *make(f) {
    const len = 2.4, L = silence(len), R = silence(len);
    for (const [i, c] of [-6, 1, 8].entries()) {
      const late = i * 0.009, o = silence(len);
      yield* reed(o, (s) => { const t = Math.max(0, s - late), v = clamp((t - 0.3) / 0.5, 0, 1) * Math.sin(TAU * (5 + i * 0.3) * t); return [f * cents(c + 3 * Math.sin(t * 1.9 + i * 2)) * (1 - 0.02 * Math.exp(-t / 0.03) + v * 0.004), 0.36 + 0.32 * Math.min(1, t / 0.05) * (0.45 + 0.55 * Math.exp(-t / 0.22)) + v * 0.02, Math.min(1, t / 0.035) * (0.75 + 0.25 * Math.exp(-t / 0.15)) * clamp((len - t) / 0.3, 0, 1)]; }, i * 2);
      add(L, o, [0.5, 1, 0.08][i]); add(R, o, [0.08, 1, 0.5][i]); yield;
    }
    return [L, R].map((x) => filter(filter(x, 'peak', 1200, 0.9, 3), 'low', 4400, 0.6));
  } },
  // Hoorns: hetzelfde koper, maar met een hand in de beker. Rond, warm en ver weg.
  horn: { low: 43, high: 79, *make(f) {
    const len = 2.6, L = silence(len), R = silence(len);
    for (const [i, c] of [0, -7, 6].entries()) {
      const o = silence(len), late = i * 0.01;
      yield* reed(o, (s) => { const t = Math.max(0, s - late); return [f * cents(c + 2 * Math.sin(t * 2.3 + i)) * (1 - 0.015 * Math.exp(-t / 0.04)), 0.22 + 0.26 * Math.min(1, t / 0.08) * (0.6 + 0.4 * Math.exp(-t / 0.3)), Math.min(1, (t / 0.06) ** 1.3) * (0.85 + 0.15 * Math.exp(-t / 0.2)) * clamp((len - t) / 0.4, 0, 1)]; }, i * 2.4);
      add(L, o, [1, 0.42, 0.06][i]); add(R, o, [1, 0.06, 0.42][i]); yield;
    }
    return [L, R].map((x) => filter(filter(x, 'peak', 520, 0.8, 4), 'low', 2600, 0.6));
  } },
  // Glazen kelken waar een natte vinger over de rand gaat.
  glass: { low: 55, high: 93, loop: true, level: 0.7, *make(f) {
    const L = silence(LOOP), R = silence(LOOP), hz = fit(f);
    for (const [i, [part, amp]] of ([[1, 1], [2, 0.16], [3, 0.09], [4.5, 0.035]] as const).entries()) for (const [o, side] of [[L, 0], [R, 1]] as const) {
      const g = fit(hz * part), g2 = g + (side ? 0.5 : -0.5), p = i * 1.7 + side * 2.1;
      for (let s = 0; s < o.length; s++) { const t = s / RATE; o[s] += amp * (Math.sin(TAU * g * t + p) + 0.6 * Math.sin(TAU * g2 * t + p * 2)); }
      yield;
    }
    return [L, R];
  } },
  // Klein koortje dat "oe" zingt.
  choir: { low: 52, high: 84, loop: true, level: 0.75, *make(f) {
    const L = silence(LOOP), R = silence(LOOP);
    for (const [i, c] of [-8, -2, 4, 9].entries()) {
      const hz = fit(f * cents(c)), rate = [5, 4.5, 5.5, 6][i], o = silence(LOOP);
      yield* reed(o, (t) => { const v = Math.sin(TAU * rate * t + i * 2); return [hz * (1 + v * 0.006), 0.66, 0.34 * (0.85 + 0.15 * Math.sin(TAU * (0.5 + i % 2 * 0.5) * t + i))]; }, i * 1.3);
      add(L, o, [1, 0.35, 0.8, 0.4][i]); add(R, o, [0.4, 0.9, 0.35, 1][i]); yield;
    }
    const tops = [[430, 1, 3], [900, 0.45, 5], [2700, 0.07, 6]] as const;
    return [L, R].map((x) => around(x, (y) => { const sum = new Float32Array(y.length); for (const [hz, gain, q] of tops) add(sum, filter(y.slice(), 'band', hz, q), gain); return sum; }));
  } },
  // Pauk: de toon zit in de tweede trilling van het vel, de rest sterft er snel omheen weg.
  timp: { low: 33, high: 52, *make(f) {
    const o = silence(2.4);
    skin(o, f, 0.05, 1, 0.5, 0.05); ring(o, f * 1.5, 0.5, 0.32); ring(o, f * 1.98, 0.32, 0.24); ring(o, f * 2.44, 0.16, 0.15); skin(o, f * 0.6, 0.2, 0.4, 0.05);
    strike(o, 98, 240, 1, 0.016); strike(o, 99, 1100, 0.12, 0.005); yield;
    return [filter(o, 'low', 2200, 0.6)];
  } },
  // Gestemde luchtbellen: de toon wipt in een tel van onderen naar zijn plek.
  bubble: { low: 57, high: 93, *make(f) {
    const o = silence(0.7); let p = 0;
    for (let i = 0; i < o.length; i++) { const t = i / RATE; o[i] = (Math.sin(p) + 0.14 * Math.sin(p * 2)) * Math.min(1, t * 300) * (0.8 * Math.exp(-t / 0.07) + 0.2 * Math.exp(-t / 0.2)); p += TAU * f * (1 - 0.42 * Math.exp(-t / 0.014)) / RATE; }
    strike(o, 97, 1700, 0.07, 0.003); yield;
    return [o];
  } },
} satisfies Record<string, Recipe>;
