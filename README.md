# boykesPlayWorld

Een bordspel in 3D voor in de browser. Vier spelers racen over Boykes Island naar de gouden beker boven op de vulkaan, met onderweg minigames, winkeltjes en drie soorten raden. Speel alleen tegen bots, samen op één apparaat of online.

Spelen: https://mikalexandros.github.io/BoykesPlayWorld/ (elke wijziging op `main` gaat automatisch live)

## Zo speel je

Draai aan het rad en loop zo ver als het getal. Wie als eerste het laatste vakje haalt, wint de gouden beker. Precies uitkomen hoeft niet. Bij een splitsing kies je zelf: de korte weg is glad, de lange levert iets op.

**Kaarten**

| Kaart | De route | Splitsingen | Winkels |
| --- | --- | --- | --- |
| Boykes Island (`boykes`) | Van de haven over het Zonnestrand, door de Slingerjungle, de Donderkloof en de Kristalgrot, langs de Stroomeilanden naar de Vulkaantop | 4 | 9 |

**Moeilijkheid**

| | Blauw rad | Gouden rad | Rood rad | Bots | Een race met vier spelers |
| --- | --- | --- | --- | --- | --- |
| Easy | 3 tot en met 10 | 2 tot en met 20 | 1 tot en met 6 terug | sukkelen en vergeten hun tas | ongeveer 8 rondes |
| Normal | 2 tot en met 7 | 2 tot en met 14 | 1 tot en met 5 terug | spelen redelijk | ongeveer 12 rondes |
| Hard | 1 tot en met 5 | 2 tot en met 10 | 1 tot en met 4 terug | maken bijna geen fouten | ongeveer 19 rondes |

**Raden.** Het blauwe rad is het gewone rad. Land je op een vakje met een gouden of rood rad, dan draai je meteen nog een keer:

- **Goud** gaat vooruit, met even getallen tot twee keer zo hoog als op het blauwe rad.
- **Rood** gaat achteruit.

Elk getal op een rad heeft evenveel kans. De vakjes liggen elke race ergens anders, op elk niveau. Spelen er mensen mee, dan begint een van hen.

**Minigames.** Op sommige vakjes begint een minigame; die liggen elke race ergens anders en je speelt er gemiddeld vier tot vijf per race, op elk niveau. Het kan ieder voor zich, 1 tegen 1 of 2 tegen 2. Nummer één gaat daarna 3 stappen vooruit, nummer twee 2, nummer drie 1, en nummer vier 1 terug. Oefenen kan ook los, via het hoofdmenu.

| Minigame | Wat je doet | Beeld |
| --- | --- | --- |
| Kleurenklap (`color-crash`) | Sta op tijd op de goede kleur, de rest klapt weg boven de baai. | 3D, door je eigen ogen |
| Verfclash (`paint-clash`) | Raak de anderen met verf, in een arena op het strand. | 3D, door je eigen ogen |
| Bokseiland (`knock-off`) | Sla iedereen van de ring af. | 3D, door je eigen ogen |
| Lijnrace (`line-rush`) | Raak geen lijn en blijf het langst rijden, op een dienblad in het zand. | snel 2D |
| Stuiterbal (`bounce-out`) | Hou de bal uit je doel, op een tafel in de haven. | snel 2D |

**Gems en winkels.** Je begint met 8 gems. Je vindt ze op het pad en verdient ze in minigames. Eindigt je zet voor een winkel, dan kun je er iets kopen. In je tas passen drie dingen en je gebruikt er hoogstens één per beurt, vlak voor je draait.

| Voorwerp | Prijs | Wat het doet |
| --- | --- | --- |
| Toverslinger | 8 | Kies zelf een getal van het rad. |
| Turboraket | 18 | Vlieg het hoogste getal van het rad vooruit, en draai daarna nog. |
| Zeepbel | 10 | Houdt één streek tegen. |
| Duelhandschoen | 12 | Daag iemand uit. Win je, dan loop je 4, 6 of 8 stappen. |
| Plakkaramel | 5 | Wie erin loopt, blijft plakken en geeft jou 5 gems. |
| Knijpkrab | 7 | Jaagt een ander 5 vakjes terug. |
| Donderwolk | 9 | Een ander slaat een beurt over. |
| Brutale meeuw | 9 | Pikt iets uit de tas van een ander, of hoogstens 8 gems. |
| Wisselwind | 18 | Ruil van plek met de speler net voor je. |

## Bediening

Op het bord speel je met muis, vinger of toetsenbord; de spatiebalk draait aan het rad. In een minigame staat vooraf wat je toetsen zijn.

- **Alleen, in 3D:** lopen met W A S D, rondkijken met de muis, klikken voor de actie en rechts klikken voor de tweede.
- **Alleen, in 2D:** sturen met de pijltjes of A en D, spatie voor de actie.
- **Samen op één toetsenbord:** ieder een eigen set (W A S D, pijltjes, I J K L of 8 4 5 6). In 3D krijgt ieder een eigen vak van het scherm en draai je met links en rechts.
- **Controller en telefoon** werken ook.

## Stijl

Alles hoort bij hetzelfde eiland: de haven, de zeppelin, de bewoners, de borden op het scherm en de vijf minigames. Alles is mollig speelgoed met zachte randen.

- **Wit** is de basis: borden, hekken, luifels en huisjes.
- **Blauw** is de hoofdkleur: koppen, vakjes, water en alles wat aanstaat.
- **Rood** is het enige accent: daken, strepen en per scherm één hoofdknop.
- Groen, zand, licht hout en rots zijn er alleen als natuur. Het hele eiland heeft groen gras en warme zandrots; alleen binnen in de grot is de rots blauw.
- **Goud** is er groot voor twee dingen: het gouden rad en de gouden beker.
- Elke speler heeft een eigen kleur. Die zie je op het personage zelf en verder alleen als dun randje.
- Een bord op het eiland is blauw of rood met een witte rand en witte letters; een wegwijzer of briefje is wit met inkt. Een bord op het scherm is wit omrand, heeft een dunne lijn binnenin en een donkerder zijkant onderaan. Koppen zijn in Cherry Bomb One, tekst in Grandstander.

De kleuren van de schermen staan in `src/ui/tokens.css`, die van de wereld in `src/world/palette.ts`. De vormtaal staat bovenin `src/ui/style.css`.

## Online

Maak een kamer en deel de code of de link; er passen vier apparaten in. Wie de kamer maakt, is de host en kiest de kaart en de moeilijkheid. Lege plekken zijn bots, en valt iemand weg, dan speelt een bot verder. Stopt de host, dan sluit de kamer.

Elk apparaat speelt dezelfde race na: zelfde kaart, zelfde seed, zelfde zetten in dezelfde volgorde. De host keurt elke zet goed. Minigames rekent de host uit, en de andere apparaten rekenen vast vooruit zodat knoppen meteen werken. De gratis server van PeerJS brengt apparaten met elkaar in contact; daarna loopt alles rechtstreeks.

## Ontwikkelen

```bash
npm install
npm run dev      # ontwikkelserver
npm test         # regels, minigames, online en kaarten
npm run build    # controle en statische build in dist/
```

| Map | Inhoud |
| --- | --- |
| `src/game` | De regels van het bord, zonder beeld. `match.ts` is het spel, `difficulty.ts` de niveaus, `items.ts` de voorwerpen en bedragen, `ai.ts` de bots. |
| `src/minigames` | De vijf minigames, elk in een eigen map, en wat ze delen: verloop, bediening, geluid en online spelen. `fp/shore.ts` is het eiland rond de drie 3D-games, `plein.ts` het plein rond de twee 2D-games. |
| `src/net` | Kamers en de verbinding tussen apparaten. |
| `src/world` | De wereld in 3D: het eiland, de vakjes, de bewoners en de haven. De kaarten staan in `maps`, de plekken op het eiland in `places`, de winkels in `shops`. |
| `src/scenes`, `src/ui` | Menu, race, rad, schermen en stijl. `ui/kit.css` bevat de knoppen en vensters van de race en de minigames. |
| `src/characters` | Ember, Dollie, Buzz en Sprout. |
| `src/core` | Tekenen, camera, geluid, muziek en controllers. |
| `tests` | Alles wat zonder beeld te testen is. `helpers/board.ts` is een vast testbord, los van de kaarten. |
| `dev`, `tools` | Een testpagina voor één minigame, en een script dat de armen van een nieuw personage losmaakt. |

Eén minigame bekijken zonder race: `http://localhost:5173/dev/mini.html?game=color-crash&mode=ffa&difficulty=easy&humans=0&live=1`. De vormen zijn `ffa`, `duel` en `teams`.

Online testen op één computer: start `npx -p peer peerjs --port 9000` en open `http://localhost:5173/?broker=localhost:9000` in twee vensters.

### Een kaart toevoegen

1. Maak een bestand in `src/world/maps` met één `MapDef`: het pad, de splitsingen, winkels, gems en landschappen. `boykes.ts` is een goed voorbeeld.
2. Zet hem in `MAPS` in `src/world/maps/index.ts`. Kaartkeuze en online doen dan vanzelf mee.
3. Maak een plaatje van 960 bij 600 in `src/assets/maps` en gebruik dat als `preview`. Verandert de wereld van kleur, maak het dan opnieuw.
4. Draai `npm test`: elke kaart wordt op elk niveau tientallen keren uitgespeeld. Reken op 50 tot 72 vakjes op de hoofdweg.

### Een minigame toevoegen

1. Maak een map in `src/minigames` met `sim.ts` (regels en bots), `view.ts` (beeld), `meta.ts` (tekst en bediening) en `index.ts`. De afspraken staan in `types.ts` en `sim.ts`.
2. Zet de naam in `GAMES` (`src/game/minigame-rules.ts`) en in `src/minigames/catalog.ts`.
3. Alles wat het verloop bepaalt hoort in de sim. Dan werken oefenen, online spelen en de tests meteen.
