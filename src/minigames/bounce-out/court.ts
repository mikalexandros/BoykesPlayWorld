/** Het veld: een veelhoek met om en om een kant om te bewaken en een schuine hoek. Alles is gezien van bovenaf, het midden is (0, 0). */
export interface Edge {
  /** Wie deze kant bewaakt, of -1 voor een vaste muur. */
  seat: number;
  /** Naar binnen wijzend, en langs de kant: rechts voor wie er van buiten tegenaan staat. */
  nx: number; ny: number; tx: number; ty: number;
  /** Afstand tot het midden en halve lengte. */
  d: number; half: number;
}
export interface Court { edges: Edge[]; /** Halve lengte van een kant om te bewaken. */ half: number; /** Aantal kanten zonder de schuine hoeken. */ sides: number }

/** Per aantal spelers: kanten, afstand van een kant en van een hoek tot het midden. Met drie is het veld een driehoek, zodat ieder evenveel te bewaken heeft. */
const SHAPE: Record<number, [sides: number, d: number, corner: number]> = { 2: [4, 5, 6.35], 3: [3, 4.2, 6], 4: [4, 5, 5.9] };

export function court(players: number): Court {
  const [sides, d, corner] = SHAPE[players], a = Math.PI / sides, half = (corner - d * Math.cos(a)) / Math.sin(a), edges: Edge[] = [];
  for (let i = 0; i < sides * 2; i++) {
    const wall = i % 2 === 1, at = -Math.PI / 2 + i * a, nx = -Math.cos(at), ny = -Math.sin(at), side = i / 2;
    edges.push({ seat: wall ? -1 : players === 2 ? (side === 0 ? 0 : side === 2 ? 1 : -1) : side, nx, ny, tx: ny, ty: -nx, d: wall ? corner : d, half: wall ? (d - corner * Math.cos(a)) / Math.sin(a) : half });
  }
  return { edges, half, sides };
}
/** Hoe ver een punt binnen een kant ligt, en waar langs die kant. */
export const inside = (e: Edge, x: number, y: number) => x * e.nx + y * e.ny + e.d;
export const along = (e: Edge, x: number, y: number) => x * e.tx + y * e.ty;

/**
 * Hoe ver het beeld gedraaid is, in radialen. Eén mens heeft zijn kant altijd onderaan. Spelen er meer mensen op dit scherm, dan ligt het veld zo dat
 * geen van hun kanten rechtop staat: links op de toetsen is dan voor iedereen links op het scherm. Zoveel mogelijk van hen zitten onderaan.
 */
export function outlook({ edges, sides }: Court, humans: number[]) {
  const out = humans.map((s) => edges.find((e) => e.seat === s)!), at = (e: Edge) => Math.atan2(-e.ny, -e.nx);
  if (out.length < 2) return out.length ? -Math.PI / 2 - at(out[0]) : 0;
  let best = 0, low = Infinity;
  for (let i = 0; i < sides * 2; i++) {
    const r = i * Math.PI / sides, on = out.map((e) => at(e) + r);
    if (on.some((a) => Math.abs(Math.sin(a)) < 0.3)) continue;
    // Kan iedereen recht onder of boven zitten, dan gaat dat voor. Bij gelijke hoogte komt de eerste speler linksonder, net als zijn toetsen.
    const height = on.reduce((n, a) => n + Math.sin(a), 0) / on.length + Math.cos(on[0]) * 0.01 + Math.sin(on[0]) * 0.005 - +on.every((a) => Math.abs(Math.sin(a)) > 0.99) * 2;
    if (height < low - 1e-9) { low = height; best = r; }
  }
  return best;
}
/** Gaat rechts op de toetsen bij deze stand van het beeld ook naar rechts voor wie bij `e` staat? Anders moet het andersom. */
export const mirrored = (e: Edge, turn: number) => e.tx * Math.cos(turn) - e.ty * Math.sin(turn) < -1e-6;
