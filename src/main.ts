import '@fontsource/cherry-bomb-one/latin-400.css';
import '@fontsource-variable/grandstander/wght.css';
import './ui/style.css';
import { loadCharacters } from './characters/model';
import { audio } from './core/audio';
import { Engine } from './core/Engine';
import { MatchScene } from './scenes/MatchScene';
import { MenuScene } from './scenes/MenuScene';
import { makePortraits } from './scenes/portraits';
import { charactersScreen, menuScreen, onlineScreen, settingsScreen, setupScreen, type Screen } from './ui/screens';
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
  const go = (s: Screen) => {
    swap(s === 'menu' ? menuScreen(go) : s === 'online' ? onlineScreen(go) : s === 'settings' ? settingsScreen(go)
      : s === 'setup' ? setupScreen(go, portraits, startMatch) : charactersScreen(go, portraits, (id) => menu.pick(id)));
    void menu.go(s);
  };
  const startMatch = () => {
    match?.dispose();
    menu.leave();
    match = new MatchScene(engine, world, portraits, (again) => {
      if (again) return startMatch();
      match?.dispose(); match = null; menu.returned(); go('menu');
    });
    swap(match.hud.root);
    void match.run();
  };

  engine.onUpdate = (dt, time) => { menu.update(dt, time); match?.update(dt, time); world.update(dt, time, engine.focus); };
  for (const type of ['pointerdown', 'click']) addEventListener(type, () => audio.unlock());
  addEventListener('keydown', (e) => {
    audio.unlock();
    const live = [...ui.children].at(-1);
    if (e.key === 'Escape') { const b = [...(live?.querySelectorAll<HTMLElement>('[data-back]') ?? [])].at(-1); if (b) b.click(); else match?.back(); }
    if (e.code === 'Space' && !live?.matches('.mapmode') && !live?.querySelector('.overlay') && !(e.target as HTMLElement).closest('button, input')) { const b = live?.querySelector<HTMLElement>('.roll'); if (b) { e.preventDefault(); b.click(); } }
  });

  swap(menuScreen(go));
  menu.enter();
  engine.start();
  loader.classList.add('out');
  setTimeout(() => loader.remove(), 900);
  if (import.meta.env.DEV) Object.assign(window, { __game: { engine, world, menu, get match() { return match; } } });
}

boot().catch((err) => {
  console.error(err);
  loader.classList.add('failed');
  loader.querySelector('p')!.textContent = err instanceof Error && err.message === 'modellen'
    ? 'De personages konden niet laden. Controleer je internetverbinding en laad de pagina opnieuw.'
    : 'De 3D-wereld kon niet starten. Controleer of WebGL aanstaat in je browser en laad de pagina opnieuw.';
});
