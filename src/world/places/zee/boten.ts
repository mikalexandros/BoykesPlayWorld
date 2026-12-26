import { Bone, Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { STAGE, type Kit } from '../../kit';
import type { Resident } from '../../life';
import { BLUE, boat, crate, PILE, RED, shade, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { pace, Route } from '../../motion/route';
import type { Works } from '../../motion/works';
import { ABOARD, SIZE, yacht } from './jacht';
import { TRIPS, type Trip } from './routes';
import type { Foam } from './schuim';
import { sail } from './zeil';

const LONG = 4.4, WIDE = 1.9;
/** Varend is het jacht iets kleiner dan aan de steiger, zodat het naast de vakjes geen veerpont wordt. */
const BIG = 0.8, MOORED = 1.3;

/** Zeilbootje voor één of twee, met de boeg naar +z. */
function dinghy(w: Works, hull: Bone, boom: Bone, trip: Trip) {
  hull.add(boom); boom.position.set(0, 0, 0.55);
  w.on(hull); boat(w, { y: 0.02, ry: -Math.PI / 2 }, { l: LONG, w: WIDE, h: 0.86, hex: trip.hull, seats: 1 });
  w.turned([[0.13, 0.1], [0.12, 2.4], [0.09, 5]], [shade(PILE, 0.9), PILE, PILE], { z: 0.55 }, 10); w.turned([[0.16, 0], [0.16, 0.1], [0, 0.2]], YELLOW, { y: 4.98, z: 0.55 }, 10);
  w.slab([[0, 0], [0, 0.42], [-0.66, 0.2]], 0.07, trip.hull, { y: 5.14, z: 0.5, ry: Math.PI / 2 }, 0.02); sail(w, V(0, 0.95, 2.05), V(0, 1.1, 0.75), V(0, 4.1, 0.62), 0.3, trip.band);
  if (trip.cargo) { crate(w, { x: 0.3, y: 0.3, z: 1.3, ry: 0.2 }, { w: 0.72, h: 0.6, d: 0.6 }); w.block(0.5, 0.4, 0.44, RED, { x: -0.3, y: 0.5, z: 1.25, ry: -0.3 }, 0.05); w.block(0.12, 0.42, 0.46, WHITE, { x: -0.3, y: 0.5, z: 1.25, ry: -0.3 }, 0.02); }
  w.on(boom).turned([[0.09, 0], [0.09, 2.1], [0, 2.16]], PILE, { y: 1.25, rx: -Math.PI / 2 }, 8); sail(w, V(0, 1.38, -0.12), V(0, 1.38, -2), V(0, 4.75, -0.06), 0.42, trip.cloth, trip.band);
}

/** Boten die ergens heen gaan: ze hellen over in de bocht, het zeil slaat om, en bij hun halte liggen ze even stil. */
export function boats(kit: Kit, w: Works, foam: Foam): Bone[] {
  const fleet = TRIPS.map((trip, i) => {
    const route = new Route(trip.knots), hull = new Bone(), boom = new Bone(); if (trip.big) { yacht(w, hull, boom, { hex: trip.hull, cloth: trip.cloth, band: trip.band }); hull.scale.setScalar(BIG); } else dinghy(w, hull, boom, trip);
    const crew: Resident[] = trip.crew.map(([who, look, hat, z, x = 0]) => kit.life.add(who, { on: hull, at: [x, trip.big ? ABOARD : 0.42, z], look, hat, yaw: x ? Math.sign(x) * 0.7 : z > 0 ? 0.4 : 0, scale: 0.94 })), rim = trip.big ? foam.rim(SIZE.wide * BIG * 0.9, SIZE.long * BIG * 0.92) : foam.rim(WIDE * 0.86, LONG * 0.86); rim.wide = 0.08;
    const calls = trip.calls.map(([x, z, wait]) => ({ at: route.nearest(x, z).at, wait }));
    return { ...trip, route, hull, boom, crew, rim, calls, at: route.length * 0.4 * i + 6, speed: 1.6, wait: 0, next: 0, turn: 0, side: 1, boomAt: 0, seed: i * 2.1 };
  });
  const a = new Vector3();
  kit.animate((dt, time) => {
    for (const b of fleet) {
      if (dt) {
        const { route, calls } = b, call = calls[b.next], left = route.wrap(call.at - b.at);
        if (b.wait > 0) { b.wait -= dt; if (b.wait <= 0) { b.next = (b.next + 1) % calls.length; for (const c of b.crew) { c.act = 'idle'; c.hold = 'geen'; } } }
        else { b.speed = pace(b.speed, left, 2, 0.35, 0.3, dt); const go = Math.min(b.speed * dt, left); b.at = route.wrap(b.at + go); if (left < 0.05) { b.wait = call.wait; b.speed = 0; b.crew.forEach((c, i) => { c.act = b.fishing && !i ? 'work' : 'wave'; if (b.fishing && !i) c.hold = 'hengel'; }); } }
        const bend = route.yaw(b.at + 3) - route.yaw(b.at), want = clamp(Math.atan2(Math.sin(bend), Math.cos(bend)) * 1.6, -1, 1); b.turn += (want - b.turn) * (1 - Math.exp(-dt * 1.2));
        // Het zeil klapt pas om als de bocht echt de andere kant op gaat
        if (Math.abs(b.turn) > 0.22) b.side = Math.sign(b.turn); const slack = b.wait > 0 ? 0.12 * Math.sin(time * 2.3 + b.seed) : b.side * 0.55; b.boomAt += (slack - b.boomAt) * (1 - Math.exp(-dt * 2.2));
      }
      const { route, hull, rim } = b, go = clamp(b.speed / 2), yaw = route.yaw(b.at); route.spot(b.at, a);
      hull.position.set(a.x, -0.12 + 0.05 * Math.sin(time * 0.9 + b.seed), a.z); hull.rotation.set(-0.03 * go + 0.025 * Math.sin(time * 1.1 + b.seed), yaw, b.side * -0.05 * go - b.turn * 0.1 + 0.03 * Math.sin(time * 0.7 + b.seed * 2), 'YXZ');
      b.boom.rotation.y = b.boomAt; b.boom.scale.x = b.boomAt < 0 ? -1 : 1; rim.x = a.x; rim.z = a.z; rim.yaw = yaw; rim.wake = go * 0.55;
    }
  });
  return fleet.map((b) => b.hull);
}

/** Alleen bij het menu ligt het jacht aan de steiger. Tijdens een race is het uitgevaren: anders zeilt de camera er bij de winkel dwars doorheen. */
export const berth = { home: true };
/** Het jacht dat aan de steiger van het menu ligt: het rijst en zakt op de golven, en de zeilen klapperen zachtjes. Aan boord zwaait er af en toe iemand. */
export function moored(kit: Kit, w: Works, foam: Foam): Bone {
  const hull = new Bone(), boom = new Bone(), rim = foam.rim(SIZE.wide * MOORED * 0.9, SIZE.long * MOORED * 0.92), x = STAGE.x - 1.5, z = STAGE.z - 11.7;
  yacht(w, hull, boom, { hex: RED, cloth: WHITE, band: BLUE }); hull.scale.setScalar(MOORED); rim.x = x; rim.yaw = -Math.PI / 2; rim.wide = 0.12;
  const mate = kit.life.add('zeehond', { on: hull, at: [0.35, ABOARD, 2.1], yaw: Math.PI / 2, look: 0, hat: 'pet' }); let next = 5;
  kit.animate((dt, time) => {
    if ((next -= dt) < 0) { const wave = mate.act !== 'wave'; mate.act = wave ? 'wave' : 'idle'; next = wave ? 2.6 : 7; }
    const away = berth.home ? 0 : 400; rim.z = z + away; hull.position.set(x, 0.09 * Math.sin(time * 0.9), z + away); hull.rotation.set(0.022 * Math.sin(time * 0.7), -Math.PI / 2, 0.03 * Math.sin(time * 1.1 + 1), 'YXZ'); boom.rotation.y = 0.12 + 0.05 * Math.sin(time * 1.6);
  });
  return hull;
}

/** Flessenpost: iemand heeft een brief in zee gegooid. Dobbert, en draait langzaam mee met wie er langs vaart. */
export function bottle(kit: Kit, w: Works, foam: Foam, x: number, z: number, yaw: number): Bone {
  const root = new Bone(), rim = foam.rim(0.75, 1.3); rim.x = x; rim.z = z; rim.wide = 0.06;
  w.on(root).at({ rx: 1.06 }, () => {
    w.turned([[0, -0.78], [0.34, -0.76], [0.42, -0.62], [0.42, 0.12], [0.3, 0.4], [0.17, 0.52], [0.17, 0.76], [0.23, 0.78], [0.23, 0.9], [0.14, 0.92]], [0x388448, 0x419653, 0x4aa65e, 0x4aa65e, 0x67ba78, 0x67ba78, 0x67ba78, 0x91d29e, 0x91d29e], {}, 16);
    w.turned([[0.426, -0.44], [0.434, -0.42], [0.434, 0], [0.426, 0.02]], 0xfcf9f5, {}, 16);
    w.turned([[0.12, 0.8], [0.12, 1.34], [0.05, 1.34], [0.04, 1.28]], [0xfcf9f5, 0xfcf9f5, 0xddceb1], {}, 12); w.turned([[0.12, 1.06], [0.155, 1.08], [0.155, 1.16], [0.12, 1.18]], RED, {}, 12);
  });
  kit.animate((_, time) => { root.position.set(x, 0.1 + 0.06 * Math.sin(time * 1.3 + x), z); root.rotation.set(0.12 * Math.sin(time * 1.1 + z), yaw + 0.3 * Math.sin(time * 0.21), 0.14 * Math.sin(time * 0.8 + x), 'YXZ'); rim.yaw = root.rotation.y; });
  return root;
}
