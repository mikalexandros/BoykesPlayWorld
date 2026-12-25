import { Color, Mesh, Vector4 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import type { Resident } from '../../life';
import { ORANGE, WHITE, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { COBALT, CORAL, MINT } from './huis';
import { Rhythm } from './ritme';
import { Shaper } from './shaper';
import { wet } from './wet';

/** Rondje om de waterlelies: middelpunt en halve assen. */
const LAP = { x: -30.2, z: 3.1, long: 4.7, short: 2.25 };
/** De lijn telt knopen van `STEP` uit elkaar; aan deze knopen hangt een kind in een zwemband. */
const STEP = 0.62, KIDS = [4, 7, 10, 13], RINGS = KIDS.length, NODES = KIDS[RINGS - 1] + 1, SIZE = 1.3, WIDE = 1.14 * SIZE;
/** Per ronde: zwemmen, stoppen om te tellen, de slaper wekken, en weer door. Die knikkebolt al snel weer weg. */
const CYCLE = 15, HALT = 9.2, WAKE = 12.8, GO = 14.2, DOZE = 3;

/** Dobbers tussen de banden, als [knoop, hoeveel verder]: waar een band zit, zou je ze toch niet zien. */
const FLOATS = [[1, 0], [1, 0.55], [2, 0.1], [2, 0.65], [3, 0.1], ...KIDS.slice(1).flatMap((k) => [[k - 2, 0.2], [k - 2, 0.8]])] as const, PARTS = RINGS + FLOATS.length;

/** Alle zwembanden en dobbers in één mesh; de shader zet deel n op zijn plek op het water. */
function gear() {
  const j = new Shaper(); let part = 0; j.limb = () => part;
  const ring = (a: number, b: number, m = 8, r = 0.15) => { for (let i = 0; i < m; i++) j.skin((s, t) => V(Math.sin(s * TAU) * (0.43 + Math.cos(t) * r), 0.05 + Math.sin(t) * r, Math.cos(s * TAU) * (0.43 + Math.cos(t) * r)), 3, 12, new Color(i % 2 ? b : a), { from: i / m, to: (i + 1) / m, side: -1 }); };
  // Vooraan de eend, want die wil iedereen
  ring(YELLOW, YELLOW);
  const duck = new Color(YELLOW), beak = new Color(ORANGE), ink = new Color(0x172130);
  j.tube((t) => V(0, 0.1 + t * 0.36, 0.5 + Math.sin(t * Math.PI) * 0.07), (t) => 0.13 - t * 0.03, () => duck, 5, 10); j.blob(V(0, 0.5, 0.58), 0.185, () => duck, { n: 9, m: 12 }); j.blob(V(0, 0.46, 0.77), [0.1, 0.045, 0.09], () => beak, { n: 6, m: 9 });
  for (const s of [-1, 1]) j.blob(V(s * 0.105, 0.55, 0.725), 0.032, () => ink, { n: 5, m: 7 });
  part = 1; ring(CORAL, WHITE); part = 2; ring(COBALT, WHITE); part = 3; ring(MINT, WHITE);
  FLOATS.forEach((_, i) => { part = RINGS + i; const c = new Color(i % 2 ? WHITE : CORAL); j.turned([[0.02, 0.14], [0.085, 0.13], [0.115, 0.07], [0.115, 0.01], [0.14, -0.06], [0.2, -0.25]], [c.getHex(), c.getHex(), c.getHex(), c.getHex(), c.getHex(), c.getHex()], {}, 9); });
  return j.build();
}
const PLACE = `vec4 a = uAt[int(sway+.5)]; float ca = cos(a.w), sa = sin(a.w); transformed *= ${SIZE.toFixed(1)}; transformed = vec3(ca*transformed.x+sa*transformed.z, transformed.y+a.y, ca*transformed.z-sa*transformed.x)+vec3(a.x, 0., a.z);
  vWN = vec3(ca*normal.x+sa*normal.z, normal.y, ca*normal.z-sa*normal.x); vNormal = normalize(normalMatrix*vWN);`;

/** Zwemles: een pinguïn sleept een klasje aan een drijflijn rond de waterlelies. De laatste is al rondjes lang in slaap. */
export function buildZwemles(kit: Kit) {
  const p = kit.place(LAP.x, LAP.z, 7, { y: 0.4 }), at = Array.from({ length: PARTS }, () => new Vector4());
  const mesh = new Mesh(gear(), wet(kit.terrain, { vertex: `attribute float sway; uniform vec4 uAt[${PARTS}];`, pose: PLACE, uniforms: { uAt: { value: at } } })); mesh.receiveShadow = true; mesh.frustumCulled = false; p.detail(mesh, 75);
  const spot = (a: number) => V(LAP.x + Math.cos(a) * LAP.long, 0, LAP.z + Math.sin(a) * LAP.short), lap = { a: 2.4, v: 0 };
  // De lijn: elke knoop wordt meegetrokken door die ervoor en drijft na het stoppen nog even door
  const line = Array.from({ length: NODES }, (_, i) => spot(lap.a - i * 0.12)), before = line.map((q) => q.clone());
  const coach = kit.life.add('pinguin', { at: line[0].clone(), act: 'swim', hat: 'pet', scale: 1.5, look: 1, busy: true });
  const kids: Resident[] = KIDS.map((k, i) => kit.life.add('kokko', { at: line[k].clone(), act: i === RINGS - 1 ? 'sleep' : 'swim', scale: 0.74 * SIZE, look: [1, 0, 2, 3][i], hat: (['geen', 'bloem', 'geen', 'geen'] as const)[i], busy: true }));
  const sleeper = kids[RINGS - 1], own = new Rhythm(CYCLE), touching = kids.map(() => false), gap = V(0, 0, 0);

  p.animate((dt, time) => {
    const t = own.tick(time), step = Math.min(dt, 0.05), still = reducedMotion(), sail = t > HALT && t < GO ? 0 : 1, awake = t > WAKE || t < DOZE;
    // Schoolslag: elke haal geeft een duwtje, daarna drijft ze uit
    lap.v += (sail * (0.72 + 0.5 * Math.max(0, Math.sin(time * 0.46 * TAU)) ** 2) - lap.v) * (1 - Math.exp(-step * (sail ? 1.6 : 2.6)));
    lap.a += lap.v * step / Math.hypot(Math.sin(lap.a) * LAP.long, Math.cos(lap.a) * LAP.short);
    const nose = spot(lap.a), way = spot(lap.a + 0.05).sub(nose); coach.position.copy(nose); coach.yaw = Math.atan2(way.x, way.z);
    line[0].copy(nose).addScaledVector(way.normalize(), -0.55); before[0].copy(line[0]);
    for (let i = 1; i < NODES; i++) { const q = line[i], b = before[i]; gap.copy(q).sub(b); b.copy(q); q.addScaledVector(gap, Math.exp(-step * 1.5)); }
    for (let k = 0; k < 3; k++) {
      for (let i = 1; i < NODES; i++) { gap.copy(line[i]).sub(line[i - 1]); const l = gap.length(); if (l > STEP) line[i].addScaledVector(gap, STEP / l - 1); }
      // Niemand drijft het strand op
      for (const q of line) { const out = Math.hypot((q.x - LAP.x) / LAP.long, (q.z - LAP.z) / LAP.short) / 1.05; if (out > 1) q.set(LAP.x + (q.x - LAP.x) / out, 0, LAP.z + (q.z - LAP.z) / out); }
      for (let i = 1; i < RINGS; i++) { const a = line[KIDS[i - 1]], b = line[KIDS[i]]; gap.copy(b).sub(a); const l = gap.length(); if (l < WIDE) { a.addScaledVector(gap, -(WIDE / l - 1) * 0.35); b.addScaledVector(gap, (WIDE / l - 1) * 0.65); } }
    }
    const heave = (q: { x: number; z: number }) => Math.sin(time * 1.5 + q.x * 0.9 + q.z * 0.7) * 0.025;
    kids.forEach((kid, i) => {
      const q = line[KIDS[i]], lead = line[KIDS[i] - 2], y = heave(q), yaw = Math.atan2(lead.x - q.x, lead.z - q.z), near = i > 0 && gap.copy(q).sub(line[KIDS[i - 1]]).length() < WIDE + 0.03;
      kid.position.set(q.x, y + (kid === sleeper && !awake ? -0.02 : 0.13), q.z); kid.yaw = yaw; at[i].set(q.x, y, q.z, yaw);
      if (near && !touching[i] && !sail && !still) { kid.hop(0.14); kids[i - 1].hop(0.1); }
      touching[i] = near;
    });
    FLOATS.forEach(([k, f], i) => { const a = line[k], b = line[Math.min(NODES - 1, k + 1)], x = a.x + (b.x - a.x) * f, z = a.z + (b.z - a.z) * f; at[RINGS + i].set(x, heave({ x, z }), z, 0); });

    // Koppen tellen: één, twee, drie... en dan pas merkt ze wie er slaapt
    const count = Math.floor((t - HALT - 0.6) / 0.55); coach.watch = !sail && count >= 0 ? kids[Math.min(RINGS - 1, count)].position : null; sleeper.act = awake ? 'swim' : 'sleep';
    if (own.hit(WAKE - 1.3)) coach.emote('vraag', 1.1);
    if (own.hit(WAKE - 0.15)) coach.hop(0.35);
    if (own.hit(WAKE)) { sleeper.hop(0.45); sleeper.emote('uitroep', 1.2); kit.puffs.burst(sleeper.position, { count: 6, size: 0.26, speed: 1.8, up: 1.4 }); }
  });
}
