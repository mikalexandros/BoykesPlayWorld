import { Color, type Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { MAT } from '../../materials';
import { CREAM, deck, lampion, pole, RED, shade, TEAL, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Joiner } from '../../stationKit';
import { bench, Cycle, during, ease, part, raise, sign, track } from './bench';

/** De ketel, en hoe het schaap en zijn klanten eromheen staan. */
const POT = { x: -0.42, z: 0.55 };
const LINE = { x: 2.25, z: 0.95 };
const PINK = 0xff94bd, BLUSH = 0xffc9dc, SKY = 0x9fd0fb, MIST = 0xd8ecff, GOLD = 0xffc431;
/** Eén ronde: spinnen, uitdelen, drie happen, en ondertussen likt de volgende klant aan het schaap. */
const ROUND = 13, DONE = 5.6, GIVEN = 6.5, BITES = [7.4, 8.3, 9.2], LICK = 8.7, QUEUE = 11;

/** Dot suiker met lichte bovenkant. */
const fluff = (j: Joiner, at: Vector3, r: number, low: number, high: number, fine = 1) => { const a = new Color(low), b = new Color(high); j.blob(at, [r, r * 0.92, r], (_, p) => a.clone().lerp(b, Math.min(1, Math.max(0, (p.y - at.y) / r * 0.9 + 0.35))), { n: Math.round(9 * fine), m: Math.round(16 * fine) }); };
/** Papieren puntzak met drie banden die omhoog draaien. */
function cone(j: Joiner, foot: Vector3, h: number, r: number) {
  const at = (a: number, t: number) => { const w = r * (0.12 + 0.88 * t), q = a + t * 2.6; return j.vertex(V(foot.x + Math.cos(q) * w, foot.y + h * t, foot.z + Math.sin(q) * w), V(Math.cos(q), -r / h, Math.sin(q)).normalize(), tone); }, n = 12, m = 5; let tone = new Color();
  for (let s = 0; s < 6; s++) {
    tone = new Color(s % 2 ? CREAM : TEAL); const from = (s >> 1) * Math.PI * 2 / 3 + (s % 2) * 0.8, wide = s % 2 ? Math.PI * 2 / 3 - 0.8 : 0.8;
    const grid = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: m + 1 }, (_, k) => at(from + wide * k / m, i / n)));
    for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { j.triangle(grid[i][k], grid[i + 1][k], grid[i][k + 1]); j.triangle(grid[i][k + 1], grid[i + 1][k], grid[i + 1][k + 1]); }
  }
  j.turned([[r * 1.02, h - 0.08], [r * 1.1, h - 0.03], [r * 1.1, h + 0.05], [r * 0.9, h + 0.06]], WHITE, { x: foot.x, y: foot.y, z: foot.z }, 24);
}
/** Een gesponnen draad die om een dot heen ligt: van hoek `a` tot `b`, en van hoogte `low` naar `high` (-1 tot 1). */
const strand = (j: Joiner, at: Vector3, r: number, a: number, b: number, low: number, high: number, hex: number) => j.tube((t) => { const q = a + (b - a) * t, y = low + (high - low) * t + 0.05 * Math.sin(t * 9), w = Math.sqrt(1 - y * y) * r * 1.005; return V(at.x + Math.sin(q) * w, at.y + y * r * 0.925, at.z + Math.cos(q) * w); }, (t) => r * 0.045 * Math.sin(Math.PI * Math.min(1, Math.max(0.04, t))) ** 0.5, () => new Color(hex), 20, 6);

/** De suikerspinkraam: onder een reusachtige suikerspin draait een schaap suikerspinnen die sprekend op hemzelf lijken. */
export function buildFloss(kit: Kit) {
  const o = V(-14.25, 9.5, -42.75), p = kit.place(o.x, o.z, 4.5, { y: 11 }), b = bench(), { j, gold, lit } = b;
  deck(j, {}, 3.5, 2.5, 3.4);
  // De reuzensuikerspin in zijn houder: uithangbord en dak tegelijk
  const top = V(-0.35, 0.12, -0.72); gold.turned([[0.62, 0], [0.62, 0.14], [0.4, 0.24], [0.34, 0.62], [0.46, 0.74], [0.46, 0.84], [0.3, 0.86]], GOLD, { x: top.x, z: top.z }, 24); cone(j, top, 2.3, 0.66);
  for (const [x, y, z, r, low, high] of [[0, 3.2, 0, 1.12, PINK, BLUSH], [-0.98, 2.92, 0.12, 0.66, SKY, MIST], [0.96, 2.98, 0.16, 0.7, PINK, BLUSH], [0.12, 2.76, 0.72, 0.62, PINK, BLUSH], [0.42, 4.02, 0.02, 0.76, SKY, MIST], [-0.42, 3.98, 0.1, 0.62, PINK, BLUSH], [0.12, 4.62, 0.02, 0.4, SKY, MIST]] as const) { const at = V(top.x + x, y, top.z + z); fluff(j, at, r, low, high, r > 1 ? 1.4 : 1); strand(j, at, r, -1.2, 0.9, 0.12, 0.5, high); if (r > 0.65) strand(j, at, r, 0.8, -0.9, -0.42, 0.02, high); }
  // Toonbank met de koperen ketel
  j.block(1.66, 0.62, 0.86, TEAL, { x: POT.x, y: 0.31, z: POT.z }, 0.07); j.block(1.82, 0.13, 1.02, CREAM, { x: POT.x, y: 0.66, z: POT.z }, 0.05);
  gold.turned([[0.32, 0.7], [0.56, 0.78], [0.7, 0.98], [0.78, 1.04], [0.78, 1.1], [0.7, 1.11], [0.56, 0.95], [0.22, 0.88], [0, 0.88]], [GOLD, GOLD, GOLD, 0xffdc74, 0xffdc74, shade(GOLD, 0.7)], { x: POT.x, z: POT.z }, 32);
  for (const [x, h, first] of [[1.6, 2.5, YELLOW], [-1.62, 2.1, RED]] as const) { const z = -1.05, s = Math.sign(x); pole(j, h, { x, z }, 0.1, WHITE); j.block(0.5, 0.1, 0.1, WHITE, { x: x - s * 0.2, y: h - 0.14, z }, 0.03); lampion(j, lit, { x: x - s * 0.38, y: h - 0.16, z }, first, 1.05); }
  raise(p, b, o, true); sign(p, o, 'SUIKERSPIN', 1.52, 0.42, { x: POT.x, y: 0.32, z: POT.z + 0.44 }, '#17b8b0');

  const mouth = V(POT.x, 0.97, POT.z).add(o), web = new Joiner(), pale = new Color(MIST), blue = new Color(SKY);
  web.tube((t) => V(Math.cos(t * Math.PI * 2) * 0.47, 0, Math.sin(t * Math.PI * 2) * 0.47), (t) => 0.115 + 0.05 * Math.sin(t * Math.PI * 10), (t) => blue.clone().lerp(pale, 0.5 + 0.5 * Math.sin(t * Math.PI * 10 + 1)), 40, 8); web.blob(V(0, 0, 0), [0.15, 0.13, 0.15], () => new Color(RED), { n: 5, m: 10 });
  const swirl = part(p, web.build(), MAT.prop, true); swirl.position.copy(mouth); swirl.castShadow = false;
  const puff = new Joiner(); puff.turned([[0.02, -0.5], [0.13, 0.08], [0, 0.1]], [CREAM, TEAL, CREAM], {}, 12); for (const [x, y, z, r] of [[0, 0.36, 0, 0.36], [-0.29, 0.26, 0.05, 0.2], [0.29, 0.28, 0.05, 0.21], [0.02, 0.24, 0.27, 0.2], [0.14, 0.64, 0, 0.22], [-0.15, 0.62, 0.03, 0.19]] as const) fluff(puff, V(x, y, z), r, SKY, MIST, 0.8);
  const floss = part(p, puff.build(), MAT.prop, true), { life, puffs } = kit;
  const cook = life.add('schaap', { at: V(1.06, 0.02, 0.5).add(o), yaw: -0.3, hat: 'koksmuts', look: 2, scale: 0.98, busy: true }), kid = life.add('kokko', { at: V(-1.52, 0.02, 0.86).add(o), yaw: 0.4, look: 1, scale: 0.86 }), next = life.add('zaadje', { at: [o.x + LINE.x, o.z + LINE.z], yaw: -0.4, look: 3, scale: 0.92 });
  const hand = V(-1.28, 0.62, 1.22).add(o), clock = new Cycle(ROUND, 6.5), at = V(0, 0, 0), cheek = V(1.42, 0.7, 0.66).add(o); let steam = 0;
  p.animate((dt, time) => {
    const t = clock.tick(time), calm = reducedMotion(), grown = 0.12 + 0.88 * ease(during(t, 0.4, DONE - 0.5)), fly = during(t, DONE + 0.25, GIVEN);
    swirl.rotation.y = -time * (calm ? 0.4 : 3.2);
    const eaten = BITES.reduce((k, bite, i) => k - (0.3 + i * 0.035) * ease(during(t, bite, bite + 0.12)), 1), size = Math.max(0, t < GIVEN ? grown : eaten);
    floss.visible = size > 0.03; floss.scale.setScalar(Math.max(0.01, size) * (1 + 0.16 * Math.sin(Math.PI * during(t, GIVEN, GIVEN + 0.25)))); floss.rotation.set(fly * -0.15, fly ? -time * 0.2 : -time * (calm ? 0.3 : 2.4), fly * 0.2);
    floss.position.lerpVectors(at.copy(mouth).setY(mouth.y + 0.18), hand, ease(fly)).y += Math.sin(Math.PI * fly) * 1.1;
    if (t < DONE && (steam -= dt) < 0) { steam = 1.5; puffs.burst(at.copy(mouth), { count: 2, size: 0.13, speed: 0.5, up: 0.9, ring: 0.4, life: 0.9, drag: 1.2, color: 0xd8ecff }); }
    if (clock.at(DONE - 0.1)) { cook.hop(0.28); cook.emote('ster', 0.9); } if (clock.at(GIVEN)) { kid.hop(0.25); kid.emote('hart', 1.1); }
    for (const bite of BITES) if (clock.at(bite)) puffs.burst(hand, { count: 4, size: 0.1, speed: 1.1, up: 0.8, ring: 0.15, life: 0.45, color: 0xd8ecff });
    kid.watch = t > DONE - 1.6 && t < GIVEN ? floss.position : null; kid.act = t > GIVEN + 0.4 && t < BITES[2] ? 'cheer' : 'idle';
    // De volgende klant kijkt van de ene blauwe wolk naar de andere, en vergist zich
    const near = track(t, [[6.4, 0], [7.3, 0.62], [LICK - 0.22, 0.55], [LICK, 1], [LICK + 0.3, 0.5], [QUEUE - 0.6, 0.5], [QUEUE + 0.4, 0]]);
    next.position.setX(o.x + LINE.x - near * 0.42); next.position.setZ(o.z + LINE.z - near * 0.2); next.yaw = near > 0.05 && t < QUEUE ? -1.9 : -0.4; next.watch = t < 6.6 ? floss.position : t < LICK + 1.4 ? cheek : null;
    if (clock.at(LICK)) { puffs.burst(cheek, { count: 5, size: 0.12, speed: 1.3, up: 0.9, ring: 0.1, life: 0.5, color: 0xd8ecff }); cook.hop(0.42); cook.emote('uitroep', 1.1); } if (clock.at(LICK + 0.5)) next.emote('hart', 1.2); if (clock.at(LICK + 1.1)) kid.emote('lach', 1.3); if (clock.at(LICK + 1.5)) cook.emote('druppel', 1.2);
    cook.watch = t < DONE ? floss.position : t > LICK && t < LICK + 1.6 ? next.position : null; cook.yaw = t > LICK && t < LICK + 2 ? 0.25 : -0.35; cook.act = t > LICK + 0.1 && t < LICK + 0.5 ? 'cheer' : 'idle';
  });
}
