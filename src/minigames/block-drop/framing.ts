import { MathUtils, Vector3, type PerspectiveCamera } from 'three';
import type { Shake } from '../kit';

/** Vlak dat in beeld moet passen, in meters op z = 0. */
export interface Box { x0: number; x1: number; y0: number; y1: number }
/** Deel van het scherm dat vrij moet blijven voor de HUD, per kant als breuk. */
interface Inset { left: number; right: number; top: number; bottom: number }
const FOV = 28;

/** Camera die een vlak volgt en rustig meestijgt. Houdt rekening met de HUD, liggend en staand. */
export class Framing {
  /** Midden en hoogte van het zichtbare vlak. */
  readonly at = new Vector3(NaN, 0, 0); height = 20;
  yaw = 0; private pitch = 0.12; private free = 0; private safe: Inset = { left: 0.15, right: 0.012, top: 0.12, bottom: 0.02 }; private wait = 0;
  /** `hud` geeft drie groepen schermdelen: de spelers, alles rond de klok, en de losse aanraakknoppen. */
  constructor(private cam: PerspectiveCamera, private shake: Shake, private hud: () => Element[][]) { cam.fov = FOV; cam.near = 1; cam.far = 260; cam.updateProjectionMatrix(); }

  get width() { return this.height * this.cam.aspect; }
  get bottom() { return this.at.y - this.height / 2; }

  /** Meet af en toe hoeveel ruimte de HUD echt inneemt; dat verschilt per scherm en per speelvorm. */
  private measure(dt: number) {
    if ((this.wait -= dt) > 0) return;
    this.wait = 0.4;
    const w = innerWidth, h = innerHeight, gap = 8, [chips, clock, keys] = this.hud().map((list) => list.map((e) => e.getBoundingClientRect())), far = (list: DOMRect[]) => ({ right: Math.max(0, ...list.map((r) => r.right)), bottom: Math.max(0, ...list.map((r) => r.bottom)) }), seats = far(chips), mid = far(clock);
    if (!seats.right) return;
    // Liggen de spelers breed boven in beeld (staand scherm, of teams op een telefoon), dan schuift de toren eronder; anders ernaast.
    const tall = w / h < 1.15, under = tall || seats.right / w > 0.3;
    this.safe = under ? { left: 0.012, right: 0.012, top: Math.min(0.34, (Math.max(seats.bottom, mid.bottom) + gap) / h), bottom: 0.03 } : { left: Math.min(0.26, (seats.right + gap) / w), right: 0.012, top: Math.min(0.26, (mid.bottom + gap) / h), bottom: 0.02 };
    // Aanraakknoppen in de hoeken dekken alleen de straat af. Staan ze gestapeld, dan schuift de toren ernaast; op een staand scherm erboven.
    if (tall) for (const r of keys) this.safe.bottom = Math.max(this.safe.bottom, Math.min(0.4, (h - r.top + gap) / h));
    else for (const r of keys) if (r.top < h * 0.62) { const side = r.left > w / 2 ? 'right' : 'left'; this.safe[side] = Math.max(this.safe[side], side === 'right' ? (w - r.left + gap) / w : (r.right + gap) / w); }
  }

  /** `hud` = 1 houdt ruimte vrij voor de HUD, 0 gebruikt het hele beeld. `rate` is hoe snel de camera volgt. */
  follow(box: Box, dt: number, hud: number, o: { yaw?: number; pitch?: number; rate?: number; floor?: number } = {}) {
    const { cam } = this, snap = Number.isNaN(this.at.x), ease = (r: number) => (snap ? 1 : 1 - Math.exp(-dt * r)), rate = o.rate ?? 2.2;
    this.free += (hud - this.free) * ease(3);
    this.measure(dt);
    const s = this.safe, k = this.free, left = s.left * k, right = s.right * k, top = s.top * k, bottom = s.bottom * k;
    const height = Math.max((box.x1 - box.x0) / ((1 - left - right) * cam.aspect), (box.y1 - box.y0) / (1 - top - bottom));
    this.height += (height - this.height) * ease(rate);
    const H = this.height, x = (box.x0 + box.x1) / 2 - (left - right) / 2 * H * cam.aspect;
    // Past het ruim, dan staat de bovenkant vast en zie je er extra toren onder; op straat niveau blijft de grond in beeld.
    const y = Math.max(box.y1 + top * H - H / 2, (o.floor ?? -Math.max(4.6, H * 0.2, bottom * H + 2.8)) + H / 2);
    this.at.set(snap ? x : this.at.x + (x - this.at.x) * ease(rate), snap ? y : this.at.y + (y - this.at.y) * ease(rate), 0);
    this.yaw += ((o.yaw ?? 0) - this.yaw) * ease(1.6); this.pitch += ((o.pitch ?? 0.12) - this.pitch) * ease(1.6);
    this.shake.update(dt);
    const d = H / 2 / Math.tan(MathUtils.degToRad(cam.fov / 2)), c = Math.cos(this.pitch);
    cam.position.set(this.at.x + Math.sin(this.yaw) * d * c, this.at.y + Math.sin(this.pitch) * d, Math.cos(this.yaw) * d * c);
    cam.lookAt(this.at); cam.position.add(this.shake.offset);
  }
}
