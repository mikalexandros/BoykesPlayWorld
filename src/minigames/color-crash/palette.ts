import { Path, Shape } from 'three';

/** De vijf tegelkleuren uit de kleurset van het eiland: verschillend van helderheid, en elk met een eigen teken. `mark` is de kleur van dat teken. */
export const TINTS = [
  { name: 'Rood', hex: '#e65545', mark: '#ffffff' },
  { name: 'Blauw', hex: '#2a87d3', mark: '#ffffff' },
  { name: 'Zand', hex: '#e6c88f', mark: '#7c5a2c' },
  { name: 'Groen', hex: '#3f8a50', mark: '#ffffff' },
  { name: 'Wit', hex: '#ffffff', mark: '#24334c' },
] as const;

const polygon = (points: [number, number][]) => { const s = new Shape(); points.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };
const star = Array.from({ length: 10 }, (_, i): [number, number] => { const r = i % 2 ? 0.46 : 1, a = i / 10 * Math.PI * 2; return [Math.sin(a) * r, Math.cos(a) * r - 0.04]; });
const ring = () => { const s = new Shape(); s.absarc(0, 0, 0.92, 0, Math.PI * 2); const p = new Path(); p.absarc(0, 0, 0.46, 0, Math.PI * 2, true); s.holes.push(p); return s; };
/** Tekens van -1 tot 1: ring, driehoek, ster, ruit, plus. */
export const marks = () => [ring(), polygon([[0, 0.92], [1, -0.78], [-1, -0.78]]), polygon(star), polygon([[0, 1.02], [0.8, 0], [0, -1.02], [-0.8, 0]]), polygon([[-0.32, 0.9], [0.32, 0.9], [0.32, 0.32], [0.9, 0.32], [0.9, -0.32], [0.32, -0.32], [0.32, -0.9], [-0.32, -0.9], [-0.32, -0.32], [-0.9, -0.32], [-0.9, 0.32], [-0.32, 0.32]])];
/** Dezelfde tekens als SVG, in een vak van -1.1 tot 1.1. */
export const MARK_SVG = [
  '<circle r=".69" fill="none" stroke="currentColor" stroke-width=".46"/>', '<path d="M0-.92 1 .78H-1Z" fill="currentColor"/>',
  `<path d="M${star.map(([x, y]) => `${x.toFixed(2)} ${(-y).toFixed(2)}`).join('L')}Z" fill="currentColor"/>`, '<path d="M0-1.02.8 0 0 1.02-.8 0Z" fill="currentColor"/>', '<path d="M-.32-.9H.32V-.32H.9V.32H.32V.9H-.32V.32H-.9V-.32H-.32Z" fill="currentColor"/>',
];
