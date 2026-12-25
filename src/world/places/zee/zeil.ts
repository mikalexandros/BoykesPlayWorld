import { Color, type Vector3 } from 'three';
import type { Works } from '../../motion/works';
import { V } from '../../sculpt';

/** Eén bol zeil tussen drie hoeken: hals, schoot en top. `belly` is hoe ver de wind het naar links duwt. */
export function sail(w: Works, tack: Vector3, clew: Vector3, head: Vector3, belly: number, hex: number, band?: number) {
  const N = 8, colors = [new Color(hex), new Color(band ?? hex)], low = colors.map((c) => c.clone().multiplyScalar(0.86));
  const at = (u: number, v: number) => { const a = tack.clone().lerp(head, v), b = clew.clone().lerp(head, v); return a.lerp(b, u).add(V(belly * Math.sin(u * Math.PI * 0.9) * Math.sin(Math.min(1, v * 1.25 + 0.12) * Math.PI) , 0, 0)); };
  // De band is een eigen strook, zodat zijn rand scherp blijft
  for (const s of [1, -1]) for (const [v0, v1, c] of [[0, 0.3, 0], [0.3, 0.5, 1], [0.5, 1, 0]] as const) {
    const rows = Math.max(2, Math.round((v1 - v0) * N)), ids: number[][] = [];
    for (let y = 0; y <= rows; y++) ids.push(Array.from({ length: 7 }, (_, x) => { const u = x / 6, v = v0 + (v1 - v0) * y / rows, p = at(u, v), n = at(Math.min(1, u + 0.02), v).sub(at(Math.max(0, u - 0.02), v)).cross(at(u, Math.min(0.99, v + 0.02)).sub(at(u, Math.max(0, v - 0.02)))).normalize().multiplyScalar(s); return w.vertex(p.addScaledVector(n, 0.03), n, (s > 0 ? colors : low)[c]); }));
    for (let y = 0; y < rows; y++) for (let x = 0; x < 6; x++) { const [a, b, d, e] = [ids[y][x], ids[y][x + 1], ids[y + 1][x], ids[y + 1][x + 1]]; if (s > 0) { w.triangle(a, b, d); w.triangle(b, e, d); } else { w.triangle(a, d, b); w.triangle(b, d, e); } }
  }
}
