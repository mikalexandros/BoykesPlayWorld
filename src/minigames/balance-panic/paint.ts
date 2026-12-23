import { drawn } from '../kit';
import { makeRandom } from '../../core/rng';

/** Alles wat met de kwast gemaakt is: de plaat, de ballen, het zaagsel en de borden. Kleuren van een oud circusaffiche. */
export const INK = { wine: '#2a0a12', red: '#c4202b', deep: '#8c1320', cream: '#f6e4bc', paper: '#efd6a0', gold: '#d9982c', shine: '#ffd675', teal: '#17505c', night: '#0f3440', blue: '#1f5fa8' } as const;
export const FONT = '"Rye", serif';
const TAU = Math.PI * 2;
type G = CanvasRenderingContext2D;

function star(g: G, x: number, y: number, r: number) {
  g.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, d = i % 2 ? r * 0.42 : r; g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); }
  g.closePath();
}
/** Ster met een lichte en een donkere helft per punt, zoals gesneden houtwerk. */
function carved(g: G, x: number, y: number, r: number, turn: number, light: string, dark: string) {
  for (let i = 0; i < 10; i++) {
    const a = turn - Math.PI / 2 + i * Math.PI / 5, b = a + Math.PI / 5, d = i % 2 ? r * 0.42 : r, e = i % 2 ? r : r * 0.42;
    g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); g.lineTo(x + Math.cos(b) * e, y + Math.sin(b) * e); g.closePath(); g.fillStyle = i % 2 ? dark : light; g.fill();
  }
}
function grain(g: G, w: number, h: number, random: () => number, strength: number) {
  const rows = 15, bh = h / rows;
  for (let i = 0; i < rows; i++) {
    g.fillStyle = `rgb(${random() < 0.5 ? '70 30 10' : '255 236 190'} / ${random() * 0.13 * strength})`; g.fillRect(0, i * bh, w, bh);
    for (let k = 0; k < 9; k++) {
      const y = i * bh + random() * bh; g.strokeStyle = `rgb(80 36 14 / ${(0.05 + random() * 0.12) * strength})`; g.lineWidth = 1 + random() * 3;
      g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(w * 0.3, y + (random() - 0.5) * 34, w * 0.6, y + (random() - 0.5) * 34, w, y + (random() - 0.5) * 20); g.stroke();
    }
    g.fillStyle = `rgb(40 14 6 / ${0.34 * strength})`; g.fillRect(0, i * bh - 1.5, w, 3); g.fillStyle = `rgb(255 240 200 / ${0.2 * strength})`; g.fillRect(0, i * bh + 1.5, w, 2);
  }
}
/** Letters langs een cirkel. `under` = leesbaar aan de onderkant. */
function arc(g: G, text: string, cx: number, r: number, mid: number, size: number, under: boolean, space: number) {
  g.font = `400 ${size}px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle';
  const widths = [...text].map((c) => g.measureText(c).width + space), total = widths.reduce((a, b) => a + b, 0), dir = under ? -1 : 1; let a = mid - dir * total / 2 / r;
  [...text].forEach((c, i) => {
    a += dir * widths[i] / 2 / r;
    g.save(); g.translate(cx + Math.cos(a) * r, cx + Math.sin(a) * r); g.rotate(a + (under ? -1 : 1) * Math.PI / 2);
    g.lineJoin = 'round'; g.lineWidth = size * 0.2; g.strokeStyle = INK.wine; g.strokeText(c, 0, size * 0.05); g.fillStyle = INK.shine; g.fillText(c, 0, 0); g.restore();
    a += dir * widths[i] / 2 / r;
  });
}

/** De beschilderde plaat van bovenaf. Het midden blijft licht, zodat de personages er goed op afsteken; de rand is donker en leest als gevaar. */
export function plateArt(px: number) {
  return drawn(px, px, (g, S) => {
    const c = S / 2, random = makeRandom(11), ring = (r: number, w: number, color: string) => { g.strokeStyle = color; g.lineWidth = w * c; g.beginPath(); g.arc(c, c, r * c, 0, TAU); g.stroke(); };
    const disc = (r: number, color: string) => { g.fillStyle = color; g.beginPath(); g.arc(c, c, r * c, 0, TAU); g.fill(); }, on = (a: number, r: number): [number, number] => [c + Math.cos(a) * r * c, c + Math.sin(a) * r * c];
    disc(1, INK.deep);
    // Buitenband: rood met roomwitte ruiten.
    for (let i = 0; i < 48; i++) { const a = i / 48 * TAU, [x, y] = on(a, 0.955); g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = i % 2 ? INK.cream : INK.gold; g.beginPath(); g.moveTo(-0.022 * c, 0); g.lineTo(0, -0.04 * c); g.lineTo(0.022 * c, 0); g.lineTo(0, 0.04 * c); g.fill(); g.restore(); }
    disc(0.915, INK.gold); disc(0.903, INK.night); disc(0.895, INK.teal); disc(0.705, INK.night); disc(0.697, INK.gold); disc(0.683, INK.cream);
    // Zonnestralen vanuit het midden.
    for (let i = 0; i < 24; i++) {
      const a = i / 24 * TAU, half = TAU / 96; g.beginPath(); g.moveTo(...on(a - half, 0.2)); g.lineTo(...on(a - half, 0.683)); g.arc(c, c, 0.683 * c, a - half, a + half); g.lineTo(...on(a + half, 0.2)); g.closePath();
      const f = g.createRadialGradient(c, c, 0.2 * c, c, c, 0.68 * c); f.addColorStop(0, '#f0c878'); f.addColorStop(1, '#dd9440'); g.fillStyle = f; g.fill(); g.strokeStyle = 'rgb(150 50 24 / .55)'; g.lineWidth = 0.004 * c; g.stroke();
    }
    ring(0.655, 0.01, INK.red);
    for (let i = 0; i < 48; i++) { const [x, y] = on((i + 0.5) / 48 * TAU, 0.625); g.fillStyle = INK.red; g.beginPath(); g.arc(x, y, 0.009 * c, 0, TAU); g.fill(); }
    // Middenring met sterren tussen de stralen.
    for (let i = 0; i < 12; i++) { const a = (i + 0.5) / 12 * TAU, [x, y] = on(a, 0.47); g.save(); g.translate(x, y); g.rotate(a + Math.PI / 2); star(g, 0, 0, 0.038 * c); g.fillStyle = INK.red; g.fill(); g.restore(); }
    // Medaillon.
    disc(0.285, INK.gold); disc(0.27, INK.deep); disc(0.262, INK.red); disc(0.212, INK.gold); disc(0.202, INK.teal);
    for (let i = 0; i < 20; i++) { const [x, y] = on(i / 20 * TAU, 0.237); g.fillStyle = INK.cream; g.beginPath(); g.arc(x, y, 0.0105 * c, 0, TAU); g.fill(); }
    for (let i = 0; i < 20; i++) { const a = i / 20 * TAU; g.fillStyle = i % 2 ? '#1f6472' : INK.night; g.beginPath(); g.moveTo(c, c); g.arc(c, c, 0.196 * c, a, a + TAU / 20); g.fill(); }
    star(g, c, c, 0.198 * c); g.fillStyle = INK.night; g.fill(); carved(g, c, c, 0.18 * c, 0, INK.shine, INK.gold);
    // Sierrand met naam, krullen en sterren.
    arc(g, 'BALANCE', c, 0.798 * c, -Math.PI / 2, 0.135 * c, false, 0.05 * c); arc(g, 'PANIC', c, 0.798 * c, Math.PI / 2, 0.135 * c, true, 0.06 * c);
    for (const m of [0, Math.PI]) for (let k = -2; k <= 2; k++) { const a = m + k * 0.2, [x, y] = on(a, 0.8); carved(g, x, y, (k ? k % 2 ? 0.036 : 0.05 : 0.075) * c, a + Math.PI / 2, INK.shine, INK.gold); }
    ring(0.878, 0.006, INK.gold); ring(0.722, 0.006, INK.gold);
    g.save(); g.beginPath(); g.arc(c, c, c, 0, TAU); g.clip(); g.globalCompositeOperation = 'multiply'; grain(g, S, S, random, 1); g.globalCompositeOperation = 'source-over';
    // Slijtage door jaren van schoenen, en een donkere rand voor diepte.
    for (let i = 0; i < 260; i++) { const a = random() * TAU, d = Math.sqrt(random()), l = 6 + random() * 40, [x, y] = on(a, d); g.strokeStyle = `rgb(${random() < 0.6 ? '255 240 205' : '60 24 10'} / ${0.05 + random() * 0.14})`; g.lineWidth = 1 + random() * 2.5; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (random() - 0.5) * l, y + (random() - 0.5) * l); g.stroke(); }
    const v = g.createRadialGradient(c, c, 0.5 * c, c, c, c); v.addColorStop(0, 'rgb(60 10 10 / 0)'); v.addColorStop(1, 'rgb(40 6 12 / .34)'); g.fillStyle = v; g.fillRect(0, 0, S, S); g.restore();
  });
}

/** Banen, een sterrenband en doppen; de kaart past om een bol. */
const BALLS = [[INK.red, INK.cream, INK.blue], ['#1f6fb8', '#ffe9b0', INK.red], ['#e2961f', '#7d1220', INK.night], ['#1c7a66', '#ffeec2', INK.red]] as const;
export const ballArt = (look: number) => drawn(1024, 512, (g, w, h) => {
  const [a, b, band] = BALLS[look % BALLS.length], n = 10;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? a : b; g.fillRect(i * w / n, 0, w / n + 1, h); }
  g.fillStyle = INK.gold; g.fillRect(0, h * 0.36, w, h * 0.28); g.fillStyle = band; g.fillRect(0, h * 0.385, w, h * 0.23);
  for (let i = 0; i < n; i++) carved(g, (i + 0.5) * w / n, h * 0.503, h * 0.092, 0, '#fff3cf', INK.shine);
  for (const y of [0, h * 0.9]) { g.fillStyle = INK.gold; g.fillRect(0, y, w, h * 0.1); g.fillStyle = band; g.fillRect(0, y ? h * 0.925 : 0, w, h * 0.075); }
}).map;

/** De reuzenbal waar de plaat op balanceert. */
export const giantArt = () => drawn(2048, 1024, (g, w, h) => {
  const n = 20;
  for (let i = 0; i < n; i++) { g.fillStyle = i % 2 ? INK.red : INK.cream; g.fillRect(i * w / n, 0, w / n + 1, h); const f = g.createLinearGradient(i * w / n, 0, (i + 1) * w / n, 0); f.addColorStop(0, 'rgb(60 10 10 / .38)'); f.addColorStop(0.16, 'rgb(60 10 10 / 0)'); f.addColorStop(0.84, 'rgb(60 10 10 / 0)'); f.addColorStop(1, 'rgb(60 10 10 / .38)'); g.fillStyle = f; g.fillRect(i * w / n, 0, w / n, h); }
  g.fillStyle = INK.gold; g.fillRect(0, h * 0.405, w, h * 0.19); g.fillStyle = INK.night; g.fillRect(0, h * 0.415, w, h * 0.17); g.fillStyle = INK.teal; g.fillRect(0, h * 0.423, w, h * 0.154);
  for (let i = 0; i < n; i++) carved(g, (i + 0.5) * w / n, h * 0.503, h * 0.06, 0, INK.shine, INK.gold);
}).map;

/** Zaagsel met sporen van hoefjes en wielen, in rondjes. */
export const sawdustArt = () => drawn(1024, 1024, (g, S) => {
  const random = makeRandom(5), c = S / 2; g.fillStyle = '#c98a48'; g.fillRect(0, 0, S, S);
  for (let i = 0; i < 90; i++) { const r = c * (0.35 + random() * 0.65), a = random() * TAU; g.strokeStyle = `rgb(${random() < 0.5 ? '255 214 140' : '96 44 16'} / ${0.06 + random() * 0.12})`; g.lineWidth = 3 + random() * 12; g.beginPath(); g.arc(c, c, r, a, a + 0.5 + random() * 2); g.stroke(); }
  for (let i = 0; i < 5200; i++) { g.fillStyle = random() < 0.55 ? 'rgb(255 222 160 / .4)' : 'rgb(90 40 14 / .3)'; g.fillRect(random() * S, random() * S, 2 + random() * 3, 1 + random() * 2); }
}).map;

/** Rode panelen met gouden lijst en ster; herhaalt rond de piste, het voetstuk en het podium. */
export const panelArt = () => drawn(512, 256, (g, w, h) => {
  g.fillStyle = INK.gold; g.fillRect(0, 0, w, h);
  for (const [x, a, b] of [[0, INK.deep, INK.red], [w / 2, INK.paper, INK.cream]] as const) {
    g.fillStyle = a; g.fillRect(x + 8, 12, w / 2 - 16, h - 24); g.fillStyle = b; g.beginPath(); g.roundRect(x + 24, 28, w / 2 - 48, h - 56, 26); g.fill();
    g.strokeStyle = INK.gold; g.lineWidth = 6; g.beginPath(); g.roundRect(x + 24, 28, w / 2 - 48, h - 56, 26); g.stroke();
    carved(g, x + w / 4, h * 0.52, h * 0.26, 0, x ? '#e2463f' : INK.shine, x ? INK.deep : INK.gold);
  }
}).map;
