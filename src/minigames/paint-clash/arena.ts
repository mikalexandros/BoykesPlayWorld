/** De arena: muren, blokken, een verhoging met twee hellingen, en de looppunten voor bots. Puur rekenwerk, zonder 3D. Eenheden zijn meters, `h` is de hoogte. */

/** Halve breedte van het speelveld, en de hoogte van de buitenmuur. */
export const HALF = 12, WALL = 2.9;
/** Personage: straal en hoogte van het lijf, ooghoogte, en hoe hoog hij vanzelf opstapt. */
export const BODY = 0.45, TALL = 2.05, EYE = 1.52, STEP_UP = 0.35;

export interface Box { x0: number; x1: number; y0: number; y1: number; top: number; kind: 'laag' | 'hoog' | 'rand' | 'podium' }
/** Helling langs x: `low` is de voet, `high` de bovenkant. */
export interface Ramp { low: number; high: number; y0: number; y1: number; top: number }
export interface Spawn { x: number; y: number; yaw: number }

const box = (x0: number, x1: number, y0: number, y1: number, top: number, kind: Box['kind']): Box => ({ x0, x1, y0, y1, top, kind });
/** Alles is gespiegeld in beide richtingen, dus elke hoek is even goed. */
const both = <T>(v: number, fn: (v: number) => T): T[] => (v ? [fn(v), fn(-v)] : [fn(v)]);
const mirror = (x: number, y: number, w: number, d: number, top: number, kind: Box['kind']) => both(x, (cx) => both(y, (cy) => box(cx - w / 2, cx + w / 2, cy - d / 2, cy + d / 2, top, kind))).flat();

const DECK = 1;
export const RAMPS: readonly Ramp[] = [{ low: 5.6, high: 2.4, y0: -1.4, y1: 1.4, top: DECK }, { low: -5.6, high: -2.4, y0: -1.4, y1: 1.4, top: DECK }];
export const BOXES: readonly Box[] = [
  ...mirror(0, HALF + 0.3, HALF * 2 + 1.2, 0.6, WALL, 'rand'), ...mirror(HALF + 0.3, 0, 0.6, HALF * 2, WALL, 'rand'),
  box(-2.4, 2.4, -1.9, 1.9, DECK, 'podium'), ...mirror(4, 1.55, 3.2, 0.3, 1.25, 'laag'),
  // Kist midden op de verhoging.
  box(-0.6, 0.6, -0.6, 0.6, 2.15, 'hoog'),
  ...mirror(7.1, 7.1, 2, 2, 2.6, 'hoog'), ...mirror(3.6, 5.5, 3, 0.5, 1.15, 'laag'), ...mirror(7.9, 3.2, 0.5, 2.4, 1.15, 'laag'),
  ...mirror(0, 10.3, 1.2, 3.4, 2.6, 'hoog'), ...mirror(10.8, 0, 2.4, 1.2, 2.6, 'hoog'),
];

/** Kijkt langs de rand het veld in, en niet tegen een blok aan. */
const at = (x: number, y: number, tx: number, ty: number): Spawn => ({ x, y, yaw: Math.atan2(tx - x, ty - y) });
/** Eerst de vier hoeken (0 en 1 staan schuin tegenover elkaar), daarna de plekken langs de rand. */
export const SPAWNS: readonly Spawn[] = [
  at(-10.3, -10.3, 0, -5.6), at(10.3, 10.3, 0, 5.6), at(10.3, -10.3, 0, -5.6), at(-10.3, 10.3, 0, 5.6),
  ...both(3, (x) => both(10.9, (y) => at(x, y, x * 1.5, 0))).flat(), ...both(10.9, (x) => both(3.4, (y) => at(x, y, 0, y * 1.8))).flat(),
];

const rampAt = (r: Ramp, x: number, y: number) => { const t = (x - r.low) / (r.high - r.low); return t >= 0 && t <= 1 && y >= r.y0 && y <= r.y1 ? t * r.top : 0; };
/** Hoogte van de grond onder iemand die op hoogte `h` staat. */
export function ground(x: number, y: number, h: number) {
  let top = 0;
  for (const r of RAMPS) top = Math.max(top, rampAt(r, x, y));
  for (const b of BOXES) if (b.top <= h + STEP_UP && b.top > top && x > b.x0 && x < b.x1 && y > b.y0 && y < b.y1) top = b.top;
  return top;
}
/** Duwt een rond lijf uit alle muren waar hij niet op of overheen kan. Geeft of hij iets raakte. */
export function push(p: { x: number; y: number; h: number }, r = BODY) {
  let hit = false;
  for (let pass = 0; pass < 2; pass++) for (const b of BOXES) {
    if (b.top <= p.h + STEP_UP) continue;
    const nx = Math.min(b.x1, Math.max(b.x0, p.x)), ny = Math.min(b.y1, Math.max(b.y0, p.y)), dx = p.x - nx, dy = p.y - ny, d = Math.hypot(dx, dy);
    if (d >= r) continue;
    hit = true;
    if (d > 1e-6) { p.x = nx + dx / d * r; p.y = ny + dy / d * r; continue; }
    // Midden in de muur: naar de dichtstbijzijnde kant.
    const out = [p.x - b.x0, b.x1 - p.x, p.y - b.y0, b.y1 - p.y], k = out.indexOf(Math.min(...out));
    if (k === 0) p.x = b.x0 - r; else if (k === 1) p.x = b.x1 + r; else if (k === 2) p.y = b.y0 - r; else p.y = b.y1 + r;
  }
  p.x = Math.min(HALF - r, Math.max(r - HALF, p.x)); p.y = Math.min(HALF - r, Math.max(r - HALF, p.y));
  return hit;
}

export interface Impact { /** Hoe ver langs het lijnstuk, 0..1. */ t: number; nx: number; ny: number; nh: number; box: Box | null; ramp: Ramp | null }
/** Eerste muur, vloer of helling op het lijnstuk vanaf (x, y, h). */
export function trace(x: number, y: number, h: number, dx: number, dy: number, dh: number, floor = true): Impact | null {
  let best: Impact | null = null, t = 1;
  for (const b of BOXES) {
    let near = 0, far = t, axis = 0;
    // Drie paar vlakken; de vloer telt als onderkant.
    for (let k = 1; k <= 3 && near <= far; k++) {
      const o = k === 1 ? x : k === 2 ? y : h, d = k === 1 ? dx : k === 2 ? dy : dh, lo = k === 1 ? b.x0 : k === 2 ? b.y0 : -1, hi = k === 1 ? b.x1 : k === 2 ? b.y1 : b.top;
      if (Math.abs(d) < 1e-9) { if (o <= lo || o >= hi) near = 2; continue; }
      const a = ((d > 0 ? lo : hi) - o) / d, c = ((d > 0 ? hi : lo) - o) / d;
      if (a > near) { near = a; axis = k; } far = Math.min(far, c);
    }
    if (near > far || near >= t || !axis) continue;
    t = near; best = { t, nx: axis === 1 ? -Math.sign(dx) : 0, ny: axis === 2 ? -Math.sign(dy) : 0, nh: axis === 3 ? -Math.sign(dh) : 0, box: b, ramp: null };
  }
  if (!floor) return best;
  if (dh < 0 && h + dh * t < 0) { t = h / -dh; best = { t, nx: 0, ny: 0, nh: 1, box: null, ramp: null }; }
  for (const r of RAMPS) {
    // Het vlak h = (x - low) * k.
    const k = r.top / (r.high - r.low), above = h - (x - r.low) * k, down = dh - dx * k; if (above < 0 || down >= 0) continue;
    const at = above / -down, px = x + dx * at, py = y + dy * at;
    if (at >= t || py < r.y0 || py > r.y1 || (px - r.low) * k < 0 || (px - r.low) * k > r.top) continue;
    const n = Math.hypot(k, 1); t = at; best = { t, nx: -k / n, ny: 0, nh: 1 / n, box: null, ramp: r };
  }
  return best;
}
/** Is er vrij zicht tussen twee punten? */
export const sees = (x: number, y: number, h: number, tx: number, ty: number, th: number) => !trace(x, y, h, tx - x, ty - y, th - h, false);

/* Looppunten voor bots. Welke op elkaar aansluiten wordt uitgeprobeerd, zodat een andere indeling van de arena vanzelf klopt. */
export const NODES: readonly { x: number; y: number }[] = [
  ...[[10.2, 10.2], [10.2, 6.4], [5.2, 9.6], [2, 10.4], [1.9, 7.2], [5.3, 6.9], [6.2, 4.2], [9.6, 3.6], [9.2, 1.6], [2.2, 3.7]].flatMap(([a, b]) => both(a, (x) => both(b, (y) => ({ x, y }))).flat()),
  ...both(6.7, (x) => ({ x, y: 0 })), ...both(3.6, (x) => ({ x, y: 0 })), ...both(1.5, (x) => both(1.2, (y) => ({ x, y }))).flat(), ...both(7.4, (y) => ({ x: 0, y })), ...both(3.4, (y) => ({ x: 0, y })),
];
/** Kan iemand hier in een rechte lijn heen lopen? Van de verhoging af springen mag, erop klimmen niet. */
export function walkable(x: number, y: number, h: number, tx: number, ty: number) {
  const d = Math.hypot(tx - x, ty - y), n = Math.ceil(d / 0.2), p = { x, y, h };
  for (let i = 1; i <= n; i++) { p.x = x + (tx - x) * i / n; p.y = y + (ty - y) * i / n; p.h = ground(p.x, p.y, p.h); if (push({ ...p }, BODY + 0.05)) return false; }
  return true;
}
/** `HOP[van][naar]` = het eerstvolgende looppunt op de kortste weg, of -1. */
export const HOP: readonly (readonly number[])[] = (() => {
  const n = NODES.length, high = NODES.map((p) => ground(p.x, p.y, 1)), far = NODES.map(() => new Array<number>(n).fill(Infinity)), hop = NODES.map(() => new Array<number>(n).fill(-1));
  NODES.forEach((a, i) => NODES.forEach((b, j) => { const d = Math.hypot(a.x - b.x, a.y - b.y); if (i !== j && d < 6.5 && walkable(a.x, a.y, high[i], b.x, b.y)) { far[i][j] = d; hop[i][j] = j; } }));
  for (let k = 0; k < n; k++) for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) if (i !== j && far[i][k] + far[k][j] < far[i][j] - 1e-9) { far[i][j] = far[i][k] + far[k][j]; hop[i][j] = hop[i][k]; }
  return hop;
})();
