import { STEP, turnTo, type PlayerInput } from '../sim';
import { EYE, HOP, NODES, sees, walkable } from './arena';
import type { PaintClash, Player } from './sim';

/** Wat een bot van plan is. Alleen de host houdt dit bij. */
export interface Mind {
  /** Looppunt waar hij heen gaat, en het eerstvolgende op weg daarheen. -1 = nog kiezen. */
  goal: number; to: number;
  /** Wie hij ziet (-1 = niemand), hoe lang al, en hoe lang het duurt voor hij reageert. */
  target: number; seen: number; react: number; look: number;
  yaw: number | null; pitch: number;
  /** Mikfout van dit moment, en wanneer die verandert. */
  offYaw: number; offPitch: number; wobble: number;
  /** Schiet hij, of houdt hij even in; en nog hoe lang. */
  fire: boolean; beat: number;
  /** Opzij stappen: -1, 0 of 1, en nog hoe lang. */
  side: number; step: number; stuck: number;
  /** Wie hem net raakte. */
  alarm: number;
}
export const newMind = (): Mind => ({ goal: -1, to: -1, target: -1, seen: 0, react: 0, look: 0, yaw: null, pitch: 0, offYaw: 0, offPitch: 0, wobble: 0, fire: false, beat: 0, side: 0, step: 0, stuck: 0, alarm: -1 });

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const far = (p: Player, n: number) => Math.hypot(NODES[n].x - p.x, NODES[n].y - p.y);

export function think(sim: PaintClash, seat: number, level: number): PlayerInput {
  const skill = level * (1.58 - 0.93 * level);
  const { players } = sim.state, me = players[seat], m = sim.minds[seat], r = sim.chance, fight = m.target >= 0;
  if (me.out > 0) return { x: 0, y: 0, a: false, b: false };
  m.yaw ??= me.yaw;

  // Kijken gaat een paar keer per seconde, niet elke tel.
  if ((m.look -= STEP) <= 0) {
    m.look = mix(0.25, 0.1, skill);
    let best = -1, near = Infinity;
    players.forEach((q, i) => {
      if (q.out > 0 || q.safe > 0.4 || !sim.foe(seat, i)) return;
      const d = Math.hypot(q.x - me.x, q.y - me.y), wide = m.alarm === i || i === m.target ? 4 : mix(0.8, 1.5, skill);
      if (Math.abs(turnTo(m.yaw!, Math.atan2(q.x - me.x, q.y - me.y))) > wide || !sees(me.x, me.y, me.h + EYE, q.x, q.y, q.h + 1.5)) return;
      const want = d - (i === m.target ? 3 : 0) - (q.hits.length * skill * 2); if (want < near) { near = want; best = i; }
    });
    m.alarm = -1;
    if (best !== m.target) { m.target = best; m.seen = 0; m.react = mix(1.25, 0.14, skill) * (0.8 + r() * 0.6); m.fire = true; m.beat = m.react + mix(0.35, 1.4, skill); m.step = 0; }
  }
  const foe = fight && m.target >= 0 ? players[m.target] : null; if (foe) m.seen += STEP;

  // Waarheen? Rondlopen van looppunt naar looppunt; wie al twee keer geraakt is zoekt dekking.
  if (m.goal < 0 || (m.goal === m.to && far(me, m.goal) < 0.7)) {
    const pick = () => Math.floor(r() * NODES.length), hurt = me.hits.length > 1 && skill > 0.35;
    m.goal = pick();
    // Goede bots gaan naar waar iemand is; beginners dwalen.
    for (let k = 0, top = -Infinity; k < 5; k++) {
      const n = pick(), v = players.reduce((s, q, i) => { if (q.out > 0 || !sim.foe(seat, i)) return s; const d = Math.hypot(NODES[n].x - q.x, NODES[n].y - q.y); return s + (hurt ? Math.min(d, 14) : -Math.abs(d - 7) * skill); }, r() * 6);
      if (v > top) { top = v; m.goal = n; }
    }
    m.to = -1;
  }
  if (m.to < 0) {
    let near = Infinity;
    NODES.forEach((n, i) => { const d = far(me, i) + (HOP[i][m.goal] < 0 && i !== m.goal ? 50 : 0); if (d < near && d < 60 && walkable(me.x, me.y, me.h, n.x, n.y)) { near = d; m.to = i; } });
    if (m.to < 0) m.to = m.goal;
  }
  if (far(me, m.to) < 0.6 && m.to !== m.goal) { const next = HOP[m.to][m.goal]; if (next < 0) m.goal = m.to; else m.to = next; }
  const node = NODES[m.to]; let wx = node.x - me.x, wy = node.y - me.y, d = Math.hypot(wx, wy) || 1; wx /= d; wy /= d;
  let pace = mix(0.62, 1, Math.min(1, skill * 1.2)), aimYaw = Math.atan2(wx, wy), aimPitch = 0;

  if (foe) {
    const aim = sim.lead(me, foe, clamp(skill * 1.15, 0, 1));
    if ((m.wobble -= STEP) <= 0) { m.wobble = 0.3 + r() * 0.5; const e = mix(0.21, 0.012, Math.sqrt(skill)); m.offYaw = (r() * 2 - 1) * e; m.offPitch = (r() * 2 - 1) * e * 0.5; }
    if ((m.step -= STEP) <= 0) { m.step = mix(1.3, 0.55, skill) * (0.6 + r()); m.side = r() < mix(0.75, 0.05, skill) ? 0 : r() < 0.5 ? -1 : 1; }
    if (m.seen > m.react * 0.6) { aimYaw = aim.yaw + m.offYaw; aimPitch = aim.pitch + m.offPitch; }
    // Opzij stappen en een prettige afstand houden; een beginner blijft vaak gewoon staan.
    if (me.hits.length < 2 || skill < 0.35) {
      const fx = Math.sin(aim.yaw), fy = Math.cos(aim.yaw), close = clamp((aim.far - 7) / 4, -0.8, 0.6) * skill;
      if (m.side || skill > 0.3) { wx = fy * m.side + fx * close; wy = -fx * m.side + fy * close; d = Math.hypot(wx, wy); if (d > 1) { wx /= d; wy /= d; } } else pace *= 0.35;
    }
  }
  // Loopt hij zich vast, dan kiest hij iets anders.
  m.stuck = Math.hypot(me.vx, me.vy) < 0.5 && Math.hypot(wx, wy) * pace > 0.5 ? m.stuck + STEP : 0;
  if (m.stuck > 0.45) { m.stuck = 0; m.side = -m.side; if (!foe) m.goal = m.to = -1; }

  const turn = turnTo(m.yaw, aimYaw), most = mix(1.7, 7.5, skill) * STEP; m.yaw += clamp(turn * (1 - Math.exp(-STEP * mix(5, 16, skill))), -most, most);
  m.pitch += (aimPitch - m.pitch) * (1 - Math.exp(-STEP * mix(4, 14, skill)));
  // In vlagen schieten: hoe onhandiger, hoe korter de vlaag en hoe langer de pauze.
  if ((m.beat -= STEP) <= 0) { m.fire = !m.fire; m.beat = (m.fire ? mix(0.3, 1.5, skill) : mix(1.5, 0.12, skill)) * (0.7 + r() * 0.6); }
  const ready = !!foe && m.seen > m.react, dist = foe ? Math.hypot(foe.x - me.x, foe.y - me.y) : 0;
  const sin = Math.sin(m.yaw), cos = Math.cos(m.yaw);
  wx *= pace; wy *= pace;
  return {
    x: wx * cos - wy * sin, y: wx * sin + wy * cos, yaw: m.yaw, pitch: m.pitch,
    a: ready && m.fire && Math.abs(turn) < mix(0.35, 0.12, skill), b: ready && me.bomb <= 0 && dist > 5 && dist < 11 && Math.abs(turn) < 0.2 && r() < mix(0.0004, 0.02, skill),
  };
}
