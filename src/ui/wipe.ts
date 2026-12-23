import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { h, svg } from './dom';
import './wipe.css';

/** Overgangen, elk met een reden: `iris` = op één plek dicht en open, `golf` = de zee spoelt over, `blad` = junglebladeren, `stoom` = rook van de zeetrein. */
export type WipeKind = 'iris' | 'golf' | 'blad' | 'stoom';
export interface WipeOptions {
  /** Middelpunt van een iris op het scherm, van 0 tot 1. */
  x?: number; y?: number;
}

type Point = [x: number, y: number];
type Dot = [x: number, y: number, r: number];
/** Eén overgang op het scherm van nu: alle vormen worden op maat getekend, zodat ze op elk scherm scherp en in verhouding zijn. */
interface Stage { root: HTMLElement; w: number; h: number; /** Dikte van de inktlijn. */ line: number }
interface Kind {
  /** Kleur waarmee het scherm echt dicht is; vangt kiertjes en een gedraaide telefoon op. */
  tint: string;
  close(s: Stage, o: WipeOptions): Animation[];
  open(s: Stage, o: WipeOptions): Animation[];
}

const INK = '#1d2b53', WHITE = '#fff', YELLOW = '#ffc61a', AMBER = '#d99a00';
const TAU = Math.PI * 2;
const range = <T>(n: number, make: (i: number) => T) => Array.from({ length: n }, (_, i) => make(i));
/** Vast toeval: elke keer dezelfde, uitgezochte vormen. */
const chance = (i: number) => { const v = Math.sin(i * 127.1 + 311.7) * 43758.5453; return v - Math.floor(v); };
const play = (el: Element, frames: Keyframe[], duration: number, delay = 0, easing = 'linear') => el.animate(frames, { duration, delay, easing, fill: 'both' });
const circle = (x: number, y: number, r: number) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}"/>`;
const path = (p: Point[]) => 'M' + p.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L');
/** Vloeiende lijn door een handvol punten. */
const curve = (p: Point[], n = 12): Point[] => [p[0], ...p.slice(1).flatMap((c, i) => {
  const a = p[i - 1] ?? p[i], b = p[i], d = p[i + 2] ?? c;
  return range(n, (k): Point => { const t = (k + 1) / n, at = (j: 0 | 1) => b[j] + ((c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3) / 2; return [at(0), at(1)]; });
})];

/** Rondje dat dichttrekt, vlak voor het einde even aarzelt en dan dichtklapt. */
const iris: Kind = {
  tint: INK,
  close: ({ root, w, h: high }, { x = 0.5, y = 0.5 }) => {
    const { rings, far, size } = hole(root, w, high, x, y);
    const star = svg('-50 -50 100 100', 'ster', `<path d="M0 -46 C5 -12 12 -5 46 0 C12 5 5 12 0 46 C-5 12 -12 5 -46 0 C-12 -5 -5 -12 0 -46Z" fill="${YELLOW}"/><path d="M0 -20 C2.500 -5 5 -2.500 20 0 C5 2.500 2.500 5 0 20 C-2.500 5 -5 2.500 -20 0 C-5 -2.500 -2.500 -5 0 -20Z" fill="${WHITE}"/>`);
    star.style.cssText = `left:${x * 100}%;top:${y * 100}%`;
    root.append(star);
    play(star, [{ transform: 'scale(0) rotate(-50deg)', easing: 'ease-out' }, { transform: 'scale(1) rotate(10deg)', offset: 0.45, easing: 'ease-in' }, { transform: 'scale(0) rotate(80deg)' }], 260, 425);
    return rings([[0, far, 1, 'cubic-bezier(.3,.1,.25,1)'], [0.56, size * 0.94, 1.1, 'ease-in-out'], [0.78, size * 1.12, 1.2, 'cubic-bezier(.7,0,.9,.6)'], [1, 0, 0, 'linear']], 445);
  },
  open: ({ root, w, h: high }, { x = 0.5, y = 0.5 }) => {
    root.replaceChildren();
    const { rings, far, size } = hole(root, w, high, x, y);
    return rings([[0, 0, 0, 'cubic-bezier(.2,.8,.3,1)'], [0.26, size * 1.1, 1.25, 'ease-in-out'], [0.42, size, 1.1, 'cubic-bezier(.6,.02,.75,.6)'], [1, far, 1, 'linear']], 470);
  },
};
/** Gat in een inktvlak met een witte en een gele rand. `rings` animeert: [moment, straal van het gat, dikte van de randen, verloop]. */
function hole(root: HTMLElement, w: number, high: number, x: number, y: number) {
  const u = Math.min(w, high) / 100, white = Math.max(7, u * 2.1), yellow = Math.max(14, u * 4.6), cx = x * w, cy = y * high;
  const far = Math.hypot(Math.max(x, 1 - x) * w, Math.max(y, 1 - y) * high) + 2, wide = far * 2;
  const bands: [color: string, inner: number, width: number, drop: number][] = [[INK, white, 0, 0], [AMBER, white, yellow, u * 1.1], [YELLOW, white - 1, yellow, 0], [WHITE, 0, white, 0]];
  const el = svg(`0 0 ${w} ${high}`, 'vol', bands.map(([c, , , drop]) => `<circle cx="${cx}" cy="${cy + drop}" r="${wide}" fill="none" stroke="${c}"/>`).join(''));
  root.append(el);
  const rings = (steps: [at: number, radius: number, thick: number, easing: string][], ms: number) => bands.map(([, inner, width], i) => play(el.children[i], steps.map(([offset, radius, k, easing]) => {
    const band = i ? width * k : wide;
    return { offset, easing, r: `${Math.max(0, radius + inner * k + band / 2 - (i ? 0 : 1)).toFixed(1)}px`, strokeWidth: `${band.toFixed(1)}px` };
  }), ms));
  return { rings, far, size: 12 * u };
}

/** Lijn op afstand van een andere lijn (buiten het water is plus); de afstand mag onderweg veranderen. */
const beside = (line: Point[], away: (t: number) => number): Point[] => line.map(([x, y], i) => {
  const [a, b] = line[Math.max(0, i - 1)], [c, d] = line[Math.min(line.length - 1, i + 1)], k = away(i / (line.length - 1)) / (Math.hypot(c - a, d - b) || 1);
  return [x + (d - b) * k, y - (c - a) * k];
});
/** Schuimkraag: grote en kleine bollen door elkaar langs een lijn; `size` hangt van de plek af. */
function foam(line: Point[], size: (t: number) => number, seed = 0) {
  const dots: Dot[] = []; let gap = 0, n = seed;
  for (let i = 1; i < line.length; i++) {
    const [x, y] = line[i], [a, b] = line[i - 1]; gap -= Math.hypot(x - a, y - b);
    if (gap > 0) continue;
    const r = size(i / line.length) * [1, 0.7, 0.88, 0.64, 0.78][n % 5] * (0.92 + 0.2 * chance(n)); dots.push([x, y, r]); gap = r * 0.98; n++;
  }
  return dots;
}
const blobs = (dots: Dot[], dy = 0) => dots.map(([x, y, r]) => circle(x, y + dy * r, r)).join('');

/** Drie golven na elkaar: licht, helder, diep. Ze rollen van links over het scherm en lopen er daarna onderuit weg. */
const SEA: [body: string, shade: string, light: string][] = [['#74d6fa', '#47b3e4', '#c2f1ff'], ['#38abf4', '#1c88d8', '#93dbff'], ['#1789e6', '#0f68c0', '#58baf8']];
const MIST = '#c3e9fd';
/** Omtrek van een omkrullende golf rond het hart van de krul: van hoog achterop, over de kam, de holte in en naar de voet. */
const CURL: Point[] = [[-2.7, -7], [-2.5, -4], [-2.05, -2.5], [-1.25, -1.86], [-0.2, -1.76], [0.75, -1.3], [1.3, -0.5], [1.34, 0.1], [1.1, 0.24], [0.9, -0.12], [0.55, -0.72], [-0.05, -0.98], [-0.68, -0.72], [-1, -0.05], [-0.86, 0.62], [-0.25, 1.12], [0.8, 1.42], [2, 1.6], [2.75, 1.95], [3, 2.7], [2.9, 5], [2.9, 9]];
/** Eén laag water: inktrand om water en schuim samen, dan het water, zijn tekening en het schuim. */
const water = ({ w, h: high, line }: Stage, shape: string, body: string, crest: Dot[], detail: string) => svg(`0 0 ${w} ${high}`, 'vol',
  `<g fill="${INK}" stroke="${INK}" stroke-width="${line * 2}" stroke-linejoin="round"><path d="${shape}"/>${blobs(crest)}</g><path d="${shape}" fill="${body}"/>${detail}<g fill="${MIST}">${blobs(crest, 0.3)}</g><g fill="${WHITE}">${blobs(crest)}</g>`);
/** Rustige streepjes op het water: dit is wat er te zien is zolang het scherm dicht is. */
const ticks = (w: number, high: number, dx = 0) => range(9, (k) => { const l = Math.min(w, high * 1.3) * (0.06 + 0.045 * chance(k)); return `<path d="M${(w * (0.03 + 0.92 * ((k * 0.382 + 0.1) % 1)) + dx).toFixed(1)} ${(high * (0.08 + k * 0.105)).toFixed(1)}q${l / 2} ${-l * 0.42} ${l} 0"/>`; }).join('');
const golf: Kind = {
  tint: SEA[2][0],
  close: (stage) => SEA.map(([body, shade, light], i) => {
    const { root, w, h: high } = stage, r = Math.min(w * 0.3, high * 0.29) * [0.84, 0.94, 1.08][i], cy = high * [0.6, 0.5, 0.42][i], n = 12;
    const at = ([x, y]: Point): Point => [x * r, cy + y * r], edge = curve(CURL.map(at), n), back = -w - r * 3;
    const inside = edge.slice(9.6 * n, 15.4 * n), flow = (from: number, to: number, away: number, slope = 0) => path(beside(edge.slice(from * n, to * n), (t) => -r * (away + slope * t)));
    const crest = [...foam(edge.slice(0, 7.6 * n), (t) => r * (0.09 + 0.2 * t), i), ...foam(edge.slice(7.1 * n, 8.4 * n), () => r * 0.24, i + 2), ...foam(edge.slice(16.4 * n, high > w ? 21 * n : 19.6 * n), () => r * 0.15, i)];
    const from = -3.3 * r, to = w + 2.8 * r, drops = [[1.66, 0.6, 0.12], [2.1, -0.02, 0.075]].map(([x, y, s]): Dot => [...at([x, y]), s * r]);
    const el = water(stage, `${path(edge)}L${back} ${high + r}L${back} ${-r * 7}Z`, body, [...crest, ...drops], `<path d="${path([...inside, ...beside(inside, (t) => -r * 0.36 * Math.sin(Math.PI * t) ** 0.8).reverse()])}Z" fill="${shade}"/>
      <g fill="none" stroke="${light}" stroke-width="${r * 0.08}" stroke-linecap="round" stroke-linejoin="round"><path d="${flow(10.4, 13.6, 0.52, 0.1)}"/><path d="${flow(11.6, 13.2, 0.82, 0.05)}"/><path d="${flow(14, 14.5, 0.62)}"/><path d="${flow(16.6, 18, 0.34)}"/>${i < 2 ? '' : ticks(w, high, -to)}</g>`);
    root.append(el);
    return play(el, [{ transform: `translate(${from}px, ${high * 0.12}px) rotate(-8deg)`, easing: 'cubic-bezier(.4,.3,.7,.75)' }, { transform: `translate(${from + (to - from) * 0.5}px, ${-high * 0.03}px) rotate(1deg)`, offset: 0.52, easing: 'cubic-bezier(.3,.25,.6,.7)' }, { transform: `translate(${to}px, 0) rotate(0deg)` }], 350, 45 * i);
  }),
  open: (stage) => {
    const { root, w, h: high } = stage, m = Math.min(w, high * 1.3); root.replaceChildren();
    return SEA.map(([body, , light], i) => {
      const r = m * 0.085, span = m * [0.7, 0.82, 0.95][i], n = Math.ceil(w / span) + 2;
      // De kammen hellen allemaal naar rechts, zoals de golf binnenkwam.
      const edge = curve(range(n * 3 + 1, (k): Point => [(k / 3 - 1) * span + span * ([0.1, 0.55, 0.3][i] + [0, 0.12, 0.04][k % 3]), -r * [0.4, 1.5, 2.2][k % 3] - r * 0.7]), 10);
      const el = water(stage, `${path(edge)}L${w + span * 2} ${high * 1.4}L${-span} ${high * 1.4}Z`, body, foam(edge, (t) => r * (0.5 + 0.38 * Math.max(0, Math.sin((t * n - 0.32) * TAU))), i),
        `<g fill="none" stroke="${light}" stroke-width="${r * 0.24}" stroke-linecap="round">${i < 2 ? `<path d="${path(beside(edge, () => -r * 1.5))}" stroke-dasharray="${span * 0.4} ${span * 0.62}"/>` : ticks(w, high)}</g>`);
      root.append(el);
      const side = w * 0.05 * (i % 2 ? 1 : -1), tip = i % 2 ? 1 : -1;
      return play(el, [{ transform: 'none', easing: 'cubic-bezier(.3,0,.7,.7)' }, { transform: `translate(${side}px, ${high + r * 5}px) rotate(${-tip * 2}deg)` }], 400, 45 * (2 - i));
    });
  },
};

/** Drie soorten blad van (0,0) naar (100,0): een gatenplant, een palmtak en een bananenblad. Per kant een vorm, plus de nerven. */
const MONSTERA: Point[] = [[0, 0], [-10, 9], [-9, 26], [8, 41], [33, 45], [58, 37], [80, 21], [94, 6], [100, 0]], BANANA: Point[] = [[0, 0], [7, 10], [24, 19], [48, 22], [73, 18], [91, 8], [100, 0]];
/** Bladrand met inkepingen die schuin naar de nerf lopen: [plek langs de rand, diepte]. */
function cut(rim: Point[], slits: [at: number, deep: number][], wide: number) {
  const line = curve(rim, 14), side: Point[] = [], ends = slits.map(([t]) => Math.round(t * line.length)); let from = 0;
  slits.forEach(([, deep], i) => {
    const k = ends[i], [x, y] = line[k], root = x - y * 0.55, end: Point = [root + (x - root) * (1 - deep), y * (1 - deep)];
    side.push(...line.slice(from, k - wide), [end[0] - 1, end[1] + 0.6], end, [end[0] + 1.4, end[1] + 0.4]); from = k + wide;
  });
  side.push(...line.slice(from));
  return { rim: line, side, veins: [0, ...ends].map((k, i) => { const [x, y] = line[Math.round((k + (ends[i] ?? line.length * 0.93)) / 2)]; return [[Math.max(4, x - y * 0.62), 0.5], [x - y * 0.16, y * 0.74]] as Point[]; }) };
}
const flip = (p: Point[], s: number): Point[] => p.map(([x, y]) => [x, y * s]);
/** Palmtak: losse slippen die naar de punt toe korter worden en naar voren vallen. */
const PALM = range(8, (i): Point[] => {
  const t = i / 7, x = 7 + 81 * t, a = (80 - 50 * t) * TAU / 360, len = 50 * Math.sin(Math.PI * (0.24 + 0.62 * t)) ** 0.8, c = Math.cos(a), d = Math.sin(a), fat = 5.6 * d;
  return curve([[-3, 0], [len * 0.3, -fat], [len * 0.72, -fat * 0.5], [len, fat * 0.8], [len * 0.62, fat], [len * 0.25, fat * 0.85], [-3, 0]], 6).map(([u, v]): Point => [x + u * c + v * d, u * d - v * c]);
});
/** `rim` is de hele omtrek: die ligt in inkt onder het blad, zodat de inkepingen dikke inktlijnen worden. */
const LEAVES = [cut(MONSTERA, [[0.36, 0.52], [0.5, 0.6], [0.63, 0.58], [0.76, 0.5]], 2), null, cut(BANANA, [[0.3, 0.42], [0.56, 0.55], [0.74, 0.4]], 1)].map((l) => {
  const half = (side: Point[] | undefined, s: number) => side ? `<path d="${path(flip(side, s))}Z"/>` : PALM.map((p) => `<path d="${path(flip(p, s))}Z"/>`).join('');
  return { rim: half(l?.rim, -1) + half(l?.rim, 1), up: half(l?.side, -1), down: half(l?.side, 1), veins: (l?.veins ?? []).map((v) => `<path d="${path(flip(v, -1))}"/><path d="${path(flip(v, 1))}"/>`).join('') };
});
const GREENS: [light: string, dark: string, rib: string][] = [['#38bd5c', '#26934a', '#a9eb78'], ['#1d9c6b', '#157552', '#77dfa0'], ['#7ad04a', '#54ab3b', '#e2f7a0'], ['#1aa79a', '#127c78', '#8ae9d2']];
const DEEP = '#0f5a48', MAGENTA = '#ff4f93';
const FLOWER = `<g stroke="${INK}" stroke-width="5" stroke-linejoin="round" fill="${MAGENTA}">${range(5, (i) => `<path transform="rotate(${i * 72 + 8})" d="M0 0C-12 -7 -29 -24 -21 -41C-15 -51 -5 -46 0 -43C5 -46 15 -51 21 -41C29 -24 12 -7 0 0Z"/>`).join('')}</g>
  <g fill="none" stroke="#c22a6c" stroke-width="4" stroke-linecap="round">${range(5, (i) => `<path transform="rotate(${i * 72 + 8})" d="M0 -12V-29"/>`).join('')}</g><circle r="11.500" fill="${YELLOW}" stroke="${INK}" stroke-width="4.500"/>`;
/** Bladeren zwaaien van alle kanten naar binnen als een sluiter, veren na en zwiepen weer weg. */
const blad: Kind = {
  tint: DEEP,
  close: ({ root, w, h: high, line }) => {
    const halves = [-1, 1].map((side) => {
      const x = (v: number) => ((side < 0 ? v : 1 - v) * w).toFixed(1), el = svg(`0 0 ${w} ${high}`, 'vol', `<path d="M${x(-0.5)} ${-high * 0.3}L${x(0.42)} ${-high * 0.3}Q${x(0.7)} ${high * 0.5} ${x(0.42)} ${high * 1.3}L${x(-0.5)} ${high * 1.3}Z" fill="${DEEP}" stroke="${INK}" stroke-width="${line * 2}"/>`);
      root.append(el);
      return play(el, [{ transform: `translateX(${side * 72}%)`, easing: 'cubic-bezier(.3,.2,.3,1)' }, { transform: `translateX(${-side * 3}%)`, offset: 0.82, easing: 'ease-in-out' }, { transform: 'none' }], 370, 50);
    });
    const count = 10, leaves = range(count, (i) => {
      // Om en om rond het scherm, zodat buren nooit na elkaar komen en elk blad over twee andere heen valt.
      const k = (i * 3) % count, a = (k / count) * TAU + 0.5, cos = Math.cos(a), sin = Math.sin(a), far = 1 / Math.max(Math.abs(cos) / w, Math.abs(sin) / high) / 2;
      const size = far * 1.12 + Math.min(w, high) * 0.16, turn = a * 360 / TAU + 180 + 15 + (chance(k + 3) - 0.5) * 16, out = size * 0.55;
      const el = leaf(LEAVES[[0, 1, 0, 2, 1][i % 5]], GREENS[[1, 3, 0, 2, 1, 0, 3, 2, 0, 2][i]], line * 100 / size, turn, 3.2);
      el.style.cssText = `left:${w / 2 + cos * far * 1.12}px;top:${high / 2 + sin * far * 1.12}px;width:${size}px;--turn:${turn}deg;--x:${cos * out}px;--y:${sin * out}px`; root.append(el);
      return play(el, [{ transform: 'translate(var(--x), var(--y)) rotate(calc(var(--turn) + 78deg)) scale(.8)', easing: 'cubic-bezier(.4,.3,.45,1)' }, { transform: 'translate(0, 0) rotate(calc(var(--turn) - 9deg)) scale(1.03)', offset: 0.76, easing: 'ease-in-out' }, { transform: 'translate(0, 0) rotate(var(--turn)) scale(1)' }], 335, i * 12);
    });
    const flower = svg('-55 -55 110 110', 'bloem', FLOWER); root.append(flower);
    return [...halves, ...leaves, play(flower, [{ transform: 'scale(0) rotate(-90deg)', easing: 'cubic-bezier(.3,.6,.4,1)' }, { transform: 'scale(1.16) rotate(12deg)', offset: 0.6, easing: 'ease-in-out' }, { transform: 'scale(1) rotate(0deg)' }], 165, 285)];
  },
  open: ({ root }) => [...root.children].map((el, i) => i < 2 ? play(el, [{ transform: 'none', easing: 'cubic-bezier(.4,.05,.7,.7)' }, { transform: `translateX(${i ? 80 : -80}%)` }], 330, 20)
    : el.matches('.bloem') ? play(el, [{ transform: 'scale(1) rotate(0deg)', easing: 'ease-out' }, { transform: 'scale(1.15) rotate(-12deg)', offset: 0.3, easing: 'ease-in' }, { transform: 'scale(0) rotate(140deg)' }], 160)
    : play(el, [{ transform: 'translate(0, 0) rotate(var(--turn)) scale(1)', easing: 'ease-out' }, { transform: 'translate(0, 0) rotate(calc(var(--turn) - 6deg)) scale(1.04)', offset: 0.12, easing: 'cubic-bezier(.4,.05,.8,.75)' }, { transform: 'translate(var(--x), var(--y)) rotate(calc(var(--turn) + 85deg)) scale(.8)' }], 360, ((i * 7) % 10) * 13)),
};
/** Blad met inktrand, een tint donkerder onder de nerf en een harde schaduw op wat eronder ligt. */
function leaf({ rim, up, down, veins }: typeof LEAVES[number], [light, dark, rib]: typeof GREENS[number], line: number, turn: number, shade: number) {
  const a = -turn * TAU / 360, dx = shade * (Math.cos(a) * 0.5 - Math.sin(a)), dy = shade * (Math.sin(a) * 0.5 + Math.cos(a)), stem = 'M-16 -1.700L94 -.5L94 .5L-16 1.700Z';
  return svg('0 -50 100 100', 'blad', `<g fill="#0b3d3f" fill-opacity=".38" stroke="none" transform="translate(${dx.toFixed(1)} ${dy.toFixed(1)})">${rim}</g><g fill="${INK}" stroke="${INK}" stroke-width="${line * 2}" stroke-linejoin="round"><path d="${stem}"/>${rim}</g>
    <g fill="${light}">${up}</g><g fill="${dark}">${down}</g><g fill="none" stroke="${rib}" stroke-width="1.300" stroke-linecap="round">${veins}</g><path d="${stem}" fill="${rib}" stroke="${rib}" stroke-width="1.200" stroke-linejoin="round"/>`);
}

/** De zeetrein komt langs: dikke stoomwolken bollen van linksonder over het scherm en waaien in plukjes uiteen. */
const stoom: Kind = {
  tint: '#f2faff',
  close: (stage) => steam(stage).flatMap(({ x, y, r, t, move }) => move([[x - r, y + r, 0, 'cubic-bezier(.25,.55,.35,1)', 0], [x, y, 1.14, 'ease-in-out', 0.64], [x, y, 1, 'linear', 1]], 185, t * 265)),
  open: (stage) => {
    stage.root.replaceChildren();
    const { w, h: high } = stage;
    return steam(stage).flatMap(({ x, y, r, px, py, move }) => move([[x, y, 1, 'cubic-bezier(.45,0,.7,.6)', 0], [x + (px - x) * 0.5 + r * 0.6, y + (py - y) * 0.5 - r * 0.5, 0.5, 'cubic-bezier(.4,.4,.9,.8)', 0.62], [px + r * 1.5, py - r * 1.2, 0, 'linear', 1]], 300, Math.min(1, Math.max(0, (px + (high - py) * 0.4) / (w + high * 0.4))) * 180));
  },
};
/** Veld van wolken, van ver naar dichtbij. Elke wolk is een inktrand, een blauwe schaduwbol en een witte bol die naar het licht verschoven ligt; `move` laat ze als één geheel groeien en krimpen: [x, y, maat, verloop, moment]. */
function steam({ root, w, h: high, line }: Stage) {
  const gap = Math.sqrt(w * high) * 0.225, low = gap * 0.86, cols = Math.ceil(w / gap) + 1, rows = Math.ceil(high / low) + 1;
  const puffs = range(cols * rows, (i) => {
    const row = Math.floor(i / cols), col = i % cols, odd = row % 2 ? 0.5 : 0, x = (col + odd + (chance(i) - 0.5) * 0.35) * gap - gap * 0.1, y = (row + (chance(i + 50) - 0.5) * 0.3) * low;
    // Buren horen per vier bij elkaar en krimpen naar hun gezamenlijke midden: zo blijven het wolkjes in plaats van ballen.
    return { x, y, r: gap * (0.72 + 0.2 * chance(i + 99)), t: Math.hypot(x, high - y) / Math.hypot(w, high), px: (Math.floor(col / 2) * 2 + 0.75) * gap, py: (Math.floor(row / 2) * 2 + 0.5) * low };
  }).sort((a, b) => b.t - a.t);
  const el = svg(`0 0 ${w} ${high}`, 'vol', `<g fill="${INK}">${puffs.map(() => '<circle/>').join('')}</g>${puffs.map(() => `<circle fill="${MIST}"/><circle fill="${WHITE}"/>`).join('')}`), dots = el.querySelectorAll('circle'), n = puffs.length;
  root.append(el);
  return puffs.map((p, i) => ({ ...p, move: (steps: [x: number, y: number, size: number, easing: string, offset: number][], ms: number, delay: number) => [[i, 1, 0, line], [n + 2 * i, 1, 0, 0], [n + 2 * i + 1, 0.86, -0.1, 0]].map(([dot, k, off, more]) => play(dots[dot], steps.map(([x, y, size, easing, offset]) => {
    const s = p.r * size; return { offset, easing, cx: `${(x + s * off).toFixed(1)}px`, cy: `${(y + s * off).toFixed(1)}px`, r: `${(s * k + (size ? more : 0)).toFixed(1)}px` };
  }), ms, delay)) }));
}

const KINDS: Record<WipeKind, Kind> = { iris, golf, blad, stoom };
/** Wie minder beweging wil, krijgt een korte overvloeiing. */
const calm: Kind = {
  tint: INK,
  close: ({ root }) => [play(root, [{ opacity: 0 }, { opacity: 1 }], 150)],
  open: ({ root }) => [play(root, [{ opacity: 1 }, { opacity: 0 }], 200)],
};
const after = (ms: number) => new Promise((r) => setTimeout(r, ms));
/** Klaar als alles is uitgespeeld; de klok is er voor een tabblad op de achtergrond, waar animaties stilstaan. */
const played = (acts: Animation[], ms: number) => Promise.race([Promise.all(acts.map((a) => a.finished.catch(() => {}))), after(ms)]);

/** Bedekt het scherm. Klaar zodra er niets meer te zien is; roep de teruggegeven functie aan om weer te openen (die is klaar als alles weg is). */
export async function wipe(kind: WipeKind = 'golf', o: WipeOptions = {}): Promise<(o?: WipeOptions) => Promise<void>> {
  const root = h('div', { class: 'wipe', 'aria-hidden': 'true' }), act = reducedMotion() ? calm : KINDS[kind];
  const stage = (): Stage => ({ root, w: innerWidth, h: innerHeight, line: Math.max(3, Math.min(innerWidth, innerHeight) * 0.008) });
  document.body.append(root);
  if (act === calm) root.style.background = act.tint;
  audio.play('wipe');
  await played(act.close(stage(), o), 700);
  root.style.background = act.tint;
  let opened: Promise<void> | undefined;
  return (to = {}) => opened ??= (async () => {
    // Eerst twee beelden wachten: de nieuwe plek tekent zijn eerste, trage beeld dan nog achter de dichte overgang.
    await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), after(120)]);
    root.classList.add('open'); if (act !== calm) root.style.background = '';
    audio.play('unwipe');
    await played(act.open(stage(), to), 750);
    root.remove();
  })();
}

/** Zwarte balken boven en onder voor een filmmoment: over de 3D-wereld, onder alle knoppen en kaarten. */
export function cinema(on: boolean) {
  let bars = document.querySelector<HTMLElement>('.cinema');
  if (!bars) { if (!on) return; bars = h('div', { class: 'cinema', 'aria-hidden': 'true' }, h('i'), h('i')); document.querySelector('#ui')!.before(bars); }
  void bars.offsetWidth;
  bars.classList.toggle('aan', on);
}
