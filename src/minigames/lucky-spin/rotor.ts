import { BufferGeometry, CylinderGeometry, Float32BufferAttribute, SphereGeometry, type Texture } from 'three';
import { drawn } from '../kit';
import { ALWAYS, ENAMEL, GOLD, INK, LACQUER, SATIN, Solid, type Finish } from './art';
import { glyphRelief, type Glyph } from './icons';
import { middle, type Segment } from './wheel';

/** Straal van naaf, vakkenring en pennen. Het rad is ruim twee keer zo hoog als een personage. */
export const HUB = 1.1, RIM = 2.72, PEG = 2.8;
/** Hoek in het vlak van het rad voor een plek in omwentelingen, met de klok mee vanaf boven. */
export const spot = (turns: number) => Math.PI / 2 - turns * Math.PI * 2;

/** Alles wat aan het rad vastzit en meedraait. Wordt per indeling één keer gemaakt en door alle raderen gedeeld. */
export interface RotorModel { face: BufferGeometry; relief: BufferGeometry; map: Texture; segments: Segment[] }

const TONE: Record<Glyph, [number, Finish]> = {
  coin: [INK.gold, GOLD], clover: [INK.gold, GOLD], star: [INK.gold, GOLD], crown: [INK.gold, GOLD], gem: [0xf4fdff, [0.15, 0.06, 0.35]],
  double: [0x1a0f06, LACQUER], gift: [0x1a0f06, LACQUER], rain: [INK.gold, GOLD], joker: [INK.gold, GOLD], thief: [INK.gold, GOLD], magnet: [INK.gold, GOLD],
};

/** Vlak van elk vak, met uv over de tekening en het vaknummer voor de lichtsterkte. */
function faceGeometry(segments: Segment[]) {
  const pos: number[] = [], uv: number[] = [], seg: number[] = [], idx: number[] = [];
  segments.forEach((s, k) => {
    const steps = Math.max(3, Math.ceil(s.size * 120)), first = pos.length / 3;
    for (let i = 0; i <= steps; i++) for (const r of [HUB * 0.9, RIM]) {
      const a = spot(s.at + s.size * i / steps), x = Math.cos(a) * r, y = Math.sin(a) * r;
      pos.push(x, y, 0); uv.push(x / RIM / 2 + 0.5, y / RIM / 2 + 0.5); seg.push(k);
      if (i && r === RIM) { const p = first + i * 2; idx.push(p - 2, p, p - 1, p - 1, p, p + 1); }
    }
  });
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('seg', new Float32BufferAttribute(seg, 1));
  g.setAttribute('normal', new Float32BufferAttribute(pos.map((_, i) => (i % 3 === 2 ? 1 : 0)), 3)); g.setIndex(idx);
  return g;
}

/** Geëmailleerde vakken met gegraveerde zonnestralen, geschulpte bogen en een donkere rand langs het goud. */
function paintFace(g: CanvasRenderingContext2D, w: number, segments: Segment[]) {
  const c = w / 2, R = c, deg = (t: number) => t * Math.PI * 2 - Math.PI / 2;
  g.fillStyle = '#000'; g.fillRect(0, 0, w, w);
  for (const s of segments) {
    const [inner, full, bright] = ENAMEL[s.kind], a0 = deg(s.at), a1 = deg(s.at + s.size), mid = (a0 + a1) / 2, empty = s.kind === 'blank';
    g.save(); g.beginPath(); g.moveTo(c, c); g.arc(c, c, R, a0, a1); g.closePath(); g.clip();
    const fill = g.createRadialGradient(c, c, R * 0.34, c, c, R); fill.addColorStop(0, inner); fill.addColorStop(0.62, full); fill.addColorStop(0.9, full); fill.addColorStop(1, inner);
    g.fillStyle = fill; g.fillRect(0, 0, w, w);
    // Stralen vanuit de naaf
    g.strokeStyle = bright; g.lineWidth = w / 700;
    const rays = Math.max(3, Math.round(s.size * 110));
    for (let i = 0; i <= rays; i++) { const a = a0 + (a1 - a0) * i / rays; g.globalAlpha = 0.2 + 0.12 * (i % 2); g.beginPath(); g.moveTo(c + Math.cos(a) * R * 0.38, c + Math.sin(a) * R * 0.38); g.lineTo(c + Math.cos(a) * R * (i % 2 ? 0.55 : 0.92), c + Math.sin(a) * R * (i % 2 ? 0.55 : 0.92)); g.stroke(); }
    // Waaier van bogen aan de binnenkant en een dubbele bies aan de rand
    g.globalAlpha = empty ? 0.35 : 0.5; g.lineWidth = w / 420;
    for (const r of [0.12, 0.17]) { g.beginPath(); g.arc(c + Math.cos(mid) * R * 0.43, c + Math.sin(mid) * R * 0.43, R * r * Math.min(1, s.size * 18), 0, 7); g.stroke(); }
    g.globalAlpha = 0.75; g.beginPath(); g.arc(c, c, R * 0.945, a0, a1); g.stroke(); g.globalAlpha = 0.4; g.beginPath(); g.arc(c, c, R * 0.915, a0, a1); g.stroke();
    // Zacht licht in het midden, donker langs de scheidingen
    g.globalAlpha = empty ? 0.12 : 0.3; const x = c + Math.cos(mid) * R * 0.72, y = c + Math.sin(mid) * R * 0.72, halo = g.createRadialGradient(x, y, 0, x, y, R * 0.24); halo.addColorStop(0, bright); halo.addColorStop(1, 'rgb(0 0 0 / 0)'); g.fillStyle = halo; g.fillRect(0, 0, w, w);
    g.globalAlpha = 0.5; g.strokeStyle = '#000'; g.lineWidth = w / 60; for (const a of [a0, a1]) { g.beginPath(); g.moveTo(c, c); g.lineTo(c + Math.cos(a) * R, c + Math.sin(a) * R); g.stroke(); }
    g.restore();
  }
}

/** Scheidingen, pennen, randen en de reliëftekens. */
function reliefGeometry(segments: Segment[]) {
  const s = new Solid(ALWAYS);
  s.ring([[HUB + 0.1, 0], [HUB + 0.1, 0.12], [HUB, 0.17], [HUB - 0.1, 0.12]], INK.gold, GOLD);
  s.ring([[RIM + 0.17, -0.12], [RIM + 0.17, 0.06], [RIM + 0.1, 0.12], [RIM + 0.02, 0.13], [RIM - 0.05, 0.04]], INK.gold, GOLD);
  segments.forEach((q, i) => {
    const a = spot(q.at), c = Math.cos(a), n = Math.sin(a), mid = (HUB + RIM) / 2;
    s.at(ALWAYS).box(RIM - HUB, 0.05, 0.12, c * mid, n * mid - 0.025, 0.04, INK.gold, GOLD, a);
    s.add(new CylinderGeometry(0.055, 0.07, 0.26, 7, 1, true), INK.pale, GOLD, [c * PEG, n * PEG, 0.2], [Math.PI / 2, 0, 0]).add(new SphereGeometry(0.075, 8, 5), INK.pale, GOLD, [c * PEG, n * PEG, 0.33]);
    if (q.kind === 'blank') return;
    // Zo groot als het vak toelaat; op smalle vakken langgerekt naar buiten.
    const m = middle(q), t = spot(m), narrow = q.kind === 'gem', r = narrow ? 2.18 : q.size > 0.05 ? 2.05 : 2.2, half = Math.min(0.4, q.size * Math.PI * r * 0.68), [color, fin] = TONE[q.kind];
    const size: [number, number, number] = [half, half * (narrow ? 1.7 : 1), narrow ? 0.4 : 0.42], turn = t - Math.PI / 2, { base, top } = glyphRelief(q.kind);
    s.at(i);
    for (const g of base) s.add(g, color, fin, [Math.cos(t) * r, Math.sin(t) * r, 0.03], [0, 0, turn], size);
    for (const g of top) s.add(g, INK.pale, SATIN, [Math.cos(t) * r, Math.sin(t) * r, 0.03], [0, 0, turn], size);
    // Klein goudpareltje aan de binnenkant van elk prijsvak
    s.add(new SphereGeometry(0.05, 7, 4), INK.pale, GOLD, [Math.cos(t) * 1.42, Math.sin(t) * 1.42, 0.02]);
  });
  return s.build();
}

export function makeRotor(segments: Segment[], pixels: number): RotorModel {
  return { face: faceGeometry(segments), relief: reliefGeometry(segments), map: drawn(pixels, pixels, (g, w) => paintFace(g, w, segments)).map, segments };
}
