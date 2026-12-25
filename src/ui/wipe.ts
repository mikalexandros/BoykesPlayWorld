import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { h, svg, wedge } from './dom';
import './wipe.css';

/** Overgangen, elk met een reden: `golf` = de zee spoelt over, `rad` = de race begint, dus het rad draait voorbij. */
export type WipeKind = 'golf' | 'rad';

type Point = [x: number, y: number];
type Dot = [x: number, y: number, r: number];
/** Eén overgang op het scherm van nu: alle vormen worden op maat getekend, zodat ze op elk scherm scherp en in verhouding zijn. */
interface Stage { root: HTMLElement; w: number; h: number; /** Dikte van de inktlijn. */ line: number }
interface Kind {
  /** Kleur waarmee het scherm echt dicht is; vangt kiertjes en een gedraaide telefoon op. */
  tint: string;
  close(s: Stage): Animation[];
  open(s: Stage): Animation[];
}

const INK = 'var(--inkt)', WHITE = 'var(--wit)';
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
const SEA: [body: string, shade: string, light: string][] = [['#a9d2f0', '#7dbbe6', '#e6f1f9'], ['#4a9ee2', '#2d82c7', '#b9dcf4'], ['var(--blauw)', '#1f6fb0', '#69aee7']];
const MIST = 'var(--sea-pale)';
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

/** Alsof je het rad van dichtbij ziet: het rolt groot over het scherm, en daarna vliegen de vakken als een iris uit elkaar. */
const NUMBERS = [10, 3, 7, 4, 8, 5, 9, 6], SLICE = TAU / NUMBERS.length;
/** Vlak en cijfer per vak, zoals op het echte rad: het hoogste getal rood, daarna blauw en wit om en om. */
const FIELD = (i: number) => (!i ? ['var(--rood)', WHITE] : i % 2 ? ['var(--blauw)', WHITE] : [WHITE, 'var(--blauw-d)']);
/** Eén vak met inktrand, witte naad en cijfer. De naad is hetzelfde vak, een stukje naar buiten geschoven. */
function slice(i: number, { w, h: high, line }: Stage, far: number) {
  const m = Math.min(w, high), [face, digit] = FIELD(i), shape = wedge(0, NUMBERS.length, 0, far, 0, 0);
  return `<g transform="rotate(${i * 360 / NUMBERS.length})"><g><path d="${shape}" fill="${WHITE}" stroke="${INK}" stroke-width="${line * 2}" stroke-linejoin="round"/><path d="${shape}" fill="${face}" transform="translate(0 ${-line * 2.4 / Math.sin(SLICE / 2)})"/>
    <text y="${-m * 0.29}" text-anchor="middle" font-family="var(--display)" font-size="${m * 0.19}" fill="${digit}">${NUMBERS[i]}</text></g></g>`;
}
const wheel = (stage: Stage, far: number, rim: string) => {
  const { w, h: high, line } = stage, hub = Math.min(w, high) * 0.1;
  const el = svg(`${-w / 2} ${-high / 2} ${w} ${high}`, 'vol', `<g>${range(NUMBERS.length, (i) => slice(i, stage, far)).join('')}</g>${rim}<g class="naaf"><circle r="${hub + line}" fill="${INK}"/><circle r="${hub}" fill="var(--goud)"/><circle r="${hub * 0.68}" fill="var(--hout)"/><circle r="${hub * 0.3}" fill="${INK}"/></g>`);
  stage.root.append(el); return el;
};
const TURN = -200;
const rad: Kind = {
  tint: 'var(--blauw)',
  close: (stage) => {
    const { w, h: high, line } = stage, far = Math.hypot(w, high) / 2 * 1.04, wide = far * 0.16, ring = (r: number, width: number, color: string) => `<circle r="${r}" fill="none" stroke="${color}" stroke-width="${width}"/>`;
    // De hoepel met lampjes valt aan het eind net buiten beeld
    const lamps = range(18, (i) => circle(Math.sin((i + 0.5) * TAU / 18) * (far + wide / 2), Math.cos((i + 0.5) * TAU / 18) * (far + wide / 2), wide * 0.17)).join('');
    const el = wheel(stage, far + wide / 2, ring(far + wide / 2, wide + line * 6, INK) + ring(far + wide / 2, wide + line * 3, WHITE) + ring(far + wide / 2, wide, 'var(--rood)') + `<g fill="${WHITE}">${lamps}</g>`);
    return [play(el, [{ transform: `rotate(${TURN}deg) scale(0)` }, { transform: 'none' }], 430, 0, 'cubic-bezier(.45,.1,.35,1)')];
  },
  open: (stage) => {
    stage.root.replaceChildren();
    const far = Math.hypot(stage.w, stage.h) / 2 * 1.04, el = wheel(stage, far * 1.3, ''), [all, hub] = el.children;
    return [play(all, [{ transform: 'none' }, { transform: 'rotate(50deg)' }], 460, 0, 'cubic-bezier(.5,0,.7,.6)'), play(hub, [{ transform: 'none' }, { transform: 'scale(1.25)', offset: 0.3 }, { transform: 'scale(0)' }], 220, 0, 'ease-in'),
      ...[...all.children].map((g) => play(g.firstElementChild!, [{ transform: 'none' }, { transform: `translateY(${-far * 1.1}px)` }], 420, 40, 'cubic-bezier(.55,0,.75,.6)'))];
  },
};

const KINDS: Record<WipeKind, Kind> = { golf, rad };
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
export async function wipe(kind: WipeKind): Promise<() => Promise<void>> {
  const root = h('div', { class: 'wipe', 'aria-hidden': 'true' }), act = reducedMotion() ? calm : KINDS[kind];
  const stage = (): Stage => ({ root, w: innerWidth, h: innerHeight, line: Math.max(3, Math.min(innerWidth, innerHeight) * 0.008) });
  document.body.append(root);
  if (act === calm) root.style.background = act.tint;
  audio.play('wipe', kind === 'golf' ? 1 : 0);
  await played(act.close(stage()), 700);
  root.style.background = act.tint;
  let opened: Promise<void> | undefined;
  return () => opened ??= (async () => {
    // Eerst twee beelden wachten: de nieuwe plek tekent zijn eerste, trage beeld dan nog achter de dichte overgang.
    await Promise.race([new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))), after(120)]);
    root.classList.add('open'); if (act !== calm) root.style.background = '';
    audio.play('unwipe', kind === 'golf' ? 1 : 0);
    await played(act.open(stage()), 750);
    root.remove();
  })();
}
