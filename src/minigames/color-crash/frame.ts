import { Vector3, type PerspectiveCamera } from 'three';

/** Ruimte in pixels die vrij moet blijven voor de HUD. */
interface Margins { top: number; bottom: number; side: number }
export interface Shot { pos: Vector3; pitch: number }

/**
 * Zoekt de dichtstbijzijnde cameraplek waarbij alle punten in beeld vallen, binnen de vrije ruimte. De camera kijkt recht vooruit met een vaste hoek omlaag.
 * Werkt voor elke beeldverhouding, omdat hoogte en breedte apart meetellen.
 */
export function frameShot(cam: PerspectiveCamera, aspect: number, height: number, points: Vector3[], pitch: number, m: Margins): Shot {
  const T = Math.tan(cam.fov * Math.PI / 360), top = T * (1 - 2 * m.top / height), low = T * (1 - 2 * m.bottom / height), side = T * aspect * (1 - 2 * m.side / (height * aspect));
  const f = new Vector3(0, -Math.sin(pitch), -Math.cos(pitch)), u = new Vector3(0, Math.cos(pitch), -Math.sin(pitch)), rel = new Vector3(), pos = new Vector3();
  let lo = 6, hi = 90;
  const fits = (d: number) => {
    let shift = 0, over = Infinity;
    for (let k = 0; k < 14; k++) {
      pos.copy(f).multiplyScalar(-d).addScaledVector(u, shift);
      let a = -Infinity, b = -Infinity, c = -Infinity;
      for (const p of points) { rel.copy(p).sub(pos); const z = Math.max(0.1, rel.dot(f)), y = rel.dot(u) / z; a = Math.max(a, y - top); b = Math.max(b, -y - low); c = Math.max(c, Math.abs(rel.x) / z - side); }
      over = Math.max(a, b, c); shift += (a - b) / 2 * d;
    }
    return over <= 0.0005;
  };
  for (let k = 0; k < 18; k++) { const mid = (lo + hi) / 2; if (fits(mid)) hi = mid; else lo = mid; }
  fits(hi);
  return { pos: pos.clone(), pitch };
}
