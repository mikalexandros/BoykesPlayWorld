import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat } from 'three';
import type { Region } from '../game/board';

/**
 * Reliëfkaart met alle motieven. Elk motief wordt met pennen getekend in tegelmaten (x = oost, y = zuid, straal van de tegel = 1,5)
 * en daarna geboetseerd: vlakken worden bol, naden worden groeven. Kanalen: RG = helling, B = goud (1) / parelmoer (0) / niets (0,5), A = holteschaduw en bolling.
 */
const CELL = matchMedia('(pointer: coarse)').matches ? 256 : 512, FINE = CELL / 512, COLS = 4, SPAN = 3.1, K = CELL / SPAN, TAU = Math.PI * 2;
const GOLD = '#f00', PEARL = '#0f0', RELIEF = '#00f';
type Pen = CanvasRenderingContext2D;

/** Vult een vorm en snijdt er eerst een smalle voeg omheen, zodat overlappende delen als losse inleg lezen. */
function inlay(g: Pen, fill: string, gap: number, path: () => void) {
  g.beginPath(); path();
  if (gap) { g.globalCompositeOperation = 'destination-out'; g.lineWidth = gap * 2; g.stroke(); g.globalCompositeOperation = 'source-over'; }
  g.fillStyle = fill; g.fill();
}
const dot = (g: Pen, fill: string, x: number, y: number, r: number, gap = 0) => inlay(g, fill, gap, () => g.arc(x, y, r, 0, TAU));
/** Herhaalt `draw` rondom; binnen `draw` wijst -y naar buiten. */
function around(g: Pen, n: number, draw: (i: number) => void, turn = 0) {
  for (let i = 0; i < n; i++) { g.save(); g.rotate((i / n) * TAU + turn); draw(i); g.restore(); }
}
/** Druppelblad van y = -from tot y = -to, op zijn breedst bij `belly` (0..1). */
function petal(g: Pen, from: number, to: number, w: number, belly = 0.62) {
  const m = from + (to - from) * belly;
  g.moveTo(0, -from);
  g.bezierCurveTo(w * 0.5, -(from + (m - from) * 0.35), w, -(m - (m - from) * 0.4), w, -m);
  g.bezierCurveTo(w, -(m + (to - m) * 0.62), w * 0.5, -to, 0, -to);
  g.bezierCurveTo(-w * 0.5, -to, -w, -(m + (to - m) * 0.62), -w, -m);
  g.bezierCurveTo(-w, -(m - (m - from) * 0.4), -w * 0.5, -(from + (m - from) * 0.35), 0, -from);
}
/** Lijn met wisselende dikte langs een kromme. */
function ribbon(g: Pen, fill: string, at: (t: number) => [number, number], width: (t: number) => number, gap = 0, n = 48) {
  const l: [number, number][] = [], r: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, [x, y] = at(t), [x2, y2] = at(t + 0.004), d = Math.hypot(x2 - x, y2 - y) || 1, w = width(t);
    l.push([x - (y2 - y) / d * w, y + (x2 - x) / d * w]); r.push([x + (y2 - y) / d * w, y - (x2 - x) / d * w]);
  }
  inlay(g, fill, gap, () => { [...l, ...r.reverse()].forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); });
}
/** Mollige pijlpunt richting -y: dik in het midden, ronde vleugels. */
function crescent(g: Pen, fill: string, y: number, w: number, thick: number) {
  const e = thick * 0.34;
  inlay(g, fill, 0.03, () => {
    g.moveTo(0, y - w * 0.46);
    for (const s of [1, -1]) {
      const p = (px: number, py: number): [number, number] => [px * s, y + py];
      if (s > 0) { g.bezierCurveTo(...p(w * 0.2, -w * 0.46), ...p(w * 0.8, w * 0.02), ...p(w, w * 0.3)); g.bezierCurveTo(...p(w * 1.06 + e * 0.4, w * 0.3 + e * 1.2), ...p(w * 0.82, w * 0.4 + e * 1.8), ...p(w * 0.66, w * 0.34 + e)); g.bezierCurveTo(...p(w * 0.4, w * 0.12 + e), ...p(w * 0.18, -w * 0.46 + thick), ...p(0, -w * 0.46 + thick)); }
      else { g.bezierCurveTo(...p(w * 0.18, -w * 0.46 + thick), ...p(w * 0.4, w * 0.12 + e), ...p(w * 0.66, w * 0.34 + e)); g.bezierCurveTo(...p(w * 0.82, w * 0.4 + e * 1.8), ...p(w * 1.06 + e * 0.4, w * 0.3 + e * 1.2), ...p(w, w * 0.3)); g.bezierCurveTo(...p(w * 0.8, w * 0.02), ...p(w * 0.2, -w * 0.46), ...p(0, -w * 0.46)); }
    }
  });
}
/** Volle, blad-ronde pijlkop met de punt op y = -h. */
function arrowhead(g: Pen, h: number, w: number) {
  g.moveTo(0, -h);
  g.bezierCurveTo(w * 0.3, -h * 0.98, w * 0.75, -h * 0.4, w, -h * 0.02); g.bezierCurveTo(w * 1.12, h * 0.22, w * 0.8, h * 0.26, w * 0.55, h * 0.16);
  g.quadraticCurveTo(0, -h * 0.04, -w * 0.55, h * 0.16); g.bezierCurveTo(-w * 0.8, h * 0.26, -w * 1.12, h * 0.22, -w, -h * 0.02); g.bezierCurveTo(-w * 0.75, -h * 0.4, -w * 0.3, -h * 0.98, 0, -h);
}
const spiral = (r0: number, r1: number, a0: number, turns: number, cx = 0, cy = 0) => (t: number): [number, number] => {
  const a = a0 + t * turns * TAU, r = r0 + (r1 - r0) * t; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
};
const band = (g: Pen, fill: string, r: number, w: number) => { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.lineWidth = w; g.strokeStyle = fill; g.stroke(); };
const beads = (g: Pen, fill: string, n: number, r: number, every = 0, big = r) => around(g, n, (i) => dot(g, fill, 0, -1.27, every && i % every === 0 ? big : r));

const REGION: Record<Region, (g: Pen) => void> = {
  // Sint-jakobsschelp met geribbelde rand
  strand(g) {
    around(g, 30, () => inlay(g, RELIEF, 0, () => petal(g, 1.15, 1.42, 0.09)));
    g.translate(0, 0.52);
    inlay(g, GOLD, 0, () => { g.moveTo(-0.3, -0.12); g.quadraticCurveTo(-0.36, 0.13, -0.12, 0.12); g.quadraticCurveTo(0, 0.2, 0.12, 0.12); g.quadraticCurveTo(0.36, 0.13, 0.3, -0.12); g.closePath(); });
    for (const i of [-3, 3, -2, 2, -1, 1, 0]) { g.save(); g.rotate(i * 0.31); inlay(g, PEARL, 0.022, () => petal(g, 0.02, 1.2 - Math.abs(i) * 0.075, 0.165, 0.8)); g.restore(); }
    dot(g, GOLD, 0, 0, 0.1, 0.025);
  },
  // Bloesem op twee blaadjes, rand van blad-om-blad
  jungle(g) {
    around(g, 20, (i) => { g.translate(0, -1.28); g.rotate(i % 2 ? 1.15 : 1.95); inlay(g, RELIEF, 0, () => petal(g, -0.17, 0.17, 0.065, 0.5)); });
    for (const a of [0.62, -0.62 + Math.PI, 2.62, -1.9]) { g.save(); g.rotate(a); inlay(g, GOLD, 0, () => petal(g, 0.3, 0.93, 0.13, 0.5)); g.restore(); }
    around(g, 5, () => { inlay(g, PEARL, 0.026, () => petal(g, 0.06, 0.76, 0.29, 0.68)); inlay(g, GOLD, 0, () => petal(g, 0.16, 0.45, 0.032, 0.35)); });
    dot(g, GOLD, 0, 0, 0.13, 0.03);
  },
  // Drie windkrullen, rand als getordeerd koord
  kloof(g) {
    around(g, 26, () => ribbon(g, RELIEF, (t) => [(t - 0.5) * 0.24, -1.15 - t * 0.27], (t) => 0.062 * Math.sin(Math.PI * t) ** 0.6));
    around(g, 3, () => {
      ribbon(g, PEARL, (t) => { const a = 1.9 + t * 7.4, r = 0.36 * (1 - t) ** 0.8 + 0.035; return [0.06 + Math.cos(a) * r, -0.52 + Math.sin(a) * r]; }, (t) => 0.02 + 0.062 * Math.sin(Math.PI * Math.min(1, t * 0.86 + 0.14)) ** 0.8, 0.02, 80);
      ribbon(g, GOLD, spiral(0.86, 0.9, -0.95, 0.17), (t) => 0.05 * Math.sin(Math.PI * t) ** 0.8);
    });
    dot(g, GOLD, 0, 0, 0.12, 0.03);
  },
  // Kristalster: elke punt half goud, half parel, zodat hij geslepen lijkt
  grot(g) {
    beads(g, RELIEF, 24, 0.045, 3, 0.085);
    const point = (to: number, w: number) => { for (const s of [-1, 1]) inlay(g, s > 0 ? GOLD : PEARL, 0.012, () => { g.moveTo(0, -0.04); g.quadraticCurveTo(s * w * 1.05, -to * 0.26, s * w, -to * 0.36); g.quadraticCurveTo(s * w * 0.35, -to * 0.62, 0, -to); g.closePath(); }); };
    around(g, 6, () => { inlay(g, PEARL, 0, () => petal(g, 0.4, 0.68, 0.05)); dot(g, GOLD, 0, -0.8, 0.045); }, TAU / 12);
    around(g, 6, () => point(0.93, 0.17));
    dot(g, PEARL, 0, 0, 0.1, 0.02);
  },
  // Vis die over een parel springt, rand van parels
  eilanden(g) {
    beads(g, PEARL, 28, 0.085);
    const arc = (t: number, k = 1): [number, number] => { const a = 3.0 + t * 3.0; return [Math.cos(a) * 0.55 * k, Math.sin(a) * 0.55 * k + 0.08]; };
    for (const s of [-1, 1]) ribbon(g, GOLD, (t) => arc(0.08 - t * 0.24, 1 + s * t * 0.6), (t) => 0.03 + 0.12 * Math.sin(Math.PI * t ** 0.9) ** 0.8, 0.01);
    ribbon(g, GOLD, (t) => arc(0.36 + t * 0.36, 1.36 + 0.14 * Math.sin(t * 3)), (t) => 0.12 * Math.sin(Math.PI * t) ** 0.7);
    ribbon(g, GOLD, (t) => arc(0.62 - t * 0.14, 0.72 - t * 0.3), (t) => 0.1 * Math.sin(Math.PI * t) ** 0.6);
    ribbon(g, PEARL, arc, (t) => 0.03 + 0.235 * Math.sin(Math.PI * Math.min(1, t ** 1.35 * 0.93 + 0.02)) ** 0.8, 0.02, 64);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.lineWidth = 0.024;
    for (const t of [0.34, 0.46, 0.58, 0.74]) { const [x, y] = arc(t), a = 3.0 + t * 3.0; g.beginPath(); g.arc(x, y, t > 0.7 ? 0.2 : 0.13, a + 0.45, a + 2.7); g.stroke(); }
    g.restore();
    dot(g, GOLD, ...arc(0.88, 1.12), 0.05, 0.022);
    dot(g, PEARL, 0, 0.32, 0.15, 0.03); dot(g, PEARL, 0.26, 0.66, 0.07); dot(g, PEARL, -0.02, 0.76, 0.045); dot(g, PEARL, 0.42, 0.42, 0.04);
  },
  // Zon met golvende stralen, rand met gouden knopjes
  top(g) {
    beads(g, GOLD, 20, 0.05, 5, 0.09);
    around(g, 8, () => ribbon(g, PEARL, (t) => [Math.sin(t * 4.2) * 0.075, -0.42 - t * 0.52], (t) => 0.1 * (1 - t) ** 0.75 + 0.006, 0));
    around(g, 8, () => inlay(g, GOLD, 0, () => petal(g, 0.46, 0.76, 0.055, 0.4)), TAU / 16);
    dot(g, GOLD, 0, 0, 0.36, 0.03);
    inlay(g, PEARL, 0.022, () => g.arc(0, 0, 0.25, 0, TAU));
    around(g, 8, () => inlay(g, GOLD, 0.01, () => petal(g, 0.02, 0.2, 0.045)));
  },
};

const SPECIAL: Record<string, (g: Pen, n: number) => void> = {
  // Welkomstroos: schelpenmozaïek met een kompas in het hart
  start(g) {
    beads(g, GOLD, 32, 0.035, 4, 0.085);
    around(g, 16, (i) => inlay(g, i % 2 ? PEARL : RELIEF, 0.014, () => petal(g, 0.4, 1.0, 0.17, 0.78)));
    band(g, GOLD, 0.5, 0.035);
    around(g, 4, () => inlay(g, PEARL, 0.012, () => petal(g, 0, 0.42, 0.085, 0.35)), TAU / 8);
    around(g, 4, (i) => { for (const s of [-1, 1]) inlay(g, s > 0 ? GOLD : PEARL, 0.012, () => { g.moveTo(0, 0); g.quadraticCurveTo(s * 0.17, -0.12, s * 0.1, -0.24); g.quadraticCurveTo(s * 0.03, -0.42, 0, i ? -0.66 : -0.84); g.closePath(); }); });
    dot(g, GOLD, 0, 0, 0.085, 0.02);
  },
  // Kroon in een stralenkrans
  finish(g) {
    beads(g, GOLD, 24, 0.09, 2, 0.055);
    around(g, 24, (i) => inlay(g, i % 2 ? PEARL : GOLD, 0, () => petal(g, 0.7, i % 2 ? 0.96 : 1.02, i % 2 ? 0.045 : 0.06, 0.4)));
    inlay(g, PEARL, 0, () => {
      g.moveTo(-0.42, 0.3); g.quadraticCurveTo(-0.5, 0, -0.55, -0.22); g.quadraticCurveTo(-0.38, -0.06, -0.27, -0.06); g.quadraticCurveTo(-0.12, -0.16, 0, -0.46);
      g.quadraticCurveTo(0.12, -0.16, 0.27, -0.06); g.quadraticCurveTo(0.38, -0.06, 0.55, -0.22); g.quadraticCurveTo(0.5, 0, 0.42, 0.3); g.quadraticCurveTo(0, 0.42, -0.42, 0.3);
    });
    for (const [x, y, r] of [[0, -0.5, 0.1], [-0.55, -0.27, 0.08], [0.55, -0.27, 0.08], [0, 0.17, 0.085], [-0.22, 0.13, 0.06], [0.22, 0.13, 0.06]]) dot(g, GOLD, x, y, r, 0.022);
  },
  // Tweesprong: twee gouden scheuten uit één bloem
  split(g) {
    beads(g, GOLD, 16, 0.04, 2, 0.075);
    for (const s of [-1, 1]) {
      ribbon(g, GOLD, (t) => [s * (0.04 + 0.5 * t ** 1.8), 0.36 - t * 0.66], (t) => 0.06 - 0.012 * t);
      g.save(); g.translate(s * 0.53, -0.27); g.rotate(s * 0.5); inlay(g, GOLD, 0, () => arrowhead(g, 0.44, 0.29)); g.restore();
      g.save(); g.translate(0, 0.4); g.rotate(s * 1.75); inlay(g, PEARL, 0, () => petal(g, 0.36, 0.78, 0.1, 0.5)); g.restore();
    }
    g.save(); g.translate(0, -0.52); around(g, 4, (i) => inlay(g, PEARL, 0, () => petal(g, 0, i % 2 ? 0.12 : 0.24, 0.05, 0.3))); g.restore();
    g.translate(0, 0.4); around(g, 6, () => inlay(g, PEARL, 0.022, () => petal(g, 0.04, 0.4, 0.15, 0.65)));
    dot(g, GOLD, 0, 0, 0.1, 0.025);
  },
  // Stroming: pijlpunten die naar voren aanzwellen, met stroomlijnen opzij
  boost(g, n) {
    around(g, 22, () => ribbon(g, RELIEF, (t) => [Math.sin(t * TAU) * 0.05 + (t - 0.5) * 0.2, -1.16 - t * 0.25], (t) => 0.05 * Math.sin(Math.PI * t)));
    for (const s of [-1, 1]) ribbon(g, GOLD, (t) => [s * (0.74 + 0.09 * Math.sin(t * 5.5)), 0.52 - t * 1.0], (t) => 0.062 * Math.sin(Math.PI * t) ** 0.7);
    const step = Math.min(0.46, 1.36 / n);
    for (let i = 0; i < n; i++) crescent(g, PEARL, (n - 1) / 2 * step - i * step, 0.46 + 0.13 * i / Math.max(1, n - 1), step * 0.56);
  },
  // Glijbaan: pijlpunten die slingerend terugzakken
  slip(g, n) {
    around(g, 22, () => ribbon(g, RELIEF, (t) => [-Math.sin(t * TAU) * 0.05 - (t - 0.5) * 0.2, -1.16 - t * 0.25], (t) => 0.05 * Math.sin(Math.PI * t)));
    for (const s of [-1, 1]) ribbon(g, GOLD, (t) => { const a = 0.9 + t * 7.2, r = 0.21 * (1 - t) + 0.02; return [s * (0.76 + Math.cos(a) * r), -s * 0.36 + Math.sin(a) * r]; }, (t) => 0.012 + 0.032 * Math.sin(Math.PI * t) ** 0.7, 0, 60);
    const step = Math.min(0.46, 1.5 / n);
    for (let i = 0; i < n; i++) {
      const k = i - (n - 1) / 2; g.save(); g.translate(Math.cos(i * Math.PI) * 0.06, k * step - 0.02); g.rotate(Math.PI + Math.cos(i * Math.PI) * 0.07);
      crescent(g, PEARL, 0, 0.43, step * 0.44); g.restore();
    }
  },
  // Winkel: een geslepen gem onder een luifel van schulpen
  shop(g) {
    around(g, 18, (i) => inlay(g, i % 2 ? PEARL : GOLD, 0.012, () => petal(g, 1.08, 1.42, 0.17, 0.78)));
    const facet = (fill: string, ...p: [number, number][]) => inlay(g, fill, 0.02, () => { p.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); });
    facet(PEARL, [-0.4, -0.56], [0.4, -0.56], [0.27, -0.2], [-0.27, -0.2]);
    for (const s of [-1, 1]) { facet(GOLD, [s * 0.44, -0.56], [s * 0.8, -0.2], [s * 0.31, -0.2]); facet(GOLD, [s * 0.8, -0.14], [s * 0.29, -0.14], [s * 0.03, 0.74]); }
    facet(PEARL, [-0.25, -0.14], [0.25, -0.14], [0, 0.72]);
    for (const [x, y, r] of [[-0.86, 0.36, 0.07], [0.9, 0.3, 0.055], [0.72, -0.74, 0.06]]) dot(g, PEARL, x, y, r);
  },
};

/** Drie keer een lopend gemiddelde ≈ zachte vervaging. */
function blur(src: Float32Array, r: number): Float32Array {
  const n = CELL, out = src.slice(), line = new Float32Array(n), div = 1 / (2 * r + 1);
  for (let pass = 0; pass < 2; pass++) for (const [a, b] of [[1, n], [n, 1]]) for (let j = 0; j < n; j++) {
    let sum = 0; const at = j * b;
    for (let i = 0; i < n; i++) line[i] = out[at + i * a];
    for (let i = 0; i < r; i++) sum += line[i];
    for (let i = 0; i < n; i++) { sum += (i + r < n ? line[i + r] : 0) - (i > r ? line[i - r - 1] : 0); out[at + i * a] = sum * div; }
  }
  return out;
}

/** Bouwt de kaart voor precies de gevraagde sleutels: een regio, een soort, of `boost3` / `slip4`. */
export function motifAtlas(keys: string[]) {
  const rows = Math.ceil(keys.length / COLS), W = COLS * CELL, data = new Uint8Array(W * rows * CELL * 4), N = CELL * CELL;
  const cv = document.createElement('canvas'); cv.width = cv.height = CELL;
  const g = cv.getContext('2d', { willReadFrequently: true })!, body = new Float32Array(N);
  keys.forEach((key, cell) => {
    const [, name, amount] = /^(\D+)(\d*)$/.exec(key)!;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, CELL, CELL); g.setTransform(K, 0, 0, K, CELL / 2, CELL / 2); g.lineJoin = g.lineCap = 'round';
    g.save(); ((REGION as typeof SPECIAL)[name] ?? SPECIAL[name])(g, +amount); g.restore();
    const px = g.getImageData(0, 0, CELL, CELL).data;
    for (let i = 0; i < N; i++) body[i] = px[i * 4 + 3] / 255 * (px[i * 4 + 2] > 128 ? 0.6 : 1);
    const tight = blur(body, Math.round(3 * FINE)), wide = blur(body, 8 * FINE), h = tight.map((v, i) => v * 0.55 + wide[i] * 0.6);
    const ox = (cell % COLS) * CELL, oy = Math.floor(cell / COLS) * CELL;
    for (let y = 1; y < CELL - 1; y++) for (let x = 1; x < CELL - 1; x++) {
      const i = y * CELL + x, o = ((oy + y) * W + ox + x) * 4, a = px[i * 4 + 3] / 255;
      data[o] = 127.5 - 127 * Math.max(-1, Math.min(1, (h[i + 1] - h[i - 1]) * 4.5 * FINE));
      data[o + 1] = 127.5 - 127 * Math.max(-1, Math.min(1, (h[i + CELL] - h[i - CELL]) * 4.5 * FINE));
      data[o + 2] = 127.5 + (px[i * 4] - px[i * 4 + 1]) * a * 0.5;
      // Buiten het motief: schaduw in de voeg. Erop: licht op de bolling, donkerder naar de rand.
      data[o + 3] = 255 * Math.min(1, body[i] * Math.min(1, wide[i] * 1.25) + (1 - body[i]) * Math.max(0, 1 - wide[i] * 1.7));
    }
    // Randpixels neutraal, zodat verkleinde versies niet in elkaar lopen.
    for (let k = 0; k < CELL; k++) for (const [x, y] of [[k, 0], [k, CELL - 1], [0, k], [CELL - 1, k]]) data.set([127, 127, 127, 255], ((oy + y) * W + ox + x) * 4);
  });
  const map = new DataTexture(data, W, rows * CELL, RGBAFormat);
  map.magFilter = LinearFilter; map.minFilter = LinearMipmapLinearFilter; map.generateMipmaps = true; map.anisotropy = 4; map.needsUpdate = true;
  return { map, scale: [1 / COLS, 1 / rows] as const, span: SPAN, offset: (key: string) => { const i = keys.indexOf(key); return [i % COLS, Math.floor(i / COLS)] as const; } };
}
