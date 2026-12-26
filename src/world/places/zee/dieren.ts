import { Bone, Color, Vector3 } from 'three';
import { audio } from '../../../core/audio';
import { clamp, lerp } from '../../../core/noise';
import { ease } from '../../../core/tween';
import type { Kit } from '../../kit';
import { RED, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import type { Works } from '../../motion/works';
import type { Foam, Rim } from './schuim';

const flat = (hex: number) => { const c = new Color(hex); return () => c; };
const INK = flat(0x1f304b), LIGHT = flat(0xffffff);
/** Net geen wit, anders gloeit opspattend water. */
export const SPRAY = 0xf0f5fa;

/** Eén oog, met de blik naar +z van zijn eigen stelsel. */
function eye(w: Works, x: number, y: number, z: number, ry: number, s: number) {
  w.at({ x, y, z, ry }, () => { w.blob(V(0, 0, 0), [s * 0.8, s, s * 0.4], LIGHT, { n: 7, m: 12 }); w.blob(V(0, -s * 0.06, s * 0.2), [s * 0.54, s * 0.72, s * 0.3], INK, { n: 6, m: 10 }); w.blob(V(-s * 0.16, s * 0.3, s * 0.42), s * 0.17, LIGHT, { n: 4, m: 7 }); });
}
/** Omtrek van een vin, met de klok mee getekend voor de linkerkant (`k` = 1); de rechterkant is zijn spiegelbeeld. */
const fin = (k: number, s: number, outline: readonly (readonly [number, number])[]) => { const o = outline.map(([x, y]) => [k * x * s, y * s] as const); return k > 0 ? o.reverse() : o; };
/** Dikke staart van twee lobben, plat op het water. */
const fluke = (w: Works, z: number, s: number, hex: number) => { for (const k of [-1, 1]) w.slab(fin(k, s, [[0, 0.16], [0.42, 0.1], [0.92, -0.26], [1.02, -0.56], [0.82, -0.62], [0.4, -0.42], [0, -0.34]]), 0.2 * s, hex, { z, rx: Math.PI / 2 }, 0.07 * s); };

/** Speelt één optreden af; geeft `false` als het klaar is. */
export interface Act { start(at: Spot): void; run(dt: number): boolean }
export interface Spot { x: number; z: number; yaw: number }

/** Botten kun je niet verbergen: wie niet optreedt, ligt diep onder de bodem. */
const GONE = -60;
const BLUE = 0x4b87b8, BELLY = 0xf1f5ff;

/**
 * De walvis komt boven met een zonnebader op zijn rug, die denkt dat hij op een eilandje ligt. Bij het spuiten gaat die de lucht in,
 * en bij het duiken gaat hij gewoon mee.
 */
export function whale(kit: Kit, w: Works, foam: Foam, root: Bone): Act {
  const body = new Bone(), tail = new Bone(), jet = new Bone(), buoy = new Bone(); root.add(body); body.add(tail, jet, buoy); tail.position.set(0, 0.1, -1.9); jet.position.set(0, 1.42, 0.5);
  w.on(body);
  w.blob(V(0, 0, 0.5), [1.62, 1.5, 2.75], flat(BLUE), { n: 16, m: 28 }); w.blob(V(0, -0.03, 0.55), [1.63, 1.5, 2.77], flat(BELLY), { n: 8, m: 28, from: 0.51 });
  w.tube((t) => V(0, 0.08 + t * 0.12, -1.2 - t * 1.4), (t) => 1.12 - t * 0.5, flat(BLUE), 5, 18);
  for (const s of [-1, 1]) {
    eye(w, s * 1.2, 0.62, 2.0, s * 0.86, 0.34); w.blob(V(s * 1.42, 0.22, 1.74), [0.1, 0.13, 0.2], flat(0xf1a39a), { n: 5, m: 9 });
    w.slab(fin(s, 1, [[0, 0.3], [0.7, 0.24], [1.24, -0.16], [1.18, -0.42], [0.7, -0.36], [0, -0.34]]), 0.2, BLUE, { x: s * 1.4, y: -0.1, z: 0.7, rx: Math.PI / 2, rz: s * -0.24 }, 0.08);
  }
  w.tube((t) => { const a = (t - 0.5) * 1.7, y = 0.16 + 0.24 * (2 * t - 1) ** 2, k = Math.sqrt(1 - (y / 1.5) ** 2); return V(Math.sin(a) * 1.63 * k, y, 0.5 + Math.cos(a) * 2.76 * k); }, () => 0.05, INK, 22, 6);
  w.turned([[0.26, 0], [0.32, 0.04], [0.32, 0.1], [0.2, 0.14], [0.16, 0.06], [0, 0.04]], 0x3f6e95, { y: 1.42, z: 0.5 }, 14);
  w.on(tail).tube((t) => V(0, 0.06 + t * 0.22, 0.3 - t * 2.4), (t) => (0.8 * (1 - t) + 0.22) * Math.sin(Math.min(1, t * 4 + 0.35) * 1.5708), flat(BLUE), 9, 18); fluke(w, -2.3, 1.25, BLUE);
  // Waterstraal: een dikke zuil met een kruin van bollen
  w.on(jet).turned([[0.3, 0], [0.2, 0.3], [0.22, 1.1], [0.4, 1.7]], SPRAY, {}, 14);
  for (let i = 0; i < 6; i++) w.blob(V(Math.cos(i * 1.05) * 0.46, 1.62 - (i % 2) * 0.1, Math.sin(i * 1.05) * 0.46), 0.36 - (i % 2) * 0.06, flat(i % 2 ? 0xdeeaf4 : SPRAY), { n: 7, m: 10 });
  for (let i = 0; i < 8; i++) w.on(buoy).tube((t) => V(Math.cos((i + t) * 0.7854) * 0.5, 0, Math.sin((i + t) * 0.7854) * 0.5), () => 0.17, flat(i % 2 ? WHITE : RED), 3, 8);
  const bather = kit.life.add('kokko', { on: body, at: [0, 1.4, 0.5], look: 3, hat: 'strohoed', busy: true }), rim = foam.rim(2.9, 6), splash = foam.rim(1.6, 1.6); rim.show = splash.show = 0; rim.wide = 0.17;
  let t = 99, high = 0, fall = 0, puffed = 0; const at = new Vector3();
  const ring = (r: Rim, x: number, z: number) => { r.x = x; r.z = z; r.ring = 0; r.show = 1; }, burst = (z: number, y: number, count: number, size: number, up: number) => kit.puffs.burst(body.localToWorld(at.set(0, y, z)).setY(Math.max(0.1, at.y)), { count, size, speed: 1.6, up, life: 0.7, ring: 0.7, drag: 3, color: SPRAY });
  root.position.y = GONE; bather.visible = false;
  return {
    start({ x, z, yaw }) { root.position.set(x, 0, z); root.rotation.y = yaw; rim.x = x; rim.z = z; rim.yaw = yaw; t = high = fall = puffed = 0; },
    run(dt) {
      const before = t; t += dt; const past = (s: number) => before < s && t >= s, k = (a: number, b: number) => clamp((t - a) / (b - a));
      // Eerst alleen belletjes; dan komt hij omhoog
      if (t < 1.5 && Math.floor(before * 5) < Math.floor(t * 5)) kit.puffs.burst(at.set(root.position.x + lerp(-1.4, 1.4, Math.random()), 0, root.position.z + lerp(-0.9, 0.9, Math.random())), { count: 1, size: 0.24, speed: 0.1, up: 0.5, life: 0.5, ring: 0.1, color: SPRAY });
      if (past(1.5)) { ring(splash, root.position.x, root.position.z); burst(1.6, -0.5, 5, 0.5, 2.4); }
      const up = ease.back(k(1.4, 2.5)), breath = Math.sin(Math.max(0, t - 2.5) * 1.5) * 0.05, dive = k(9.4, 12.2), arch = ease.inOut(clamp(dive * 1.5));
      body.position.set(0, lerp(-3.4, 0, up) + breath - 3.6 * clamp((dive - 0.42) / 0.58) ** 2, dive * dive * 2.4);
      body.rotation.x = 0.34 * Math.sin(Math.min(1, k(1.4, 3)) * Math.PI) * -0.7 + arch * 0.85; tail.rotation.x = 0.1 * Math.sin(t * 1.7) + arch * 0.62 + (1 - up) * 0.3;
      // Adem halen, spuiten, en de zonnebader gaat omhoog; hij blijft nog even hangen als de straal al weg is
      const gulp = Math.sin(k(4.3, 5) * Math.PI) * 0.06, blow = t < 5 || t > 7.9 ? 0 : t < 7.6 ? ease.back(k(5, 5.5)) * (1 + 0.05 * Math.sin(t * 9)) : 1 - k(7.6, 7.9);
      if (past(5) && foam.near(root.position)) audio.play('splash');
      if (blow > 0.8 && Math.floor(before * 4) < Math.floor(t * 4)) kit.puffs.burst(jet.localToWorld(at.set(0, 1.9, 0)), { count: 2, size: 0.3, speed: 1.6, up: 1.1, life: 0.6, ring: 0.3, drag: 1.4, color: SPRAY });
      body.scale.set(1 + gulp * 0.7, 1 - gulp, 1 + gulp * 0.3); jet.scale.setScalar(0.7 + 0.3 * blow).y = blow; if (!blow) jet.scale.setScalar(0);
      if (blow > 0) { high = Math.max(high * 0.9, blow * 1.72); fall = 0; } else if (high > 0) { fall += 14 * dt; high -= fall * dt; if (high <= 0) { high = 0; bather.hop(0.3); puffed = 0.12; } }
      puffed *= Math.exp(-dt * 6); body.scale.y -= puffed; bather.position.y = 1.38 + high; bather.act = t < 5 || t > 9.6 ? 'sit' : 'cheer'; if (past(5.1)) bather.emote('uitroep', 2);
      buoy.position.set(0, 1.62 + high + (bather.act === 'sit' ? 0 : 0.16), 0.5); bather.visible = body.position.y > -1.9;
      if (past(11.75)) { tail.localToWorld(at.set(0, 0, -2.3)); ring(splash, at.x, at.z); kit.puffs.burst(at.setY(0), { count: 5, size: 0.4, speed: 1.6, up: 2.6, life: 0.7, ring: 0.6, drag: 3, color: SPRAY }); }
      rim.show = clamp((t - 1.5) * 2) * (1 - k(10.6, 11.8)); rim.half[0] = 1.45 * (1 - 0.25 * arch); rim.half[1] = 3 * (1 - 0.45 * arch); splash.ring = Math.min(1, splash.ring + dt * 0.75); if (splash.ring >= 1) splash.show = 0;
      if (t < 13.2) return true;
      root.position.y = GONE; bather.visible = false; rim.show = 0;
      return false;
    },
  };
}

/** Drie dolfijnen springen achter elkaar aan; de laatste moet altijd laten zien dat hij ook een schroef kan. */
export function dolphins(kit: Kit, w: Works, foam: Foam, root: Bone): Act {
  const SKIN = 0x65a4d7, pod = [0, 1, 2].map((i) => {
    const body = new Bone(), tail = new Bone(); body.add(tail); root.add(body); tail.position.z = -0.72; body.scale.setScalar(i === 2 ? 0.8 : 1);
    w.on(body).blob(V(0, 0, 0.1), [0.44, 0.48, 1.16], flat(SKIN), { n: 12, m: 18 }); w.blob(V(0, -0.015, 0.12), [0.445, 0.485, 1.17], flat(BELLY), { n: 6, m: 18, from: 0.56 }); w.blob(V(0, -0.05, 1.24), [0.17, 0.13, 0.34], flat(SKIN), { n: 7, m: 10 });
    for (const s of [-1, 1]) { eye(w, s * 0.33, 0.12, 0.84, s * 1.05, 0.12); w.slab(fin(s, 1, [[0, 0.15], [0.4, 0], [0.56, -0.3], [0.36, -0.26], [0, -0.16]]), 0.1, SKIN, { x: s * 0.34, y: -0.14, z: 0.4, rx: Math.PI / 2, rz: s * -0.5 }, 0.04); }
    w.slab([[0.34, 0], [0.06, 0.42], [-0.2, 0.56], [-0.18, 0.3], [-0.3, 0]], 0.12, SKIN, { y: 0.4, z: -0.12, ry: -Math.PI / 2 }, 0.05);
    w.on(tail).tube((t) => V(0, t * 0.04, 0.2 - t * 0.9), (t) => 0.31 * (1 - t) + 0.09, flat(SKIN), 5, 12); fluke(w, -0.78, 0.56, SKIN);
    return { body, tail, rim: foam.rim(0.7, 0.7), wet: true };
  });
  const HOP = 1.02, DIP = 0.72, WAY = 5.2; let t = 99; const at = new Vector3();
  for (const d of pod) d.rim.show = 0;
  root.position.y = GONE;
  return {
    start({ x, z, yaw }) { root.position.set(x, 0, z); root.rotation.y = yaw; t = 0; for (const d of pod) d.wet = true; },
    run(dt) {
      t += dt; let busy = false;
      pod.forEach((d, i) => {
        const { body, tail, rim } = d;
        const u = t - i * 0.3, n = Math.floor(u / (HOP + DIP)), f = (u - n * (HOP + DIP)) / HOP, out = u > 0 && n < 3 && f < 1, h = 4 * f * (1 - f);
        busy ||= n < 3; body.position.set((i - 1) * 1.15, out ? h * 2.1 - 0.5 : -9, u * WAY * 0.62 - 3); body.rotation.set(out ? (f - 0.5) * 2.1 : 0, 0, out && i === 2 && n === 2 ? ease.inOut(clamp((f - 0.15) / 0.7)) * Math.PI * 2 : 0); tail.rotation.x = Math.sin(f * 9) * 0.35;
        const wet = !out || body.position.y < 0;
        if (wet !== d.wet && u > 0) { root.localToWorld(at.copy(body.position)).setY(0); rim.x = at.x; rim.z = at.z; rim.ring = 0; rim.show = 1; kit.puffs.burst(at, { count: wet ? 4 : 3, size: 0.26, speed: 1.5, up: 2.2, life: 0.5, ring: 0.3, drag: 3, color: SPRAY }); }
        d.wet = wet; rim.ring = Math.min(1, rim.ring + dt * 1.1); if (rim.ring >= 1) rim.show = 0;
      });
      if (busy) return true;
      root.position.y = GONE;
      return false;
    },
  };
}

/** Een ronde vis die even kijkt wat er boven water gebeurt. */
export function fish(kit: Kit, w: Works, foam: Foam, root: Bone): Act {
  const ORANGE = 0xe15647, body = new Bone(); root.add(body);
  w.on(body).blob(V(0, 0, 0), [0.26, 0.38, 0.52], flat(ORANGE), { n: 10, m: 16 }); w.blob(V(0, 0, 0.02), [0.267, 0.388, 0.2], flat(WHITE), { n: 8, m: 16 });
  w.slab([[0.42, -0.34], [0.5, -0.26], [0.4, 0], [0.5, 0.26], [0.42, 0.34], [0.1, 0]], 0.1, YELLOW, { z: -0.36, ry: Math.PI / 2 }, 0.04); w.slab([[0.24, 0], [0, 0.26], [-0.22, 0.2], [-0.26, 0]], 0.09, YELLOW, { y: 0.32, z: -0.04, ry: -Math.PI / 2 }, 0.035);
  for (const s of [-1, 1]) eye(w, s * 0.19, 0.08, 0.32, s * 1.1, 0.12);
  const rim = foam.rim(0.5, 0.5), at = new Vector3(); let t = 99, wet = true; rim.show = 0; root.position.y = GONE;
  return {
    start({ x, z, yaw }) { root.position.set(x, 0, z); root.rotation.y = yaw; t = 0; wet = true; },
    run(dt) {
      t += dt; const f = t / 0.95; body.position.set(0, 4 * f * (1 - f) * 1.9 - 0.45, f * 2.4); body.rotation.x = (f - 0.5) * 2.3; body.rotation.y = Math.sin(t * 24) * 0.16; if (f >= 1) body.position.y = -9;
      const now = f >= 1 || body.position.y < 0; if (now !== wet) { root.localToWorld(at.copy(body.position)).setY(0); rim.x = at.x; rim.z = at.z; rim.ring = 0; rim.show = 1; kit.puffs.burst(at, { count: 3, size: 0.2, speed: 1.1, up: 1.7, life: 0.45, ring: 0.2, drag: 3, color: SPRAY }); }
      wet = now; rim.ring = Math.min(1, rim.ring + dt * 1.3); if (t < 1.8) return true;
      rim.show = 0; root.position.y = GONE;
      return false;
    },
  };
}
