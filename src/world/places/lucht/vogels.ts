import { Bone, Color, Vector3 } from 'three';
import { clamp, lerp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT, shared } from '../../materials';
import { V } from '../../sculpt';
import { Line, RAIL } from '../../train/line';
import { heave, ride } from '../../train/track';
import { assemble, frame, Works } from '../../train/works';
import { PILES } from '../zee/palen';

interface Rig { body: Bone; head: Bone; legs: Bone; wings: readonly [Bone, Bone] }
interface Kind {
  /** Hoogte van het lijf boven de voeten. */ leg: number; speed: number;
  /** Vleugelslagen: hoe snel, en hoeveel van de vlucht hij zweeft. */ beat: number; glide: number;
  /** Pikt en huppelt op de grond. */ peck: boolean;
  build(w: Works): Rig;
}
/** Een zitplaats: vast, of ergens op het spoor van de Zeetrein. Vogels wisselen alleen binnen hun eigen groep. */
interface Perch { x: number; y: number; z: number; group: number; rail?: number; taken?: boolean }
interface Bird extends Rig {
  kind: Kind; on: Perch; from: Vector3; yaw: number;
  /** Vlucht: seconden onderweg (negatief is de afzet), hoe lang hij duurt en hoe hoog hij komt. */ air: number; long: number; rise: number;
  flap: number; open: number; bump: number; look: number; aim: number; tilt: number; nod: number; turn: number; stay: number; stretch: number;
}

const flat = (hex: number) => { const c = new Color(hex); return () => c; };
const INK = 0x172337;
const rig = (): Rig => { const body = new Bone(), head = new Bone(), legs = new Bone(), wings = [new Bone(), new Bone()] as const; body.add(head, legs, ...wings); return { body, head, legs, wings }; };
/** Vleugel van twee stukken: de slagpennen hebben een eigen kleur. Getekend voor links, rechts is het spiegelbeeld. */
function wing(w: Works, bones: Rig['wings'], x: number, y: number, z: number, s: number, hex: number, tip: number) {
  bones.forEach((bone, i) => {
    const k = i ? -1 : 1, part = (o: readonly (readonly [number, number])[]) => { const m = o.map(([a, b]) => [k * a * s, b * s] as const); return k > 0 ? m : m.reverse(); };
    bone.position.set(k * x, y, z); bone.rotation.order = 'ZYX'; w.on(bone);
    w.slab(part([[-0.02, -0.26], [0.36, -0.26], [0.6, -0.2], [0.6, 0], [0.34, 0.08], [-0.02, 0.06]]), 0.055 * s, hex, { rx: -Math.PI / 2 }, 0.02 * s); w.slab(part([[0.58, -0.2], [0.78, -0.2], [0.9, -0.16], [0.8, -0.04], [0.58, 0]]), 0.05 * s, tip, { rx: -Math.PI / 2 }, 0.02 * s);
  });
}

/** Ronde meeuw met een streng wenkbrauwtje. */
const GULL: Kind = {
  leg: 0.24, speed: 7.5, beat: 15, glide: 1, peck: false,
  build(w) {
    const r = rig(), WHITE = 0xf2f5f8, GREY = 0xa3b6c5, FEET = 0xe15647; r.head.position.set(0, 0.16, 0.2); r.legs.position.set(0, -0.12, -0.02);
    w.on(r.body).blob(V(0, 0, 0), [0.235, 0.22, 0.35], flat(WHITE), { n: 7, m: 12 }); w.slab([[-0.09, 0], [0.09, 0], [0.13, 0.26], [-0.13, 0.26]], 0.07, WHITE, { y: 0.03, z: -0.26, rx: -Math.PI / 2 - 0.12 }, 0.025);
    w.on(r.head).blob(V(0, 0.1, 0.03), [0.17, 0.18, 0.17], flat(WHITE), { n: 7, m: 11 }); w.tube((t) => V(0, 0.07 - t * t * 0.035, 0.16 + t * 0.2), (t) => 0.062 * (1 - t * 0.62), flat(0xe15647), 4, 8);
    for (const s of [-1, 1]) { w.blob(V(s * 0.128, 0.13, 0.115), [0.034, 0.044, 0.034], flat(INK), { n: 5, m: 8 }); w.block(0.1, 0.032, 0.05, GREY, { x: s * 0.122, y: 0.18, z: 0.112, rz: s * 0.42, ry: s * 0.7 }, 0.012); }
    w.on(r.legs); for (const s of [-1, 1]) { w.tube((t) => V(s * 0.085, -t * 0.1, 0), () => 0.026, flat(FEET), 2, 6); w.blob(V(s * 0.09, -0.11, 0.045), [0.055, 0.02, 0.085], flat(FEET), { n: 4, m: 8 }); }
    wing(w, r.wings, 0.17, 0.07, 0.1, 1, GREY, 0x2f3d54);
    return r;
  },
};
/** Pimpelmeesje: een gele bol met een blauw petje. */
const TIT: Kind = {
  leg: 0.21, speed: 6.5, beat: 30, glide: 0.35, peck: true,
  build(w) {
    const r = rig(), BLUE = 0x4d96d2, YELLOW = 0xf7efe0, LEGS = 0x5f7688; r.head.position.set(0, 0.1, 0.1); r.legs.position.set(0, -0.12, 0);
    w.on(r.body).blob(V(0, 0, 0), [0.185, 0.18, 0.215], flat(YELLOW), { n: 7, m: 10 }); w.blob(V(0, 0.028, -0.03), [0.182, 0.168, 0.205], flat(BLUE), { n: 4, m: 10, to: 0.42 }); w.slab([[-0.05, 0], [0.05, 0], [0.07, 0.24], [-0.07, 0.24]], 0.05, BLUE, { y: 0.03, z: -0.15, rx: -Math.PI / 2 + 0.3 }, 0.018);
    w.on(r.head).blob(V(0, 0.09, 0.02), [0.155, 0.145, 0.145], flat(0xf5f8fa), { n: 7, m: 10 }); w.blob(V(0, 0.1, 0.02), [0.16, 0.146, 0.15], flat(BLUE), { n: 4, m: 10, to: 0.3 }); w.tube((t) => V(0, 0.07, 0.14 + t * 0.08), (t) => 0.036 * (1 - t * 0.8), flat(INK), 2, 6);
    for (const s of [-1, 1]) w.blob(V(s * 0.108, 0.1, 0.105), [0.03, 0.036, 0.03], flat(INK), { n: 5, m: 8 });
    w.on(r.legs); for (const s of [-1, 1]) { w.tube((t) => V(s * 0.06, -t * 0.08, 0), () => 0.018, flat(LEGS), 2, 5); w.blob(V(s * 0.06, -0.08, 0.025), [0.03, 0.014, 0.05], flat(LEGS), { n: 3, m: 6 }); }
    wing(w, r.wings, 0.14, 0.05, 0.05, 0.52, BLUE, 0x3777ab);
    return r;
  },
};

/** Waar de mezen scharrelen: naast deze vakjes, aan deze kant van het pad. Loopt er iemand langs, dan wippen ze even opzij. */
const FORAGE: readonly (readonly [tile: number, side: number])[] = [[7, 1], [19, -1], [44, 1], [57, 1], [99, 1]];

/** Meeuwen op de meerpalen en de rails, mezen langs het pad. Komt de Zeetrein of een speler eraan, dan gaan ze ervandoor. */
export function birds(kit: Kit) {
  const line = new Line(), bones: Bone[] = [], w = new Works(bones), rail = (at: number, side: number): Perch => { const p = line.spot(at), yaw = line.yaw(at); return { x: p.x + Math.cos(yaw) * side * 0.36, y: RAIL, z: p.z - Math.sin(yaw) * side * 0.36, rail: at, group: 0 }; };
  const lagoon = line.nearest(-24, 17.8).at, perches: Perch[] = [...PILES.map(([x, z, y, yaw]) => ({ x: x + Math.sin(yaw) * 0.27, y, z: z + Math.cos(yaw) * 0.27, group: 0 })), rail(lagoon, 1), rail(lagoon + 1.7, -1), rail(lagoon + 11, 1), rail(line.nearest(-41, 15).at, 1), rail(line.nearest(4, 51.6).at, -1), rail(line.nearest(-20, 57).at + 2, 1)];
  const flock: Bird[] = [], hatch = (kind: Kind, on: Perch) => { const i = flock.length; on.taken = true; flock.push({ kind, ...kind.build(w), on, from: new Vector3(), yaw: i * 2.2, air: 9, long: 1, rise: 0, flap: 0, open: 0, bump: 0, look: 0, tilt: 0, aim: 0, nod: 0, turn: i * 0.4, stay: 8 + i * 4, stretch: 0 }); };
  for (const n of [0, 1, 2, 3, 4, 5, 6, 7, 9]) hatch(GULL, perches[n]);
  FORAGE.forEach(([tile, side], g) => {
    const p = kit.map.positions[tile], yaw = kit.tileYaw(tile, tile + 1), own = [[0.2, 2.5], [1.1, 3.1], [-0.7, 3], [0.6, 6.6], [-1.4, 6.2], [2.4, 7]].map(([along, off]) => { const x = p.x + Math.sin(yaw) * along + Math.cos(yaw) * off * side, z = p.z + Math.cos(yaw) * along - Math.sin(yaw) * off * side; return { x, y: kit.terrain.height(x, z), z, group: g + 1 }; }).filter((s) => s.y > 0.5);
    perches.push(...own); own.slice(0, 3).forEach((s) => hatch(TIT, s));
  });
  const mesh = assemble(w.build(), MAT.solid, frame(bones)); kit.scene.add(...flock.map((b) => b.body), mesh);

  const p = new Vector3(), q = new Vector3(), stand = (b: Bird, s: Perch, time: number, out: Vector3) => out.set(s.x, s.y + b.kind.leg + (s.rail === undefined ? 0 : heave(s.rail, time)), s.z);
  /** Te dicht bij de speler, of bij de trein die eraan komt of er al staat. */
  const danger = (s: Perch, room = 0) => {
    if (s.rail === undefined) return Math.hypot(s.x - shared.uCut.value.x, s.z - shared.uCut.value.z) < 3.1 + room;
    return line.wrap(s.rail - ride.uNose.value + 32) < (ride.uPace.value > 0.03 ? 42 : 33);
  };
  const leave = (b: Bird, time: number) => {
    const free = perches.filter((s) => s.group === b.on.group && !s.taken && !danger(s, 1.4) && Math.hypot(s.x - b.body.position.x, s.z - b.body.position.z) < 48); if (!free.length) return;
    const to = free[Math.floor(Math.random() * free.length)]; b.on.taken = false; to.taken = true; stand(b, b.on, time, b.from); b.on = to;
    const d = Math.hypot(to.x - b.from.x, to.z - b.from.z); b.air = -0.24; b.long = lerp(0.5, 1.3, b.kind.glide) + d / b.kind.speed; b.rise = Math.min(5, 1.2 + d * 0.14); b.flap = b.stretch = 0;
  };
  kit.animate((dt, time) => {
    mesh.visible = !kit.wide; if (!dt) return;
    const calm = reducedMotion();
    for (const b of flock) {
      const { kind, body, on } = b, flying = b.air < b.long; let pitch = 0, roll = 0, beat = 0; stand(b, on, time, p);
      if (flying) {
        b.air += dt; const u = clamp(b.air / b.long), k = u * u * (3 - 2 * u), yaw = Math.atan2(p.x - b.from.x, p.z - b.from.z), bow = Math.sin(u * Math.PI) * b.long * 0.5 * kind.glide; q.copy(body.position);
        // Afzetten, klimmen, zweven, en op het laatst met open vleugels afremmen
        const push = clamp(-b.air / 0.24), land = clamp((u - 0.8) / 0.2), arc = Math.sin(Math.min(1, u * 1.08) * Math.PI) ** 0.8;
        body.position.set(lerp(b.from.x, p.x, k) + Math.cos(yaw) * bow, lerp(b.from.y, p.y, k) + b.rise * (u < 0.92 ? arc : 0) - 0.09 * Math.sin(push * Math.PI), lerp(b.from.z, p.z, k) - Math.sin(yaw) * bow);
        if (u > 0 && u < 0.97) { const to = Math.atan2(body.position.x - q.x, body.position.z - q.z), turn = Math.atan2(Math.sin(to - b.yaw), Math.cos(to - b.yaw)); b.yaw += turn * (1 - Math.exp(-dt * 9)); roll = clamp(-turn * 3, -0.6, 0.6); }
        const power = Math.max(clamp(1 - u * 3.4), land, 1 - kind.glide, Math.sin(time * 0.9 + b.stay) > 0.75 ? 0.7 : 0); b.flap += dt * kind.beat * (0.8 + 0.5 * power); beat = 0.16 + Math.sin(b.flap) * 0.85 * power; pitch = u <= 0 ? -0.3 * push : lerp(-0.35 * clamp(1 - u * 4), -0.55, land);
        if (b.air >= b.long) { b.bump = 0.45 * kind.leg; b.stay = lerp(14, 40, Math.random()) * (kind.peck ? 0.5 : 1); b.turn = 0.5; b.aim = 0; }
      } else {
        body.position.copy(p); b.stretch = Math.max(0, b.stretch - dt); b.bump *= Math.exp(-dt * 7); b.stay -= dt;
        // Kijken met rukjes; de meeuw strekt af en toe op zijn gemak één vleugel, de mees pikt en draait zich met een hupje om
        if ((b.turn -= dt) < 0) {
          const r = Math.random(); b.turn = lerp(0.7, 3.4, Math.random()) * (kind.peck ? 0.4 : 1); b.aim = r < 0.2 ? 0 : lerp(-1.3, 1.3, Math.random()); b.nod = r > 0.85 ? 0.7 : 0;
          if (kind.peck && r > 0.45) { b.aim = 0; b.nod = r > 0.75 || calm ? 1.2 : 0; if (!b.nod) { b.yaw += lerp(-1.4, 1.4, Math.random()); b.bump = -0.12; } } else if (!kind.peck && r < 0.08 && !calm) { b.stretch = 2.2; b.turn = 2.4; }
        }
        if (danger(on) || (b.stay < 0 && !calm)) leave(b, time);
      }
      const snap = 1 - Math.exp(-dt * 16), wide = flying ? 1 : 0; b.look += ((flying ? 0 : b.aim) - b.look) * snap; b.tilt += ((flying ? 0 : b.nod) - b.tilt) * snap; b.open += (wide - b.open) * (1 - Math.exp(-dt * (wide ? 22 : 8)));
      const bow = kind.peck ? b.tilt * 0.5 : 0; body.position.y -= b.bump + bow * 0.05; body.rotation.set(pitch + bow, b.yaw, roll, 'YXZ'); b.head.rotation.set(b.tilt - pitch * 0.8 - bow, b.look, 0, 'YXZ'); b.legs.rotation.x = flying && b.air > 0 && b.air < b.long * 0.84 ? 1.2 : -pitch - bow; b.legs.scale.y = 1 - Math.max(0, b.bump) * 3;
      const lazy = Math.sin(clamp(b.stretch / 2.2) * Math.PI) ** 0.5; b.wings.forEach((bone, i) => { const s = i ? -1 : 1, fold = 1 - Math.max(b.open, i ? 0 : lazy * 0.8); bone.rotation.set(0, s * fold * 1.5, s * lerp(beat, -1.18, fold)); });
    }
  });
}
