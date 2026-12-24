import { Vector3 } from 'three';
import { clamp, spring } from './maths';
import { AT, type Frame } from './poses';
import type { Puppet } from './rig';

/** Losse delen die nazwiepen: vleugels, staart, kieuwen en wat er op de hoed zit. */
export class Sway {
  private raise = 0; private raiseV = 0; private fold = 0; private foldV = 0; private beat = 0;
  private gills = 0; private gillsV = 0;
  private tail = [0, 1, 2].map(() => ({ up: 0, upV: 0, side: 0, sideV: 0 }));
  private bendV = new Vector3();

  /** `v` = snelheid van het lijf, naar links en vooruit gezien, `up` = omhoog, `spun` = draaisnelheid. `top` krijgt de zwaai van de hoed. */
  update(dt: number, s: Frame, v: Vector3, up: number, spun: number, { loose }: Puppet, top: Vector3) {
    this.raiseV = spring(this.raise, this.raiseV, s[AT.wings] - up * 0.09, 15, 0.42, dt); this.raise = clamp(this.raise + this.raiseV * dt, -0.9, 1.5);
    this.foldV = spring(this.fold, this.foldV, s[AT.wings + 1] + clamp(v.z * 0.05, 0, 0.35), 13, 0.5, dt); this.fold += this.foldV * dt;
    this.gillsV = spring(this.gills, this.gillsV, s[AT.gills] - up * 0.1, 13, 0.32, dt); this.gills = clamp(this.gills + this.gillsV * dt, -0.9, 1);
    // Een stilstaand beeld, zoals een portret, krijgt meteen de eindstand.
    if (!dt) { this.raise = s[AT.wings]; this.fold = s[AT.wings + 1]; this.gills = s[AT.gills]; }
    loose.gills = this.gills;

    const buzz = s[AT.wings + 2]; this.beat += dt * (30 + 50 * buzz);
    const flap = buzz > 0.02 ? Math.sin(this.beat) * Math.min(1, buzz) * 0.42 : 0, spread = Math.max(0, this.raise), droop = Math.min(0, this.raise);
    // Achter zo'n groot hoofd zijn vleugels van voren nauwelijks te zien: open staan ze wijd in plaats van hoog, en worden ze groter.
    for (let n = 0; n < 2; n++) {
      const w = n ? loose.wingR : loose.wingL, k = n ? 0.92 : 1;
      w.raise = spread * 0.24 * k + droop * 0.6 + flap; w.fold = this.fold * 0.8 - flap * 0.4; w.tip = spread * 0.26 * k + droop * 0.5 + this.raiseV * 0.02 + flap * 0.6; w.grow = 1 + 0.52 * spread;
    }

    // Elk staartbot volgt het vorige, telkens iets later.
    let lift = s[AT.tail] * 0.6 - up * 0.07, over = s[AT.tail + 1] * 0.7 - clamp(spun * 0.14 + v.x * 0.05, -0.9, 0.9);
    for (let n = 0; n < 3; n++) {
      const q = this.tail[n], w = 12 - n * 2, k = n ? 0.8 : 1;
      q.upV = spring(q.up, q.upV, lift, w, 0.4, dt); q.up = clamp(q.up + q.upV * dt, -0.7, 0.8); q.sideV = spring(q.side, q.sideV, over, w, 0.4, dt); q.side = clamp(q.side + q.sideV * dt, -0.9, 0.9);
      loose.tail[n].up = q.up * k; loose.tail[n].side = q.side * k; lift = q.up; over = q.side;
    }

    this.lag(top, 'x', clamp(-v.x * 0.012 + s[AT.head + 2] * 0.1 + spun * 0.012, -0.16, 0.16), dt); this.lag(top, 'y', clamp(-v.z * 0.012 - s[AT.head] * 0.06, -0.16, 0.16), dt); this.lag(top, 'z', clamp(-up * 0.016, -0.14, 0.14), dt);
  }
  private lag(top: Vector3, k: 'x' | 'y' | 'z', goal: number, dt: number) { this.bendV[k] = spring(top[k], this.bendV[k], goal, 14, 0.34, dt); top[k] += this.bendV[k] * dt; }
}
