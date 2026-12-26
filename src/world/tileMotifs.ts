import { CanvasTexture } from 'three';
import type { Region } from './islandMap';

/** Eén kleur per gebied, voor de borden en de knoppen. Het beeldmerk erbij heet net als het gebied. */
export const LINE: Record<Region, number> = { strand: 0x2f86cf, jungle: 0x2f86cf, kloof: 0x2f86cf, grot: 0x2f86cf, eilanden: 0x2f86cf, top: 0x2f86cf };

/**
 * Beeldmerken van het bord, dik en vlak als de pictogrammen op de borden. Getekend in tegelmaten: x = oost, y = zuid,
 * de knop loopt tot straal 1. De dekking is het beeldmerk zelf, groen daarin is de zachte tweede tint.
 */
const CELL = 256, COLS = 5, ROWS = 5, WHITE = '#000', TINT = '#0f0', TAU = Math.PI * 2;
/** Zoveel tegelmaat past er in één vakje van het vel. */
export const SPAN = 2;
type Pen = CanvasRenderingContext2D;
type Points = readonly (readonly [x: number, y: number])[];
export type Draw = (g: Pen) => void;

const line = (g: Pen, points: Points) => { g.beginPath(); points.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); };
/** Vulling met ronde hoeken: de omtrek wordt `soft` dikker aangezet. */
function solid(g: Pen, points: Points, soft = 0.1, fill = WHITE) { line(g, points); g.closePath(); g.fillStyle = g.strokeStyle = fill; g.lineWidth = soft; g.fill(); g.stroke(); }
function stripe(g: Pen, points: Points, width: number, fill = WHITE) { line(g, points); g.strokeStyle = fill; g.lineWidth = width; g.stroke(); }
function disc(g: Pen, x: number, y: number, r: number, fill = WHITE) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = fill; g.fill(); }
/** Snijdt weg wat `draw` tekent, zodat de knop erdoorheen te zien is. */
function cut(g: Pen, draw: () => void) { g.globalCompositeOperation = 'destination-out'; draw(); g.globalCompositeOperation = 'source-over'; }
/** Herhaalt `draw` rondom; -y wijst daarbinnen naar buiten. */
function around(g: Pen, n: number, draw: () => void, turn = 0) { for (let i = 0; i < n; i++) { g.save(); g.rotate(i / n * TAU + turn); draw(); g.restore(); } }

const GEM: Points = [[-0.42, -0.5], [0.42, -0.5], [0.74, -0.12], [0, 0.7], [-0.74, -0.12]];
/** Pijl met een brede kop, van `from` naar `to` langs hoek `a` (0 = vooruit). */
function arrow(g: Pen, a: number, from: number, to: number, w: number) {
  g.save(); g.rotate(a); stripe(g, [[0, -from], [0, -(to - w * 1.1)]], w); solid(g, [[0, -to], [w * 1.12, -(to - w * 1.35)], [-w * 1.12, -(to - w * 1.35)]], w * 0.42); g.restore();
}
/** Terug: een bocht in evenveel stukken als je vakjes terugglijdt. */
function back(g: Pen, steps: number) {
  const r = 0.46, from = 0.75, sweep = 3.9, len = sweep / steps;
  g.translate(0.06, -0.08); g.lineCap = 'butt';
  for (let i = 0; i < steps; i++) { const a = from - i * len; g.beginPath(); g.arc(0, 0, r, a, a - len + (i < steps - 1 ? 0.3 : 0), true); g.strokeStyle = WHITE; g.lineWidth = 0.27; g.stroke(); }
  g.lineCap = 'round'; solid(g, [[-r - 0.27, 0.02], [-r + 0.27, 0.02], [-r, 0.42]], 0.11);
}
/** Splitsing: de steel komt van achteren, de armen wijzen naar de volgende vakjes. Liggen die dicht bij elkaar, dan spreiden de armen zodat je er twee ziet. */
export const fork = (angles: readonly number[]): Draw => (g) => {
  const mid = angles.reduce((s, a) => s + a, 0) / angles.length, wide = Math.max(...angles) - mid, k = Math.max(1, 0.62 / wide);
  stripe(g, [[0, 0.74], [0, 0.16]], 0.26); g.translate(0, 0.16);
  for (const a of angles) arrow(g, mid + (a - mid) * k, 0, 0.9, 0.26);
};

export const MOTIFS: Record<Region | 'gem' | 'shop' | 'boost3' | 'boost4' | 'slip3' | 'slip4' | 'start' | 'finish' | 'mini' | 'goud' | 'rood', Draw> = {
  strand(g) { disc(g, 0, 0, 0.37); around(g, 8, () => solid(g, [[-0.11, -0.55], [0.11, -0.55], [0, -0.78]], 0.11)); },
  // Gatenblad, schuin zoals het van de stengel valt
  jungle(g) {
    g.rotate(0.5); g.translate(0, 0.1);
    g.beginPath(); g.moveTo(0, -0.92); g.bezierCurveTo(0.5, -0.7, 0.8, -0.2, 0.7, 0.2); g.bezierCurveTo(0.62, 0.52, 0.24, 0.6, 0, 0.4); g.bezierCurveTo(-0.24, 0.6, -0.62, 0.52, -0.7, 0.2); g.bezierCurveTo(-0.8, -0.2, -0.5, -0.7, 0, -0.92); g.fillStyle = WHITE; g.fill();
    cut(g, () => { for (const s of [-1, 1]) for (const [x, y] of [[0.27, -0.36], [0.3, -0.04], [0.28, 0.26]]) solid(g, [[s * x, y], [s * 0.95, y - 0.38], [s * 0.95, y - 0.12]], 0.07); });
    stripe(g, [[0, -0.5], [0, 0.72]], 0.11); stripe(g, [[0, -0.56], [0, 0.3]], 0.08, TINT);
  },
  kloof(g) { solid(g, [[0.12, -0.78], [-0.44, 0.14], [-0.06, 0.14], [-0.18, 0.78], [0.46, -0.2], [0.1, -0.2], [0.38, -0.78]], 0.14); },
  // Drie kristallen; de rechterkant ligt in de schaduw
  grot(g) {
    const prism = (x: number, turn: number, w: number, h: number) => {
      const shape: Points = [[0, -h], [w, w * 1.15 - h], [w, 0], [-w, 0], [-w, w * 1.15 - h]];
      g.save(); g.translate(x, 0.6); g.rotate(turn); cut(g, () => solid(g, shape, 0.26)); solid(g, shape, 0.08); solid(g, [[0.03, 0.05 - h], [w, w * 1.15 - h], [w, 0], [0.03, 0]], 0.02, TINT); g.restore();
    };
    prism(-0.34, -0.5, 0.17, 0.78); prism(0.36, 0.52, 0.16, 0.7); prism(0, 0, 0.26, 1.38);
  },
  eilanden(g) { for (const [y, l] of [[-0.42, 0.52], [0.02, 0.7], [0.46, 0.52]]) stripe(g, Array.from({ length: 33 }, (_, i) => { const x = (i / 16 - 1) * l; return [x, y - Math.cos(x * 7.4) * 0.1] as const; }), 0.22); },
  top(g) {
    around(g, 5, () => { disc(g, 0, -0.46, 0.33); cut(g, () => solid(g, [[-0.05, -0.88], [0.05, -0.88], [0, -0.68]], 0.05)); });
    cut(g, () => around(g, 5, () => stripe(g, [[0, -0.1], [0, -0.52]], 0.055), Math.PI / 5)); disc(g, 0, 0, 0.21, TINT);
  },
  gem(g) { solid(g, GEM, 0.14); for (const s of [-1, 1]) solid(g, [[s * 0.42, -0.5], [s * 0.3, -0.12], [s * 0.74, -0.12]], 0.02, TINT); solid(g, [[-0.3, -0.12], [0.3, -0.12], [0, 0.7]], 0.02, TINT); },
  // Boodschappentas met een gem erop
  shop(g) {
    g.beginPath(); g.arc(0, -0.36, 0.26, Math.PI, 0); g.strokeStyle = WHITE; g.lineWidth = 0.14; g.stroke();
    solid(g, [[-0.5, -0.3], [0.5, -0.3], [0.6, 0.62], [-0.6, 0.62]], 0.18); g.translate(0, 0.16); g.scale(0.5, 0.5); cut(g, () => solid(g, GEM, 0.14));
  },
  /** Drie treden vooruit. */
  boost3(g) { for (const y of [0.62, 0.16, -0.3]) stripe(g, [[-0.5, y + 0.12], [0, y - 0.34], [0.5, y + 0.12]], 0.25); },
  boost4(g) { for (const y of [0.7, 0.33, -0.04, -0.41]) stripe(g, [[-0.46, y + 0.1], [0, y - 0.28], [0.46, y + 0.1]], 0.2); },
  slip3: (g) => back(g, 3), slip4: (g) => back(g, 4),
  start: (g) => arrow(g, 0, -0.62, 0.84, 0.38),
  // De gouden beker, met de ster eruit gesneden
  finish(g) {
    for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 0.46, -0.32, 0.27, 0.25, 0, 0, TAU); g.strokeStyle = WHITE; g.lineWidth = 0.14; g.stroke(); }
    g.beginPath(); g.moveTo(-0.5, -0.66); g.lineTo(0.5, -0.66); g.bezierCurveTo(0.5, -0.05, 0.34, 0.2, 0, 0.24); g.bezierCurveTo(-0.34, 0.2, -0.5, -0.05, -0.5, -0.66); g.fillStyle = g.strokeStyle = WHITE; g.lineWidth = 0.12; g.fill(); g.stroke();
    stripe(g, [[0, 0.2], [0, 0.6]], 0.2); solid(g, [[-0.3, 0.62], [0.3, 0.62], [0.36, 0.72], [-0.36, 0.72]], 0.14);
    cut(g, () => solid(g, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.1 : 0.23; return [Math.sin(a) * r, -0.3 - Math.cos(a) * r] as const; }), 0.05));
  },
  // Ster, want de gamepad zelf hangt er al boven
  mini(g) { solid(g, Array.from({ length: 10 }, (_, i) => { const a = i / 10 * TAU, r = i % 2 ? 0.36 : 0.7; return [Math.sin(a) * r, 0.05 - Math.cos(a) * r] as const; }), 0.2); },
  /** Keer twee. */
  goud(g) { stripe(g, [[-0.74, -0.08], [-0.32, 0.38]], 0.21); stripe(g, [[-0.32, -0.08], [-0.74, 0.38]], 0.21); g.beginPath(); g.arc(0.3, -0.24, 0.27, Math.PI * 1.02, Math.PI * 0.22); g.lineTo(0.06, 0.46); g.lineTo(0.62, 0.46); g.strokeStyle = WHITE; g.lineWidth = 0.26; g.stroke(); },
  /** Pijl die omkeert. */
  rood(g) { g.lineCap = 'round'; g.beginPath(); g.moveTo(0.42, 0.6); g.arc(0, -0.12, 0.42, 0, Math.PI, true); g.lineTo(-0.42, 0.16); g.strokeStyle = WHITE; g.lineWidth = 0.27; g.stroke(); solid(g, [[-0.76, 0.16], [-0.08, 0.16], [-0.42, 0.6]], 0.12); },
};

/** Legt beeldmerken op één vel. `offset` is de plek van een merk, geteld in vakjes. */
export function motifAtlas(motifs: ReadonlyMap<string, Draw>) {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, keys = [...motifs.keys()], place = (i: number): [number, number] => [i % COLS, Math.floor(i / COLS)];
  cv.width = COLS * CELL; cv.height = ROWS * CELL; g.lineJoin = g.lineCap = 'round';
  keys.forEach((key, i) => { const [x, y] = place(i); g.save(); g.translate((x + 0.5) * CELL, (y + 0.5) * CELL); g.scale(CELL / SPAN, CELL / SPAN); motifs.get(key)!(g); g.restore(); });
  const map = new CanvasTexture(cv); map.anisotropy = 8; map.flipY = false;
  return { map, cols: COLS, rows: ROWS, offset: (key: string) => place(keys.indexOf(key)) };
}

/** Eén beeldmerk als los plaatje in twee gewone kleuren, voor borden en schermen. */
export function emblem(name: keyof typeof MOTIFS, size: number, ink: number, tint: number): HTMLCanvasElement {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, rgb = (hex: number) => [hex >> 16, hex >> 8 & 255, hex & 255], a = rgb(ink), b = rgb(tint);
  cv.width = cv.height = size; g.lineJoin = g.lineCap = 'round'; g.setTransform(size / SPAN, 0, 0, size / SPAN, size / 2, size / 2); MOTIFS[name](g);
  const image = g.getImageData(0, 0, size, size), { data } = image;
  for (let i = 0; i < data.length; i += 4) { const t = data[i + 1] / 255; for (let k = 0; k < 3; k++) data[i + k] = a[k] + (b[k] - a[k]) * t; }
  g.putImageData(image, 0, 0);
  return cv;
}
