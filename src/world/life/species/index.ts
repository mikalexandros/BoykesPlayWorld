import type { Species } from '../index';
import type { Kind } from '../rig';
import { kokko } from './kokko';
import { krab } from './krab';
import { mol } from './mol';
import { pinguin } from './pinguin';
import { schaap } from './schaap';
import { slak } from './slak';
import { toekan } from './toekan';
import { vonk } from './vonk';
import { zaadje } from './zaadje';
import { zeehond } from './zeehond';

/**
 * Eén bestand per soort, met één `Kind`. Het systeem doet de rest: bezigheden, gebaren, lopen, kijken, knipperen, hoeden en spullen.
 * Een nieuwe soort: maak het bestand, zet hem hieronder in `KINDS`. Tot die tijd valt een kokko voor hem in.
 *
 * MAAT EN STAND. Eén eenheid = één wereldeenheid; de speler is 2,2, een bewoner 0,7 tot 1,3. Voeten op y = 0, gezicht naar +z,
 * zijn eigen links is +x. Boetseer hem met de armen zoals ze hangen (`arm.hang` is die hoek vanaf recht omlaag) en de voeten naast elkaar.
 *
 * VORM (`build`). Klompen klei op `Body`: `ball`, `limb`, `turn`, `skin`, `spot`, en `model` voor iets uit `Sculpt` of `part()`.
 * - Elke klomp hoort bij één bot (`BONE`). Met `weld` groeit hij vast aan zijn buren, zodat een schouder één stuk klei blijft als de arm beweegt.
 *   `hold` laat één klomp overlopen van het ene bot in het andere (nek van de pinguïn). `extraA` en `extraB` zijn vrij: dop, wenkbrauw, vleugel, huisje;
 *   zonder voeten ook `legL` en `legR`. Hangt een arm lángs het lijf, geef hem dan `loose` en geen `weld`: anders trekt hij bij het klappen zijn buik mee.
 * - Kleur 1 tot en met 4 is een vak uit `looks` (vier varianten), 5 een kleur die elke bewoner zelf krijgt (een sjaal), elk ander getal een vaste kleur. Vlak
 *   en mat, twee of drie kleuren per soort. Een scherpe kleurgrens binnen één klomp: zet twee ringen op dezelfde plek. `glow` onder nul brandt alleen in de schemer.
 * - `b.eyes()` en `b.mouth()` zijn voor iedereen hetzelfde; `eye` en `mouth` zeggen op welke bol ze liggen en hoe groot ze zijn. Zonder mond: `mouth: null`.
 *   Is het gezicht donker, leg dan achter elk oog een lichte bol (zie krab), anders zie je alleen de glimlichtjes.
 * - Onderste helft zwaar, één kenmerk dat je op twintig passen herkent. Ongeveer 1200 tot 1900 driehoeken.
 * - Zie je benen, laat ze dan met `hold` overlopen van lijf naar voet en zet `loose` aan: zo rekken ze mee als hij danst, in plaats van los te laten.
 *
 * BEWEGING (`pose`). Alle bezigheden en gebaren draaien aan dezelfde knoppen `P`; hier vertaal je die naar dit lijf. Wie een hoofd, twee armen en
 * twee voeten heeft, is klaar met `r.stand(p, NEK)`. Anders zet je zelf botten met `r.body`, `r.joint` en `r.arm`: elk bot dat je in `build` gebruikt,
 * behalve voeten, ogen, mond en spullen, moet hier elk beeld een stand krijgen, en een ouder komt vóór zijn kind.
 * - Pas eerst `p` aan waar het lijf anders is: korte armen, scharen die nooit hangen, geen nek.
 * - Geef `joy` en `fear` een eigen trekje (dop lichten, scharen klepperen, wenkbrauwen) en laat `tuft` en `sway` iets na-veren.
 * - `m` heeft de klok, de maat en waar hij mee bezig is: voor wat altijd doorgaat (rook uit een schoorsteen) of maar bij één bezigheid hoort.
 * - Een gebaar dat bij dit lijf iets heel anders is, zet je in `own`: een slak schrikt zich naar binnen. `tempo`, `pace` en `glide` maken hem traag, langzaam of zo licht als een blad.
 * - Zonder armen: boetseer ze niet en zet `up` en `fore` om in iets anders, bijvoorbeeld een staart die zwaait. Roep `r.arm` wel aan, want daar hangen
 *   hoed noch voeten, maar wel zijn spullen aan.
 * - Wat na-veert, valt of rolt, onthoudt zijn stand in `r.mem`: `r.spring` is een veer (wol, vlam), `r.loose` zet iets los in de wereld (de bal van de zeehond).
 *   Beweegt het ook als hij niets doet, laat het dan stil bij `r.calm`. `p[P.wet]` = hij ligt in het water.
 * - `r.shine` laat hem in de schemer echt licht geven, met een warme plas op de grond. `burrow` laat hem via de grond komen en gaan; speel dat op `r.dig` (zie mol).
 *
 * VOETEN. `foot` beschrijft de linkervoet en zijn pas; het systeem zet hem neer en houdt hem vast op de grond. Zonder voeten (`null`) glijdt hij,
 * zoals een slak. `gait`: 'stap', 'zij' (zijwaarts) of 'wip' (sprongetjes). `reach` klein en `seconds` kort geeft drukke pasjes.
 *
 * NAKIJKEN: elke bezigheid, elk gebaar uit `gestures.ts`, alle hoeden (`hat`), iets in de hand (`arm.hand`), op de buik (`front`) en voor de mond, en `seat` en `deep`:
 * zit hij op de grond, en drijft hij tot zijn middel?
 */
export const KINDS: Partial<Record<Species, Kind>> = {
  kokko, krab, pinguin,
  zeehond, schaap, mol, vonk,
  zaadje, slak, toekan,
};
