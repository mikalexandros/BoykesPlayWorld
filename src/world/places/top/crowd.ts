import type { Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import type { Act, Hat, Hold, Resident, Species } from '../../life';
import { ROWS, STEP, type Tribune } from './theater';

/** Eén bezoeker. `path` loopt van achter de tribune rij voor rij omlaag naar zijn plek; `t` is hoe ver hij daarop is. */
interface Guest { who: Resident; path: readonly Vector3[]; stand: Vector3; wild: Act; calm: Act; /** Vanaf welke drukte hij er is, en wanneer hij niet meer kan blijven zitten. */ here: number; up: number; along: number; t: number; rise: number; wait: number }

const CAST: readonly Species[] = ['kokko', 'zaadje', 'kokko', 'pinguin', 'krab', 'kokko', 'zaadje', 'mol', 'schaap', 'kokko', 'pinguin', 'zeehond', 'zaadje'];
const WILD: readonly Act[] = ['cheer', 'dance', 'cheer', 'clap', 'wave'], HATS: readonly Hat[] = ['geen', 'feestmuts', 'geen', 'geen', 'strohoed', 'geen', 'bloem'], HOLDS: readonly Hold[] = ['geen', 'geen', 'vlag', 'geen', 'geen', 'ijsje', 'geen', 'geen', 'ballon'];
/** Seconden per sprong naar beneden, de vaart van een wave, en hoe lang iemand daarin blijft staan. */
const HOP = 0.36, WAVE = 10, STAND = 0.8, ACROSS = 7;
const ease = (t: number) => t * t * (3 - 2 * t);

/** Het publiek: stroomt binnen, gaat zitten, doet af en toe een wave, en staat aan het eind op de banken. */
export class Crowd {
  private readonly guests: Guest[] = []; private full = 0; private wave = 99; private next = 6;

  constructor(kit: Kit, stands: readonly Tribune[], at: (x: number, y: number, z: number) => Vector3) {
    stands.forEach((t, k) => {
      const c = Math.cos(t.ry), s = Math.sin(t.ry), put = (x: number, y: number, z: number) => at(t.x + x * c + z * s, t.y + y, t.z - x * s + z * c), left = at(-11, 0, 0).x;
      for (let r = 0; r < ROWS; r++) for (let i = 0; i < ACROSS; i++) {
        const n = this.guests.length, x = (i - (ACROSS - 1) / 2) * (t.w - 0.8) / (ACROSS - 0.6) + (r % 2 ? 0.16 : -0.1), chance = (n * 0.618 + k * 0.31) % 1, spot = (row: number) => put(x, row * STEP.high, -row * STEP.deep + 0.24), seat = put(x, r * STEP.high + STEP.seat, -r * STEP.deep - 0.14);
        const path = [put(x, (ROWS - 1) * STEP.high - 0.7, -ROWS * STEP.deep - 0.1), ...Array.from({ length: ROWS - r }, (_, q) => spot(ROWS - 1 - q)), seat], sleeper = n === ACROSS - 1;
        const who = kit.life.add(sleeper ? 'zeehond' : CAST[(n * 5 + k) % CAST.length], { at: path[0], yaw: t.ry + (chance - 0.5) * 0.3, scale: 0.86, look: n, hat: HATS[n % HATS.length], hold: sleeper ? 'geen' : HOLDS[(n * 4 + k) % HOLDS.length], busy: sleeper }); who.visible = false;
        this.guests.push({ who, path, stand: spot(r), wild: sleeper ? 'sleep' : WILD[n % WILD.length], calm: sleeper ? 'sleep' : 'sit', up: sleeper ? 9 : 0.5 + chance * 0.42, here: (r + chance) / ROWS * 0.86 + 0.02, along: (seat.x - left) / WAVE, t: 0, rise: 0, wait: 0 });
      }
    });
  }

  /** `seen`: kijkt er iemand? Anders zit iedereen meteen. */
  set(k: number, seen: boolean) {
    this.full = clamp(k); let late = 0;
    for (const g of this.guests) if (!g.t && this.full >= g.here) late++;
    let i = 0; for (const g of this.guests) if (!g.t && this.full >= g.here && g.wait <= 0) g.wait = i++ * Math.min(0.3, 3 / late);
    if (!seen || reducedMotion()) for (const g of this.guests) this.settle(g);
  }
  private settle(g: Guest) { const last = g.path.length - 1, up = this.full > g.up; g.t = this.full >= g.here ? last : 0; g.rise = up ? 1 : 0; g.who.visible = g.t > 0; g.who.act = up ? g.wild : g.calm; g.who.position.copy(up ? g.stand : g.path[g.t]); }

  live(dt: number) {
    this.wave += dt; this.next -= dt;
    if (this.next < 0) { this.next = 9 + Math.random() * 5; if (this.full > 0.3 && !reducedMotion()) this.wave = 0; }
    for (const g of this.guests) {
      const last = g.path.length - 1, goal = this.full >= g.here ? last : 0, { who } = g;
      if (g.t !== goal) {
        if (goal && (g.wait -= dt) > 0) continue;
        g.t = goal ? Math.min(goal, g.t + dt / HOP) : Math.max(0, g.t - dt / HOP); g.rise = 0;
        const i = Math.min(last - 1, Math.floor(g.t)), q = g.t - i; who.position.lerpVectors(g.path[i], g.path[i + 1], ease(q)).y += Math.sin(q * Math.PI) * (i ? 0.34 : 0.9);
        who.visible = g.t > 0; who.act = g.t === last ? g.calm : 'idle';
      } else if (g.t) {
        const roused = this.full > g.up, passing = this.wave - g.along, up = roused || (passing > 0 && passing < STAND && g.up < 9) ? 1 : 0;
        if (g.rise !== up) { g.rise = clamp(g.rise + (up ? dt : -dt) / 0.24); who.position.lerpVectors(g.path[last], g.stand, ease(g.rise)).y += Math.sin(g.rise * Math.PI) * 0.16; }
        who.act = g.rise < 0.4 ? g.calm : roused ? g.wild : 'cheer';
      }
    }
  }
}
