import { Vector3 } from 'three';
import { clamp, smoothstep } from '../../core/noise';
import { BONE, BONES, type Body, type P3 } from './body';
import type { Moment } from './acts';
import { P, type Pose } from './pose';
import type { G } from './gestures';

/** Waar ogen of mond zitten: op bol `at` met straal `r` aan bot `on`, `yaw` en `pitch` vanuit recht vooruit; `roam` = hoe ver ze over de bol schuiven. */
export interface Feature {
  on: number; at: P3; r: number; yaw: number; pitch: number; w: number; h: number; roam: number;
  /** Buitenhoeken omlaag. Ogen die om een bolle kop heen liggen kijken van bovenaf anders boos zodra ze half dichtgaan. */
  slant?: number;
}

/** Alles wat het systeem van een soort moet weten. Zie de uitleg boven in `species/index.ts`. */
export interface Kind {
  /** Kruinhoogte, voor ballonnetjes en tikken. */
  tall: number;
  /** Vier kleurvarianten, elk met vak 1 tot en met 4. */
  looks: readonly (readonly [number, number, number, number])[];
  /** `at.x` = 0 zet beide ogen op dezelfde bol; anders heeft elk oog zijn eigen bol (steeltjes). */
  eye: Feature; mouth: Omit<Feature, 'yaw' | 'h' | 'slant'> | null;
  /** Linkerschouder, de hoek waarin de arm is geboetseerd, en het midden van de hand. Rechts is gespiegeld. */
  arm: { at: P3; hang: number; hand: P3 };
  /** Linkervoet op de grond, hoe hoog en hoe snel hij stapt, en hoe het lijf daarbij wiegt. Zonder voeten (`null`) glijdt hij. */
  foot: { x: number; z: number; lift: number; seconds: number; reach: number; roll: number; bob: number } | null;
  /** Hoe hij vooruitkomt: stap voor stap, zijwaarts met het gezicht naar de camera, of in sprongetjes. Glijden als `foot` ontbreekt. */
  gait: 'stap' | 'zij' | 'wip';
  /** Hoe snel hij leeft en loopt vergeleken met de rest (1 = gewoon). Een slak doet alles in slow motion. */
  tempo?: number; pace?: number;
  /** Zakt na een sprong nooit harder dan dit: een blad als parachute, een paar vleugels. */
  glide?: number;
  /** Gebaren die hij op zijn eigen manier doet; de rest doet hij zoals iedereen. */
  own?: Partial<typeof G>;
  /** Hoe ver het lijf zakt om op de grond te zitten, en om te drijven; straal van de schaduwvlek. */
  seat: number; deep: number; shade: number;
  /** Slaapt staand in plaats van zittend. */
  upright?: boolean;
  /** Verdwijnt en verschijnt via de grond als iemand `visible` omzet; `pose` speelt het op `r.dig`. */
  burrow?: boolean;
  /** Waar een hoed staat (en welk bot daaronder verdwijnt als hij de kruin bedekt), en waar iets op de buik hangt. */
  hat: { on: number; at: P3; tilt: number; size: number; hides?: number }; front: P3;
  /** Waar een trompet aan de mond komt; alleen nodig bij een lange snavel of snuit. */
  blow?: P3;
  build(b: Body): void;
  /** Zet een houding om in botten. `r.stand(p)` doet het gewone werk voor iemand met een hoofd, twee armen en twee voeten. `m` heeft de klok en de maat. */
  pose(r: Rig, p: Pose, m: Moment): void;
}

export const ROOT = BONES;
/** Hoe iets in de hand ligt: rechtop, of als gereedschap mee met de arm. */
export type Grip = 'recht' | 'mee';

/** Rekenbank voor botten: per bot drie rijen van een matrix. Eén exemplaar voor iedereen, dus zonder geheugen per beeld. */
export class Rig {
  readonly b = new Float64Array((BONES + 1) * 12);
  kind!: Kind;
  /** Van wie nu aan de beurt is: seconden sinds zijn vorige houding (1 = komt net in beeld), en twaalf getallen waarin zijn soort bijhoudt wat valt, rolt of naveert. */
  dt = 0; mem!: Float32Array;
  /** Er is om minder beweging gevraagd: wat uit zichzelf blijft bewegen, zoals een vlam of een zwevende wolk, houdt zich dan stil. */
  calm = false;
  /** Hij graaft (alleen met `burrow`): 0 = boven, tot 1 duikt hij weg, tot 2 komt hij op. */
  dig = 0;
  /** Zijn licht, zie `shine`: plek op het bot, straal (0 = geen), bot, en hoe ver vooruit het schijnt. */
  readonly lamp = new Float32Array(8);

  /** Zet de bewoner neer: alles hangt aan dit punt. */
  root(x: number, y: number, z: number, yaw: number, s: number) {
    const { b } = this, o = ROOT * 12, c = Math.cos(yaw) * s, n = Math.sin(yaw) * s;
    b[o] = c; b[o + 1] = 0; b[o + 2] = n; b[o + 3] = x; b[o + 4] = 0; b[o + 5] = s; b[o + 6] = 0; b[o + 7] = y; b[o + 8] = -n; b[o + 9] = 0; b[o + 10] = c; b[o + 11] = z;
  }

  /** bot = ouder × schuif `d` × draai (eerst scheef, dan knikken, dan draaien) × schaal, rond scharnier `at`. */
  joint(out: number, par: number, at: P3, nod = 0, turn = 0, tilt = 0, dx = 0, dy = 0, dz = 0, sx = 1, sy = 1, sz = 1) {
    const cx = Math.cos(nod), nx = Math.sin(nod), cy = Math.cos(turn), ny = Math.sin(turn), cz = Math.cos(tilt), nz = -Math.sin(tilt);
    this.set(out, par, at,
      (cy * cz + ny * nx * nz) * sx, (ny * nx * cz - cy * nz) * sy, ny * cx * sz,
      cx * nz * sx, cx * cz * sy, -nx * sz,
      (cy * nx * nz - ny * cz) * sx, (ny * nz + cy * nx * cz) * sy, cy * cx * sz, dx, dy, dz);
  }

  private set(out: number, par: number, at: P3, a: number, b: number, c: number, d: number, e: number, f: number, g: number, h: number, i: number, dx: number, dy: number, dz: number) {
    const m = this.b, q = par * 12, o = out * 12, [x, y, z] = at, tx = x + dx - a * x - b * y - c * z, ty = y + dy - d * x - e * y - f * z, tz = z + dz - g * x - h * y - i * z;
    for (let r = 0; r < 12; r += 4) {
      const p0 = m[q + r], p1 = m[q + r + 1], p2 = m[q + r + 2];
      m[o + r] = p0 * a + p1 * d + p2 * g; m[o + r + 1] = p0 * b + p1 * e + p2 * h; m[o + r + 2] = p0 * c + p1 * f + p2 * i; m[o + r + 3] = p0 * tx + p1 * ty + p2 * tz + m[q + r + 3];
    }
  }

  /** Romp: leunt en veert vanaf de grond. */
  body(p: Pose, pivot: P3 = GROUND) {
    const s = 1 + p[P.squash], w = 1 / Math.sqrt(s);
    this.joint(BONE.body, ROOT, pivot, p[P.lean], p[P.twist], p[P.roll], p[P.x], p[P.y], p[P.z], w, s, w);
  }

  /** Arm aan bot `par`: `up` vanaf hangend, `fore` van opzij naar voren, `long` extra lengte. */
  arm(out: number, par: number, side: 1 | -1, up: number, fore: number, long = 0) {
    const { at, hang } = this.kind.arm, a = side * (up - hang), t = -side * fore, ca = Math.cos(a), na = Math.sin(a), ct = Math.cos(t), nt = Math.sin(t);
    const s = 1 + long, w = 1 / Math.sqrt(s), x = side * Math.sin(hang), y = -Math.cos(hang), q = s - w, kx = w + x * x * q, k = x * y * q, ky = w + y * y * q;
    // draai(y) × draai(z) × rek langs de arm
    const r0 = ct * ca, r1 = -ct * na, r4 = na, r5 = ca, r8 = -nt * ca, r9 = nt * na;
    SHOULDER[0] = side * at[0]; SHOULDER[1] = at[1]; SHOULDER[2] = at[2];
    this.set(out, par, SHOULDER, r0 * kx + r1 * k, r0 * k + r1 * ky, nt * w, r4 * kx + r5 * k, r4 * k + r5 * ky, 0, r8 * kx + r9 * k, r8 * k + r9 * ky, ct * w, 0, 0, 0);
  }

  /** Voet op een vaste plek in de wereld, los van wat het lijf doet. */
  foot(out: number, side: 1 | -1, x: number, y: number, z: number, yaw: number, toe: number, s: number) {
    const { b } = this, f = this.kind.foot!, o = out * 12, cy = Math.cos(yaw) * s, ny = Math.sin(yaw) * s, ct = Math.cos(toe), nt = Math.sin(toe), rx = side * f.x, ry = 0.04, rz = f.z;
    b[o] = cy; b[o + 1] = ny * nt; b[o + 2] = ny * ct; b[o + 4] = 0; b[o + 5] = ct * s; b[o + 6] = -nt * s; b[o + 8] = -ny; b[o + 9] = cy * nt; b[o + 10] = cy * ct;
    b[o + 3] = x - b[o] * rx - b[o + 1] * ry - b[o + 2] * rz; b[o + 7] = y + ry * s - b[o + 5] * ry - b[o + 6] * rz; b[o + 11] = z - b[o + 8] * rx - b[o + 9] * ry - b[o + 10] * rz;
  }

  /** Los in de wereld, dus niet aan het lijf: punt `at` van het model komt op (x, y, z), en rolt daar `roll` omheen. */
  loose(out: number, at: P3, x: number, y: number, z: number, roll: number, s: number) {
    const { b } = this, o = out * 12, c = Math.cos(roll) * s, n = Math.sin(roll) * s;
    b[o] = s; b[o + 1] = b[o + 2] = b[o + 4] = b[o + 8] = 0; b[o + 5] = b[o + 10] = c; b[o + 6] = -n; b[o + 9] = n;
    b[o + 3] = x - s * at[0]; b[o + 7] = y - c * at[1] + n * at[2]; b[o + 11] = z - n * at[1] - c * at[2];
  }

  /** Veer in `mem[i]`, met zijn snelheid in `mem[i + 1]`: zwiept naar `goal` en schiet er even doorheen; `push` geeft er een duw aan. */
  spring(i: number, goal: number, stiff: number, damp: number, push = 0) {
    const { mem, dt } = this; if (dt > 0.5) { mem[i] = goal; mem[i + 1] = 0; }
    for (let left = Math.min(dt, 0.1); left > 1e-4; left -= 0.015) { const h = Math.min(left, 0.015); mem[i + 1] += ((goal - mem[i]) * stiff - mem[i + 1] * damp + push) * h; mem[i] += mem[i + 1] * h; }
    return mem[i];
  }

  /** Waar punt `at` van een bot nu is. */
  where(bone: number, at: P3, row: 0 | 1 | 2) { const { b } = this, o = bone * 12 + row * 4; return b[o] * at[0] + b[o + 1] * at[1] + b[o + 2] * at[2] + b[o + 3]; }

  /** Geeft licht zodra het schemert: een gloed rond punt `at` van een bot, en een warme plas van `radius` op de grond eronder, of `ahead` ervoor zoals bij een zaklamp. */
  shine(bone: number, at: P3, radius: number, ahead = 0) { const { lamp } = this; lamp.set(at); lamp[3] = radius; lamp[4] = bone; lamp[5] = ahead; }

  /** Gewone bouw: hoofd op `neck`, twee armen aan de romp. De voeten zet het systeem zelf neer. */
  stand(p: Pose, neck: P3) {
    this.body(p);
    this.joint(BONE.head, BONE.body, neck, p[P.nod], p[P.turn], p[P.tilt], 0, p[P.neck], 0);
    this.arm(BONE.armL, BONE.body, 1, p[P.upL], p[P.foreL], p[P.longL]); this.arm(BONE.armR, BONE.body, -1, p[P.upR], p[P.foreR], p[P.longR]);
  }

  /** Ogen en mond schuiven over hun bol naar waar iemand kijkt. */
  face(p: Pose) {
    const { eye, mouth } = this.kind;
    // Omhoog kijken gaat minder ver dan omlaag: boven de ogen zit bijna altijd een rand, muts of wenkbrauw.
    const down = p[P.gazeY] * (p[P.gazeY] < 0 ? 0.42 : 0.8);
    for (const side of SIDES) this.feature(side > 0 ? BONE.eyeL : BONE.eyeR, eye, side, side * eye.yaw + p[P.gazeX] * eye.roam, eye.pitch - down * eye.roam, 0, eye.w, eye.h, eye.w * 0.42, side * (eye.slant ?? 0));
    if (mouth) this.feature(BONE.mouth, mouth, 1, p[P.gazeX] * mouth.roam, mouth.pitch - down * mouth.roam, 0.012, mouth.w, mouth.w, mouth.w * mouth.w / (2 * mouth.r));
  }
  private feature(out: number, f: { on: number; at: P3; r: number }, side: number, yaw: number, pitch: number, lift: number, sx: number, sy: number, sz: number, tilt = 0) {
    const c = Math.cos(pitch), r = f.r + lift;
    SHOULDER[0] = 0; SHOULDER[1] = 0; SHOULDER[2] = 0;
    this.joint(out, f.on, SHOULDER, -pitch, yaw, tilt, side * f.at[0] + Math.sin(yaw) * c * r, f.at[1] + Math.sin(pitch) * r, f.at[2] + Math.cos(yaw) * c * r, sx, sy, sz);
  }

  hat(covers: boolean) {
    const { on, at, tilt, size, hides } = this.kind.hat;
    if (covers && hides !== undefined) for (let i = hides * 12; i < hides * 12 + 12; i += 4) { const { b } = this; b[i + 3] = b[on * 12 + i % 12] * at[0] + b[on * 12 + i % 12 + 1] * at[1] + b[on * 12 + i % 12 + 2] * at[2] + b[on * 12 + i % 12 + 3]; b[i] = b[i + 1] = b[i + 2] = 0; }
    // Met `on: BONE.hat` heeft de soort hem in `pose` zelf al neergezet.
    if (on === BONE.hat) return;
    SHOULDER[0] = 0; SHOULDER[1] = 0; SHOULDER[2] = 0; this.joint(BONE.hat, on, SHOULDER, tilt, 0, 0, at[0], at[1], at[2], size, size, size);
  }

  /** Hand die iets vasthoudt. Rechtop volgt het de romp, met `dip` en `swing`; `mee` steekt het haaks uit de vuist. */
  hand(out: number, side: 1 | -1, grip: Grip, p: Pose, s: number) {
    const { b } = this, arm = (side > 0 ? BONE.armL : BONE.armR) * 12, o = out * 12, [hx, y, z] = this.kind.arm.hand, x = hx * side, { hang } = this.kind.arm;
    if (grip === 'recht') { SHOULDER[0] = 0; SHOULDER[1] = 0; SHOULDER[2] = 0; this.joint(out, ROOT, SHOULDER, p[P.dip] + p[P.lean] * 0.5, 0, p[P.swing] * side * -1 + p[P.roll] * 0.5); }
    else {
      // Steel haaks op de arm, slagkant van het lijf af.
      const dx = side * Math.sin(hang), dy = -Math.cos(hang), tx = side * Math.cos(hang), ty = Math.sin(hang);
      for (let r = 0; r < 12; r += 4) {
        const a0 = b[arm + r], a1 = b[arm + r + 1], a2 = b[arm + r + 2], cd = Math.cos(p[P.dip]), nd = Math.sin(p[P.dip]), dir = a0 * dx + a1 * dy, stick = a0 * tx + a1 * ty;
        b[o + r] = a2 * side * -1; b[o + r + 1] = stick * cd + dir * nd; b[o + r + 2] = dir * cd - stick * nd;
      }
      for (let c = 0; c < 3; c++) { const len = Math.hypot(b[o + c], b[o + c + 4], b[o + c + 8]) || 1, k = s / len; b[o + c] *= k; b[o + c + 4] *= k; b[o + c + 8] *= k; }
    }
    for (let r = 0; r < 12; r += 4) b[o + r + 3] = b[arm + r] * x + b[arm + r + 1] * y + b[arm + r + 2] * z + b[arm + r + 3];
  }
  /** Brengt de hand van een arm naar punt `at` van bot `to`: de arm draait om zijn schouder en rekt wat mee. Is hij net heel ergens anders (zwaaien), dan laat hij los. */
  reach(side: 1 | -1, to: number, at: P3) {
    const { b } = this, { at: [x, y, z], hand } = this.kind.arm, arm = side > 0 ? BONE.armL : BONE.armR, o = arm * 12;
    this.point(FROM, arm, side * x, y, z); this.point(HAND, arm, side * hand[0], hand[1], hand[2]).sub(FROM); this.point(GOAL, to, ...at).sub(FROM);
    const far = GOAL.length() / HAND.length(), hold = smoothstep(0, 0.5, HAND.normalize().dot(GOAL.normalize())), s = 1 + (clamp(far, 0.7, 1.4) - 1) * hold, w = 1 / Math.sqrt(s);
    GOAL.lerp(HAND, 1 - hold).normalize(); AXIS.crossVectors(HAND, GOAL); const bend = 1 / (1 + HAND.dot(GOAL));
    for (let i = o; i < o + 3; i++) {
      COLUMN.set(b[i], b[i + 4], b[i + 8]); HAND.crossVectors(AXIS, COLUMN); COLUMN.add(HAND).addScaledVector(HAND.crossVectors(AXIS, HAND), bend);
      COLUMN.multiplyScalar(w).addScaledVector(GOAL, COLUMN.dot(GOAL) * (s / w - 1)); b[i] = COLUMN.x; b[i + 4] = COLUMN.y; b[i + 8] = COLUMN.z;
    }
    for (let r = 0; r < 3; r++) { const q = o + r * 4; b[q + 3] = FROM.getComponent(r) - b[q] * side * x - b[q + 1] * y - b[q + 2] * z; }
  }
  private point(out: Vector3, bone: number, x: number, y: number, z: number) { const { b } = this, o = bone * 12; return out.set(b[o] * x + b[o + 1] * y + b[o + 2] * z + b[o + 3], b[o + 4] * x + b[o + 5] * y + b[o + 6] * z + b[o + 7], b[o + 8] * x + b[o + 9] * y + b[o + 10] * z + b[o + 11]); }

  /** Iets op de buik, of voor de mond: dan schuin opzij, zodat je een trompet ook van voren herkent en de ogen vrij blijven. */
  front(mouth: boolean, p: Pose) {
    const { front, mouth: m, eye, blow } = this.kind;
    SHOULDER[0] = 0; SHOULDER[1] = 0; SHOULDER[2] = 0;
    if (mouth) { const f = m ?? eye; this.joint(BONE.front, f.on, SHOULDER, p[P.dip] + 0.05, 0.95, 0, 0, blow ? blow[1] : f.at[1] + Math.sin(m ? f.pitch : f.pitch - 0.45) * f.r, blow ? blow[2] : f.at[2] + Math.cos(f.pitch) * f.r); }
    else this.joint(BONE.front, BONE.body, SHOULDER, p[P.dip], 0, 0, front[0], front[1], front[2]);
  }
}
const FROM = new Vector3(), HAND = new Vector3(), GOAL = new Vector3(), AXIS = new Vector3(), COLUMN = new Vector3();
const GROUND: P3 = [0, 0, 0], SHOULDER: [number, number, number] = [0, 0, 0], SIDES = [1, -1] as const;
