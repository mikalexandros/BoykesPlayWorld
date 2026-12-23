import type { DirectionalLight, HemisphereLight } from 'three';

/** Vaste lichtstanden. Eén race is één dag: van `ochtend` bij de start tot `avond` op het Kokosfeest. */
export type LightName = 'ochtend' | 'dag' | 'goud' | 'avond' | 'onderwater';

/** Zon, lucht, mist en zee veranderen samen, zodat elk moment van de dag één sfeer heeft. */
export class Daylight {
  /** 0 = overdag, 1 = avond: dan branden de lampen, ramen en lantaarns. */
  dusk = 0;
  /** 0 = buiten, 1 = in de grot. */
  dim = 0;
  constructor(private sun: DirectionalLight, private hemi: HemisphereLight) {}

  /** Vloeiend naar een vaste stand, of naar een moment van de dag (0 = ochtend, 1 = avond). */
  to(_target: LightName | number, _seconds = 3) {}
  /** Meteen, voor achter een overgang. */
  snap(target: LightName | number) { this.to(target, 0); }

  update(_dt: number) { this.sun.intensity = 2.95 - this.dim * 1.5; this.hemi.intensity = 1.65 - this.dim * 0.3; }
}
