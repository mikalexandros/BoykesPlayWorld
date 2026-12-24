import { CatmullRomCurve3, Color, Group, Mesh, type Vector3 } from 'three';
import { makeRandom } from '../core/rng';
import type { PathSample, WorldMap } from './islandMap';
import { MAT } from './materials';
import { lampion, ORANGE, RED, ROPE, shade, WHITE, YELLOW } from './props';
import { V } from './sculpt';
import { Joiner, type Fit } from './stationKit';
import { DECK } from './tiles/button';

/** Kleuren van één brug: planken om en om, balken, palen, de geschilderde kop met zijn band, en wat er hangt. */
interface Look { planks: readonly number[]; beam: number; pile: number; head: number; band: number; build: 'pier' | 'hang' | 'trestle' }
const SAND = [0xf4d09c, 0xfadcae, 0xedc48c], PALE = [0xfff0d2, 0xf8e4bf, 0xfff6e2], RUST = [0xe2a869, 0xeebb7e, 0xd69a5c], MOSS = [0xe3c287, 0xd6b377, 0xecd09a];
const LAGOON: Look = { planks: SAND, beam: 0xc98f5c, pile: 0xb07a50, head: WHITE, band: RED, build: 'pier' };
const ISLAND: Look = { planks: PALE, beam: 0xd6b68a, pile: 0xc9a67c, head: WHITE, band: 0x2b62e0, build: 'pier' };
const REEF: Look = { ...ISLAND, head: 0xff7a4d, band: WHITE };
const GORGE: Look = { planks: RUST, beam: 0x9c6440, pile: 0x8a5733, head: 0x9c6440, band: YELLOW, build: 'hang' };
const TREETOP: Look = { planks: MOSS, beam: 0x8f6644, pile: 0x86603f, head: 0x86603f, band: 0x9fe06a, build: 'trestle' };
const lookOf = (s: PathSample) => (s.style === 'rope' ? GORGE : s.style === 'canopy' ? TREETOP : s.route === 'lagune' ? LAGOON : s.route === 'rif' ? REEF : ISLAND);

const HALF = 1.86, TIE = 0.8, SEA = -4;
const flat = (hex: number) => { const c = new Color(hex); return () => c; };

/** Dik touw met geslagen strengen, van `a` naar `b`. Geeft de lijn terug om er iets aan te hangen. */
function cord(j: Joiner, a: Vector3, b: Vector3, sag: number, r: number, n = Math.max(4, Math.round(a.distanceTo(b) / 0.42))) {
  const at = (t: number) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)), strands = [new Color(ROPE), new Color(shade(ROPE, 0.74))];
  j.tube(at, () => r, (t) => strands[Math.round(t * n) % 2], n, 6);
  return at;
}
/** Balk van `a` naar `b`. */
function bar(j: Joiner, a: Vector3, b: Vector3, w: number, hex: number) {
  const d = b.clone().sub(a), l = d.length(), m = a.clone().lerp(b, 0.5);
  j.block(l, w, w, hex, { x: m.x, y: m.y, z: m.z, ry: -Math.atan2(d.z, d.x), rz: Math.asin(d.y / l) }, 0.035);
}

/** Bruggen, steigers en het boompad: overal waar het pad niet over land loopt. */
export function buildBridges(world: WorldMap, heightAt: (x: number, z: number) => number): Group {
  const runs: PathSample[][] = [], group = new Group(), lit = new Joiner(), parts = new Map<string, Joiner>(), r = makeRandom(31), off = (k: number) => (r() - 0.5) * k;
  let prev: PathSample | null = null;
  for (const s of world.samples) {
    if (s.style !== 'ground') { if (prev && prev.style === s.style && prev.route === s.route) runs.at(-1)!.push(s); else runs.push([s]); }
    prev = s;
  }
  for (const run of runs) {
    // Per streek één model: zo valt weg wat buiten beeld is, zonder een tekenopdracht per steiger.
    const look = lookOf(run[0]), area = look === LAGOON ? 'strand' : look === GORGE || look === TREETOP ? 'jungle' : 'eilanden', j = parts.get(area) ?? new Joiner(); parts.set(area, j);
    const curve = new CatmullRomCurve3(run.map((s) => V(s.x, s.y + DECK, s.z))), len = curve.getLength(), first = run[0].t, last = run.at(-1)!.t;
    const frame = (u: number) => { const p = curve.getPointAt(u), d = curve.getTangentAt(u), flatLen = Math.hypot(d.x, d.z); return { p, slope: Math.atan2(d.y, flatLen), yaw: -Math.atan2(d.z, d.x), out: V(-d.z / flatLen, 0, d.x / flatLen) }; };
    /** Plek van padpositie `t` (in vakjes) langs de brug, van 0 tot 1. */
    const along = (t: number) => { const l = curve.getLengths(), k = (t - first) / (last - first) * (l.length - 1), i = Math.min(l.length - 2, Math.floor(k)); return (l[i] + (l[i + 1] - l[i]) * (k - i)) / len; };
    planks(j, look, len, frame, off);
    for (const s of [-1, 1]) j.tube((t) => { const { p, out } = frame(t); return p.addScaledVector(out, s * 1.4).add(V(0, -0.33, 0)); }, () => 0.16, flat(look.beam), Math.round(len / 1.5), 6);

    // Palen staan tussen de vakjes in: dan hangt het touw juist vóór een vakje het laagst.
    const gap = len / (last - first), each = Math.max(1, Math.round(gap / 4.1)), spots = [first + 0.12];
    for (let t = Math.floor(first) + 0.5 / each; t < last; t += 1 / each) if (t - spots[0] > 0.22 && last - t > 0.22) spots.push(t);
    spots.push(last - 0.12);
    if (look.build === 'hang') hang(j, lit, look, frame, len, off);
    else for (const side of [-1, 1]) {
      let from: Vector3 | null = null;
      spots.forEach((t, i) => {
        const { p, out } = frame(along(t)), foot = p.clone().addScaledVector(out, side * HALF), depth = foot.y - Math.max(SEA, heightAt(foot.x, foot.z)) + 0.4;
        post(j, look, { x: foot.x, y: foot.y, z: foot.z, ry: r() * 6, rx: off(0.09), rz: off(0.09) }, depth, 0.94 + off(0.14));
        if (heightAt(foot.x, foot.z) < -0.5) j.slab(Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 6.283, w = 0.38 + 0.035 * Math.sin(a * 3 + t * 5); return [Math.cos(a) * w, Math.sin(a) * w] as const; }), 0.02, 0xffffff, { x: foot.x, y: 0.05, z: foot.z, rx: -Math.PI / 2 }, 0.01);
        if (look.build === 'trestle' && side > 0 && depth > 2.4) brace(j, look, p, out, depth);
        const tie = foot.clone().add(V(0, TIE, 0));
        if (from) {
          const line = cord(j, from, tie, 0.24 + from.distanceTo(tie) * 0.035, 0.085);
          // Lampionnen alleen aan de bergkant, zodat er niets voor een vakje hangt.
          if (look.build === 'trestle' && out.z * side < -0.4 && i % 2) for (const [k, hex] of [[0.34, YELLOW], [0.66, ORANGE]]) { const q = line(k); lampion(j, lit, { x: q.x, y: q.y, z: q.z }, hex, 0.72, hex === ORANGE); }
        }
        from = tie;
      });
    }
  }
  for (const j of parts.values()) { const m = new Mesh(j.build(), MAT.solid); m.castShadow = m.receiveShadow = true; group.add(m); }
  group.add(new Mesh(lit.build(), MAT.lamp));
  return group;
}

type Frame = (u: number) => { p: Vector3; slope: number; yaw: number; out: Vector3 };
/** Stevige planken, net niet recht. Waar het steil is, krijgen ze een lat voor grip. */
function planks(j: Joiner, look: Look, len: number, frame: Frame, off: (k: number) => number) {
  const n = Math.round(len / 0.7), w = len / n;
  for (let i = 0; i < n; i++) {
    const { p, slope, yaw } = frame((i + 0.5) / n), f: Fit = { x: p.x, y: p.y - 0.085 + off(0.025), z: p.z, ry: yaw + off(0.05), rz: slope };
    j.block(w - 0.05, 0.17, 3.58 + off(0.22), shade(look.planks[i * 5 % 3], 1 + off(0.05)), f, 0.045);
    if (slope > 0.2) j.at(f, () => j.block(0.13, 0.08, 2.7, look.beam, { y: 0.11 }, 0.025));
  }
}
/** Paal van de bodem tot boven het dek, met een geschilderde kop en een touwwikkeling. */
function post(j: Joiner, look: Look, f: Fit, depth: number, h: number) {
  const wet = shade(look.pile, 0.7), line = Math.max(-depth + 0.1, 0.22 - f.y!);
  j.at(f, () => {
    j.turned([[0.27, -depth], [0.24, line], [0.24, line + 0.03], [0.21, 0.52], [0.215, 0.54], [0.2, h - 0.06]], [wet, wet, look.pile, look.pile, look.band, look.band], {}, 8);
    j.turned([[0.2, h - 0.08], [0.27, h - 0.04], [0.275, h + 0.08], [0.2, h + 0.17], [0, h + 0.2]], look.head, {}, 9);
    j.turned([[0.2, TIE - 0.14], [0.285, TIE - 0.05], [0.285, TIE + 0.05], [0.2, TIE + 0.14]], [shade(ROPE, 0.8), ROPE, ROPE, shade(ROPE, 0.8)], {}, 8);
  });
}
/** Schoren onder het boompad: twee kruisende balken en een ligger. */
function brace(j: Joiner, look: Look, p: Vector3, out: Vector3, depth: number) {
  const at = (s: number, y: number) => p.clone().addScaledVector(out, s * HALF).add(V(0, y, 0)), low = -Math.min(depth - 0.5, 3.6);
  bar(j, at(-1, -0.6), at(1, low), 0.2, look.beam); bar(j, at(1, -0.6), at(-1, low), 0.2, look.beam); bar(j, at(-1.12, -0.42), at(1.12, -0.42), 0.26, look.pile);
}
/** Hangbrug: vier zware poortpalen, een dik draagtouw dat diep doorhangt en touwen naar het dek. */
function hang(j: Joiner, lit: Joiner, look: Look, frame: Frame, len: number, off: (k: number) => number) {
  const high = 2.5;
  for (const side of [-1, 1]) {
    const edge = (u: number, y: number) => { const { p, out } = frame(u); return p.addScaledVector(out, side * HALF).add(V(0, y, 0)); }, swing = (u: number) => 0.72 + (high - 0.95) * (2 * u - 1) ** 2;
    for (const u of [0, 1]) {
      const { p, out } = frame(u), foot = p.clone().addScaledVector(out, side * (HALF + 0.12)), f = { x: foot.x, y: foot.y, z: foot.z, ry: off(3), rx: off(0.06), rz: off(0.06) };
      j.at(f, () => {
        j.turned([[0.4, -1.4], [0.36, 0.1], [0.31, high - 0.5], [0.3, high]], [shade(look.pile, 0.8), look.pile, look.pile, shade(look.pile, 1.15)], {}, 10);
        for (const y of [high - 0.62, high - 0.48, high - 0.34]) j.turned([[0.29, y - 0.08], [0.38, y], [0.29, y + 0.08]], ROPE, {}, 10);
        j.turned([[0.3, high - 0.06], [0.39, high], [0.39, high + 0.1], [0.26, high + 0.16]], look.band, {}, 10); j.turned([[0.29, high + 0.56], [0.24, high + 0.64], [0.08, high + 0.76], [0, high + 0.78]], RED, {}, 10);
      });
      lit.at(f, () => lit.turned([[0.18, high + 0.14], [0.26, high + 0.24], [0.27, high + 0.42], [0.2, high + 0.6]], 0xffe9a8, {}, 10));
    }
    const strands = [new Color(ROPE), new Color(shade(ROPE, 0.74))], n = Math.round(len / 0.5);
    j.tube((u) => edge(u, swing(u)), () => 0.11, (t) => strands[Math.round(t * n) % 2], n, 6);
    j.tube((u) => edge(u, 0.36 + 0.3 * (2 * u - 1) ** 4), () => 0.06, flat(ROPE), Math.round(n / 2), 5);
    const m = Math.round(len / 1.3);
    for (let i = 1; i < m; i++) { const u = i / m + off(0.012); j.tube((t) => edge(u, -0.1 + (swing(u) + 0.1) * t), () => 0.055, flat(shade(ROPE, 0.86)), 1, 5); }
  }
}
