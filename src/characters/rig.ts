import { Euler, Quaternion, Vector3, type Bone, type Object3D, type SkinnedMesh } from 'three';
import { AT, BONES, Clip, LIMBS, type ClipDef, type Frame, type Joint, type Spots } from './poses';
import type { CharacterDef } from './roster';

export const SIDES = ['L', 'R'] as const;
export type Side = (typeof SIDES)[number];
type Limb = 'shoulder' | 'arm' | 'forearm' | 'hand' | 'thigh' | 'shin' | 'foot';

/** Alles wat exemplaren van hetzelfde personage delen: het skelet in ruststand en de maten die uit het model zelf komen. */
export interface Template {
  scene: Object3D; names: string[];
  /** Nummer van het bot van elk gewricht, en nog eens per kant. */
  joints: Record<Joint, number>; limbs: Record<Side, Record<Limb, number>>;
  /** Stand van elk bot in rust, en die van zijn ouder omgekeerd: daarmee reken je een draaiing rond de assen van het personage om naar het bot. */
  world: Quaternion[]; unparent: Quaternion[];
  /** Plek van elk bot in modelruimte, en ten opzichte van zijn ouder. */
  at: Vector3[]; local: Vector3[];
  /** Beenlengte, afstand van heup naar zitvlak, en de palm ten opzichte van de pols. */
  leg: number; seat: number; palm: Record<Side, Vector3>;
  /** Bal en hiel van de voet, gemeten vanaf de enkel. */
  ball: number; heel: number;
  spots: Spots;
  chains: { wingL: number[]; wingR: number[]; tail: number[]; gillL: number[]; gillR: number[]; fingersL: number[]; fingersR: number[] };
  /** Bewegingen die al voor dit lijf zijn uitgewerkt, gewoon en in spiegelbeeld. */
  clips: [Map<ClipDef, Clip>, Map<ClipDef, Clip>];
}
/** Een beweging op maat van dit lijf. */
export function clipOf(t: Template, def: ClipDef, other = false) {
  const made = t.clips[other ? 1 : 0]; let c = made.get(def);
  if (!c) made.set(def, c = new Clip(def, t.spots, other));
  return c;
}

/** Meet een model op. `mesh` staat nog in de ruststand van het bestand. */
export function measure(scene: Object3D, mesh: SkinnedMesh, bones: Bone[], def: CharacterDef): Template {
  const names = bones.map((b) => b.name), find = (n: string) => { const i = names.indexOf(n); if (i < 0) throw new Error(`Bot ${n} ontbreekt in het skelet`); return i; };
  const joints = Object.fromEntries(Object.entries(BONES).map(([j, n]) => [j, find(`mixamorig${n}`)])) as Record<Joint, number>;
  const limbs = Object.fromEntries(SIDES.map((s) => [s, Object.fromEntries((['shoulder', 'arm', 'forearm', 'hand', 'thigh', 'shin', 'foot'] as const).map((l) => [l, joints[`${l}${s}`]]))])) as Template['limbs'];
  const at = bones.map((b) => b.getWorldPosition(new Vector3())), world = bones.map((b) => b.getWorldQuaternion(new Quaternion())), parent = bones.map((b) => b.parent!.getWorldQuaternion(new Quaternion()));

  // Elk hoekpunt hoort bij het bot dat er het hardst aan trekt.
  const { position: pos, skinIndex, skinWeight } = mesh.geometry.attributes, slot = mesh.skeleton.bones.map((b) => bones.indexOf(b)), cloud: { p: Vector3; bone: string }[] = [];
  for (let i = 0; i < pos.count; i++) {
    let best = 0; for (let k = 1; k < 4; k++) if (skinWeight.getComponent(i, k) > skinWeight.getComponent(i, best)) best = k;
    cloud.push({ p: new Vector3().fromBufferAttribute(pos, i), bone: names[slot[skinIndex.getComponent(i, best)]].replace('mixamorig', '') });
  }
  const part = (re: RegExp) => cloud.filter((c) => re.test(c.bone)).map((c) => c.p), mean = (ps: Vector3[]) => ps.reduce((s, p) => s.add(p), new Vector3()).divideScalar(Math.max(1, ps.length));
  const foot = part(/^LeftFoot|^LeftToe/), ankle = at[joints.footL], hips = at[joints.hips];
  const palm = Object.fromEntries(SIDES.map((s) => [s, mean(part(s === 'L' ? /^LeftHand/ : /^RightHand/)).sub(at[joints[`hand${s}`]])])) as Record<Side, Vector3>;

  // Aanraakplekken: hoe ver de huid daar naar voren of opzij steekt.
  const head = part(/^Head/), body = part(/^(Hips|Spine)/), within = (ps: Vector3[], test: (p: Vector3) => boolean, pick: (p: Vector3) => number) => ps.reduce((m, p) => (test(p) ? Math.max(m, pick(p)) : m), 0);
  const front = (ps: Vector3[], x: number, y: number) => within(ps, (p) => Math.abs(Math.abs(p.x) - x) < 0.06 && Math.abs(p.y - y) < 0.05, (p) => p.z), aside = (ps: Vector3[], y: number, z: number) => within(ps, (p) => Math.abs(p.y - y) < 0.05 && Math.abs(p.z - z) < 0.07, (p) => p.x);
  const { eyeL: [ex, ey, , ry], mouth: [, my] } = def.face, chest = at[joints.armL].y, on = (ps: Vector3[], x: number, y: number, gap: number, by: number) => [x, y, front(ps, x, y) + gap, by] as const;
  const spots: Spots = {
    kin: on(head, 0.08, my - 0.085, 0.05, 1), mond: on(head, 0.05, my, 0.07, 1), wang: on(head, ex + 0.08, my + 0.03, 0.05, 1), neus: on(head, 0.03, (my + ey) / 2, 0.06, 1),
    slaap: on(head, ex + 0.1, ey + ry * 1.2, 0.04, 1), helm: [aside(head, ey + 0.12, 0.08) + 0.03, ey + 0.12, 0.1, 1],
    buik: on(body, 0.13, hips.y + 0.12, 0.05, -1), heup: [aside(body, hips.y + 0.1, 0.06) + 0.05, hips.y + 0.1, 0.1, -1], riem: on(body, 0.17, chest - 0.04, 0.05, 0), klap: [0.025, chest - 0.06, front(body, 0.05, chest - 0.06) + 0.2, 0],
    knie: [0.2, at[joints.shinL].y + 0.05, 0.2, -1], pols: [0.02, chest - 0.1, front(body, 0.05, chest - 0.1) + 0.16, 0], paal: [0.11, chest, 0.45, 0],
  };
  const { bones: extra = {} } = def, chain = (list?: string[]) => (list ?? []).map(find), fingers = (s: string) => names.flatMap((n, i) => (new RegExp(`${s}Hand(Index|Middle|Ring)[12]$`).test(n) ? [i] : []));
  return {
    scene, names, joints, limbs, world, unparent: parent.map((q) => q.clone().invert()), at, local: bones.map((b) => b.position.clone()),
    leg: at[joints.thighL].distanceTo(at[joints.shinL]) + at[joints.shinL].distanceTo(ankle), palm,
    seat: hips.y - part(/^Hips/).reduce((m, p) => Math.min(m, p.y), 9), ball: foot.reduce((m, p) => Math.max(m, p.z), -9) * 0.72 - ankle.z, heel: foot.reduce((m, p) => Math.min(m, p.z), 9) * 0.8 - ankle.z,
    spots, chains: { wingL: chain(extra.wingL), wingR: chain(extra.wingR), tail: chain(extra.tail), gillL: chain(extra.gillL), gillR: chain(extra.gillR), fingersL: fingers('Left'), fingersR: fingers('Right') },
    clips: [new Map(), new Map()],
  };
}

const e = new Euler(), Q1 = new Quaternion(), Q2 = new Quaternion(), U = new Vector3(), H = new Vector3(), VA = new Vector3(), VE = new Vector3(), M = new Vector3(), N = new Vector3(), G = new Vector3(), K = new Vector3(), OE = new Vector3();
const turn = (q: Quaternion, x: number, y: number, z: number) => q.setFromEuler(e.set(x, y, z, 'ZYX'));

/** Stand van een vleugel: omhoog, naar achteren gevouwen, punt omhoog, en grootte. */
export interface Wing { raise: number; fold: number; tip: number; grow: number }

/** Beweegt het skelet van één exemplaar: eerst de romp, daarna armen en benen naar hun doel. */
export class Puppet {
  /** Draaiing ten opzichte van de ruststand, en plek, per bot in de ruimte van het personage. */
  private turned: Quaternion[]; private spot: Vector3[];
  private root = new Quaternion(); private sole = new Quaternion(); private wrist = new Quaternion();
  /** Uitslag van vleugels, staart (omhoog en opzij, per bot) en kieuwen, na de veren. */
  readonly loose = { wingL: { raise: 0, fold: 0, tip: 0, grow: 1 } as Wing, wingR: { raise: 0, fold: 0, tip: 0, grow: 1 } as Wing, tail: [{ up: 0, side: 0 }, { up: 0, side: 0 }, { up: 0, side: 0 }], gills: 0 };

  constructor(private t: Template, private bones: Bone[]) { this.turned = bones.map(() => new Quaternion()); this.spot = bones.map(() => new Vector3()); }

  /** Plek van een bot in modelruimte na `solve`. */
  where(bone: number) { return this.spot[bone]; }

  /** Hangt bot `i` aan bot `from`, gedraaid met de hoeken op plek `k` van de houding. */
  private chain(i: number, from: number, f: Frame, k: number) {
    const { t, turned, spot } = this, up = turned[from];
    turn(Q1, f[k], f[k + 1], f[k + 2]);
    spot[i].copy(t.at[i]).sub(t.at[from]).applyQuaternion(up).add(spot[from]);
    turned[i].copy(up).multiply(Q1); this.set(i, Q1);
  }
  /** Schrijft een draaiing rond de assen van het personage naar het bot. */
  private set(i: number, d: Quaternion) { this.bones[i].quaternion.copy(this.t.unparent[i]).multiply(d).multiply(this.t.world[i]); }
  /** Zet een bot recht vanuit de standen van hem en zijn ouder in de ruimte van het personage. */
  private pin(i: number, from: number) { this.set(i, Q1.copy(this.turned[from]).invert().multiply(this.turned[i])); }
  private stretch(i: number, by: number) { this.bones[i].position.copy(this.t.local[i]).multiplyScalar(by); }

  /** Buigt twee botten zo dat het uiteinde `end` op `goal` komt; wat te ver weg is, wordt een beetje opgerekt. Geeft de rek. */
  private bend(a: Vector3, upper: Quaternion, lower: Quaternion, mid: Vector3, end: Vector3, goal: Vector3, pole: Vector3 | null, max: number) {
    VA.copy(mid).applyQuaternion(upper); VE.copy(end).applyQuaternion(lower);
    let la = VA.length(), le = VE.length(); U.copy(goal).sub(a); const far = U.length(); U.divideScalar(Math.max(far, 1e-5));
    const s = Math.min(max, Math.max(1, far / ((la + le) * 0.998))); la *= s; le *= s;
    const d = Math.max(Math.abs(la - le) + 1e-4, Math.min(far, (la + le) * 0.9995)), x = (la * la - le * le + d * d) / (2 * d), y = Math.sqrt(Math.max(0, la * la - x * x));
    H.copy(pole ?? VA); H.addScaledVector(U, -H.dot(U)); if (H.lengthSq() < 1e-8) H.set(0, 0, 1).addScaledVector(U, -U.z); H.normalize();
    M.copy(U).multiplyScalar(x).addScaledVector(H, y); N.copy(U).multiplyScalar(d).sub(M).normalize(); M.normalize();
    Q1.setFromUnitVectors(VA.normalize(), M); upper.premultiply(Q1); lower.premultiply(Q1);
    Q2.setFromUnitVectors(VE.normalize().applyQuaternion(Q1), N); lower.premultiply(Q2);
    return s;
  }

  /** Een aanraakplek die met bot `i` meebeweegt; `r` = plek van het reikkanaal. */
  private touch(out: Vector3, i: number, f: Frame, r: number) { return out.set(f[r + 1], f[r + 2], f[r + 3]).sub(this.t.at[i]).applyQuaternion(this.turned[i]).add(this.spot[i]); }

  private arm(s: Side, f: Frame) {
    const { t, turned, spot } = this, c = LIMBS[s], { shoulder, arm, forearm, hand } = t.limbs[s], r = c.reach, w = Math.min(1, f[r]);
    this.chain(shoulder, t.joints.chest, f, c.shoulder); this.chain(arm, shoulder, f, c.arm); this.chain(forearm, arm, f, c.forearm); this.chain(hand, forearm, f, c.hand);
    // Een geheven arm rekt uit: anders komen de handen niet voorbij zo'n groot hoofd.
    const high = VE.copy(t.at[forearm]).sub(t.at[arm]).normalize().applyQuaternion(turned[arm]).y; let long = 1 + 0.5 * Math.min(1, Math.max(0, (high + 0.1) * 1.2));
    if (w > 0.001) {
      // De plek beweegt mee met heup, borst of hoofd.
      const on = f[r + 4]; this.touch(G, t.joints.chest, f, r); if (Math.abs(on) > 0.001) G.lerp(this.touch(K, on > 0 ? t.joints.head : t.joints.hips, f, r), Math.abs(on));
      turn(this.wrist, f[c.hand], f[c.hand + 1], f[c.hand + 2]);
      OE.copy(t.palm[s]).applyQuaternion(this.wrist).add(t.at[hand]).sub(t.at[forearm]);
      G.lerp(VE.copy(OE).applyQuaternion(turned[forearm]).add(spot[forearm]), 1 - w);
      long += (this.bend(spot[arm], turned[arm], turned[forearm], VA.copy(t.at[forearm]).sub(t.at[arm]), OE, G, null, 1.42) - long) * w;
      this.pin(arm, shoulder); this.pin(forearm, arm); turned[hand].copy(turned[forearm]).multiply(this.wrist);
    }
    this.stretch(forearm, long); this.stretch(hand, long);
    const curl = f[c.fist] * (s === 'L' ? -1.05 : 1.05);
    for (const i of t.chains[s === 'L' ? 'fingersL' : 'fingersR']) this.set(i, turn(Q1, 0, 0, curl));
  }

  private leg(s: Side, f: Frame) {
    const { t, turned, spot } = this, c = LIMBS[s], { thigh, shin, foot } = t.limbs[s], hips = turned[t.joints.hips], ankle = t.at[foot], pitch = f[c.sole], yaw = f[c.sole + 1], pivot = pitch > 0 ? t.ball : t.heel;
    spot[thigh].copy(t.at[thigh]).sub(t.at[t.joints.hips]).applyQuaternion(hips).add(spot[t.joints.hips]);
    // Tenen of hiel blijven op de grond als de voet afrolt.
    turn(Q1, 0, yaw, 0); this.sole.copy(Q1).multiply(turn(Q2, pitch, 0, f[c.sole + 2]));
    G.set(0, 0, pivot).applyQuaternion(Q1).add(K.set(0, ankle.y, -pivot).applyQuaternion(this.sole));
    G.x += ankle.x + f[c.foot] * t.leg; G.y += f[c.foot + 1] * t.leg; G.z += ankle.z + f[c.foot + 2] * t.leg;
    turned[thigh].copy(hips); turned[shin].copy(hips);
    const out = f[c.knee] * (s === 'L' ? 1 : -1) + yaw * 0.5; K.set(Math.sin(out), 0.05, Math.cos(out)).applyQuaternion(hips);
    const long = this.bend(spot[thigh], turned[thigh], turned[shin], VA.copy(t.at[shin]).sub(t.at[thigh]), OE.copy(ankle).sub(t.at[shin]), G, K, 1.45);
    turned[foot].copy(this.sole); this.pin(thigh, t.joints.hips); this.pin(shin, thigh); this.pin(foot, shin);
    this.stretch(shin, long); this.stretch(foot, long);
    spot[foot].copy(G);
  }

  private wing(s: Side) {
    const { t: { chains }, loose } = this, left = s === 'L', { raise, fold, tip, grow } = left ? loose.wingL : loose.wingR, wing = left ? chains.wingL : chains.wingR, gill = left ? chains.gillL : chains.gillR, k = left ? 1 : -1;
    if (wing.length) this.bones[wing[0]].scale.setScalar(grow);
    for (let n = 0; n < wing.length; n++) this.set(wing[n], n === 0 ? turn(Q1, 0, fold * k, raise * k) : n === 1 ? turn(Q1, 0, fold * 0.7 * k, tip * k) : turn(Q1, 0, fold * 0.3 * k, (tip * 0.5 - fold * 0.35) * (3 - n) * k));
    for (let n = 0; n < gill.length; n++) this.set(gill[n], turn(Q1, 0, 0, loose.gills * (1.15 - n * 0.3) * k));
  }

  /** Zet het skelet in houding `f`. */
  solve(f: Frame) {
    const { t, bones, turned, spot, loose } = this, { hips, spine, chest, neck, head } = t.joints, { tail } = t.chains, m = AT.move, h = AT.hips;
    turn(this.root, f[AT.lean], 0, f[AT.lean + 1]); turn(Q2, f[h], f[h + 1], f[h + 2]); turned[hips].copy(this.root).multiply(Q2); this.set(hips, turned[hips]);
    // De heup hangt in een groep zonder eigen draaiing; de verplaatsing kan dus rechtstreeks.
    spot[hips].copy(t.at[hips]).add(G.set(f[m], f[m + 1], f[m + 2]).multiplyScalar(t.leg)).applyQuaternion(this.root); bones[hips].position.copy(spot[hips]);
    this.chain(spine, hips, f, AT.spine); this.chain(chest, spine, f, AT.chest); this.chain(neck, chest, f, AT.neck); this.chain(head, neck, f, AT.head);
    for (const s of SIDES) { this.arm(s, f); this.leg(s, f); this.wing(s); }
    for (let n = 0; n < tail.length; n++) this.set(tail[n], turn(Q1, loose.tail[n].up, -loose.tail[n].side, 0));
  }
}
