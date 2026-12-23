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
- Race voor vier: elke plek is een speler (om de beurt op één apparaat) of een bot. Wie als eerste het laatste vakje haalt, wint. Exact uitkomen hoeft niet.
- Vier personages: Ember, Dollie, Buzz en Sprout. Lopen en rennen komen uit de modellen; springen, juichen en balen staan in `poses.ts`. De wereld en alle geluiden worden in code gemaakt.

Online spelen en minigames zijn er nog niet.

## Opbouw

| Map | Inhoud |
| --- | --- |
| `src/game` | Bord, regels en bots. Geen 3D of DOM, dus ook op een server te draaien. |
| `src/world` | Kaartdata (`islandMap.ts`), terrein, water, begroeiing, bruggen, landmarks. |
| `src/characters` | Personages (`roster.ts`), laden van de modellen (`model.ts`), houdingen en sprong (`poses.ts`) en het mengen daarvan (`Actor.ts`). |
| `src/scenes` | Menu, wedstrijd, dobbelsteen, titel. |
| `src/ui` | Schermen, HUD en stijl. |
| `src/core` | Renderer, camera, animatie, geluid, instellingen. |

## Uitbreiden

- **Personage:** verklein een Meshy-export met Mixamo-skelet via `tools/free-arms.py` (maakt vastgegroeide armen los) en `tools/optimize-character.mjs` en voeg een object toe aan `ROSTER` in `roster.ts`. De sprong en andere houdingen werken dan vanzelf.
- **Kaart:** maak een nieuw `MapDef` naast `KOKOS`. Pad, bruggen, terrein en zijroutes volgen uit de data; landmarks staan in `landmarks.ts` en `finish.ts`.
- **Online:** `Match` neemt commando's aan (`roll`, `choose`) en geeft events terug. Laat de server `Match` draaien en stuur de events naar elke client.
- **Minigames:** voeg een event toe in `match.ts` (bijvoorbeeld na een ronde) en speel het af in `MatchScene.play`.
