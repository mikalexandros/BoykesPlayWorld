import { itemInfo } from './items';
import type { GameEvent } from './match';

export type AwardId = 'kampioen' | 'schavuit' | 'rijk' | 'klant' | 'pech' | 'geluk' | 'taai';
export interface Award { id: AwardId; name: string; player: number; /** Waarom, in een paar woorden. */ text: string }

const many = (n: number, one: string, more: string) => `${n} ${n === 1 ? one : more}`;
/** Vanaf welke stand een prijs meetelt, hoeveel verschil met nummer twee opvallend is, en de tekst op het kaartje. */
const PRIZES: { id: AwardId; name: string; min: number; gap: number; text: (n: number) => string }[] = [
  { id: 'kampioen', name: 'Spelkampioen', min: 2, gap: 2, text: (n) => `${many(n, 'minigame', 'minigames')} gewonnen` },
  { id: 'schavuit', name: 'Grootste schavuit', min: 2, gap: 2, text: (n) => `${many(n, 'streek', 'streken')} uitgehaald` },
  { id: 'rijk', name: 'Rijkste speler', min: 12, gap: 12, text: (n) => `nog ${n} gems op zak` },
  { id: 'klant', name: 'Beste klant', min: 15, gap: 15, text: (n) => `${n} gems uitgegeven` },
  { id: 'pech', name: 'Pechvogel', min: 4, gap: 5, text: (n) => `${n} vakjes terug gemoeten` },
  { id: 'geluk', name: 'Geluksvogel', min: 6, gap: 8, text: (n) => `${n} vakjes cadeau gekregen` },
  { id: 'taai', name: 'Taaie rakker', min: 2, gap: 2, text: (n) => `${many(n, 'streek', 'streken')} overleefd` },
];

/** Houdt bij wat iedereen beleeft en deelt na de finish prijzen uit. Volgt alleen uit de events, dus overal gelijk. */
export class Scorebook {
  private tally: Record<AwardId, number[]>;
  /** Loopt de speler nu op een gouden draai of een schelp? Dan zijn het cadeautjes, en tellen alleen de stappen die hij echt zet. */
  private gift = false;
  constructor(seats: number) { this.tally = Object.fromEntries(PRIZES.map((p) => [p.id, Array<number>(seats).fill(0)])) as Record<AwardId, number[]>; }

  add(events: readonly GameEvent[]) {
    const t = this.tally;
    for (const e of events) switch (e.type) {
      case 'placed': for (const q of e.outcome.placings) if (q.place === 1) t.kampioen[q.player]++; break;
      case 'bonus': if (e.amount < 0) t.pech[e.player] += e.path.length; break;
      case 'used': if (itemInfo(e.item).kind === 'streek') { t.schavuit[e.player]++; if (e.target !== null) t.taai[e.target]++; } break;
      case 'stuck': t.taai[e.player]++; break;
      case 'bought': t.klant[e.player] += e.price; break;
      case 'chased': t.pech[e.player] += e.path.length; break;
      case 'effect': t[e.amount > 0 ? 'geluk' : 'pech'][e.player] += e.path.length; break;
      case 'spun': this.gift = e.wheel === 'goud'; break;
      case 'turn': this.gift = false; break;
      case 'step': if (this.gift) t.geluk[e.player]++; break;
      case 'back': t.pech[e.player] += e.path.length; break;
      case 'treasure': this.gift = true; break;
      default:
    }
  }

  /** De drie opvallendste prijzen, hoogstens één per speler en de winnaar van de race als laatste. Een gedeelde eerste plek telt niet. */
  awards(winner: number, gems: readonly number[]): Award[] {
    this.tally.rijk = [...gems];
    let left = PRIZES.flatMap((p) => {
      const v = this.tally[p.id], best = Math.max(...v), player = v.indexOf(best), next = Math.max(...v.filter((_, i) => i !== player));
      return best >= p.min && best > next ? [{ id: p.id, name: p.name, player, text: p.text(best), score: (best - next) / p.gap }] : [];
    }).sort((a, b) => Number(a.player === winner) - Number(b.player === winner) || b.score - a.score);
    const out: Award[] = [];
    while (left.length && out.length < 3) { const [{ score: _, ...award }] = left; out.push(award); left = left.filter((o) => o.player !== award.player); }
    return out;
  }
}
