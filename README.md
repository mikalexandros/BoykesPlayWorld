# boykesPlayWorld

Kleurrijke 3D-partygame in de browser. Vanavond is het Kokosfeest: vier spelers racen over de Kokosarchipel naar de gouden kokosnoot, met negen minigames en negen winkeltjes onderweg.

Spelen: https://mikalexandros.github.io/BoykesPlayWorld/ (elke wijziging op `main` gaat automatisch live)

```bash
npm install
npm run dev      # ontwikkelserver
npm test         # spelregels, minigames, online en kaart
npm run build    # statische build in dist/
```

## Wat zit erin

- Hoofdmenu op een station in de echte spelwereld: Play, Online, Minigames, Characters en Settings. Bij het vertrek rijden de spelers met de Zeetrein naar de start.
- Eén kaart: 72 vakjes op het hoofdpad, 4 splitsingen met samen 30 extra vakjes, 6 gebieden. Tijdens de race wordt het langzaam avond.
- Overal bewoners: krabben, pinguïns, schapen, slakken en meer, elk met iets te doen. Ze kijken op als je langskomt.
- Race voor vier: elke plek is een speler (om de beurt op één apparaat, of online) of een bot. Wie als eerste het laatste vakje haalt, wint. Exact uitkomen hoeft niet.
- Een rad met negen even grote vakken, dus elk vak heeft 1/9 kans: 1 t/m 5 vooruit, achteruit (één dobbelsteen), dubbel gooien (twee dobbelstenen vooruit), een duel en een ieder-voor-zich.
- Negen minigames: vijf grote en vier korte strandspellen. Ze beginnen op het rad of op een minigamevakje, zie hieronder. Oefenen kan los van de race: kies Minigames in het hoofdmenu.
- Gems verdienen en uitgeven: negen winkeltjes verkopen krachten voor jezelf en streken voor een ander, zie [Gems en winkels](#gems-en-winkels).
- Online kamers voor maximaal vier apparaten, rechtstreeks verbonden (P2P) met een code of link.
- Vier personages: Ember, Dollie, Buzz en Sprout. Lopen en rennen komen uit de modellen; springen, juichen en balen staan in `poses.ts`. De wereld, de muziek en alle geluiden worden in code gemaakt.

## Minigames

| Grote minigame | Wat je doet | Stijl |
| --- | --- | --- |
| Color Crash | Ren op tijd naar de kleur van het grote scherm. Tien rondes, steeds sneller. | Neonarcade |
| Balance Panic | Blijf als laatste op de kantelende plaat staan en ontwijk de ballen. | Circus |
| Balloon Panic | Pomp je ballon op het juiste moment, maar stop voordat hij knalt. | Stripboek |
| Block Drop | Laat blokken recht op elkaar vallen en bouw de hoogste toren. | Stad bij avond |
| Lucky Spin | Zet in op een vak en rem het rad op het goede moment. De laatste ronde telt dubbel. | Gouden theaterzaal |

Elke grote minigame kan in vijf vormen: iedereen tegen iedereen, 1 tegen 1, 2 tegen 2, 1 tegen 3 en samenwerken. De vier strandspellen (Golfspringen, Palmklimmen, Parelmikken en Kokosvangen) spelen met één knop.

- **Minigamevakjes:** tien per race, elke keer ergens anders, verspreid over het hele bord. Wie erop landt start een grote minigame in een gelote vorm. Daarna beweegt iedereen die meedeed: plaats 1 gaat 3 stappen vooruit, plaats 2 twee, plaats 3 één, en plaats 4 één terug. Bij 2 tegen 2 en 1 tegen 3 gaat het winnende team voor. Bij samenwerken gaat iedereen 3 vooruit of 1 terug.
- **Rad:** bij een duel of een ieder-voor-zich loot het rad een van alle negen. Alleen wie draaide kan er stappen mee winnen: die mag na winst een schatschelp openen. Gems zijn er voor iedereen die meedeed.
- De games wisselen elkaar zo veel mogelijk af; dezelfde komt nooit twee keer achter elkaar.

## Gems en winkels

Iedereen begint met 5 gems. Je verdient ze zo:

| Waarmee | Gems voor plaats 1, 2, 3 en 4 |
| --- | --- |
| Ieder-voor-zich op het rad | 10, 6, 3, 1 |
| Duel op het rad | 8, 3 |
| Minigamevakje | 6, 4, 2, 1 (en stappen) |
| Over een vakje met een gem lopen | 1 |

Voor elke winkel liggen twee vakjes. Eindigt je zet daar, dan ga je naar binnen. Er liggen vier dingen op de toonbank: twee krachten en twee streken, waaronder altijd de eigen specialiteit. Kun je niets betalen, dan geeft de winkelier je 3 gems. In je tas passen drie voorwerpen. Je gebruikt er hoogstens één per beurt, voordat je draait. Een toverslinger komt in plaats van het rad.

| Voorwerp | Prijs | Wat het doet | Specialiteit van |
| --- | --- | --- | --- |
| Toverslinger | 8 | Kies zelf hoe ver je gaat: 1 tot en met 5. | Toekan Toko |
| Kokosraket | 18 | Vlieg 5 vakjes vooruit, over alles heen. | Het Gat in de Markt |
| Zeepbel | 10 | Houdt één keer een streek tegen. | De Natte Neus |
| Duelhandschoen | 12 | Daag iemand uit. Win je, dan open je een schatschelp. | Heet van de Naald |
| Plakkaramel | 5 | Wie erin loopt, blijft plakken en geeft jou 5 gems. | Haast & Spoed |
| Knijpkrab | 7 | Jaagt een ander 5 vakjes terug. | De Gouden Schaar |
| Donderwolk | 9 | Een ander slaat de volgende beurt over, nooit twee keer achter elkaar. | Wol & Wind |
| Brutale meeuw | 9 | Pikt iets uit de tas van een ander, of hoogstens 8 gems. | Boot & Buit |
| Wisselwind | 25 | Ruil van plek met de speler net voor je. Alleen hier te koop. | Luchtkasteel |

## Opbouw

| Map | Inhoud |
| --- | --- |
| `src/game` | Bord, rad, spelregels en bots. `items.ts` bevat de voorwerpen en alle bedragen, `awards.ts` de prijzen na de finish. `minigame-rules.ts` bepaalt vorm, uitslag en stappen; `minigames` bevat de strandspellen. Geen 3D of DOM. |
| `src/minigames` | De vijf grote minigames, elk in een eigen map met `sim.ts` (regels en bots, zonder beeld), `view.ts` (3D), `meta.ts` (tekst en kleuren), muziek en `style.css`. Daarnaast wat ze delen: het verloop (`run.ts`), schermen, bediening, geluid en online spelen (`net.ts`). |
| `src/net` | `Link` (wie bestuurt wat), online kamers en de P2P-verbinding. |
| `src/world` | Kaartdata (`islandMap.ts`), terrein, water, begroeiing, bruggen, landmarks. |
| `src/characters` | Personages (`roster.ts`), laden van de modellen (`model.ts`), houdingen en sprong (`poses.ts`) en het mengen daarvan (`Actor.ts`). |
| `src/scenes` | Menu, wedstrijd, rad, dobbelstenen, minigamevakjes, strandspellen, titel. |
| `src/ui` | Schermen, HUD en stijl. |
| `src/core` | Renderer, camera, animatie, geluid, instellingen. |
| `dev` | Testpagina voor één grote minigame. |
| `tests` | Tests van alles wat zonder beeld kan, ook of de minigames eerlijk zijn. |

## Uitbreiden

- **Personage:** verklein een Meshy-export met Mixamo-skelet via `tools/free-arms.py` (maakt vastgegroeide armen los) en `tools/optimize-character.mjs` en voeg een object toe aan `ROSTER` in `roster.ts`. De sprong en andere houdingen werken dan vanzelf.
- **Kaart:** maak een nieuw `MapDef` naast `KOKOS`. Pad, bruggen, terrein en zijroutes volgen uit de data; landmarks staan in `landmarks.ts` en `finish.ts`.
- **Rad:** de vakken staan in `src/game/wheel.ts`; de kans is altijd gelijk verdeeld.
- **Grote minigame:** maak een map in `src/minigames` met een `Sim` (`sim.ts`), een `MiniView` (`view.ts`), een `GameMeta` (`meta.ts`) en een `index.ts` die ze samenbrengt; de afspraken staan in `types.ts` en `sim.ts`. Zet de naam in `GAMES` (`src/game/minigame-rules.ts`) en in `catalog.ts`. Vakjes, rad, oefenen en online doen dan vanzelf mee.
- **Strandspel:** voeg een klasse toe in `src/game/minigames` (regels) en een view in `src/scenes/minigames` (beeld), en zet hem in `list.ts` en in de `index.ts` van beide mappen.

Een grote minigame bekijk je zonder de race op de testpagina (alleen met `npm run dev`): `http://localhost:5173/dev/mini.html?game=color-crash&mode=ffa&humans=0&live=1`. Vormen: `ffa`, `duel`, `teams`, `onevsthree` en `coop`. Laat `humans` weg om alleen bots te zien; met `practice=0` hoort er ook een loting en een uitslag met stappen bij.

## Online

Wie een kamer maakt, is de host. Elk apparaat draait dezelfde `Match` met dezelfde seed. Commando's gaan naar de host, die ze controleert en in één vaste volgorde naar iedereen stuurt; daardoor staat overal hetzelfde op het bord. In een grote minigame rekent de host het spel uit; elk apparaat rekent zelf alvast vooruit, zodat je knoppen meteen werken. In een strandspel beslist elk apparaat over de eigen speler. Valt iemand weg, dan speelt een bot verder. Stopt de host, dan is de kamer dicht.

Om elkaar te vinden gebruikt het spel de gratis openbare server van PeerJS; daarna loopt alles rechtstreeks. Zelf testen op één computer:

```bash
npx -p peer peerjs --port 9000
```

Open daarna `http://localhost:5173/?broker=localhost:9000` in twee vensters (alleen met `npm run dev`).
