import { Euler, Quaternion, Vector3, type Bone, type Object3D, type SkinnedMesh } from 'three';
import { AT, BONES, Clip, type Channel, type ClipDef, type Frame, type Joint, type Spots } from './poses';
import type { CharacterDef } from './roster';

export const SIDES = ['L', 'R'] as const;
export type Side = (typeof SIDES)[number];

/** Alles wat exemplaren van hetzelfde personage delen: het skelet in ruststand en de maten die uit het model zelf komen. */
export interface Template {
  scene: Object3D; names: string[]; joints: Record<Joint, number>;
  /** Draaiing van elk bot in rust, en de stand van zijn ouder: daarmee reken je een draaiing rond de assen van het personage om naar het bot. */
  rest: Quaternion[]; parent: Quaternion[];
  /** Hetzelfde in modelruimte, met de plek van elk gewricht erbij. */
  world: Quaternion[]; unparent: Quaternion[]; at: Vector3[]; local: Vector3[];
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
    scene, names, joints, rest: bones.map((b) => b.quaternion.clone()), parent, world, unparent: parent.map((q) => q.clone().invert()), at, local: bones.map((b) => b.position.clone()),
    leg: at[joints.thighL].distanceTo(at[joints.shinL]) + at[joints.shinL].distanceTo(ankle), palm,
    seat: hips.y - part(/^Hips/).reduce((m, p) => Math.min(m, p.y), 9), ball: foot.reduce((m, p) => Math.max(m, p.z), -9) * 0.72 - ankle.z, heel: foot.reduce((m, p) => Math.min(m, p.z), 9) * 0.8 - ankle.z,
    spots, chains: { wingL: chain(extra.wingL), wingR: chain(extra.wingR), tail: chain(extra.tail), gillL: chain(extra.gillL), gillR: chain(extra.gillR), fingersL: fingers('Left'), fingersR: fingers('Right') },
    clips: [new Map(), new Map()],
  };
}

const e = new Euler(), Q1 = new Quaternion(), Q2 = new Quaternion(), U = new Vector3(), H = new Vector3(), VA = new Vector3(), VE = new Vector3(), M = new Vector3(), N = new Vector3(), G = new Vector3(), K = new Vector3(), OE = new Vector3();
const turn = (q: Quaternion, x: number, y: number, z: number) => q.setFromEuler(e.set(x, y, z, 'ZYX'));

/** Beweegt het skelet van één exemplaar: eerst de romp, daarna armen en benen naar hun doel. */
export class Puppet {
  /** Draaiing ten opzichte van de ruststand, en plek, per gewricht in de ruimte van het personage. */
  private turned = new Map<Joint, Quaternion>(); private spot = new Map<Joint, Vector3>();
  private root = new Quaternion(); private sole = new Quaternion(); private wrist = new Quaternion();
  /** Uitslag van vleugels (omhoog, naar achteren, punt omhoog, grootte), staart en kieuwen, na de veren. */
  readonly loose = { wingL: [0, 0, 0, 1], wingR: [0, 0, 0, 1], tail: [[0, 0], [0, 0], [0, 0]], gills: 0 };

  constructor(private t: Template, private bones: Bone[]) { for (const j of Object.keys(BONES) as Joint[]) { this.turned.set(j, new Quaternion()); this.spot.set(j, new Vector3()); } }

  /** Plek van een gewricht in modelruimte na `solve`. */
  where(j: Joint) { return this.spot.get(j)!; }
  facing(j: Joint) { return this.turned.get(j)!; }

  private chain(j: Joint, from: Joint, f: Frame, c: Channel) {
    const { t } = this, a = this.turned.get(j)!, i = t.joints[j], k = AT[c], up = this.turned.get(from)!;
    turn(Q1, f[k], f[k + 1], f[k + 2]);
    this.spot.get(j)!.copy(t.at[i]).sub(t.at[t.joints[from]]).applyQuaternion(up).add(this.spot.get(from)!);
    a.copy(up).multiply(Q1); this.set(i, Q1);
  }
  /** Schrijft een draaiing rond de assen van het personage naar het bot. */
  private set(i: number, d: Quaternion) { this.bones[i].quaternion.copy(this.t.unparent[i]).multiply(d).multiply(this.t.world[i]); }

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

  private arm(s: Side, f: Frame) {
    const { t } = this, arm = `arm${s}` as const, fore = `forearm${s}` as const, hand = `hand${s}` as const;
    this.chain(`shoulder${s}`, 'chest', f, `shoulder${s}`); this.chain(arm, `shoulder${s}`, f, arm); this.chain(fore, arm, f, fore); this.chain(hand, fore, f, hand);
    // Een geheven arm rekt uit: anders komen de handen niet voorbij zo'n groot hoofd.
    const r = AT[`reach${s}`], w = Math.min(1, f[r]), up = this.turned.get(arm)!, high = VE.copy(t.at[t.joints[fore]]).sub(t.at[t.joints[arm]]).normalize().applyQuaternion(up).y; let stretch = 1 + 0.5 * Math.min(1, Math.max(0, (high + 0.1) * 1.2));
    if (w > 0.001) {
      // De plek beweegt mee met heup, borst of hoofd.
      const on = f[r + 4], place = (j: Joint) => K.set(f[r + 1], f[r + 2], f[r + 3]).sub(t.at[t.joints[j]]).applyQuaternion(this.turned.get(j)!).add(this.spot.get(j)!);
      G.copy(place('chest')); if (Math.abs(on) > 0.001) G.lerp(place(on > 0 ? 'head' : 'hips'), Math.abs(on));
      const h = AT[hand]; turn(this.wrist, f[h], f[h + 1], f[h + 2]);
      OE.copy(t.palm[s]).applyQuaternion(this.wrist).add(t.at[t.joints[hand]]).sub(t.at[t.joints[fore]]);
      const a = this.spot.get(arm)!, A = this.turned.get(arm)!, B = this.turned.get(fore)!, C = this.turned.get(hand)!;
      G.lerp(VE.copy(OE).applyQuaternion(B).add(this.spot.get(fore)!), 1 - w);
      stretch += (this.bend(a, A, B, VA.copy(t.at[t.joints[fore]]).sub(t.at[t.joints[arm]]), OE, G, null, 1.42) - stretch) * w;
      this.set(t.joints[arm], Q1.copy(this.turned.get(`shoulder${s}`)!).invert().multiply(A)); this.set(t.joints[fore], Q1.copy(A).invert().multiply(B)); C.copy(B).multiply(this.wrist);
    }
    for (const j of [fore, hand]) this.bones[t.joints[j]].position.copy(t.local[t.joints[j]]).multiplyScalar(stretch);
    const curl = f[AT[`fist${s}`]] * (s === 'L' ? -1 : 1);
    for (const i of t.chains[`fingers${s}`]) this.set(i, turn(Q1, 0, 0, curl * 1.05));
  }

  private leg(s: Side, f: Frame) {
    const { t } = this, side = s === 'L' ? 1 : -1, thigh = `thigh${s}` as const, shin = `shin${s}` as const, foot = `foot${s}` as const, o = AT[foot], r = AT[`sole${s}`], A = this.turned.get(thigh)!, B = this.turned.get(shin)!, hips = this.turned.get('hips')!, ankle = t.at[t.joints[foot]];
    const a = this.spot.get(thigh)!.copy(t.at[t.joints[thigh]]).sub(t.at[t.joints.hips]).applyQuaternion(hips).add(this.spot.get('hips')!);
    const pitch = f[r], yaw = f[r + 1], pivot = pitch > 0 ? t.ball : t.heel;
    // Tenen of hiel blijven op de grond als de voet afrolt.
    turn(Q1, 0, yaw, 0); this.sole.copy(Q1).multiply(turn(Q2, pitch, 0, f[r + 2]));
    G.set(0, 0, pivot).applyQuaternion(Q1).add(K.set(0, ankle.y, -pivot).applyQuaternion(this.sole));
    G.x += ankle.x + f[o] * t.leg; G.y += f[o + 1] * t.leg; G.z += ankle.z + f[o + 2] * t.leg;
    A.copy(hips); B.copy(hips);
    const out = f[AT[`knee${s}`]] * side + yaw * 0.5; K.set(Math.sin(out), 0.05, Math.cos(out)).applyQuaternion(hips);
    const stretch = this.bend(a, A, B, VA.copy(t.at[t.joints[shin]]).sub(t.at[t.joints[thigh]]), OE.copy(ankle).sub(t.at[t.joints[shin]]), G, K, 1.45);
    this.set(t.joints[thigh], Q1.copy(hips).invert().multiply(A)); this.set(t.joints[shin], Q1.copy(A).invert().multiply(B)); this.set(t.joints[foot], Q1.copy(B).invert().multiply(this.sole));
    for (const j of [shin, foot]) this.bones[t.joints[j]].position.copy(t.local[t.joints[j]]).multiplyScalar(stretch);
    this.spot.get(foot)!.copy(G);
  }

  /** Zet het skelet in houding `f`. */
  solve(f: Frame) {
    const { t, bones } = this, hips = t.joints.hips, m = AT.move, h = AT.hips, l = AT.lean, A = this.turned.get('hips')!;
    turn(this.root, f[l], 0, f[l + 1]); turn(Q2, f[h], f[h + 1], f[h + 2]); A.copy(this.root).multiply(Q2); this.set(hips, A);
    this.spot.get('hips')!.copy(t.at[hips]).add(G.set(f[m], f[m + 1], f[m + 2]).multiplyScalar(t.leg)).applyQuaternion(this.root);
    // De heup hangt in een groep zonder eigen draaiing; de verplaatsing kan dus rechtstreeks.
    bones[hips].position.copy(this.spot.get('hips')!);
    this.chain('spine', 'hips', f, 'spine'); this.chain('chest', 'spine', f, 'chest'); this.chain('neck', 'chest', f, 'neck'); this.chain('head', 'neck', f, 'head');
    for (const s of SIDES) { this.arm(s, f); this.leg(s, f); }
    const { chains } = t, { loose } = this;
    for (const s of SIDES) {
      const k = s === 'L' ? 1 : -1, [raise, fold, tip, grow] = loose[`wing${s}`], wing = chains[`wing${s}`];
      if (wing.length) bones[wing[0]].scale.setScalar(grow);
      wing.forEach((i, n) => this.set(i, n === 0 ? turn(Q1, 0, fold * k, raise * k) : n === 1 ? turn(Q1, 0, fold * 0.7 * k, tip * k) : turn(Q1, 0, fold * 0.3 * k, (tip * 0.5 - fold * 0.35) * (3 - n) * k)));
      chains[`gill${s}`].forEach((i, n) => this.set(i, turn(Q1, 0, 0, loose.gills * (1.15 - n * 0.3) * k)));
    }
    chains.tail.forEach((i, n) => this.set(i, turn(Q1, loose.tail[n][0], -loose.tail[n][1], 0)));
  }
}
