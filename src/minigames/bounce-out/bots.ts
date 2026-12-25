import type { PlayerInput } from '../sim';
import { along, inside } from './court';
import { FRONT, REACH, roll, SWING, type Ball, type BounceSim } from './sim';

/** Wat een bot van plan is. `key` is de bal die eraan komt; bij een nieuwe bal schat hij opnieuw in. */
export interface Mind { look: number; key: string; err: number; aim: number; smash: boolean; goal: number; /** Pas vanaf dit moment heeft hij de bal door. */ from: number }

const mix = (skill: number, bad: number, good: number) => bad + (good - bad) * skill;

/** Waar en wanneer deze bal bij de kant van `seat` aankomt, met kaatsen via de muren. Null als hij eerst bij een ander komt of te ver weg is. */
function foresee(sim: BounceSim, ball: Ball, seat: number, horizon: number, bounces: number) {
  const b = { ...ball }, dt = 1 / 60, e = sim.edge(seat), others = sim.field.edges.filter((o) => o !== e && !sim.solid(o));
  for (let t = Math.max(0, b.wait); t < horizon; t += dt) {
    if (roll(sim.field, sim.solid, b, dt) && --bounces < 0) return null;
    if (inside(e, b.x, b.y) < FRONT + 0.25 && b.vx * e.nx + b.vy * e.ny < 0) return { t, at: along(e, b.x, b.y) };
    if (others.some((o) => inside(o, b.x, b.y) < FRONT * 0.5)) return null;
  }
  return null;
}

/** Bewaakt een kant. Een slechte bot ziet een bal laat, schat hem verkeerd in en schuift langzaam; een goede rekent kaatsen mee en slaat terug waar het pijn doet. */
export function guard(sim: BounceSim, m: Mind, seat: number, skill: number, random: () => number): PlayerInput {
  const { state: s, time } = sim, p = s.paddles[seat], w = sim.width();
  if (!sim.alive(seat)) return { x: 0, y: 0, a: false, b: false };
  let a = false;
  if (time >= m.look) {
    m.look = time + mix(skill, 0.2, 0.05);
    let near: { t: number; at: number } | null = null, key = '';
    for (const b of s.balls) { const f = foresee(sim, b, seat, mix(skill, 0.75, 2.4), Math.floor(skill * 4)); if (f && (!near || f.t < near.t)) { near = f; key = `${b.id}/${b.hits}`; } }
    if (near) {
      if (key !== m.key) {
        const bell = random() + random() + random() - 1.5;
        Object.assign(m, { key, err: bell * (0.08 + 3.6 * (1 - skill) ** 1.2) * w, aim: (random() * 2 - 1) * mix(skill, 0.3, 0.7), smash: random() < skill * skill * 0.8, from: time + mix(skill, 0.24, 0.03) * (0.6 + random() * 0.8) });
      }
      if (time >= m.from) { m.goal = near.at + m.err - m.aim * w; m.smash &&= near.t > 0.02; }
    } else { m.key = ''; if (skill > 0.3) m.goal *= 0.8; }
  }
  // Uithalen vlak voordat de bal er is.
  if (m.smash && m.key) {
    const b = s.balls.find((q) => m.key === `${q.id}/${q.hits}`), e = sim.edge(seat);
    if (b && b.wait <= 0) { const vn = -(b.vx * e.nx + b.vy * e.ny), gap = inside(e, b.x, b.y) - FRONT - REACH * 0.7; if (vn > 0 && gap / vn < SWING * 0.45) { a = true; m.smash = false; } }
  }
  const off = m.goal - p.at, x = Math.abs(off) < 0.1 ? 0 : Math.max(-1, Math.min(1, off * 3.2)) * mix(skill, 0.42, 1);
  return { x, y: 0, a, b: false };
}
