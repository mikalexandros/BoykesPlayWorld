/**
 * Een spoor is één tekenreeks: vier tekens per punt, en vier spaties waar de lijn even ophoudt. Online gaat tien keer per seconde de hele stand
 * de lijn over; zo passen vier volle sporen daar ruim in, en rekent elk apparaat met precies dezelfde afgeronde punten.
 */
const GRID = 145, MIDDLE = 2048, REC = 4;
export const GAP = '    ';
// Een backslash kost in JSON twee tekens en doet dus niet mee.
const char = (v: number) => String.fromCharCode(v < 44 ? 48 + v : 49 + v), value = (c: number) => (c < 92 ? c - 48 : c - 49);
const code = (v: number) => { const n = Math.min(4095, Math.max(0, Math.round(v * GRID) + MIDDLE)); return char(n >> 6) + char(n & 63); };
export const mark = (x: number, y: number) => code(x) + code(y);

export const count = (trail: string) => trail.length / REC;
/** Is het `i`-de punt een onderbreking? */
export const broken = (trail: string, i: number) => trail.charCodeAt(i * REC) === 32;
const read = (trail: string, at: number) => (value(trail.charCodeAt(at)) * 64 + value(trail.charCodeAt(at + 1)) - MIDDLE) / GRID;
export const px = (trail: string, i: number) => read(trail, i * REC);
export const py = (trail: string, i: number) => read(trail, i * REC + 2);

/** Het punt van stuk a-b dat het dichtst bij p ligt. Vult `near`, want dit gebeurt duizenden keren per tel. */
export const near = { x: 0, y: 0, d: 0 };
export function nearest(x: number, y: number, ax: number, ay: number, bx: number, by: number) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy, k = l ? Math.min(1, Math.max(0, ((x - ax) * dx + (y - ay) * dy) / l)) : 0;
  near.x = ax + dx * k; near.y = ay + dy * k; near.d = Math.hypot(x - near.x, y - near.y);
  return near.d;
}

/**
 * Loopt een spoor van voor naar achter langs en geeft elk stuk lijn aan `piece`; `back` is hoever dat stuk minstens achter de kop ligt.
 * `ink` zegt of de kop nu een lijn trekt, dus of het laatste stuk tot aan de kop doorloopt. Geeft `piece` true, dan stopt het zoeken.
 */
export function walk(trail: string, x: number, y: number, ink: boolean, piece: (ax: number, ay: number, bx: number, by: number, back: number) => boolean | void) {
  let back = 0, bx = x, by = y, joined = ink;
  for (let i = count(trail) - 1; i >= 0; i--) {
    if (broken(trail, i)) { joined = false; continue; }
    const ax = px(trail, i), ay = py(trail, i);
    if (joined && piece(ax, ay, bx, by, back)) return true;
    back += Math.hypot(ax - bx, ay - by); bx = ax; by = ay; joined = true;
  }
  return false;
}
