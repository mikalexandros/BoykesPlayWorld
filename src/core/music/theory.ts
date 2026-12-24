/** Toonhoogtes zijn midi-nummers (60 = midden-c); een akkoord is een grondtoon plus tussenafstanden. */
export interface Chord { root: number; bass: number; tones: number[] }

const PC: Record<string, number> = { c: 0, d: 2, e: 4, f: 5, g: 7, a: 9, b: 11 };
const QUALITY: Record<string, number[]> = {
  '': [0, 4, 7], m: [0, 3, 7], 6: [0, 4, 7, 9], 69: [0, 4, 7, 9, 14], maj7: [0, 4, 7, 11], maj9: [0, 4, 7, 11, 14],
  7: [0, 4, 7, 10], 9: [0, 4, 7, 10, 14], 13: [0, 4, 10, 14, 21], '7b9': [0, 4, 7, 10, 13], '9sus': [0, 5, 7, 10, 14],
  m6: [0, 3, 7, 9], m7: [0, 3, 7, 10], m9: [0, 3, 7, 10, 14],
};
const pitchClass = (name: string) => (PC[name[0].toLowerCase()] + (name[1] === '#' ? 1 : name[1] === 'b' ? 11 : 0)) % 12;

export function chord(text: string): Chord {
  const m = /^([A-G][#b]?)([^/]*)(?:\/(.+))?$/.exec(text), tones = m && QUALITY[m[2]];
  if (!m || !tones) throw new Error(`Onbekend akkoord: ${text}`);
  const root = pitchClass(m[1]);
  return { root, bass: m[3] ? pitchClass(m[3]) : root, tones };
}

export interface Note { at: number; len: number; midi: number }
/** Melodie als tekst: `c5.3` is een c in octaaf 5 van drie zestienden, `-.2` een rust; maatstrepen zijn alleen voor het oog. */
export function melody(text: string): Note[] {
  const notes: Note[] = []; let at = 0;
  for (const word of text.split(/[\s|]+/)) {
    if (!word) continue;
    const m = /^(?:([a-g][#b]?)(\d)|-)\.(\d+)$/.exec(word);
    if (!m) throw new Error(`Onbekende noot: ${word}`);
    const len = +m[3];
    if (m[1]) notes.push({ at, len, midi: pitchClass(m[1]) + 12 * (+m[2] + 1) });
    at += len;
  }
  return notes;
}

/** Ligging van een akkoord vlak bij de vorige: zo glijden de stemmen in kleine stappen door in plaats van te springen. De grondtoon ligt al in de bas. */
export function voicing(c: Chord, center: number, previous: number[] | null): number[] {
  const tones = c.tones.length > 4 ? c.tones.slice(1) : c.tones, pcs = [...new Set(tones.map((t) => (c.root + t) % 12))].sort((a, b) => a - b), n = pcs.length;
  let best: number[] = [], cost = Infinity;
  for (let bottom = center - 14; bottom <= center; bottom++) {
    const i = pcs.indexOf(((bottom % 12) + 12) % 12);
    if (i < 0) continue;
    const v = [bottom];
    for (let k = 1; k < n; k++) v.push(v[k - 1] + ((pcs[(i + k) % n] - v[k - 1] % 12) + 12) % 12);
    const middle = v.reduce((a, b) => a + b) / n;
    let d = Math.abs(middle - center) * (previous ? 1.6 : 4);
    if (previous) v.forEach((x, k) => { d += Math.abs(x - previous[Math.min(k, previous.length - 1)]); });
    // Een halve toon onder in een akkoord klinkt modderig.
    if (v[1] - v[0] === 1) d += 6;
    if (d < cost) { cost = d; best = v; }
  }
  return best;
}

/** Tweede stem: de dichtstbijzijnde akkoordtoon een terts tot een sext eronder. */
export function below(midi: number, c: Chord): number {
  for (let d = 3; d < 10; d++) if (c.tones.some((t) => (c.root + t - midi + d) % 12 === 0)) return midi - d;
  return midi - 12;
}

/** Toon uit de vijftonige toonladder: die wringt nooit met de akkoorden eronder. */
export function pentatonic(key: number, step: number, low = 60): number {
  const root = low + ((key - low) % 12 + 12) % 12, i = Math.floor(step);
  return root + [0, 2, 4, 7, 9][((i % 5) + 5) % 5] + 12 * Math.floor(i / 5);
}

/** Ladder die bij dit akkoord past: die van het nummer zelf, of bij een geleend akkoord de naaste verwant zonder wrijving. */
export function scaleFor(c: Chord, key: number): number {
  const tones = new Set(c.tones.map((t) => (c.root + t) % 12));
  const rub = (k: number) => [0, 2, 4, 7, 9].filter((s) => { const p = (k + s) % 12; return !tones.has(p) && (tones.has((p + 1) % 12) || tones.has((p + 11) % 12)); }).length;
  if (rub(key) < 2) return key;
  // Van dichtbij naar ver in de kwintencirkel.
  const near = [1, -1, 2, -2, 3, -3, 4, -4, 5, -5, 6].map((n) => (key + n * 7 + 84) % 12);
  return near.reduce((best, k) => rub(k) < rub(best) ? k : best, key);
}

export type Random = () => number;
/** Vaste toevalsreeks: elke opname en elke herhaling klinkt daardoor voorspelbaar goed. */
export function random(seed: number): Random {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
