import { Group, Mesh, Vector3, type Object3D } from 'three';
import { audio } from '../core/audio';
import { clamp } from '../core/noise';
import type { Kit } from './kit';
import type { Act, Hat, Hold, Resident, Species } from './life';
import { MAT } from './materials';
import { PORCELAIN } from './models/craft';
import { goldenCoconut } from './models/gate';
import { Fireworks, type Sky } from './models/light';
import { gate, KETTLE, kettle, letters, PLINTH, plinth, podium, ROWS, stand, STEP, TOP, TOWER, type Bench } from './places/top/theater';
import { BLUE, GREEN, ORANGE, RED, TEAL, VIOLET, WHITE, YELLOW } from './props';
import { V } from './sculpt';
import { Joiner } from './stationKit';

/** Plek voor een held bij het podium, en waar hij naar kijkt (0 = naar de spelcamera). */
export interface Spot { readonly at: Vector3; readonly yaw: number }
/** Eén bezoeker: zijn plek op de bank, vanaf welke drukte hij er is, en wanneer hij het niet meer houdt en opstaat. */
interface Guest { who: Resident; seat: Vector3; stand: Vector3; wild: Act; up: number; here: number }

const COCONUT = 0.62;
const TRIBUNES = [{ x: -7.3, z: 2.4, ry: 0.62, w: 6.6, y: 0.35, hex: TEAL }, { x: 7, z: 3, ry: -0.62, w: 6.2, y: 1.5, hex: BLUE }];
const CAST: readonly Species[] = ['kokko', 'zaadje', 'kokko', 'pinguin', 'krab', 'kokko', 'zaadje', 'mol', 'schaap', 'kokko', 'pinguin', 'zeehond', 'zaadje'];
const WILD: readonly Act[] = ['cheer', 'dance', 'cheer', 'clap', 'wave'], HATS: readonly Hat[] = ['geen', 'feestmuts', 'geen', 'geen', 'strohoed', 'geen', 'bloem'], HOLDS: readonly Hold[] = ['geen', 'geen', 'vlag', 'geen', 'geen', 'ijsje', 'geen', 'geen', 'ballon'];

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
  private readonly place; private readonly guests: Guest[] = []; private readonly home: Vector3; private readonly skin: Mesh;
  private full = 0; private beat = 9; private power = 0;
  private readonly sky = new Fireworks(); private show = -1; private readonly origin: Vector3;

  constructor(private readonly kit: Kit) {
    const end = kit.map.positions[kit.map.board.finish], o = V(end.x, end.y, end.z - 6.6), b: Bench = { j: new Joiner(), gold: new Joiner(), lit: new Joiner() }, p = this.place = kit.place(o.x, o.z, 13, { y: o.y + 5 });
    this.origin = o; const at = (x: number, y: number, z: number) => V(x, y, z).add(o), ground = (x: number, z: number) => at(x, 0, z).setY(kit.terrain.height(o.x + x, o.z + z));
    podium(b); plinth(b); gate(b); for (const t of TRIBUNES) stand(b, t, t.w, t.hex);
    const drum = ground(-5.2, 5.2).sub(o); kettle(b, drum);
    for (const [bench, mat] of [[b.j, MAT.prop], [b.gold, MAT.gold], [b.lit, MAT.lamp]] as const) { const m = new Mesh(bench.build(), mat); m.position.copy(o); m.castShadow = mat !== MAT.lamp; m.receiveShadow = true; p.add(m); }
    const word = new Mesh(letters('FINISH', 1.62, WHITE), MAT.prop); word.position.copy(at(0, 8.93, TOWER.z + 1.02)); word.rotation.x = -0.06; p.add(word);
    const skin = new Joiner(); skin.turned([[KETTLE.r - 0.02, 0], [KETTLE.r - 0.3, 0.03], [0, 0.04]], WHITE, {}, 32); this.skin = new Mesh(skin.build(), MAT.prop); this.skin.position.copy(o).add(drum).y += KETTLE.y; p.add(this.skin);

    const nut = new Mesh(goldenCoconut(), PORCELAIN); nut.scale.setScalar(COCONUT); nut.castShadow = true; this.coconut.add(nut);
    this.home = at(0, PLINTH.y, PLINTH.z); this.reset();
    this.spots = [{ at: at(0, TOP, 1.5), yaw: 0 }, { at: ground(-2.7, 4.6), yaw: 0.9 }, { at: ground(2.7, 4.6), yaw: -0.9 }, { at: ground(4.6, 5.2), yaw: -0.8 }];
    this.seats(at);
    p.animate((dt) => this.live(dt)); kit.scene.add(this.sky); kit.animate((dt) => this.shoot(dt));
  }
  private seats(at: (x: number, y: number, z: number) => Vector3) {
    TRIBUNES.forEach((t, k) => {
      const c = Math.cos(t.ry), s = Math.sin(t.ry), put = (x: number, y: number, z: number) => at(t.x + x * c + z * s, t.y + y, t.z - x * s + z * c);
      for (let r = 0; r < ROWS; r++) for (let i = 0; i < 7; i++) {
        const n = this.guests.length, x = (i - 3) * (t.w - 0.8) / 6.4 + (r % 2 ? 0.16 : -0.1), seat = put(x, r * STEP.high + STEP.seat, -r * STEP.deep - 0.14), stand = put(x, r * STEP.high, -r * STEP.deep + 0.24), chance = (n * 0.618 + k * 0.31) % 1;
        const who = this.kit.life.add(CAST[(n * 5 + k) % CAST.length], { at: seat, yaw: t.ry + (chance - 0.5) * 0.3, act: 'sit', scale: 0.86, look: n, hat: HATS[n % HATS.length], hold: HOLDS[(n * 4 + k) % HOLDS.length] }); who.visible = false;
        this.guests.push({ who, seat, stand, wild: WILD[n % WILD.length], up: 0.5 + chance * 0.42, here: (r + chance) / ROWS * 0.86 + 0.02 });
      }
    });
  }

  /** Hoe vol en hoe opgewonden het is: van een lege tribune (0) tot iedereen op de banken (1). */
  crowd(k: number) { this.full = clamp(k); if (!this.place.visible) for (const g of this.guests) this.settle(g); }
  private settle(g: Guest) {
    const up = this.full > g.up; g.who.visible = this.full >= g.here;
    g.who.act = up ? g.wild : 'sit'; g.who.position.copy(up ? g.stand : g.seat);
  }
  /** Legt de kokosnoot terug op zijn kussen. */
  reset() { this.place.add(this.coconut); this.coconut.position.copy(this.home); this.coconut.rotation.set(0, 0, 0); this.coconut.scale.setScalar(1); }
  /** Eén slag op de grote trom; 1 is zo hard als het kan. */
  drum(strength = 1) { this.beat = 0; this.power = clamp(strength); audio.play('bonk', 0); }
  /** Vuurwerk boven de vulkaan, tot het weer uit gaat. */
  fireworks(on: boolean) { if (on !== this.show >= 0) this.show = on ? 0 : -1; }
  private shoot(dt: number) {
    this.sky.update(); if (this.show < 0) return;
    const was = this.show, now = was + dt / BEAT; this.show = now % LAST;
    for (const [beat, x, y, z, shape, size, main, side] of SHOW) if (beat >= was && beat < now) { const to = V(x, y, z).add(this.origin); this.sky.launch(V(x * 0.6, 2, z - 6).add(this.origin), to, shape, size, main, side); audio.play('rocket', 0.5); }
  }

  private live(dt: number) {
    for (const g of this.guests) this.settle(g);
    this.beat += dt; this.skin.scale.set(1, 1 + Math.cos(this.beat * 46) * Math.exp(-this.beat * 7) * 7 * this.power, 1);
  }
}
export const buildFinish = (kit: Kit) => new Finish(kit);
