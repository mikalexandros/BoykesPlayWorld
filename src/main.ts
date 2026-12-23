import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource-variable/grandstander/wght.css';
import './ui/style.css';
import './ui/hud.css';
import './ui/mini.css';
import { loadCharacters } from './characters/model';
import { audio } from './core/audio';
import { Engine } from './core/Engine';
import { MatchScene } from './scenes/MatchScene';
import { MenuScene } from './scenes/MenuScene';
import { makePortraits } from './scenes/portraits';
import { drawMinigame, rankMinigame, type GameId, type Mode } from './game/minigame-rules';
import { practiceScreen } from './minigames/practice';
import { MinigameRun } from './minigames/run';
import { settings } from './core/settings';
import { LocalLink, type Link } from './net/link';
import type { Room } from './net/room';
import { cleanCode } from './net/wire';
import { characterById } from './characters/roster';
import { charactersScreen, menuScreen, onlineScreen, roomScreen, settingsScreen, setupScreen, type Screen } from './ui/screens';
import { World } from './world/World';

const ui = document.querySelector<HTMLElement>('#ui')!;
const loader = document.querySelector<HTMLElement>('#loader')!;
const nextFrame = () => new Promise((r) => setTimeout(r, 30));

async function boot() {
  const characters = loadCharacters().catch((cause: unknown) => { throw new Error('modellen', { cause }); });
  characters.catch(() => {});
  // Heel even op het lettertype wachten, zodat het menu niet van letter verspringt.
  await Promise.race([document.fonts.load('40px "Cherry Bomb One"'), new Promise((r) => setTimeout(r, 800))]);
  await nextFrame();
  const world = new World();
  const engine = new Engine(document.querySelector('canvas')!, world.scene, world.sun.shadow, (on) => { world.sun.castShadow = on; });
  // Tussendoor ademen, zodat de lader blijft draaien.
  await nextFrame();
  await characters;
  const portraits = makePortraits(engine.renderer, world.scene.environment);
  await nextFrame();
  const menu = new MenuScene(engine, world);
  let match: MatchScene | null = null;

  const swap = (el: HTMLElement) => {
    for (const old of [...ui.children]) { old.classList.add('out'); old.setAttribute('inert', ''); setTimeout(() => old.remove(), 320); }
    ui.append(el);
  };
  let room: Room | null = null;
  /** De hoofdknop van een scherm krijgt de aandacht, zodat Enter meteen verdergaat. Alleen met het toetsenbord zie je daar een rand van. */
  const focusMain = () => [...ui.children].at(-1)?.querySelector<HTMLElement>('[data-start]')?.focus({ preventScroll: true });
  const go = (s: Screen) => {
    if (s !== 'room') { room?.leave(); room = null; }
    swap(s === 'menu' ? menuScreen(go) : s === 'settings' ? settingsScreen(go)
      : s === 'online' ? onlineScreen(go, world.map.board, enter, invite)
      : s === 'room' ? roomScreen(go, portraits, room!)
      : s === 'minigames' ? practiceScreen(go, portraits, startPractice)
      : s === 'setup' ? setupScreen(go, portraits, startLocal) : charactersScreen(go, portraits, (id) => menu.pick(id)));
    invite = ''; focusMain();
    void menu.go(s);
  };
  /** Wedstrijd weg, terug in het menudecor. */
  const leaveMatch = () => { match?.dispose(); match = null; menu.returned(); audio.scene('menu'); };
  const start = (link: Link, exit: (again: boolean) => void) => {
    match?.dispose();
    menu.leave();
    match = new MatchScene(engine, world, portraits, link, exit);
    swap(match.hud.root);
    void match.run();
  };
  const startLocal = () => {
    const seats = settings.characters.map((character, i) => ({ character, name: characterById(character).name, human: settings.humans[i], local: settings.humans[i] }));
    start(new LocalLink({ seed: (Math.random() * 2 ** 31) | 0, tileEffects: settings.tileEffects, minigames: settings.minigames, seats }), (again) => { if (again) return startLocal(); leaveMatch(); go('menu'); });
  };
  /** Eén minigame los spelen, met dezelfde personages en spelers als in de race. `turn` telt hoe vaak je al opnieuw speelde: zo is steeds iemand anders de uitdager. */
  let practice: MinigameRun | null = null;
  const startPractice = async (game: GameId, mode: Mode, turn = 0) => {
    const leave = () => { practice?.dispose(); practice = null; go('minigames'); };
    const people = settings.humans.flatMap((human, i) => (human ? [i] : [])), pick = (k: number) => people[(turn + k) % people.length];
    // Wie samen op de bank zit, speelt een duel tegen elkaar en niet tegen een bot.
    const setup = drawMinigame(Math.random, 4, pick(0) ?? 0, { game, mode, opponent: people.length > 1 ? pick(1) : undefined });
    const players = settings.characters.map((id, i) => { const def = characterById(id), human = settings.humans[i]; return { def, name: def.name, human, local: human }; });
    const run = practice = new MinigameRun({ engine, setup, players, portraits, mount: ui, leave });
    const below = [...ui.children].filter((el) => el !== run.ui.root), cover = (on: boolean) => below.forEach((el) => { el.toggleAttribute('inert', on); el.classList.toggle('mg-below', on); });
    cover(true);
    // Nog een keer: het doek is nog dicht en blijft dat, zodat het menu er niet even tussendoor schemert.
    if (turn) void run.ui.cover(true);
    const result = await run.play();
    if (!result || practice !== run) return;
    const next = await run.finale(rankMinigame(setup, result), () => cover(false));
    if (practice !== run) return;
    practice = null;
    if (next === 'again') void startPractice(game, mode, turn + 1); else focusMain();
  };
  /** Binnen in een online kamer: vanaf hier bepaalt de kamer wanneer een race begint. */
  const enter = (r: Room) => {
    room = r;
    r.onStart = (link) => start(link, (again) => { leaveMatch(); go(again ? 'room' : 'menu'); });
    r.onClosed = (reason) => { if (room !== r) return; room = null; if (match) leaveMatch(); go('online'); [...ui.children].at(-1)?.dispatchEvent(new CustomEvent('melding', { detail: reason })); };
    go('room');
  };
  /** Kamercode uit een gedeelde link. */
  let invite = cleanCode(new URLSearchParams(location.search).get('kamer') ?? '');
  if (invite) { const url = new URL(location.href); url.searchParams.delete('kamer'); history.replaceState(null, '', url); }

  engine.onUpdate = (dt, time) => { menu.update(dt, time); match?.update(dt, time); world.update(dt, time, engine.focus); };
  for (const type of ['pointerdown', 'click']) addEventListener(type, () => audio.unlock());
  addEventListener('keydown', (e) => {
    audio.unlock();
    // Wie Enter ingedrukt houdt, drukt niet ook op de hoofdknop van het volgende scherm.
    if (e.repeat && e.code === 'Enter' && (e.target as HTMLElement).closest('button')) e.preventDefault();
    const live = [...ui.children].at(-1);
    if (e.key === 'Escape') { const b = [...(live?.querySelectorAll<HTMLElement>('[data-back]') ?? [])].at(-1); if (b) b.click(); else match?.back(); }
    if (e.code === 'Space' && !live?.matches('.mapmode') && !live?.querySelector('.overlay') && !(e.target as HTMLElement).closest('button, input')) { const b = live?.querySelector<HTMLElement>('.roll'); if (b) { e.preventDefault(); b.click(); } }
  });

  audio.scene('menu');
  menu.enter();
  if (invite) go('online'); else swap(menuScreen(go));
  engine.start();
  loader.classList.add('out');
  setTimeout(() => loader.remove(), 900);
  if (import.meta.env.DEV) Object.assign(window, { __game: { engine, world, menu, audio, start: startLocal, get match() { return match; } } });
}

boot().catch((err) => {
  console.error(err);
  loader.classList.add('failed');
  loader.querySelector('p')!.textContent = err instanceof Error && err.message === 'modellen'
    ? 'De personages konden niet laden. Controleer je internetverbinding en laad de pagina opnieuw.'
    : 'De 3D-wereld kon niet starten. Controleer of WebGL aanstaat in je browser en laad de pagina opnieuw.';
});
