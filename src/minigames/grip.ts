/** Na Escape weigert een browser de muis nog ruim een seconde; zo lang wacht de tweede poging. */
export const RETRY = 1300;

/**
 * Wie heeft de muis? Houdt bij of het spel hem wil hebben, of de browser hem gaf, en of dat ooit nog lukt. Weet niets van de pagina:
 * `ask` en `drop` doen het echte werk, en de browser meldt terug via `change` en `fail`. Dat antwoord kan te laat komen, als het spel de muis al niet meer wil.
 */
export class Grip {
  wanted = false; locked = false;
  /** De browser geeft de muis niet, ook niet na klikken. Dan kijk je rond door te slepen en telt een klik meteen als knop. */
  refused = false;
  private leaving = false; private clicked = false; private fails = 0; private retried = false;

  constructor(private ask: () => void, private drop: () => void) {}

  /** Er moet nog geklikt worden. */
  get waiting() { return this.wanted && !this.locked && !this.refused; }

  /** Het spel wil de muis. `click` = op een klik in het beeld, en dat is de beste kans. */
  want(click = false) {
    this.wanted = true; this.clicked = click; if (!click) this.retried = false;
    if (!this.locked) this.ask();
  }
  /** Tweede poging na een weigering, zonder dat er iemand klikte. */
  again() { if (this.waiting) { this.clicked = false; this.ask(); } }
  /** Muis terug, voor een venster met knoppen. Met `keep` wil het spel hem na een klik weer hebben. */
  release(keep = false) { this.wanted = keep; if (this.locked && !this.leaving) { this.leaving = true; this.drop(); } }

  /** De muis is gegeven (`mine`) of weg. Geeft true als de speler hem zelf losliet. */
  change(mine: boolean): boolean {
    if (mine) {
      this.locked = true; this.leaving = false; this.refused = false; this.fails = 0;
      if (!this.wanted) this.release();
      return false;
    }
    const { locked, leaving } = this; this.locked = this.leaving = false;
    // Tijdens het teruggeven alweer nodig: opnieuw vragen.
    if (leaving) { if (this.wanted) this.ask(); return false; }
    if (!locked || !this.wanted) return false;
    this.wanted = false; return true;
  }
  /** De browser zei nee. Geeft true als het zin heeft om het na `RETRY` nog eens te proberen. */
  fail(): boolean {
    if (!this.wanted || this.locked) return false;
    if (this.clicked && ++this.fails >= 2) this.refused = true;
    if (this.clicked || this.retried) return false;
    return (this.retried = true);
  }
}
