import { CanvasTexture, Group, Sprite, SpriteMaterial, SRGBColorSpace, type Object3D, type Vector3 } from 'three';
import { clamp, lerp } from '../core/noise';
import { ease, type Timeline } from '../core/tween';
import { dress, glow, tread } from '../world/feel';
import { CREAM, SEA, SUN } from '../world/palette';
import { SHAPE, type Particles } from './Particles';

/**
 * Vakjes waarop een minigame begint: het vakje kleurt zee en krijgt een gamepad (zie `world/tiles`). Elke wedstrijd kiest andere vakjes.
 * Hier komt ook samen wie er op welk vakje staat, welk vakje een routewijzer aanwijst, en de medaille boven wie stappen wint.
 */

/** Medailles met het aantal stappen, plat als emaille: zon voor de meeste, zee vooruit, koraal terug. */
const MEDALS = [[3, '#f4b942', '#22304a'], [2, '#2e9ca6', '#fffaf1'], [1, '#2e9ca6', '#fffaf1'], [-1, '#f26b4e', '#fffaf1']] as const;
const medals = () => new Map(MEDALS.map(([n, back, front]) => {
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, disc = (r: number, c: string) => { g.beginPath(); g.arc(128, 128, r, 0, Math.PI * 2); g.fillStyle = c; g.fill(); };
  cv.width = cv.height = 256; disc(120, '#fffaf1'); disc(104, back);
  g.font = '400 136px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = front; g.fillText(n > 0 ? `+${n}` : `\u2212${-n}`, 126, 134);
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return [n as number, new SpriteMaterial({ map, depthTest: false, depthWrite: false, fog: false })] as const;
}));

let kept: ReturnType<typeof medals> | undefined;
interface Medal { sprite: Sprite; who: Object3D | null; age: number }
/** Zo lang hangt een medaille boven een speler. */
const SHOWN = 1.35;

export class MinigameTiles extends Group {
  private medals: Medal[] = Array.from({ length: 4 }, () => { const sprite = new Sprite(); sprite.visible = false; sprite.renderOrder = 8; this.add(sprite); return { sprite, who: null, age: 0 }; });
  /** Vakje dat een routewijzer aanwijst, per wijzer. */
  private aimed: number[] = [];
  private far = 0;

  constructor(private ids: number[], private positions: Vector3[], private still = false) { super(); dress(ids, true); }

  /** Laat vakje `id` oplichten en na `after` seconden opspatten. Klaar op het moment van de klap. */
  async strike(tl: Timeline, id: number, after: number, fx: Particles) {
    glow(id, true); await tl.wait(after);
    const at = this.positions[id].clone(); at.y += 0.4;
    fx.ripple(at, CREAM, 5, 0.5); fx.burst(at, [SEA, SUN, CREAM], { count: 12, speed: 5, up: 7, size: 0.4, life: 0.9, gravity: 14, shapes: [SHAPE.pearl] });
    void tl.wait(0.9).then(() => glow(id, false));
  }

  /** Toont boven een speler hoeveel stappen hij krijgt. */
  award(tl: Timeline, who: Object3D, steps: number) {
    const look = (kept ??= medals()).get(steps), free = this.medals.find((o) => !o.who) ?? this.medals[0];
    if (!look) return;
    free.who = who; free.age = 0; free.sprite.material = look;
    void tl.tween(SHOWN, (t) => { free.age = t * SHOWN; if (t === 1) free.who = null; }, ease.linear);
  }

  /** De vakjes voelen hier wie er loopt en, via de routewijzers in `taken`, wat er te kiezen is. */
  update(dt: number, map: boolean, camera: Vector3, players: readonly Object3D[], taken: readonly Object3D[]) {
    const { still, far } = this; this.far = lerp(far, +map, 1 - Math.exp(-dt * 4));
    tread(players, dt);
    taken.forEach((o, k) => {
      const was = this.aimed[k] ?? -1, now = !o.visible ? -1 : was >= 0 ? was : this.positions.findIndex((p) => Math.hypot(p.x - o.position.x, p.z - o.position.z) < 0.5);
      if (now !== was) { glow(was, false); glow(now, true); this.aimed[k] = now; }
    });
    for (const { sprite, who, age } of this.medals) {
      sprite.visible = !!who; if (!who) continue;
      // Van dichtbij boven het hoofd, ver weg groter; op de kaart even groot als de portretten, en erboven.
      const d = sprite.position.copy(who.position).distanceTo(camera), k = Math.min(1, age / 0.26), pixel = 0.65 * d / innerHeight, near = 0.68 * Math.max(1, d / 22) ** 0.6;
      sprite.position.y += 2.95 + (near - 0.68) * 1.4 * (1 - far); sprite.position.z -= far * 92 * pixel;
      sprite.scale.setScalar(2 * (still ? k : ease.back(k)) * lerp(near, 24 * pixel, far) * clamp((SHOWN - age) * 7) + 1e-4);
    }
  }

  dispose() { dress(this.ids, false); tread([], 0); this.aimed.forEach((id) => glow(id, false)); }
}
