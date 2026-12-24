import { Color, Vector3 } from 'three';
import type { Kit } from '../../kit';
import { BEAM, BLUE, CREAM, DARK, lampion, ORANGE, PILE, PLANK, RED, ROPE, shade, stool, WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { rounded } from '../../stationKit';
import { arch, Decor, part, ring, Round, track } from './decor';

const UP = new Vector3(0, 1, 0), INK = 0x141a33, SPRAY = 0xd9f6ff;

/**
 * De visser vangt er telkens een. Dat het steeds dezelfde is, ziet iedereen behalve hij: terwijl hij juicht, springt de vis
 * achter zijn rug de emmer weer uit.
 */
export function visser(kit: Kit) {
  const X = -18.9, Z = 48.6, y = 0.95, p = kit.place(X, Z, 5, { y: 2 }), d = new Decor(p), round = new Round(12.5, 1, 5), { big, small } = d;
  // Vlonder op één dikke meerpaal
  big.tube((t) => V(X + 0.12 - t * 0.12, -4.6 + t * 5.3, Z), (t) => 0.5 - t * 0.08, (t) => new Color(PILE).multiplyScalar(0.7 + t * 0.3), 5, 14); for (const k of [0.06, 0.2, 0.34]) big.turned([[0.42, -0.07], [0.52, -0.05], [0.52, 0.05], [0.42, 0.07]], ROPE, { x: X + 0.02, y: k, z: Z, rz: 0.05 }, 16);
  big.turned([[1.22, -0.24], [1.36, -0.2], [1.36, -0.04], [1.3, 0], [0, 0]], [BEAM, BEAM, PLANK, PLANK, PLANK], { x: X, y, z: Z }, 26); for (let i = -2; i <= 2; i++) big.block(2 * Math.sqrt(1.7 - (i * 0.5 + 0.25) ** 2) * 0.96, 0.05, 0.04, BEAM, { x: X, y: y + 0.002, z: Z + i * 0.5 + 0.25 }, 0.01);
  stool(big, { x: X - 0.1, y, z: Z - 0.2 }, RED, 0.42);
  // Bord met de vangst van vandaag, netjes geturfd
  d.letters(128, { turf: { w: 128, h: 88, draw: (g, w, h) => {
    g.fillStyle = '#2f5b6b'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = '#fffaf0'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath();
    for (let k = 0; k < 6; k++) { const x = -46 + (k % 3) * 36, yy = k < 3 ? -20 : 20; for (let i = 0; i < 4; i++) { g.moveTo(x + i * 6, yy - 12); g.lineTo(x + i * 6 - 1, yy + 12); } if (k < 5) { g.moveTo(x - 5, yy + 9); g.lineTo(x + 23, yy - 9); } } g.stroke();
  } } });
  const tally = { x: X + 0.62, y: y + 1.24, z: Z - 0.86, ry: -0.12, rz: -0.05 }; big.block(0.14, 1.5, 0.14, DARK, { x: X + 0.62, y: y + 0.6, z: Z - 0.93 }, 0.04); big.at(tally, () => big.slab(rounded(1.12, 0.8, 0.08), 0.12, YELLOW, {}, 0.03)); d.text('turf', rounded(0.98, 0.66, 0.05), [tally, { z: 0.066 }]);
  big.block(0.14, 1.9, 0.14, DARK, { x: X - 1.0, y: y + 0.75, z: Z - 0.62, rz: 0.06 }, 0.04); lampion(small, d.lit, { x: X - 1.28, y: y + 1.6, z: Z - 0.56 }, YELLOW, 0.9);

  const pail = d.part((j) => { j.turned([[0.24, 0], [0.34, 0.5], [0.38, 0.51], [0.38, 0.58], [0.31, 0.57], [0.28, 0.4], [0, 0.4]], [BLUE, BLUE, WHITE, WHITE, shade(BLUE, 0.5), 0x8fe4f7, 0x8fe4f7], {}, 16); j.tube((t) => V(Math.cos(t * Math.PI) * 0.37, 0.52 - Math.sin(t * Math.PI) * 0.2, 0.18 + Math.sin(t * Math.PI) * 0.22), () => 0.03, () => new Color(CREAM), 8, 6); }, { x: X + 0.86, y, z: Z + 0.34 });
  const fish = d.part((j) => {
    const skin = (_: number, q: Vector3) => new Color(Math.abs(q.x - 0.28) < 0.13 || Math.abs(q.x + 0.42) < 0.12 ? WHITE : ORANGE);
    j.blob(V(0, 0, 0), [0.44, 0.31, 0.2], skin, { n: 10, m: 20 }); j.slab([[-0.3, -0.09], [-0.3, 0.09], [-0.74, 0.36], [-0.84, 0.27], [-0.84, -0.27], [-0.74, -0.36]], 0.12, shade(ORANGE, 0.94), {}, 0.04); for (const s of [-1, 1]) { j.blob(V(0.27, 0.1, s * 0.15), 0.085, () => new Color(WHITE), { n: 5, m: 10 }); j.blob(V(0.3, 0.1, s * 0.205), 0.05, () => new Color(INK), { n: 4, m: 8 }); }
    j.slab([[0.16, 0.24], [-0.12, 0.5], [-0.24, 0.24]], 0.09, shade(ORANGE, 0.86), {}, 0.03); j.blob(V(0.42, -0.06, 0), [0.07, 0.05, 0.08], () => new Color(shade(ORANGE, 0.8)), { n: 4, m: 8 });
  });
  const rod = d.part((j) => { const c = (t: number) => V(0, Math.sin(t * 1.15) * 1.9, (1 - Math.cos(t * 1.15)) * 2.5 + t * 0.5); j.tube((t) => c(t), (t) => 0.06 - t * 0.032, (t) => new Color(t < 0.16 ? DARK : t < 0.2 || (t > 0.55 && t < 0.6) ? RED : 0xf2cf86), 12, 7); j.turned([[0.09, -0.05], [0.12, 0], [0.09, 0.05], [0, 0.05]], RED, { x: 0.09, y: 0.32, z: 0.16, rz: Math.PI / 2 }, 10); }, { x: X - 0.34, y: y + 0.82, z: Z + 0.12 }), tip = V(0, Math.sin(1.15) * 1.9, (1 - Math.cos(1.15)) * 2.5 + 0.5);
  const bob = d.part((j) => { j.turned([[0, -0.16], [0.11, -0.08], [0.14, 0.02]], WHITE, {}, 12); j.turned([[0.14, 0.02], [0.11, 0.11], [0.03, 0.17], [0.03, 0.27], [0, 0.27]], RED, {}, 12); }), line = d.part((j) => j.turned([[0.014, 0], [0.014, 1]], [WHITE, WHITE], {}, 5));
  d.done();

  const HOME = -0.86, crab = kit.life.add('krab', { at: V(X - 0.1, y + 0.42, Z - 0.16), yaw: HOME, act: 'sit', hat: 'strohoed', look: 2, busy: true });
  const sea = V(X - 2.35, 0.02, Z + 1.75), tub = V(X + 0.86, y + 0.62, Z + 0.34), away = V(X + 2.5, -0.35, Z + 0.95), a = new Vector3(), b = new Vector3(), tail = new Vector3(), glance = V(X + 0.86, y + 0.4, Z + 0.6);
  // Eerst nog iets voorover, dan met zijn hele lijf achterover, en later weer uitwerpen
  const heave = track(0, 0.1, 3.9, 0.1, 4.15, 0.3, 4.45, -0.95, 4.8, -0.72, 9.9, -0.72, 10.25, -1.0, 10.55, 0.42, 11.1, 0.1);
  const fly = (at: Vector3, from: Vector3, to: Vector3, f: number, high: number, flip: number) => { at.lerpVectors(from, to, f); at.y += arch(f) * high; fish.rotation.set(0, 0.25, (0.5 - f) * 2.2 - flip * f, 'YXZ'); };
  p.animate((dt, time) => {
    const t = round.tick(dt, time), bite = t > 3 && t < 4.2 ? Math.abs(Math.sin((t - 3) * 6.2)) * 0.13 : 0, caught = part(t, 4.3, 5.2), peek = t > 6.5 && t < 7.45, leap = part(t, 7.45, 8.35), cast = part(t, 10.45, 10.95);
    crab.yaw = t > 8.7 && t < 9.7 ? 0.95 : HOME; rod.rotation.set(heave(t), HOME, 0, 'YXZ'); rod.updateMatrix(); a.copy(tip).applyMatrix4(rod.matrix);
    // De vis: aan de lijn over zijn hoofd, een tijdje stil in de emmer, en dan met een sprong naar huis
    const tucked = caught === 1 && leap === 0; fish.scale.set(tucked ? 0.6 : 1, 1, 1).multiplyScalar(caught > 0 && leap < 1 && (!tucked || peek) ? 1 : 0);
    if (caught < 1) fly(fish.position, sea, tub, caught, 2.9, 1.2); else if (leap > 0) fly(fish.position, tub, away, leap, 1.5, 1.4); else { fish.position.copy(tub).setY(tub.y - 0.5 + (peek ? Math.min(1, (t - 6.5) * 4) * 0.44 + Math.sin(t * 9) * 0.02 : 0)); fish.rotation.set(0, 0.6 + (peek ? Math.sin(t * 5) * 0.5 : 0), Math.PI * 0.42); }
    bob.position.copy(sea).setY(0.03 + Math.sin(time * 1.9) * 0.035 - bite); bob.rotation.set(Math.sin(time * 1.4) * 0.12, 0, Math.sin(time * 1.1 + 1) * 0.14);
    const loose = t > 4.3 && t < 10.45; bob.scale.setScalar(loose && caught >= 1 ? 0 : 1); if (loose) bob.position.copy(caught < 1 ? fish.position : a); else if (cast > 0 && cast < 1) { bob.position.lerpVectors(a, sea, cast); bob.position.y += arch(cast) * 0.7; }
    b.copy(loose && caught >= 1 ? tail.copy(a).setY(a.y - 0.7) : bob.position).sub(a); line.position.copy(a); line.scale.set(1, b.length(), 1); line.quaternion.setFromUnitVectors(UP, b.normalize());
    const wobble = ring(t - 5.2, 20, 5) + ring(t - 7.45, 22, 5) * 0.7; pail.scale.set(1 + wobble * 0.12, 1 - wobble * 0.16, 1 + wobble * 0.12); pail.rotation.z = -wobble * 0.1 + (peek ? Math.sin(t * 17) * 0.025 : 0);
    crab.act = t > 5.3 && t < 7.7 ? 'cheer' : 'sit'; crab.watch = t > 8.7 && t < 9.7 ? glance : null;
    if (round.hits(3.05)) crab.emote('uitroep', 1.1);
    if (round.hits(4.32)) kit.puffs.burst(sea, { count: 6, size: 0.26, speed: 1.9, up: 1.5, color: SPRAY });
    if (round.hits(5.2)) kit.puffs.burst(tub, { count: 5, size: 0.2, speed: 1.6, up: 1.5, color: SPRAY });
    if (round.hits(8.33)) kit.puffs.burst(b.copy(away).setY(0.05), { count: 7, size: 0.28, speed: 1.9, up: 1.5, color: SPRAY });
    if (round.hits(8.95)) crab.emote('vraag', 1.4);
    if (round.hits(10.95)) kit.puffs.burst(sea, { count: 3, size: 0.17, speed: 1.1, up: 1, color: SPRAY });
  });
}
