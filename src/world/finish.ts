import { CircleGeometry, Group, Mesh, MeshBasicMaterial, type Object3D, type Vector3 } from 'three';
import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { merge } from './geo';
import type { Kit } from './kit';
import { MAT } from './materials';
import { GILDED, goldenCoconut } from './models/gate';
import { Fireworks, type Sky } from './models/light';
import { Search, spots } from './places/top/beams';
import { Crowd } from './places/top/crowd';
import { Drum } from './places/top/drum';
import { BEAM, flames, gate, kettle, letters, PLINTH, plinth, podium, stand, TOP, TOWER, type Bench, type Tribune } from './places/top/theater';
import { BLUE, GREEN, ORANGE, RED, TEAL, VIOLET, WHITE, YELLOW } from './props';
import { V } from './sculpt';
import { Joiner } from './stationKit';

/** Plek voor een held bij het podium, en waar hij naar kijkt (0 = naar de spelcamera). */
export interface Spot { readonly at: Vector3; readonly yaw: number }

const COCONUT = 0.7, STANDS: readonly Tribune[] = [{ x: -7.3, y: 0.35, z: 2.4, ry: 0.62, w: 6.6, hex: TEAL }, { x: 7, y: 1.5, z: 3, ry: -0.62, w: 6.2, hex: BLUE }];
/** De kokosnoot maakt af en toe een sprongetje op zijn kussen, en glimt één keer. */
const PROUD = 9, LEAP = 0.62;

/** De voorstelling: tel, plek ten opzichte van het podium, vorm, grootte en twee kleuren. Na de laatste tel begint hij opnieuw. */
const SHOW: readonly (readonly [beat: number, x: number, y: number, z: number, shape: Sky, size: number, main: number, side: number])[] = [
  [0, -17, 10, -15, 'bloem', 6.5, YELLOW, RED], [1, 18, 10, -9, 'bloem', 6.5, RED, YELLOW], [3, 9, 38, -24, 'palm', 10, GREEN, ORANGE], [6, -23, 17, -22, 'bloem', 6, TEAL, WHITE], [6.5, 26, 15, -14, 'bloem', 6, WHITE, TEAL],
  [9, -15, 24, -20, 'kokosnoot', 9, 0xb8682f, GREEN], [13, 21, 15, -13, 'palm', 7, YELLOW, ORANGE], [14, -19, 15, -16, 'palm', 7, TEAL, ORANGE], [16.5, -10, 28, -26, 'bloem', 10, RED, WHITE], [17, 21, 30, -26, 'bloem', 10, YELLOW, VIOLET],
], LAST = 24, BEAT = 60 / 104;

/** Het feesttheater boven op de Kokosberg, waar iedereen op de eerste reiziger wacht. */
export class Finish {
  /** De gouden kokosnoot. Til hem gerust op, desnoods in iemands handen; `reset` legt hem terug op zijn kussen. */
  readonly coconut: Object3D = new Group();
  /** Nul is de winnaar boven aan de trap; één tot en met drie staan eronder te klappen. */
  readonly spots: readonly Spot[];
  private readonly place; private readonly home: Vector3; private readonly origin: Vector3;
  private readonly audience: Crowd; private readonly kettle: Drum; private readonly nut: Mesh; private readonly glint: Mesh; private readonly fire: Mesh; private readonly beams: Mesh;
  private readonly sky = new Fireworks(); private readonly search: Search; private show = -1;

  constructor(private readonly kit: Kit) {
    const end = kit.map.positions[kit.map.board.finish], o = this.origin = V(end.x, end.y, end.z - 6.6), b: Bench = { j: new Joiner(), gold: new Joiner(), lit: new Joiner() }, p = this.place = kit.place(o.x, o.z, 13, { y: o.y + 5 });
    const at = (x: number, y: number, z: number) => V(x, y, z).add(o), ground = (x: number, z: number) => at(x, 0, z).setY(kit.terrain.height(o.x + x, o.z + z)), drum = ground(-5.1, 5);
    podium(b); plinth(b); gate(b); for (const t of STANDS) stand(b, t); kettle(b, drum.clone().sub(o));
    const word = letters('FINISH', 1.62, WHITE).rotateX(-0.06).translate(0, 8.93, TOWER.z + 1.02);
    for (const [geo, mat] of [[b.j.build(), MAT.prop], [b.gold.build(), MAT.gold], [b.lit.build(), MAT.lamp], [word, MAT.prop]] as const) { const m = new Mesh(geo, mat); m.position.copy(o); m.castShadow = mat !== MAT.lamp && geo !== word; m.receiveShadow = true; p.add(m); }
    this.fire = new Mesh(flames(), MAT.lamp); this.fire.position.copy(at(0, TOWER.y + 0.2, 0)); p.add(this.fire);
    const aim = at(0, PLINTH.y + 0.4, PLINTH.z - 0.8); this.beams = spots([-1, 1].map((s) => [at(s * BEAM.x, BEAM.y, BEAM.z), aim] as const)); p.add(this.beams);

    this.nut = new Mesh(goldenCoconut(), GILDED); this.nut.scale.setScalar(COCONUT); this.nut.castShadow = true; this.coconut.add(this.nut);
    this.glint = new Mesh(merge([0, 1].map((k) => new CircleGeometry(0.5, 4).scale(k ? 1 : 0.17, k ? 0.17 : 1, 1))), new MeshBasicMaterial({ color: 0xffffff })); this.glint.position.set(0.42, 1.36, 0.95); this.glint.visible = false; this.coconut.add(this.glint);
    this.home = at(0, PLINTH.y, PLINTH.z); this.reset();
    this.spots = [{ at: at(0, TOP, 1.5), yaw: 0 }, { at: ground(-2.7, 4.6), yaw: 0.9 }, { at: ground(2.7, 4.6), yaw: -0.9 }, { at: ground(4.6, 5.2), yaw: -0.8 }];
    this.audience = new Crowd(kit, STANDS, at); this.kettle = new Drum(kit, p, drum);
    this.search = new Search([at(-6.4, -1, -5), at(6.4, -1, -5), at(-2.5, -1, -6), at(2.5, -1, -6)]); kit.scene.add(this.sky, this.search);
    p.animate((dt, time) => this.live(dt, time)); kit.animate((dt, time) => this.shoot(dt, time));
  }

  /** Hoe vol en hoe opgewonden het is: van een lege tribune (0) tot iedereen op de banken (1). */
  crowd(k: number) { this.audience.set(k, this.place.visible); }
  /** Legt de kokosnoot terug op zijn kussen. */
  reset() { this.place.add(this.coconut); this.coconut.position.copy(this.home); this.coconut.rotation.set(0, 0, 0); this.coconut.scale.setScalar(1); }
  /** Eén slag op de grote trom, op het moment van aanroepen; 1 is zo hard als het kan. */
  drum(strength = 1) { this.kettle.hit(strength); audio.play('bonk', 0); }
  /** Vuurwerk boven de vulkaan en zoeklichten langs de hemel, tot het weer uit gaat. */
  fireworks(on: boolean) { if (on !== this.show >= 0) this.show = on ? 0 : -1; this.search.visible = on; }
  private shoot(dt: number, time: number) {
    this.sky.update(); if (this.show < 0) return;
    this.search.sweep(time); const was = this.show, now = was + dt / BEAT; this.show = now % LAST;
    for (const [beat, x, y, z, shape, size, main, side] of SHOW) if (beat >= was && beat < now) { this.sky.launch(V(x * 0.6, 2, z - 6).add(this.origin), V(x, y, z).add(this.origin), shape, size, main, side); audio.play('rocket', 0.5); }
  }

  private live(dt: number, time: number) {
    const { dusk } = this.kit.light, calm = reducedMotion(); this.audience.live(dt); this.kettle.live(dt);
    this.fire.visible = this.beams.visible = dusk > 0.03; this.fire.scale.y = dusk * (calm ? 1 : 1 + 0.12 * Math.sin(time * 9) + 0.08 * Math.sin(time * 14.3));
    // Alleen zolang hij op zijn kussen ligt: in iemands handen doet hij niets uit zichzelf
    const t = this.coconut.parent === this.place && this.coconut.position.equals(this.home) && !calm ? time % PROUD : 9, up = Math.min(1, t / LEAP), dip = Math.sin(Math.min(1, t / 0.12) * Math.PI) * 0.1, land = t > LEAP ? Math.exp(-(t - LEAP) * 7) * Math.cos((t - LEAP) * 22) * 0.13 : 0, squash = 1 - dip - land;
    this.nut.position.y = Math.sin(Math.PI * up) * 0.5; this.nut.rotation.y = up * Math.PI * 2; this.nut.scale.set(COCONUT / Math.sqrt(squash), COCONUT * squash, COCONUT / Math.sqrt(squash));
    const shine = Math.max(0, 1 - Math.abs(t - LEAP - 0.35) / 0.22); this.glint.visible = shine > 0; this.glint.scale.setScalar(shine || 1); this.glint.rotation.z = shine * 0.6;
  }
}
export const buildFinish = (kit: Kit) => new Finish(kit);
