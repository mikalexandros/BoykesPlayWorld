import { CatmullRomCurve3, CylinderGeometry, ExtrudeGeometry, Path, Shape, SphereGeometry, TubeGeometry, Vector3, type BufferGeometry } from 'three';
import type { Gift } from './sim';
import type { Kind } from './wheel';

/** Alle tekens van het casino. Eén tekening voor drie doelen: SVG op de inzettafel, canvas op de naaf en goudreliëf op het rad. */
export type Glyph = Exclude<Kind, 'blank'> | Gift;
interface Drawing {
  /** Gevulde vormen, in een vlak van -50 tot 50 met y naar beneden. */
  fill?: string[];
  /** Kleinere vormen er bovenop. */
  top?: string[];
  /** Dikke lijnen met ronde uiteinden. */
  line?: { d: string; w: number }[];
  /** Fijne lijntjes, alleen in de platte tekening. */
  fine?: string;
}
const ring = (x: number, y: number, r: number) => { const k = r * 0.5523; return `M${x + r} ${y}C${x + r} ${y + k} ${x + k} ${y + r} ${x} ${y + r}C${x - k} ${y + r} ${x - r} ${y + k} ${x - r} ${y}C${x - r} ${y - k} ${x - k} ${y - r} ${x} ${y - r}C${x + k} ${y - r} ${x + r} ${y - k} ${x + r} ${y}Z`; };
const star = (r: number, inner: number, cy = 0) => `M${Array.from({ length: 10 }, (_, i) => { const a = i * Math.PI / 5, q = i % 2 ? inner : r; return `${(Math.sin(a) * q).toFixed(1)} ${(cy - Math.cos(a) * q).toFixed(1)}`; }).join('L')}Z`;
/** Hartvormig blad van de klaver, gedraaid over een kwart. */
const leaf = (turn: number) => {
  const c = Math.cos(turn), s = Math.sin(turn), p = (x: number, y: number) => `${(x * c - y * s).toFixed(1)} ${(x * s + y * c).toFixed(1)}`;
  return `M${p(0, -3)}C${p(-26, -18)} ${p(-34, -50)} ${p(-13, -50)}C${p(-5, -50)} ${p(0, -45)} ${p(0, -39)}C${p(0, -45)} ${p(5, -50)} ${p(13, -50)}C${p(34, -50)} ${p(26, -18)} ${p(0, -3)}Z`;
};

const GLYPHS: Record<Glyph, Drawing> = {
  coin: { fill: [ring(0, 0, 47)], top: [star(27, 12, 1)], fine: ring(0, 0, 37) },
  clover: { fill: [0.785, 2.356, 3.927, 5.498].map(leaf), line: [{ d: 'M0 2C2 20 6 34 16 46', w: 8 }] },
  star: { fill: [star(50, 21, 3)], fine: 'M0 -45L0 3L-29 41M0 3L29 41M0 3L-46 -12M0 3L46 -12' },
  crown: { fill: ['M-37 34L37 34L46 -22L21 2L0 -36L-21 2L-46 -22Z', ring(0, -40, 8), ring(-46, -26, 7), ring(46, -26, 7)], top: ['M-31 20L31 20L30 28L-30 28Z'], fine: 'M-35 20L35 20' },
  gem: { fill: ['M-28 -44L28 -44L48 -16L0 48L-48 -16Z'], fine: 'M-48 -16L48 -16M-28 -44L-16 -16L0 48L16 -16L28 -44M-16 -16L0 -44L16 -16' },
  double: { line: [{ d: 'M-44 4L-14 34', w: 12 }, { d: 'M-14 4L-44 34', w: 12 }, { d: 'M4 -22C4 -48 44 -48 44 -20C44 0 10 14 4 36L46 36', w: 13 }] },
  gift: { line: [{ d: 'M-26 -22C-26 -54 28 -54 28 -20C28 2 0 0 0 18', w: 15 }], fill: [ring(0, 40, 9.5)] },
  rain: { fill: [ring(-24, 20, 23), ring(24, 24, 21), ring(2, -24, 23)], fine: ring(-24, 20, 15) + ring(24, 24, 13) + ring(2, -24, 15) },
  joker: { fill: ['M-33 24C-42 0 -50 -12 -40 -22C-24 -28 -15 -10 -11 2C-12 -18 -8 -34 0 -42C8 -34 12 -18 11 2C15 -10 24 -28 40 -22C50 -12 42 0 33 24Z', 'M-34 30L34 30L32 42L-32 42Z', ring(-42, -20, 8), ring(0, -43, 8), ring(42, -20, 8)] },
  thief: { fill: [`M-48 -12C-32 -26 -12 -20 0 -10C12 -20 32 -26 48 -12C50 12 36 24 20 22C10 20 6 10 0 8C-6 10 -10 20 -20 22C-36 24 -50 12 -48 -12Z`], top: ['M-34 -4C-28 -12 -16 -8 -12 2C-20 8 -32 6 -34 -4Z', 'M34 -4C28 -12 16 -8 12 2C20 8 32 6 34 -4Z'] },
  magnet: { line: [{ d: 'M-27 -20L-27 4C-27 42 27 42 27 4L27 -20', w: 19 }], top: ['M-37 -44L-17 -44L-17 -27L-37 -27Z', 'M37 -44L17 -44L17 -27L37 -27Z'] },
};

/** SVG-inhoud voor een vak van 100 bij 100 rond het midden. */
export function glyphSvg(k: Glyph, color: string, dark: string) {
  const { fill = [], top = [], line = [], fine } = GLYPHS[k];
  return `${line.map((l) => `<path d="${l.d}" fill="none" stroke="${color}" stroke-width="${l.w}" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}${fill.map((d) => `<path d="${d}" fill="${color}"/>`).join('')}${fine ? `<path d="${fine}" fill="none" stroke="${dark}" stroke-width="3" stroke-linejoin="round" opacity=".55"/>` : ''}${top.map((d) => `<path d="${d}" fill="${dark}" opacity=".7"/>`).join('')}`;
}

/** Tekent een teken op een canvas met het midden op (x, y) en `size` als breedte. */
export function drawGlyph(g: CanvasRenderingContext2D, k: Glyph, x: number, y: number, size: number, color: string | CanvasGradient, dark: string) {
  const { fill = [], top = [], line = [], fine } = GLYPHS[k];
  g.save(); g.translate(x, y); g.scale(size / 100, size / 100); g.lineCap = g.lineJoin = 'round';
  g.strokeStyle = color; g.fillStyle = color;
  for (const l of line) { g.lineWidth = l.w; g.stroke(new Path2D(l.d)); }
  for (const d of fill) g.fill(new Path2D(d));
  g.fillStyle = g.strokeStyle = dark; g.globalAlpha = 0.55; g.lineWidth = 3;
  if (fine) g.stroke(new Path2D(fine));
  g.globalAlpha = 0.75; for (const d of top) g.fill(new Path2D(d));
  g.restore();
}

/** Leest de paar SVG-commando's die hierboven voorkomen. */
function trace<P extends Path>(d: string, path: P): P {
  for (const [, cmd, rest] of d.matchAll(/([MLCZ])([^MLCZ]*)/g)) {
    const n = (rest.match(/-?[\d.]+/g) ?? []).map((v) => +v / 50);
    if (cmd === 'M') path.moveTo(n[0], -n[1]); else if (cmd === 'L') path.lineTo(n[0], -n[1]); else if (cmd === 'C') path.bezierCurveTo(n[0], -n[1], n[2], -n[3], n[4], -n[5]);
  }
  return path;
}
const slab = (d: string, depth: number, bevel: number) => new ExtrudeGeometry(trace(d, new Shape()), { depth, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel * 0.6, bevelOffset: -bevel * 0.6, bevelSegments: 1, curveSegments: 4 });

/** Teken als reliëf van 2 bij 2, liggend op z = 0. De tweede lijst bestaat uit de vormen die er bovenop liggen. */
export function glyphRelief(k: Glyph): { base: BufferGeometry[]; top: BufferGeometry[] } {
  const { fill = [], top = [], line = [] } = GLYPHS[k], base: BufferGeometry[] = [];
  if (k === 'coin') base.push(new CylinderGeometry(0.94, 0.94, 0.16, 24).rotateX(Math.PI / 2).translate(0, 0, 0.08));
  else for (const d of fill) base.push(slab(d, 0.12, 0.12));
  for (const l of line) {
    const pts = trace(l.d, new Path()).getSpacedPoints(12).map((p) => new Vector3(p.x, p.y, 0)), r = l.w / 100;
    base.push(new TubeGeometry(new CatmullRomCurve3(pts), 12, r, 6));
    for (const p of [pts[0], pts[pts.length - 1]]) base.push(new SphereGeometry(r, 7, 5).translate(p.x, p.y, 0));
  }
  return { base, top: top.map((d) => slab(d, 0.1, 0.05).translate(0, 0, 0.16)) };
}
