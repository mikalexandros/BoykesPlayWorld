import { Color, Group, Matrix4, Mesh, Vector3 } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { clay, MAT } from '../../materials';
import { BEAM, deck, IRON, ladder, lampion, PILE, pole, RED, ROPE, rope, shade, WHITE, WOOD, YELLOW } from '../../props';
import { TAU, V } from '../../sculpt';
import { Joiner, Print, rounded, type Label } from '../../stationKit';
import { keys, visitor } from './ritme';

const AT = { x: 47.1, z: 9.5, ry: 0.32 }, FLOOR = 5.3, EVERY = 11;

/** De tekening van de brug zoals hij hoort: het touw hangt door, en BOVEN staat boven. */
const PLAN: Label = { x: 0, y: 0, w: 512, h: 384, draw(g, w, h) {
  const line = (x0: number, y0: number, mid: number, x1: number, y1: number) => { g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo((x0 + x1) / 2, mid, x1, y1); g.stroke(); };
  g.fillStyle = '#2674b4'; g.fillRect(-w / 2, -h / 2, w, h); g.strokeStyle = g.fillStyle = '#fffaf0'; g.lineWidth = 14; g.lineCap = 'round';
  g.beginPath(); g.roundRect(-w / 2 + 18, -h / 2 + 18, w - 36, h - 36, 26); g.stroke();
  for (const s of [-1, 1]) { line(s * 178, 128, 50, s * 178, -20); g.beginPath(); g.arc(s * 178, -36, 18, 0, TAU); g.fill(); }
  line(-178, -20, 76, 178, -20); line(-178, 62, 156, 178, 62);
  for (const x of [-108, -36, 36, 108]) { const k = 1 - (x / 178) ** 2; line(x, -20 + 48 * k, 40, x, 62 + 47 * k); }
  g.font = '92px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif'; g.fillText('BOVEN', 0, -104);
} };

/** Brugploeg op een steiger naast de touwbrug. De tekening hangt aan één spijker en draait zich telkens weer op zijn kop. */
export function buildCrew(kit: Kit) {
  const place = kit.place(AT.x, AT.z, 5, { y: 4 }), root = new Group(); root.position.set(AT.x, FLOOR, AT.z); root.rotation.y = AT.ry; place.add(root);
  const j = new Joiner(), lit = new Joiner(), w = 3.2, d = 2.3, deep = FLOOR + 1.3, back = -d / 2 + 0.06, front = d / 2 - 0.02;
  deck(j, {}, w, d);
  for (const x of [-1, 1]) for (const z of [-1, 1]) pole(j, deep + (z < 0 ? 2.5 : 0.75), { x: x * (w / 2 - 0.1), y: -deep, z: z * (d / 2 - 0.06), rz: x * 0.012 }, 0.17);
  for (const [y, rz] of [[-1.7, 0.5], [-3.9, -0.5]]) j.block(3.5, 0.2, 0.16, BEAM, { y, z: front, rz }, 0.05);
  j.block(w + 0.5, 0.22, 0.2, PILE, { y: 2.28, z: back }, 0.06); j.block(w, 0.2, 0.2, shade(WOOD, 0.9), { y: -2.7, z: front }, 0.05);
  // Rood-witte lat: hier wordt gewerkt
  for (let i = 0; i < 4; i++) j.block(0.36, 0.26, 0.12, i % 2 ? WHITE : RED, { x: -0.72 + (i - 1.5) * 0.35, y: 0.5, z: front }, 0.04);
  for (const x of [-1.46, 0.02]) j.block(0.14, 0.56, 0.14, PILE, { x, y: 0.28, z: front }, 0.04);
  ladder(j, { x: w / 2 + 0.22, y: -deep, z: 0.2, ry: Math.PI / 2, rx: -0.06 }, deep + 0.5, 0.7);
  // Verfemmer aan een katrol, en een rol touw
  const drum = V(-w / 2 - 0.28, 2.2, back), twine = new Color(ROPE); j.turned([[0.2, -0.06], [0.2, 0.06]], IRON, { ...drum, rx: Math.PI / 2 }, 14); rope(j, V(drum.x - 0.2, 2.2, back), V(drum.x - 0.2, 0.75, back), 0);
  j.turned([[0.2, 0], [0.27, 0.42], [0.3, 0.44], [0.24, 0.42], [0.22, 0.3], [0, 0.3]], [RED, RED, WHITE, WHITE, YELLOW, YELLOW], { x: drum.x - 0.2, y: 0.3, z: back }, 14);
  for (const [y, r] of [[0.07, 0.3], [0.2, 0.28], [0.32, 0.25]]) j.tube((t) => V(1.2 + Math.cos(t * TAU) * r, y, -0.78 + Math.sin(t * TAU) * r), () => 0.075, () => twine, 18, 7);
  lampion(j, lit, { x: w / 2 + 0.05, y: 2.2, z: back }, YELLOW, 1.2);

  const plan = new Group(), sheet = new Joiner(), print = new Print(512, [PLAN]), ink = clay({ textured: true, rim: 0.2 }); ink.map = print.texture; plan.position.set(-0.12, 1.42, back + 0.18);
  sheet.slab(rounded(1.84, 1.42, 0.16), 0.1, WHITE, {}, 0.03); sheet.turned([[0.09, 0], [0.12, 0.04], [0.06, 0.12], [0, 0.13]], RED, { z: 0.06, rx: Math.PI / 2 }, 10);
  print.put(PLAN, rounded(1.72, 1.3, 0.12), new Matrix4().makeTranslation(0, 0, 0.06));
  const still = new Mesh(j.build(), MAT.prop), board = new Mesh(sheet.build(), MAT.prop); for (const m of [still, board]) m.castShadow = m.receiveShadow = true;
  plan.add(board, new Mesh(print.build(), ink)); root.add(still, place.detail(new Mesh(lit.build(), MAT.lamp), 120), place.detail(plan, 120));

  const boss = kit.life.add('kokko', { at: [-0.35, 0, 0.1], on: root, yaw: Math.PI - 0.6, hat: 'helm', look: 1 }), mate = kit.life.add('kokko', { at: [-1.2, 0, -0.35], on: root, yaw: -1.3, hat: 'helm', hold: 'hamer', act: 'work', look: 2 });
  kit.life.add('pinguin', { at: [0.85, 0, d / 2 - 0.12], on: root, yaw: 0.1, hat: 'helm', hold: 'friet', act: 'sit' });
  const seen = visitor(44.4, 12, 5); boss.watch = new Vector3(); let last = 0;
  place.animate((_, time) => {
    // Eén duw en hij hangt goed, met gejuich. En dan zakt hij toch weer weg.
    const t = (time + 3) % EVERY; plan.localToWorld(boss.watch!.set(0, 0, 0));
    plan.rotation.z = Math.PI * (reducedMotion() ? 1 : keys(t, [0, 1, 0.9, 1, 1.05, 1.06, 1.55, -0.12, 1.85, 0.06, 2.1, 0, 5.2, 0, 5.6, 0.05, 6.1, 0.04, 6.9, 1.16, 7.5, 0.9, 8, 1.05, 8.4, 1]));
    if (last < 1 && t >= 1) boss.hop(0.14); if (last < 1.9 && t >= 1.9) boss.emote('uitroep'); if (last < 7.6 && t >= 7.6) boss.emote('vraag'); last = t;
    const hello = seen(time) < 2.6; boss.act = hello ? 'wave' : 'idle'; mate.act = hello ? 'wave' : 'work';
  });
}
