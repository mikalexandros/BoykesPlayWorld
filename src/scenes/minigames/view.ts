import { Vector3, type Group } from 'three';
import type { Actor } from '../../characters/Actor';
import type { Engine, Pose } from '../../core/Engine';
import type { Timeline } from '../../core/tween';
import type { MiniCue, MiniGame } from '../../game/minigames/base';
import type { LightName } from '../../world/daylight';
import type { World } from '../../world/World';
import type { Particles } from '../Particles';
import type { Crowd, Shots } from './stage';

/*
 * CONTRACT VAN EEN STRANDSPEL
 *
 * Een strandspel bestaat uit regels (`game/minigames/<id>.ts`), tekst en embleem (`meta.ts`), een thema voor de schermen (`themes.css`)
 * en beeld: een `MiniView`. De view leest de regels elk beeld uit en beslist zelf nooit iets. Het verhaal eromheen (loting, uitleg,
 * seinen, aftellen, omroeper, uitslag) zit in `minigames/flow.ts`; de klokken en alles wat online heen en weer gaat in `scenes/MiniScene.ts`.
 *
 * VERLOOP
 *  constructor(stage)  Achter de dichte iris. Bouw het decor in `group`, zet iedereen op zijn plek, nodig publiek uit. Daarna volgt één `update` met dt 0.
 *  arrive()            De iris gaat open en links (op een staand scherm onderaan) staat de uitleg: dit is de aankomst, 3 tot 6 seconden film.
 *                      Drukt iedereen op Start, dan gaat de rest van je script zes keer zo snel en vliegt de camera naar de speelstand. Het aftellen
 *                      wacht nooit op je. Geeft `shot.path` of `shot.fly` `false`, stop dan. Zonder `arrive` zwaait de camera één keer over het toneel.
 *  update(dt, time)    Elk beeld, van begin tot eind. `dt` is beeldtijd (zie TIJD); bij stilstand wordt `update` overgeslagen.
 *  cue(c)              Er gebeurde iets in de regels, in het beeld waarin het gebeurde. Het geluid ervan is al gespeeld.
 *  finish(winners)     De uitslag is bekend: jouw slotscène. Gezichten, snippers en gejuich staan dan al klaar; na 1,7 s schuift de uitslag ernaast.
 *  dispose()           Ruim op wat je zelf maakte. Personages, publiek, licht, camera en geluid ruimt de speler op.
 *
 * PLEK EN LICHT
 *  Alles staat ten opzichte van ARENA: open water ten zuiden van de archipel, met de eilanden als achtergrond. Vrij is ongeveer x -34 tot 42 en
 *  z 95 tot 175 in de wereld. `light` is een dagdeel uit `world/daylight.ts` (of een getal van 0 tot 1); lucht, zee, mist en zon doen dan mee en
 *  gaan na afloop terug naar hoe het op het bord was. Onderweg veranderen mag met `world.light.to(...)`.
 *
 * CAMERA
 *  `pose()` is de speelstand. Hij wordt elk beeld gevraagd: bewaar hem, en reken opnieuw zodra `room()` een ander object geeft. `room()` is het deel van
 *  het scherm dat vrij is: eerst naast de uitleg, daarna tussen de standen bovenaan en de knoppen onderaan. Pas daar met `frame(...)` alles in wat een
 *  speler moet zien; dan staat iedereen bij de uitleg al goed in beeld en rijdt de camera bij het aftellen vanzelf naar voren.
 *  `shot.path` / `shot.fly` / `shot.cut`  aankomst. `shot.home()` terug naar de speelstand. `shot.close(seats)` dichtbij: alleen als niemand meer hoeft
 *  te kijken. `shot.winner(seats)` slotbeeld naast de uitslag. `shot.shake` en `shot.kick` voor een klap; bij 'minder beweging' doen die niets.
 *
 * TIJD
 *  De spelklok is van de regels en loopt op elk apparaat gelijk. Alleen het beeld kun je vertragen: `freeze(0.08)` zet alles even stil,
 *  `freeze(0.1, [seat])` alleen die speler. Tijdens het spel hooguit 0,12 s, want de regels lopen door en het beeld haalt ze daarna in.
 *  `slow(0.3, 0.8)` is slow motion en werkt pas als `game.done`. Animeer met `tl` of met `dt`, dan doet alles vanzelf mee.
 *
 * PUBLIEK
 *  `crowd.add` en `crowd.row` zetten gewone bewoners neer (één tekenopdracht per soort). `crowd.react('good' | 'bad' | 'gasp' | 'wild', waar)`
 *  laat ze meeleven, met geluid. `wild` is voor de winnaar en gaat 6 seconden boven al het andere.
 *
 * SPANNING
 *  `tension()` van 0 tot 1: de muziek krijgt er slagwerk, tempo en een halve toon bij. Laat hem oplopen naar het eind, en spring niet op en neer.
 *
 * SCHERM
 *  `score(seat)` is het getal bij een speler, tijdens het spel en in de uitslag; de eenheid staat in `meta.ts`. De volgorde komt altijd van de
 *  regels. `board()` vult de klok en het bordje in het midden. Eigen DOM hoort hier niet.
 *
 * KOSTEN
 *  Op `midden` samen met zee, lucht en eilanden: hooguit 300 tekenopdrachten en 2,4 miljoen driehoeken.
 */

/** Open water ten zuiden van de archipel (zeespiegel y = 0); de camera kijkt naar het noorden, met de eilanden erachter. */
export const ARENA = new Vector3(4, 0, 128);

/** Randen van het scherm, in pixels, waar standen of knoppen staan. */
export interface Room { top: number; right: number; bottom: number; left: number }
/** Hoe het publiek reageert: blij, balen, naar adem happen, of door het dolle. */
export type Cheer = 'good' | 'bad' | 'gasp' | 'wild';

/** Alles wat een view krijgt. */
export interface MiniStage<G extends MiniGame = MiniGame> {
  readonly game: G;
  /** Eén personage per plek, al in de scène gezet. De view bepaalt plek, houding en sprong. */
  readonly actors: Actor[];
  readonly engine: Engine; readonly world: World;
  /** Loopt mee met de beeldtijd: staat stil bij `freeze` en vertraagt bij `slow`. */
  readonly tl: Timeline;
  readonly fx: Particles;
  readonly shot: Shots;
  readonly crowd: Crowd;
  readonly room: () => Room;
  freeze(seconds: number, seats?: readonly number[]): void;
  slow(rate: number, seconds: number): void;
}

export interface MiniView {
  readonly group: Group;
  readonly light: LightName | number;
  pose(): Pose;
  arrive?(): Promise<void>;
  update(dt: number, time: number): void;
  cue(c: MiniCue): void;
  /** `note` is een kort woord achter de naam, `out` maakt de speler grijs. */
  score(seat: number): { points: number; note?: string; out?: boolean };
  board?(): { clock?: number; label?: string };
  tension?(): number;
  finish(winners: readonly number[]): void;
  dispose(): void;
}
