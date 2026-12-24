import { AdditiveBlending, DoubleSide, Group, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import type { Kit } from '../kit';
import { MAT, shared } from '../materials';
import { TAU, V } from '../sculpt';
import { lamplit } from './eilanden/gloed';
import { along, Rhythm, type Keys } from './eilanden/ritme';
import { back, beam, MINI, village } from './schildpad/dorp';
import { Beast, FORE, HEAD, HIND, TAIL } from './schildpad/lijf';

/** Haar rondje: een ovaal dat schuin in de baai ligt, zodat ze nergens de kant of de waterval raakt. Langs de eilanden zwemt ze met de spelers mee. */
const LAP = 88, LOOP = { x: -23.4, z: -19, long: 6.5, short: 3.4, tilt: -0.3 }, SIZE = 0.95;
/** Eén slag: peddels omhoog en naar voren, krachtig naar achteren, en dan lang uitdrijven. */
const STROKE = 6.4;
const FLAP: Keys = [[0, 0], [0.2, 0.34], [0.27, 0.36], [0.46, -0.3], [0.62, -0.2], [0.9, 0], [1, 0]], SWEEP: Keys = [[0, 0], [0.27, 0.3], [0.5, -0.5], [0.66, -0.52], [1, 0]], SURGE: Keys = [[0, 0], [0.3, -0.12], [0.6, 0.2], [1, 0]];
/** In elke ronde zucht ze een keer diep, en steekt ze een keer haar kop onder water om te kijken wie daar zwemt. */
const CYCLE = 31, SIGH = 6, DIP = 19;
const RISE: Keys = [[0, 0], [2.3, 0.2], [2.9, 0.21], [4.0, -0.13], [5.1, 0.03], [6.4, 0]], CHIN: Keys = [[0, 0], [2.3, -0.24], [2.9, -0.26], [4.0, 0.16], [6.2, 0]];
const DIVE: Keys = [[0, 0], [0.7, -0.22], [1.6, 0.72], [3.9, 0.76], [4.6, -0.24], [5.4, 0.05], [6.2, 0]], DROOP: Keys = [[0, 0], [2.0, 0.55], [2.9, 1], [4.2, 1], [5.4, 0]];

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
/** Knipperen op onregelmatige momenten, soms twee keer achter elkaar. */
const blinks = (t: number) => { const n = Math.floor(t / 4.3), f = t - n * 4.3 - 0.7 - 2 * Math.abs(Math.sin(n * 12.9)), one = (a: number) => Math.max(0, 1 - Math.abs(a - 0.11) / 0.11); return Math.min(1, 1.5 * Math.max(one(f), n % 3 ? 0 : one(f - 0.42))); };

/** De reuzenschildpad met een dorpje op haar rug. */
export function buildSchildpad(kit: Kit) {
  const p = kit.place(LOOP.x, LOOP.z, 15, { y: 0 }), turtle = new Group(), beast = new Beast(kit.terrain), v = village(), { root, tip } = beast;
  const stone = new Mesh(v.stone, lamplit(v.lamps, 1.15)), light = new Mesh(v.light, MAT.lamp), helm = new Mesh(v.helm, MAT.prop), shine = new MeshBasicMaterial({ vertexColors: true, transparent: true, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }), ray = new Mesh(beam(), shine);
  stone.castShadow = stone.receiveShadow = true; helm.position.copy(v.wheel); ray.position.copy(v.lamps[0]);
  turtle.name = 'schildpad'; turtle.scale.setScalar(SIZE); turtle.rotation.order = 'YXZ'; turtle.add(beast, stone, light); p.add(turtle); turtle.add(p.detail(helm, 48), ray);

  const on = turtle, scale = MINI, up = (x: number, z: number, lift = 0) => V(x, back(x, z) + lift, z);
  // De stuurman denkt dat hij stuurt; verder een visser op de staart, iemand die de stoep veegt en iemand die altijd zwaait
  const crew = [
    kit.life.add('pinguin', { on, at: up(0, 1.98), yaw: 0, act: 'work', hat: 'pet', scale }),
    kit.life.add('kokko', { on, at: v.jetty.clone().setZ(v.jetty.z + 0.15), yaw: Math.PI, act: 'idle', hold: 'hengel', hat: 'strohoed', scale, look: 1 }),
    kit.life.add('kokko', { on, at: up(-0.95, 1.72), yaw: -0.5, act: 'work', hold: 'bezem', scale, look: 2 }),
    kit.life.add('krab', { on, at: up(1.75, 1.42), yaw: 0.8, act: 'wave', scale, look: 0 }),
  ];

  const own = new Rhythm(CYCLE), nose = V(0, 0, 0), at = V(0, 0, 0), hero = shared.uCut.value, look = { yaw: 0, nod: 0, yawV: 0, nodV: 0 }; let near = false, hello = -99, puffed = 0;
  const course = (t: number) => { const a = t / LAP * TAU, c = Math.cos(LOOP.tilt), s = Math.sin(LOOP.tilt), x = Math.cos(a) * LOOP.long, z = Math.sin(a) * LOOP.short, vx = -Math.sin(a) * LOOP.long, vz = Math.cos(a) * LOOP.short; return { x: LOOP.x + x * c - z * s, z: LOOP.z + x * s + z * c, yaw: Math.atan2(vx * c - vz * s, vx * s + vz * c) }; };
  p.animate((dt, time) => {
    const still = reducedMotion(), e = own.tick(time), sigh = still ? 0 : e - SIGH, dip = still ? 0 : e - DIP, beat = time / STROKE, c = beat % 1, late = (c + 0.94) % 1;
    const { x, z, yaw } = course(time), turn = wrap(course(time + 1).yaw - yaw), ahead = along(SURGE, c), breath = Math.sin(time * 0.9) * 0.035, rise = along(RISE, sigh);
    turtle.position.set(x + Math.sin(yaw) * ahead, breath + rise, z + Math.cos(yaw) * ahead);
    turtle.rotation.set(-ahead * 0.06 - rise * 0.12 + along(DIVE, dip) * 0.045, yaw, -turn * 0.35 + Math.sin(time * 0.63) * 0.012);

    // Peddels: de punt loopt iets achter op de schouder, en in een bocht doet de buitenste het werk
    for (const [i, s] of [1, -1].entries()) {
      const work = 1 + clamp(-turn * s * 3, -0.5, 0.35);
      root[FORE + i].set(along(FLAP, late) * -0.5, -s * along(SWEEP, c) * work, s * along(FLAP, c) * 0.75 * work); tip[FORE + i].set(along(FLAP, c) * -0.8, -s * along(SWEEP, late) * 1.25 * work, s * along(FLAP, late) * 1.2 * work);
      const kick = Math.sin(beat * TAU + i * 2.6) * 0.14; root[HIND + i].set(0, -turn * 1.5 + kick, 0); tip[HIND + i].set(0, -turn * 3 + kick * 2, s * 0.1 * Math.sin(beat * TAU + i * 2.6 - 0.7));
    }
    root[TAIL].y = -turn; tip[TAIL].y = -turn * 3 + Math.sin(time * 1.3) * 0.12;

    // Kijken: naar wie er langsloopt als ze haar hals zo ver krijgt, en anders alvast de bocht in
    turtle.updateMatrix(); turtle.updateMatrixWorld(true);
    at.set(hero.x - x, hero.y + 1 - 1.2, hero.z - z); const far = Math.hypot(at.x, at.z), side = wrap(Math.atan2(at.x, at.z) - yaw), seen = far < 27 && Math.abs(side) < 2.3;
    if (seen && !near && time - hello > 14) hello = time;
    near = seen;
    const greet = time - hello - 0.9, want = seen ? clamp(side, -1.05, 1.05) : clamp(turn * 4, -0.4, 0.4), nod = seen ? -Math.atan2(at.y, far) * 0.9 : 0, step = Math.min(dt, 0.05);
    look.yawV += ((want - look.yaw) * 7 - look.yawV * 5) * step; look.yaw += look.yawV * step; look.nodV += ((nod - look.nod) * 7 - look.nodV * 5) * step; look.nod += look.nodV * step;
    const dive = along(DIVE, dip), shake = dip > 4.5 && dip < 5.6 ? Math.sin((dip - 4.5) * 17) * 0.16 * (5.6 - dip) : 0, bow = greet > 0 && greet < 1.5 ? Math.sin(greet / 1.5 * Math.PI) * 0.16 : 0, calm = dive > 0.1 ? 0.35 : 1;
    root[HEAD].set(0, 0, 0); tip[HEAD].set(look.nod * calm + dive + along(CHIN, sigh) + bow + Math.sin(time * 0.9 - 0.6) * 0.02 - ahead * 0.1, look.yaw * calm + shake, -look.yaw * 0.14 + shake * 0.8);
    beast.gaze.value.set(clamp(look.yawV * 1.4, -0.6, 0.6), clamp(-look.nodV * 1.4, -0.5, 0.5));
    beast.lid.value = Math.max(blinks(time), along(DROOP, sigh), bow * 6.2, dive > 0.35 ? 1 : 0);

    // De vuurtoren zwaait zijn licht over de baai zodra het schemert
    ray.visible = kit.light.dusk > 0.02 && !kit.wide; ray.rotation.y = time * 0.62; shine.color.setScalar(kit.light.dusk * 0.62);
    // Stuurwiel: een paar flinke slagen, tevreden kijken, en dan terug. Zij trekt zich er niets van aan.
    helm.rotation.z = along([[0, 0], [0.09, -2.6], [0.12, -2.45], [0.5, -2.45], [0.6, 0.3], [0.63, 0], [1, 0]], time / 11 % 1);
    if (dt === 0 || still) return;
    const spray = (n: Vector3, o: Parameters<typeof kit.puffs.burst>[1]) => kit.puffs.burst(beast.onHead(nose.copy(n)), o);
    for (const k of [0, 0.32]) if (own.hit(SIGH + 3.0 + k)) for (const s of [1, -1]) spray(V(s * 0.3, 1.1, 7.5), { count: 2, size: 0.3 - k * 0.3, speed: 0.9, up: 0.7, life: 0.9, ring: 0.1, drag: 2 });
    if (own.hit(SIGH + 3.3)) crew.forEach((r) => r.hop(0.16));
    if (own.hit(DIP + 1.35)) kit.puffs.burst(beast.onHead(nose.set(0, 0.4, 6.6)).setY(0.05), { count: 7, size: 0.34, speed: 2.4, up: 1.3, ring: 0.9, life: 0.55, color: 0xe4fbff });
    for (let i = 0; i < 5; i++) if (own.hit(DIP + 1.9 + i * 0.38)) kit.puffs.burst(beast.onHead(nose.set(0, 0.8, 7.3)).setY(0.04), { count: 2, size: 0.15 + 0.03 * (i % 2), speed: 0.25, up: 0.35, ring: 0.3, life: 0.6, color: 0xe4fbff });
    if (own.hit(DIP + 4.15)) kit.puffs.burst(beast.onHead(nose.set(0, 0, 6.2)).setY(0.1), { count: 8, size: 0.3, speed: 2, up: 2.6, ring: 1, life: 0.6, color: 0xe4fbff });
    // Rook uit de schoorsteen: drie dikke wolkjes, en dan weer een tijdje niets
    const n = Math.floor(time / 0.62); if (n !== puffed) { puffed = n; if (n % 9 < 3) kit.puffs.burst(turtle.localToWorld(nose.copy(v.smoke)), { count: 1, size: 0.24, speed: 0.12, up: 1.05, life: 1.7, ring: 0.02, drag: 0.5 }); }
  });
}
