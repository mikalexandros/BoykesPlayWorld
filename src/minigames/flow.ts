import type { PerspectiveCamera } from 'three';
import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine } from '../core/Engine';
import { reducedMotion } from '../core/settings';
import { Timeline } from '../core/tween';
import type { Difficulty } from '../game/difficulty';
import type { MinigameSetup, MiniResult, Outcome } from '../game/minigame-rules';
import type { Link } from '../net/link';
import { button } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { TEAMS } from './catalog';
import type { Hint } from './keys';
import { Synth } from './synth';
import './ui.css';
import type { Cast, StagePhase } from './types';
import { MiniUi } from './ui';

export interface RunOptions {
  engine: Engine;
  setup: MinigameSetup;
  /** Hoe goed de bots zijn, en hoeveel tijd je krijgt. */
  difficulty: Difficulty;
  /** Alle spelers van de wedstrijd, op volgorde van hun nummer. `local` = een mens op dit apparaat. */
  players: { def: CharacterDef; name: string; human: boolean; local: boolean }[];
  portraits: Portraits;
  /** Element waar de schermen in komen. */
  mount: HTMLElement;
  leave: () => void;
  /** Verbinding van de race en een sleutel die op elk apparaat gelijk is. Zonder verbinding speel je los: geen loting en geen stappen. */
  link?: Link;
  key?: string;
  /** Plaatje van een gem, als er gems te winnen zijn. */
  gem?: string;
}

/** Bediening van de mensen op dit apparaat. */
export interface Pads { readonly root: HTMLElement; /** Aan zodra er gespeeld wordt; daarbuiten telt geen enkele druk. */ active: boolean; release(): void; /** Het venster is uit beeld, maar het spel loopt door. */ away(): void; /** Vraagt om de muis, voor games waarin je rondkijkt. */ grab(): void; /** De speler heeft de muis losgelaten met Escape. */ onEscape: () => void; hints(): { cast: Cast; lines: Hint[] }[]; dispose(): void }

/** Hoe snel de scène opzij schuift voor een venster, en hoever: het midden van het beeld komt in het midden van wat vrij blijft. */
const SLIDE = 5, ASIDE = 0.235, ABOVE = 0.27;
const upright = () => innerWidth / innerHeight < 1.15;
/** Wat er naast een venster vrij blijft (op een staand scherm erboven), als marges rond het midden van de scène. */
export const beside = () => (upright() ? { top: innerHeight * ABOVE, bottom: innerHeight * ABOVE, left: 0, right: 0 } : { top: innerHeight * 0.08, bottom: innerHeight * 0.1, left: innerWidth * ASIDE, right: innerWidth * ASIDE });

/**
 * Eén minigame van loting tot uitslag. De regels, het beeld en het geluid zitten in `MinigameRun`.
 */
export abstract class Flow {
  readonly ui: MiniUi;
  phase: StagePhase = 'intro';
  protected cast: Cast[]; protected pads!: Pads; protected synth = new Synth();
  /** Klok van het verhaal: nooit vertraagd, ook niet als het beeld dat wel is. */
  protected tl = new Timeline(); protected phaseT = 0;
  protected alive = true; protected halted = false;
  private last = performance.now();
  private waits: { test: () => boolean; done: () => void }[] = [];
  /** De muziek van het bord zwijgt voor deze minigame; `staged` = het decor staat er ook echt. */
  private held = false; private staged = false;
  /** 1 = er staat een venster open en de scène schuift opzij, 0 = de scène staat in het midden. */
  private aside = 1; private panel = true;
  /** Het pauzevenster staat open, en sinds wanneer. */
  private menu = false; private opened = 0;

  constructor(protected o: RunOptions) {
    const { setup, players } = o, teams = TEAMS[setup.mode];
    this.cast = setup.players.map((player, seat) => {
      const { def, name, local } = players[player], team = setup.teams[seat];
      return { seat, player, def, name, human: local, team, color: def.color, teamColor: teams?.[team]?.color ?? def.color };
    });
    this.ui = new MiniUi(setup, this.cast, o.portraits, this.online);
  }

  protected get practice() { return !this.o.link; }
  protected get online() { return !!this.o.link?.online; }
  /** De host is al verder: hier valt niets meer te beslissen. */
  protected get behind() { return !!this.o.link?.behind; }
  private get botsOnly() { return !this.o.setup.players.some((p) => this.o.players[p].human); }
  /** Niemand op dit apparaat doet mee: het verhaal loopt dan vanzelf door. */
  private get watching() { return !this.cast.some((c) => c.human); }

  /** Haalt op wat er nog niet is. Mislukt dat, dan mislukt `play`. */
  protected abstract load(): Promise<void>;
  /** Achter de dichte iris: regels, decor, camera en bediening. */
  protected abstract build(): void;
  /** Camera waar het venster naast moet passen. */
  protected abstract readonly camera: PerspectiveCamera;
  /** Zet de stand van dit moment op het scherm. */
  protected abstract refresh(): void;
  /** Het spel is uit. */
  protected abstract readonly over: boolean;
  /** Wie te laat klaar is met laden, valt meteen in zonder af te tellen. */
  protected get late() { return false; }
  /** Omroep als de host al een uitslag heeft terwijl het hier nog bezig was. */
  protected readonly cut: string = 'Het lot beslist!';
  protected abstract sound(what: 'count' | 'go' | 'end' | 'win'): void;
  /** De iris gaat open; het uitlegvenster staat er al. */
  protected arrive() {}
  /** Het aftellen begint. */
  protected begin() {}
  /** Na 'Klaar!': wachten tot de uitslag vaststaat. */
  protected async settle() {}
  protected abstract result(): MiniResult;
  protected abstract celebrate(winners: number[], o: Outcome): void;
  /** Getal per seat voor in de uitslag, als de punten van de regels daar niet voor bedoeld zijn. */
  protected tally(): number[] | undefined { return undefined; }
  /** Alleen bots: reken de rest uit zonder te kijken. */
  protected abstract skip(): void;
  /** Haalt decor en geluid weg. Wordt één keer aangeroepen. */
  protected abstract strike(): void;
  /** Iemand viel online weg. */
  seatLost(player: number) { this.o.players[player].human = false; }
  /** Elk beeld, met de tijd sinds het vorige. */
  abstract update(dt: number, time: number): void;

  /** Speelt tot de regels klaar zijn. Geeft de uitslag, of null als de speler wegging. */
  async play(): Promise<MiniResult | null> {
    const { mount, link, key = '' } = this.o, { ui, tl } = this;
    mount.append(ui.root); this.listen(true);
    this.held = audio.hold = true; this.synth.fx('reveal');
    const loading = this.load();
    loading.catch(() => {});
    if (!this.practice) await ui.reveal(reducedMotion());
    await loading;
    if (!this.alive) return null;
    this.synth.fx('whoosh');
    await ui.cover(true);
    if (!this.alive) return null;

    this.staged = true; this.build();
    ui.closeBox(); this.pads.onEscape = () => this.pause();
    // Twee beelden achter de cirkel, zodat het opbouwen niet als haperen te zien is.
    await tl.wait(0.05); await tl.wait(0.05);
    if (!this.alive) return null;
    ui.tools.append(button('Pauze', () => this.pause(), 'small', { 'data-back': true }));
    void ui.cover(false);
    this.refresh(); this.arrive();
    const started = ui.intro(this.pads, this.watching, this.practice ? () => this.o.leave() : undefined);
    // Online begint iedereen tegelijk. Wie heel lang wacht met Start houdt de rest niet tegen: het sein gaat dan vanzelf.
    if (link) {
      let open = false;
      void started.then(() => { if (this.alive) link.ready(key); }); void link.opened(key).then(() => { open = true; });
      await this.until(() => open || link.behind);
    } else await started;
    if (!this.alive) return null;
    ui.closeBox();

    this.panel = false; this.enter('countdown'); this.pads.grab();
    this.begin(); ui.playing(true);
    // Wie al tijdens het aftellen op Overslaan drukt, hoeft dat straks niet nog een keer te doen.
    if (this.botsOnly && !this.online) ui.tools.prepend(button('Overslaan', () => void this.until(() => this.phase !== 'countdown').then(() => { if (this.alive && this.phase === 'play') this.skip(); }), 'small'));
    for (const n of ['3', '2', '1']) if (!this.late && !this.behind) { ui.count(n); this.sound('count'); await tl.wait(0.8); if (!this.alive) return null; }
    ui.count('Go!'); this.sound('go'); void tl.wait(0.7).then(() => ui.count(''));

    this.enter('play'); this.pads.active = true;
    await this.until(() => this.over || this.behind);
    if (!this.alive) return null;
    this.pads.active = false; this.pads.release();
    this.enter('outro'); this.menu = false; ui.closeBox(); ui.playing(false); this.refresh();
    this.sound('end'); ui.say(this.over ? 'Klaar!' : this.cut, '', 1300);
    await this.settle();
    return this.alive ? this.result() : null;
  }

  /** Slotbeeld en uitslag. `back` loopt achter de gesloten cirkel, vlak voordat het bord weer in beeld komt. */
  async finale(outcome: Outcome, back: () => void): Promise<'next' | 'again'> {
    const { ui, o } = this;
    this.celebrate(this.winners(outcome), outcome);
    await this.tl.wait(1.7);
    if (!this.alive) return 'next';
    this.panel = true;
    const choice = await ui.results(outcome, { practice: this.practice, auto: this.watching ? 3000 : this.online ? 7000 : 0, climax: () => this.sound('win'), tally: this.tally(), gem: o.gem });
    if (!this.alive) return choice;
    this.synth.stop(); this.synth.fx('whoosh');
    await ui.cover(true);
    if (!this.alive) return choice;
    this.leaveStage(); back();
    ui.closeBox();
    await ui.cover(false);
    setTimeout(() => this.dispose(), 650);
    return choice;
  }

  private winners(o: Outcome) { return o.placings.filter((p) => (o.winner === null ? p.place === 1 : p.team === o.winner)).map((p) => p.seat); }
  private enter(phase: StagePhase) { this.phase = phase; this.phaseT = 0; }
  /** Wacht tot iets waar is; daar wordt na elk beeld naar gekeken. */
  protected until(test: () => boolean) { return new Promise<void>((done) => { this.waits.push({ test, done }); }); }

  /** Online loopt de game door achter het venster, want anderen spelen gewoon verder. */
  private pause() {
    if (this.menu || this.halted || this.phase === 'outro') return;
    if (this.phase === 'intro') { if (this.practice) this.o.leave(); return; }
    if (!this.online) { this.halted = true; this.synth.duck(0.15); }
    this.menu = true; this.opened = performance.now(); this.pads.active = false; this.pads.release();
    this.ui.paused(() => { this.menu = this.halted = false; this.synth.duck(1); this.pads.active = this.phase === 'play'; this.pads.grab(); }, () => this.o.leave(), this.practice);
  }
  /** Ander venster of tabblad: pauze. Online speelt iedereen door en laat je alleen alles los. */
  private readonly away = (e: Event) => {
    if ((e.type !== 'blur' && !document.hidden) || this.watching || this.menu || (this.phase !== 'countdown' && this.phase !== 'play')) return;
    if (this.online) this.pads.away(); else this.pause();
  };
  /**
   * Escape laat de muis los en dat opent de pauze. Sommige browsers sturen daarna ook nog de toets zelf, en die zou de pauze meteen weer sluiten.
   * Een ingehouden Escape hoort ook niet te knipperen tussen open en dicht.
   */
  private readonly escape = (e: KeyboardEvent) => { if (e.key === 'Escape' && (e.repeat || (this.menu && e.timeStamp - this.opened < 400))) { e.preventDefault(); e.stopImmediatePropagation(); } };
  private listen(on: boolean) {
    const f = on ? 'addEventListener' : 'removeEventListener';
    window[f]('keydown', this.escape as EventListener, true); window[f]('blur', this.away); document[f]('visibilitychange', this.away);
  }

  /**
   * Begin van elk beeld. Geeft terug hoeveel er gespeeld wordt: online telt de echte tijd, ook als dit apparaat maar een paar beelden per seconde
   * haalt, want de anderen spelen gewoon door.
   */
  protected tick(dt: number) {
    const now = performance.now(), step = this.online ? Math.min(0.5, (now - this.last) / 1000) : dt; this.last = now;
    this.tl.update(step); this.phaseT += step;
    return step;
  }
  /** Eind van elk beeld: schuift de scène naast een open venster (op een staand scherm erboven), en kijkt of er iets verder kan. */
  protected tock(dt: number) {
    this.aside += ((this.panel ? 1 : 0) - this.aside) * (reducedMotion() ? 1 : 1 - Math.exp(-dt * SLIDE));
    const { camera } = this, w = innerWidth, h = innerHeight, tall = upright(), k = this.aside;
    if (k < 0.002) this.centre(); else camera.setViewOffset(w, h, tall ? 0 : -w * ASIDE * k, tall ? h * ABOVE * k : 0, w, h);
    this.waits = this.waits.filter(({ test, done }) => { const met = test(); if (met) done(); return !met; });
  }
  private centre() { const { camera } = this; if (camera.view) { camera.clearViewOffset(); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); } }

  /** Eén keer, want even later kan er al een volgende minigame bezig zijn. */
  private leaveStage() {
    if (!this.held) return;
    this.held = audio.hold = false; this.synth.stop();
    if (this.staged) { this.centre(); this.strike(); }
  }

  dispose() {
    if (!this.alive) return;
    this.alive = false; this.listen(false); this.tl.clear(); this.waits.splice(0).forEach((w) => w.done());
    this.leaveStage(); this.pads?.dispose(); this.ui.root.remove();
  }
}
