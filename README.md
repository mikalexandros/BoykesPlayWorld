# boykesPlayWorld

Kleurrijke 3D-partygame in de browser. Vier spelers racen over de Kokosarchipel naar de gouden kokosnoot.

Spelen: https://mikalexandros.github.io/BoykesPlayWorld/ (elke wijziging op `main` gaat automatisch live)

```bash
npm install
npm run dev      # ontwikkelserver
npm test         # spelregels en kaart
npm run build    # statische build in dist/
```

## Wat zit erin

- 3D-hoofdmenu in de echte spelwereld: Play, Online, Characters, Settings.
- Eén kaart: 72 vakjes op het hoofdpad, 4 splitsingen met samen 30 extra vakjes, 6 gebieden.
- Race voor vier: elke plek is een speler (om de beurt op één apparaat, of online) of een bot. Wie als eerste het laatste vakje haalt, wint. Exact uitkomen hoeft niet.
- Een rad met negen even grote vakken, dus elk vak heeft 1/9 kans: 1 t/m 5 vooruit, achteruit (één dobbelsteen), dubbel gooien (twee dobbelstenen vooruit), een duel en een ieder-voor-zich.
- Vier minigames met één knop: Golfspringen, Palmklimmen, Parelmikken en Kokosvangen. Wint wie aan het rad draaide, dan mag die een schatschelp openen voor extra stappen. Wint een ander, dan gebeurt er niets.
- Online kamers voor maximaal vier apparaten, rechtstreeks verbonden (P2P) met een code of link.
- Vier personages: Ember, Dollie, Buzz en Sprout. Lopen en rennen komen uit de modellen; springen, juichen en balen staan in `poses.ts`. De wereld, de muziek en alle geluiden worden in code gemaakt.

## Opbouw

| Map | Inhoud |
| --- | --- |
| `src/game` | Bord, rad, regels, bots en de regels van de minigames. Geen 3D of DOM. |
| `src/net` | `Link` (wie bestuurt wat), online kamers en de P2P-verbinding. |
| `src/world` | Kaartdata (`islandMap.ts`), terrein, water, begroeiing, bruggen, landmarks. |
| `src/characters` | Personages (`roster.ts`), laden van de modellen (`model.ts`), houdingen en sprong (`poses.ts`) en het mengen daarvan (`Actor.ts`). |
| `src/scenes` | Menu, wedstrijd, rad, dobbelstenen, minigames, titel. |
| `src/ui` | Schermen, HUD en stijl. |
| `src/core` | Renderer, camera, animatie, geluid, instellingen. |

## Uitbreiden

- **Personage:** verklein een Meshy-export met Mixamo-skelet via `tools/free-arms.py` (maakt vastgegroeide armen los) en `tools/optimize-character.mjs` en voeg een object toe aan `ROSTER` in `roster.ts`. De sprong en andere houdingen werken dan vanzelf.
- **Kaart:** maak een nieuw `MapDef` naast `KOKOS`. Pad, bruggen, terrein en zijroutes volgen uit de data; landmarks staan in `landmarks.ts` en `finish.ts`.
- **Rad:** de vakken staan in `src/game/wheel.ts`; de kans is altijd gelijk verdeeld.
- **Minigame:** voeg een klasse toe in `src/game/minigames` (regels) en een view in `src/scenes/minigames` (beeld), en zet hem in `list.ts`.

## Online

Wie een kamer maakt, is de host. Elk apparaat draait dezelfde `Match` met dezelfde seed. Commando's gaan naar de host, die ze controleert en in één vaste volgorde naar iedereen stuurt; daardoor staat overal hetzelfde op het bord. In een minigame beslist elk apparaat over de eigen speler, zodat vertraging op de lijn geen sprong kost. Valt iemand weg, dan speelt een bot verder. Stopt de host, dan is de kamer dicht.

Om elkaar te vinden gebruikt het spel de gratis openbare server van PeerJS; daarna loopt alles rechtstreeks. Zelf testen op één computer:

```bash
npx peerjs --port 9000 --host 0.0.0.0
```

Open daarna `http://localhost:5173/?broker=localhost:9000` in twee vensters (alleen met `npm run dev`).
