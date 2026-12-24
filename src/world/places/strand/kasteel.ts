import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BEAM, BLUE, RED, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { rounded, type Joiner } from '../../stationKit';
import { arch, Decor, part, ring, Round, track } from './decor';

const SAND = 0xf3cf8a;

/** Toren zoals hij uit een emmertje komt: vier kantelen op een stompe kegel. */
function toren(j: Joiner) {
  j.turned([[0.56, 0], [0.52, 0.06], [0.44, 0.7], [0.48, 0.74], [0.48, 0.84], [0.3, 0.84], [0, 0.82]], [shade(SAND, 0.84), SAND, SAND, SAND, shade(SAND, 1.1)], {}, 16);
  for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; j.block(0.24, 0.24, 0.2, SAND, { x: Math.cos(a) * 0.36, y: 0.92, z: Math.sin(a) * 0.36, ry: -a + Math.PI / 2 }, 0.05); }
}

/**
 * Bouwplaats naast het zandkasteel. Twee kinderen zetten een volmaakte toren neer, de architect vergelijkt hem met zijn tekening
 * (die ondersteboven hangt), en keurt hem af door er bovenop te springen.
 */
export function kasteel(kit: Kit) {
  const X = -10.4, Z = 42.9, h = (x: number, z: number) => kit.terrain.height(x, z), y = h(X, Z), p = kit.place(X, Z, 5), d = new Decor(p), round = new Round(13.4, 1, 5), { big, small } = d;
  d.letters(256, { plan: { w: 256, h: 196, draw: (g, w, k) => {
    g.fillStyle = '#1789e6'; g.fillRect(-w / 2, -k / 2, w, k); g.rotate(Math.PI); g.strokeStyle = '#fffaf0'; g.lineWidth = 9; g.lineJoin = 'round'; g.lineCap = 'round'; g.beginPath();
    for (const [x, b, t] of [[-78, 44, -34], [-26, 52, -62], [34, 44, -20]]) { g.moveTo(x, 62); g.lineTo(x, t); for (let i = 0; i < 3; i++) { const s = b / 5; g.lineTo(x + s * (i * 2), t - 14); g.lineTo(x + s * (i * 2 + 1), t - 14); g.lineTo(x + s * (i * 2 + 1), t); if (i < 2) g.lineTo(x + s * (i * 2 + 2), t); } g.lineTo(x + b, 62); }
    g.moveTo(-96, 62); g.lineTo(96, 62); g.stroke();
  } } });

  // Tekening op een schoolbord van drijfhout, laag en achterover zodat je er van boven op kijkt
  const ezel = { x: X - 2.1, y: h(X - 2.1, Z + 0.1), z: Z + 0.1, ry: 0.35 };
  big.at(ezel, () => { for (const s of [-1, 1]) { big.block(0.13, 1.16, 0.13, WOOD, { x: s * 0.62, y: 0.52, z: 0.04, rx: -0.5 }, 0.04); big.block(0.12, 0.86, 0.12, shade(WOOD, 0.85), { x: s * 0.62, y: 0.4, z: -0.44, rx: 0.42 }, 0.04); } big.block(1.62, 0.13, 0.22, WOOD, { y: 0.3, z: 0.22 }, 0.04); big.slab(rounded(1.5, 1.04, 0.06), 0.06, BLUE, { y: 0.74, z: 0.0, rx: -0.5 }, 0.02); });
  d.text('plan', rounded(1.4, 0.94, 0.04), [ezel, { y: 0.755, z: 0.028, rx: -0.5 }]);
  // Afgezette bouwplek met paaltjes en lint
  const pegs = [[-0.95, -0.7], [0.95, -0.75], [1.0, 0.75], [-0.9, 0.8]].map(([x, z]) => V(X + x, h(X + x, Z + z), Z + z));
  for (const q of pegs) small.turned([[0.07, -0.1], [0.08, 0.3], [0.05, 0.36], [0, 0.37]], RED, { x: q.x, y: q.y, z: q.z }, 8);
  pegs.forEach((q, i) => { const n = pegs[(i + 1) % 4], a = q.clone().setY(q.y + 0.27), b = n.clone().setY(n.y + 0.27); small.tube((t) => a.clone().lerp(b, t).add(V(0, -arch(t) * 0.07, 0)), () => 0.032, (t) => new Color(Math.floor(t * 9.99) % 2 ? RED : WHITE), 10, 5); });
  // Berg zand en een vergeten schep
  small.blob(V(X + 2.1, h(X + 2.1, Z - 0.9) - 0.05, Z - 0.9), [0.72, 0.4, 0.6], () => new Color(SAND), { n: 7, m: 14, wob: 0.1 }); small.block(0.1, 0.8, 0.1, WOOD, { x: X + 2.05, y: y + 0.7, z: Z - 0.9, rz: -0.3 }, 0.03); small.block(0.3, 0.1, 0.12, YELLOW, { x: X + 2.18, y: y + 1.12, z: Z - 0.9, rz: -0.3 }, 0.04);

  const tower = d.part(toren, { x: X, y, z: Z });
  const bucket = d.part((j) => { j.turned([[0.64, 0.02], [0.68, 0.06], [0.64, 0.12], [0.53, 0.86], [0.5, 0.92], [0, 0.92]], [YELLOW, YELLOW, RED, RED, shade(RED, 0.9), shade(RED, 0.9)], {}, 18); j.tube((t) => V(Math.cos(Math.PI * t) * 0.62, 0.14 + Math.sin(Math.PI * t) * 0.3, 0.3 + Math.sin(Math.PI * t) * 0.4), () => 0.035, () => new Color(BEAM), 10, 6); }, { x: X, y, z: Z });
  d.done();

  const boss = kit.life.add('krab', { at: [X - 1.5, y, Z + 0.95], hat: 'helm', yaw: 0.3, look: 3, busy: true });
  const kid = kit.life.add('kokko', { at: [X + 0.95, y, Z - 0.2], scale: 0.78, look: 2, yaw: -0.8, busy: true }), pal = kit.life.add('kokko', { at: [X + 1.75, y, Z + 0.55], scale: 0.7, look: 1, hold: 'ijsje', yaw: -0.6, act: 'idle' });
  const plan = new Vector3(ezel.x, ezel.y + 0.4, ezel.z), site = new Vector3(X, y + 0.4, Z);
  // Emmer: drie tikken, optillen en opzij; aan het eind van de ronde komt hij vol zand terug.
  const up = track(0, 0, 1.75, 0, 1.9, -0.05, 2.25, 1.15, 2.6, 1.1, 3.0, 0, 11.6, 0, 12.1, 1.1, 12.5, 1.1, 12.75, 0), aside = track(1.9, 0, 2.2, 0, 2.9, 1, 11.7, 1, 12.4, 0);
  p.animate((dt, time) => {
    const t = round.tick(dt, time), tap = Math.max(ring(t - 0.5, 30, 12), ring(t - 0.95, 30, 12), ring(t - 1.4, 30, 12)), f = part(t, 6.5, 6.95), back = part(t, 8.6, 9.7), flat = t > 6.95 && t < 12.6;
    bucket.position.set(X + aside(t) * 1.25, y + up(t), Z - aside(t) * 0.85); bucket.scale.set(1 + tap * 0.12, 1 - tap * 0.2, 1 + tap * 0.12); bucket.rotation.z = -Math.sin(aside(t) * Math.PI) * 0.4;
    // Platgesprongen: breed en laag, met een korte natrilling
    tower.scale.set(flat ? 1.34 : 1, flat ? 0.2 + ring(t - 6.95, 24, 8) * 0.12 : 1 + ring(t - 2.0, 18, 6) * 0.05, flat ? 1.34 : 1);
    // De architect: loopt naar zijn werk, springt, en wandelt tevreden terug
    boss.position.set(X - 1.5 + (f - back) * 1.5, y + arch(f) * 1.25 + (f === 1 ? (1 - back) * 0.18 : f * 0.18), Z + 0.95 * (1 - f + back));
    boss.watch = t > 3.2 && t < 5.2 ? site : t > 5.2 && t < 6.1 ? plan : null; kid.watch = pal.watch = t > 5.5 && t < 7.5 ? boss.position : t < 2.5 ? site : null;
    kid.act = t < 1.6 || t > 12.7 ? 'work' : t > 2.5 && t < 5 ? 'cheer' : 'idle';
    if (round.hits(2.7)) kid.emote('ster', 1.2);
    if (round.hits(4.3)) boss.emote('vraag', 1.3);
    if (round.hits(6.95)) { kit.puffs.burst(site.setY(y + 0.1), { count: 8, size: 0.3, speed: 2.2, up: 0.8, color: 0xffe9b8 }); site.setY(y + 0.4); kit.life.react('bad', site, 2.4); }
    if (round.hits(9.8)) boss.emote('ster', 1.3);
    if (round.hits(7.6)) pal.emote('lach', 1.5);
  });
}
