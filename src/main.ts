import '@fontsource/lilita-one/latin-400.css';
import '@fontsource-variable/nunito/wght.css';
import './ui/tokens.css';
import './ui/style.css';
import './ui/hud.css';
import './ui/shop.css';
import { DefaultLoadingManager } from 'three';
import { loadCharacters } from './characters/model';
import { audio } from './core/audio';
import { Engine } from './core/Engine';
import { startPad } from './core/pad';
import { MatchScene } from './scenes/MatchScene';
import { MenuScene } from './scenes/MenuScene';
import { makePortraits } from './scenes/portraits';
import { reducedMotion, settings } from './core/settings';
import { drawMinigame, rankMinigame, type GameId, type Mode } from './game/minigame-rules';
import type { Flow } from './minigames/flow';
import { openGame } from './minigames/open';
import { practiceScreen } from './minigames/practice';
import { LocalLink, type Link } from './net/link';
import type { Room } from './net/room';
import { cleanCode } from './net/wire';
import { characterById } from './characters/roster';
import { startCursor } from './ui/cursor';
import { charactersScreen, menuScreen, onlineScreen, punch, roomScreen, settingsScreen, setupScreen, titleScreen, type Screen } from './ui/screens';
import { wipe, type WipeKind } from './ui/wipe';
import { makeGoodsIcons } from './world/goods';
import { World } from './world/World';

const ui = document.querySelector<HTMLElement>('#ui')!;
const loader = document.querySelector<HTMLElement>('#loader')!;
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));

/** Het treintje op het laadscherm staat zo ver als het laden echt is. Even ademen voor zwaar werk, zodat het onderweg is terwijl de browser rekent. */
const train = loader.querySelector<HTMLElement>('.rit')!, status = loader.querySelector('p')!;
let reached = 0;
const arrive = (part: number) => { reached = Math.max(reached, part); train.style.transform = `translateX(${(reached * 100).toFixed(1)}%)`; };
const ride = (part: number, text: string) => { status.textContent = text; arrive(part); return pause(60); };

async function boot() {
  // De personages zijn de grootste download: die rijden mee van 5 tot 40 procent
  DefaultLoadingManager.onProgress = (_url, loaded, total) => arrive(0.05 + 0.35 * loaded / Math.max(total, 4));
  const characters = loadCharacters().catch((cause: unknown) => { throw new Error('modellen', { cause }); });
  characters.catch(() => {});
  // Heel even op het lettertype wachten, zodat het menu niet van letter verspringt.
  await Promise.race([document.fonts.load('40px "Lilita One"'), pause(800)]);
  await ride(0.12, 'Rails leggen over zee…');
  const engine = new Engine(document.querySelector('canvas')!);
  let world: World | null = null;
  await ride(0.66, 'Koffers op het perron zetten…');
  await characters;
  await ride(0.78, 'Iedereen even wakker maken…');
  const portraits = makePortraits(engine.renderer, engine.environment), icons = makeGoodsIcons(engine.renderer);
  await ride(0.9, 'Kaartjes drukken…');
  const menu = new MenuScene(engine);
  let match: MatchScene | null = null, screen: Screen | 'race' = 'title', leaving = false;

  const live = () => [...ui.children].at(-1) as HTMLElement | undefined;
  const swap = (el: HTMLElement) => {
    for (const old of [...ui.children]) { old.classList.add('out'); old.setAttribute('inert', ''); setTimeout(() => old.remove(), 320); }
    ui.append(el);
    el.querySelector<HTMLElement>('[data-focus]:not([hidden])')?.focus({ preventScroll: true });
  };
  let room: Room | null = null;
  const go = (s: Screen) => {
    if (s !== 'room') { room?.leave(); room = null; }
    screen = s;
    // Eerst het decor: de schermen hangen hun kaartjes aan de helden
    void menu.go(s);
    swap(s === 'title' ? titleScreen(begin) : s === 'menu' ? menuScreen(go) : s === 'settings' ? settingsScreen(go)
      : s === 'online' ? onlineScreen(go, enter, invite)
      : s === 'room' ? roomScreen(go, menu, room!)
      : s === 'minigames' ? practiceScreen(go, portraits, startPractice)
      : s === 'setup' ? setupScreen(go, menu, () => void depart(startLocal)) : charactersScreen(go, portraits, menu));
    invite = '';
  };
  /** De eerste druk: het geluid mag aan en de borden zwaaien in beeld. */
  const begin = () => { if (screen !== 'title') return; audio.play('start'); go('menu'); };

  /** Wedstrijd weg, terug in het menudecor. */
  const leaveMatch = () => { match?.dispose(); match = null; menu.returned(); world?.dispose(); world = null; audio.scene('menu'); };
  const start = (link: Link, exit: (again: boolean) => void) => {
    match?.dispose();
    menu.leave(); screen = 'race';
    // Eén kaart tegelijk in het geheugen; dezelfde kaart nog een keer spelen houdt hem staan.
    const { map } = link.config;
    if (world?.id !== map) { world?.dispose(); world = new World(map); }
    engine.use(world.scene, world.sun);
    match = new MatchScene(engine, world, portraits, icons, link, exit);
    swap(match.hud.root);
    void match.run();
  };
  /** Kaartjes knippen, fluiten, en in een wolk stoom de race in. Tijdens een race begint de volgende meteen. */
  const depart = async (race: () => void) => {
    if (leaving) return;
    const el = live();
    if (match || !el) return race();
    leaving = true; el.classList.add('vertrekt'); el.setAttribute('inert', '');
    await menu.depart((slot) => punch(el, slot));
    const open = await wipe('stoom');
    leaving = false; race(); open();
  };
  /** Weg van de uitslag achter een gordijn. Is er intussen al een nieuwe race begonnen, dan blijft die staan. */
  const behind = async (kind: WipeKind, act: () => void) => {
    if (leaving) return;
    leaving = true;
    const old = match, open = await wipe(kind);
    leaving = false; if (match === old) act(); open();
  };
  const startLocal = () => {
    const seats = settings.characters.map((character, i) => ({ character, name: characterById(character).name, human: settings.humans[i], local: settings.humans[i] }));
    start(new LocalLink({ seed: (Math.random() * 2 ** 31) | 0, map: settings.map, difficulty: settings.difficulty, tileEffects: settings.tileEffects, minigames: settings.minigames, seats }), (again) => void behind(again ? 'stoom' : 'golf', () => { if (again) return startLocal(); leaveMatch(); go('menu'); }));
  };
  /** Eén minigame los spelen, met dezelfde personages en spelers als in de race. `turn` telt hoe vaak je al opnieuw speelde: zo doet in een duel steeds iemand anders mee. */
  let practice: Flow | null = null;
  const startPractice = async (game: GameId, mode: Mode, turn = 0) => {
    const leave = () => { practice?.dispose(); practice = null; go('minigames'); };
    const people = settings.humans.flatMap((human, i) => (human ? [i] : [])), pick = (k: number) => people[(turn + k) % people.length];
    // Wie samen op de bank zit, speelt een duel tegen elkaar en niet tegen een bot.
    const setup = drawMinigame(Math.random, 4, pick(0) ?? 0, { game, mode, opponent: people.length > 1 ? pick(1) : undefined });
    const players = settings.characters.map((id, i) => { const def = characterById(id), human = settings.humans[i]; return { def, name: def.name, human, local: human }; });
    const run = practice = openGame({ engine, setup, difficulty: settings.difficulty, players, portraits, mount: ui, leave });
    const below = [...ui.children].filter((el) => el !== run.ui.root), cover = (on: boolean) => below.forEach((el) => { el.toggleAttribute('inert', on); el.classList.toggle('mg-below', on); });
    cover(true);
    // Nog een keer: het doek is nog dicht en blijft dat, zodat het menu er niet even tussendoor schemert.
    if (turn) void run.ui.cover(true);
    const result = await run.play();
    if (!result || practice !== run) return;
    const next = await run.finale(rankMinigame(setup, result), () => cover(false));
    if (practice !== run) return;
    practice = null;
    if (next === 'again') void startPractice(game, mode, turn + 1); else live()?.querySelector<HTMLElement>('[data-focus]')?.focus({ preventScroll: true });
  };
  /** Binnen in een online kamer: vanaf hier bepaalt de kamer wanneer een race begint. */
  const enter = (r: Room) => {
    room = r;
    r.onStart = (link) => void depart(() => { if (room === r) start(link, (again) => void behind('golf', () => { leaveMatch(); go(again ? 'room' : 'menu'); })); });
    r.onClosed = (reason) => { if (room !== r) return; room = null; if (match) leaveMatch(); go('online'); live()?.dispatchEvent(new CustomEvent('melding', { detail: reason })); };
    go('room');
  };
  /** Kamercode uit een gedeelde link. */
  let invite = cleanCode(new URLSearchParams(location.search).get('kamer') ?? '');
  if (invite) { const url = new URL(location.href); url.searchParams.delete('kamer'); history.replaceState(null, '', url); }

  engine.onUpdate = (dt, time) => { menu.update(dt, time); match?.update(dt, time); world?.update(dt, time, engine.focus, engine.camera); };
  for (const type of ['pointerdown', 'click']) addEventListener(type, () => audio.unlock());
  addEventListener('keydown', (e) => {
    audio.unlock();
    const el = live(), target = e.target as HTMLElement;
    // Een ingehouden toets mag niet doorklikken op de knop die net verscheen
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && target.closest('button')) { e.preventDefault(); return; }
    if (screen === 'title' && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(Shift|Control|Alt|Meta|F\d+)$/.test(e.key)) { e.preventDefault(); begin(); return; }
    if (e.key === 'Escape' && !leaving) { const b = [...(el?.querySelectorAll<HTMLElement>('[data-back]') ?? [])].at(-1); if (b) b.click(); else match?.back(); }
    if (e.code === 'Space' && !el?.matches('.mapmode') && !el?.querySelector('.overlay') && !target.closest('button, input')) { const b = el?.querySelector<HTMLElement>('.roll'); if (b) { e.preventDefault(); b.click(); } }
  });

  startPad(); startCursor();
  audio.scene('menu');
  const first: Screen = invite ? 'online' : 'title';
  menu.enter(first);
  await ride(0.93, 'Instappen maar!');
  // Het eerste beeld kost de meeste rekentijd: dat gebeurt nog achter het laadscherm, met een videokaart die intussen doorwerkt
  await Promise.race([engine.renderer.compileAsync(menu.scene, engine.camera), pause(4000)]);
  engine.start();
  await Promise.race([new Promise<void>((r) => requestAnimationFrame(() => requestAnimationFrame(() => r()))), pause(1500)]);
  arrive(1); await pause(reducedMotion() ? 0 : 500);
  loader.classList.add('open');
  setTimeout(() => loader.remove(), 1100);
  go(first);
  if (import.meta.env.DEV) Object.assign(window, { __game: { engine, get world() { return world; }, menu, audio, settings, start: startLocal, get match() { return match; } } });
}

boot().catch((err) => {
  console.error(err);
  loader.classList.add('failed');
  status.textContent = err instanceof Error && err.message === 'modellen'
    ? 'De personages konden niet laden. Controleer je internetverbinding en laad de pagina opnieuw.'
    : 'De 3D-wereld kon niet starten. Controleer of WebGL aanstaat in je browser en laad de pagina opnieuw.';
});
