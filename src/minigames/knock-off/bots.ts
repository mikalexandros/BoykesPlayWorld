import { STEP, turnTo, type PlayerInput } from '../sim';
import { FULL, type Boxer, type KnockOffSim } from './sim';

/** Plannen van een bot. Alles staat in de simulatie, want die mag geen geheugen buiten zichzelf hebben. */
export interface Mind {
  /** Tijd tot hij weer nadenkt, wie hij op het oog heeft, en hoeveel zijn blik ernaast zit. */
  think: number; foe: number; off: number;
  /** Kant waarlangs hij om de ander heen loopt, en de afstand die hij zoekt. */
  side: number; near: number;
  /** Zo lang houdt hij de knop nog vast, en zo lang wacht hij tot de volgende stoot. */
  hold: number; press: number;
  /** Tijd tot hij wegduikt (0 = niet), en hoe lang hij nog even niets doet. */
  dodge: number; rest: number; wander: number;
}

const lerp = (a: number, b: number, k: number) => a + (b - a) * k;

export function decide(sim: KnockOffSim, seat: number, level: number, m: Mind, random: () => number): PlayerInput {

  const skill = Math.min(1, level ** 0.6 + (sim.seats === 2 ? 0.12 : 0));
  const { boxers, warn, ring } = sim.state, p = boxers[seat], idle: PlayerInput = { x: 0, y: 0, a: false, b: false, yaw: p.yaw, pitch: 0 };
  if (p.out) { m.hold = 0; m.think = 0; m.press = 0.5; return idle; }
  m.think -= STEP; m.press -= STEP; m.rest -= STEP; m.hold = Math.max(0, m.hold - STEP);
  const r = Math.hypot(p.x, p.y), safe = (warn > 0 && skill > 0.3 ? sim.rings[ring + 1] : sim.radius) - 0.9, calm = 1 - skill;

  if (m.think <= 0) {
    m.think = lerp(1.3, 0.14, skill) * (0.7 + random() * 0.6);
    // Een goede bot kiest wie dichtbij staat en al vaak geraakt is; een zwakke pakt zomaar iemand. En niet allemaal dezelfde.
    let least = Infinity, foe = -1;
    boxers.forEach((q, j) => {
      if (j === seat || q.out || !sim.foe(seat, j)) return;
      const cost = Math.hypot(q.x - p.x, q.y - p.y) - (skill * 2) * (q.dmg / 100) - skill * Math.hypot(q.x, q.y) * 0.25 + (q.shield > 0 ? 3 * skill : 0) - (j === m.foe ? 1 : 0) + random() * calm * calm * 9
        + sim.minds.reduce((n, o, k) => n + (k !== seat && o && o.foe === j && !boxers[k].out ? 2 : 0), 0);
      if (cost < least) { least = cost; foe = j; }
    });
    m.foe = foe; m.off = (random() * 2 - 1) * lerp(1, 0.06, Math.sqrt(skill)); m.near = 2.2 + random() * calm * 2.2; m.wander = random() * 6.28;
    if (random() < 0.25) m.side = -m.side;
    if (m.rest < 0 && random() < calm * 0.55 - 0.15) m.rest = 0.5 + random() * 1.4 * calm;
  }
  const q: Boxer | undefined = boxers[m.foe];
  if (!q) return idle;
  const dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || 1, want = Math.atan2(dx, dy) + m.off, by = turnTo(p.yaw, want), rate = lerp(1.6, 9, skill) * STEP;
  const yaw = turnTo(0, p.yaw + Math.max(-rate, Math.min(rate, by)));

  // Waar hij heen wil: naar de ander toe, er een beetje omheen, en (als hij het snapt) aan de kant van het midden.
  const gap = (d - m.near) * (d < m.near ? 3 : 1); let x = dx / d * gap, y = dy / d * gap;
  x += -dy / d * m.side * 0.6; y += dx / d * m.side * 0.6;
  if (skill > 0.3 && r > 1.5) { const qr = Math.hypot(q.x, q.y); if (r > qr - 0.4) { x -= p.x / r * skill * 1.8; y -= p.y / r * skill * 1.8; } }
  if (r > safe && skill > 0.15) { const k = (r - safe) * 5 * skill + skill * 2; x -= p.x / r * k; y -= p.y / r * k; }
  if (m.rest > 0) { x = Math.cos(m.wander) * 0.35; y = Math.sin(m.wander) * 0.35; }
  const n = Math.max(1, Math.hypot(x, y)), pace = lerp(0.55, 1, Math.min(1, skill * 1.4)); x = x / n * pace; y = y / n * pace;

  // Stoten: een zwakke bot begint vaak te vroeg en slaat dan in de lucht.
  const off = Math.abs(turnTo(yaw, Math.atan2(dx, dy))), close = d < lerp(3.3, 2.5, skill) && off < lerp(1.1, 0.4, skill);
  if (m.hold <= 0 && m.press <= 0 && close && m.rest <= 0 && q.shield <= 0.1) {
    const edge = Math.hypot(q.x, q.y) > sim.radius - 2, big = random() < (edge ? 0.6 : 0.22) * skill + (q.dmg > 60 ? 0.2 * skill : 0) + 0.04;
    m.hold = big ? 0.24 + FULL * (0.35 + random() * 0.65) : 0.05;
    m.press = m.hold + lerp(1.9, 0.55, Math.sqrt(skill)) * (0.75 + random() * 0.6);
  }
  // Een geladen vuist laat hij los zodra het raak is.
  if (p.act === 'charge' && p.power > 0.4 && d < sim.reach(p) - 0.2 && off < 0.5 && random() < skill * 0.05) m.hold = 0;

  // Wegduiken voor wie uithaalt, of terug naar het midden als het mis dreigt te gaan. Hij ziet het niet altijd, en nooit meteen.
  let b = false;
  if (m.dodge > 0) { m.dodge -= STEP; if (m.dodge <= 0 && p.wait <= 0 && p.stun <= 0) b = true; }
  else if (p.wait <= 0 && random() < STEP * skill * skill * 4) {
    const danger = boxers.some((o, j) => j !== seat && sim.foe(seat, j) && !o.out && o.act === 'charge' && o.power > 0.35 && Math.hypot(o.x - p.x, o.y - p.y) < 3.2 && Math.abs(turnTo(o.yaw, Math.atan2(p.x - o.x, p.y - o.y))) < 0.6);
    if (danger || (r > sim.radius - 0.7 && p.dmg > 30)) m.dodge = 0.06 + random() * 0.12;
  }
  if (b) { const k = r > sim.radius - 2 ? 1 : 0; x = k ? -p.x / r : -dy / d * m.side; y = k ? -p.y / r : dx / d * m.side; }
  // Van de wereld terug naar hoe de speler het ziet: opzij en vooruit.
  return { x: x * Math.cos(yaw) - y * Math.sin(yaw), y: x * Math.sin(yaw) + y * Math.cos(yaw), a: m.hold > 0, b, yaw, pitch: 0 };
}
