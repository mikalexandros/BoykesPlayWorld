import { drawn } from '../kit';
import { ENAMEL } from './art';
import { drawGlyph, type Glyph } from './icons';
import { BETS, type Bet, type Kind } from './wheel';

/** Namen en kleuren van alles wat je kunt draaien, en de geschilderde naaf en naamplaat per speler. */
export const NAME: Record<Kind, string> = { coin: 'Munt', clover: 'Klaver', star: 'Ster', crown: 'Kroon', gem: 'Diamant', double: 'Dubbel', gift: 'Verrassing', blank: 'Leeg' };
export const TITLE = 'Limelight, serif', TEXT = 'Righteous, sans-serif';
const goldFill = (g: CanvasRenderingContext2D, y: number, h: number) => { const f = g.createLinearGradient(0, y, 0, y + h); f.addColorStop(0, '#fff6cf'); f.addColorStop(0.45, '#f6bd52'); f.addColorStop(0.55, '#c9822a'); f.addColorStop(1, '#ffdf8e'); return f; };

/** Wat er op de naaf staat. De naaf draait niet mee, dus dit is altijd leesbaar. */
export interface HubFace { glyph: Glyph | null; /** Kleur van het teken, als die afwijkt van het vak. */ tone?: string; big: string; small: string; /** Kleur van de rand: van de speler, of goud bij een treffer. */ ring: string; /** Pijltjes: hier kun je nog kiezen. */ arrows?: boolean; /** Volle achtergrond voor een treffer. */ glow?: string; pips?: number }

export function hubCanvas() {
  let face: HubFace = { glyph: null, big: '', small: '', ring: '#f2b44a' };
  const { map, redraw } = drawn(512, 512, (g, w) => {
    const c = w / 2, { glyph, big, small, ring, arrows, glow, pips } = face;
    const bg = g.createRadialGradient(c, c * 0.7, 20, c, c, c); bg.addColorStop(0, glow ?? '#1d3b32'); bg.addColorStop(1, glow ? '#1a0d02' : '#04100c');
    g.fillStyle = bg; g.beginPath(); g.arc(c, c, c - 2, 0, 7); g.fill();
    g.strokeStyle = '#f2b44a'; g.lineWidth = 2;
    for (let i = 0; i < 48; i++) { const a = i / 48 * 6.283, r = i % 2 ? 0.7 : 0.62; g.globalAlpha = 0.28; g.beginPath(); g.moveTo(c + Math.cos(a) * c * r, c + Math.sin(a) * c * r); g.lineTo(c + Math.cos(a) * c * 0.86, c + Math.sin(a) * c * 0.86); g.stroke(); }
    g.globalAlpha = 1; g.lineWidth = 16; g.strokeStyle = ring; g.beginPath(); g.arc(c, c, c - 18, 0, 7); g.stroke();
    g.lineWidth = 4; g.strokeStyle = '#ffe3a0'; g.beginPath(); g.arc(c, c, c - 34, 0, 7); g.stroke();
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    const write = (t: string, y: number, size: number, max: number) => { g.font = `400 ${size}px ${TEXT}`; g.lineWidth = size * 0.16; g.strokeStyle = '#020806'; g.strokeText(t, c, y, max); g.fillStyle = goldFill(g, y - size * 0.4, size * 0.8); g.fillText(t, c, y, max); };
    const tone = face.tone ?? (glyph && (BETS as readonly string[]).includes(glyph) ? ENAMEL[glyph as Bet][2] : '#ffd98a');
    if (glyph) { g.save(); g.shadowColor = tone; g.shadowBlur = 34; drawGlyph(g, glyph, c, big ? c - 78 : c - 26, big ? 176 : 250, tone, '#0a1512'); g.restore(); }
    if (big) write(big, glyph ? c + 72 : c - 6, glyph ? 132 : 170, 380);
    if (small) write(small, c + (glyph ? 158 : 112), 62, 280);
    if (pips) for (let i = 0; i < 5; i++) { g.fillStyle = i < pips ? tone : '#ffffff2a'; g.beginPath(); g.arc(c - 72 + i * 36, c + 156, 12, 0, 7); g.fill(); }
    if (arrows) for (const s of [-1, 1]) { g.fillStyle = '#fff6cf'; g.beginPath(); g.moveTo(c + s * 206, c - 70); g.lineTo(c + s * 150, c - 122); g.lineTo(c + s * 150, c - 18); g.fill(); }
  });
  let shown = '';
  return { map, set(next: HubFace) { const key = JSON.stringify(next); if (key === shown) return; shown = key; face = next; redraw(); }, refresh: () => redraw() };
}

/** Naamplaat op het voetstuk: zwarte lak met dubbele gouden bies en schuine hoeken. Mensen krijgen een volle kleur. */
export function plaqueCanvas(name: string, color: string, human: boolean) {
  let points = 0, badge = '';
  const { map, redraw } = drawn(640, 184, (g, w, h) => {
    const shape = (d: number, k: number) => { g.beginPath(); g.moveTo(d + k, d); g.lineTo(w - d - k, d); g.lineTo(w - d, d + k); g.lineTo(w - d, h - d - k); g.lineTo(w - d - k, h - d); g.lineTo(d + k, h - d); g.lineTo(d, h - d - k); g.lineTo(d, d + k); g.closePath(); };
    shape(4, 34); g.fillStyle = '#060d0b'; g.fill(); g.lineWidth = 8; g.strokeStyle = goldFill(g, 0, h); g.stroke();
    shape(20, 26); g.fillStyle = color; g.globalAlpha = human ? 1 : 0.42; g.fill(); g.globalAlpha = 1; g.lineWidth = 3; g.strokeStyle = '#ffe3a0'; g.stroke();
    g.textBaseline = 'middle'; g.lineJoin = 'round'; g.strokeStyle = 'rgb(0 0 0 / .75)'; g.lineWidth = 14;
    g.font = `400 74px ${TITLE}`; g.textAlign = 'left'; g.fillStyle = '#fff'; g.strokeText(name, 48, h / 2 + 4, 300); g.fillText(name, 48, h / 2 + 4, 300);
    g.font = `400 92px ${TEXT}`; g.textAlign = 'right'; const x = w - 46; g.strokeText(String(points), x, h / 2 + 5, 220); g.fillStyle = '#ffe9ac'; g.fillText(String(points), x, h / 2 + 5, 220);
    if (badge) { const m = x - g.measureText(String(points)).width - 86; g.fillStyle = goldFill(g, h / 2 - 34, 68); g.beginPath(); g.arc(m + 30, h / 2, 42, 0, 7); g.fill(); g.lineWidth = 5; g.stroke(); g.font = `400 48px ${TEXT}`; g.textAlign = 'center'; g.fillStyle = '#2a1604'; g.fillText(badge, m + 30, h / 2 + 3); }
  });
  return { map, set(p: number, b: string) { if (p === points && b === badge) return; points = p; badge = b; redraw(); }, refresh: () => redraw() };
}
