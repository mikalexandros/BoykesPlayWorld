import { audio } from './audio';
import { reducedMotion } from './settings';

/** Toets van speler 1 tot en met 4 op dit apparaat in een minigame. Fysieke plekken, dus ook goed op AZERTY. */
export const PLAYER_KEYS = ['Space', 'Enter', 'ArrowUp', 'KeyX'] as const;

type Way = 'up' | 'down' | 'left' | 'right';
const WAYS: Record<string, Way> = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };
/** Knoppen 12 tot en met 15 van een standaardcontroller. */
const CROSS: Way[] = ['up', 'down', 'left', 'right'];
const CHOICES = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), a[href], [tabindex="0"]';
/** Wat A doet als er niets gekozen is, in volgorde van voorkeur. `data-main` wint altijd. */
const MAIN = ['[data-main]', '.roll', '.skip', '[data-start]', '.primary.large', '.primary'];

const page = document.documentElement, ui = () => document.querySelector<HTMLElement>('#ui')!;
const shown = (el: Element) => !el.closest('[inert], .out') && el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
/** Een grote minigame is bezig. Die leest de controllers zelf, met stick en twee knoppen. */
const arcade = () => !!document.querySelector('.mg.playing') && !document.querySelector('.mg-pause');
/** Tijdens een minigame zijn de toetsen van de spelers, behalve als het venster 'Race verlaten?' openstaat. */
const playing = () => (!!document.querySelector('.mini.live') || arcade()) && !document.querySelector('.hud.asking');
/** Een dichte overgang: wat eronder ligt, is nog niet of niet meer te kiezen. */
const covered = () => !!document.querySelector('.wipe:not(.open)');

/** Alles wat nu te kiezen is: het bovenste open venster gaat voor, anders het hele scherm. */
function choices(): HTMLElement[] {
  const inside = (root: ParentNode) => [...root.querySelectorAll<HTMLElement>(CHOICES)].filter(shown);
  const windows = [...ui().querySelectorAll('.overlay, [role="dialog"], dialog[open]')].filter(shown).map(inside).filter((list) => list.length);
  return windows.at(-1) ?? inside(ui());
}
const main = (list: HTMLElement[]) => { for (const s of MAIN) { const el = list.find((x) => x.matches(s)); if (el) return el; } return list.find((x) => !x.matches('[data-back], .tools *')); };
/** Een vinkje is zelf klein; het label eromheen is wat je ziet en aanwijst. */
const box = (el: HTMLElement) => ((el.matches('[type="checkbox"], [type="radio"]') && el.closest('label')) || el).getBoundingClientRect();

/** Dichtstbijzijnde keuze in een richting. Wat recht voor je ligt, wint het van iets dat dichterbij maar scheef ligt. */
function neighbour(from: HTMLElement, list: HTMLElement[], way: Way, round: boolean) {
  const flat = way === 'left' || way === 'right', back = way === 'left' || way === 'up';
  // `near` en `far` lopen op in de looprichting, `a` en `b` staan er dwars op.
  const lane = (r: DOMRect) => { const [lo, hi, a, b] = flat ? [r.left, r.right, r.top, r.bottom] : [r.top, r.bottom, r.left, r.right]; return { near: back ? -hi : lo, far: back ? -lo : hi, a, b }; };
  const here = lane(box(from)); let best: HTMLElement | undefined, least = Infinity, other: HTMLElement | undefined, most = -1;
  for (const el of list) {
    if (el === from) continue;
    const r = lane(box(el)), aside = Math.max(0, r.a - here.b, here.a - r.b), slack = 0.35 * Math.min(r.far - r.near, here.far - here.near);
    if (r.near >= here.far - slack) {
      const cost = Math.max(0, r.near - here.far) + aside * 2.2 + Math.abs(r.a + r.b - here.a - here.b) * 0.12;
      if (cost < least) { least = cost; best = el; }
    } else if (!aside && here.near - r.near > most) { most = here.near - r.near; other = el; }
  }
  return best ?? (round && most > 4 ? other : undefined);
}

function choose(el: HTMLElement) {
  el.focus({ preventScroll: true, focusVisible: true } as FocusOptions);
  // Alleen een lijst die zelf kan schuiven, schuift mee; de pagina mag nooit van haar plek komen.
  for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) if (p.scrollHeight > p.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(p).overflowY)) { el.scrollIntoView({ block: 'nearest', behavior: reducedMotion() ? 'auto' : 'smooth' }); break; }
}

const still = (e: PointerEvent) => e.type === 'pointermove' && (e.pointerType !== 'mouse' || Math.abs(e.movementX) + Math.abs(e.movementY) < 3);
const pointer = (e: PointerEvent) => { if (!still(e)) steer(false); };
/** Zet `keys` op <html> zolang iemand met toetsen of een controller kiest; zodra de muis of een vinger meedoet, gaat het eraf. */
function steer(on: boolean) {
  if (page.classList.contains('keys') === on) return;
  page.classList.toggle('keys', on);
  for (const type of ['pointerdown', 'pointermove'] as const) (on ? addEventListener : removeEventListener)(type, pointer as EventListener);
}

/** Eén stap in een richting. Geeft terug of de stap is gebruikt; zo niet, dan mag de browser er zelf iets mee doen. */
function walk(way: Way, again: boolean, pad: boolean): boolean {
  const list = choices(), at = document.activeElement as HTMLElement;
  if (!list.length) return false;
  steer(true);
  const known = list.includes(at), field = known && at instanceof HTMLInputElement && !at.matches('[type="checkbox"], [type="radio"]');
  // In een schuif of tekstvak blijven links en rechts van het veld; omhoog en omlaag lopen eruit.
  if (field && (way === 'left' || way === 'right')) {
    if (!pad) return false;
    if (at.type === 'range') { way === 'left' ? at.stepDown(5) : at.stepUp(5); for (const type of ['input', 'change']) at.dispatchEvent(new Event(type, { bubbles: true })); }
    return true;
  }
  const to = known ? neighbour(at, list, way, !again) : main(list) ?? list[0];
  if (to) { choose(to); audio.play('hover'); }
  return true;
}

/** A: het gekozen ding indrukken, of de hoofdknop als er niets gekozen is. */
function press() {
  const list = choices(), at = document.activeElement as HTMLElement, el = list.includes(at) ? at : main(list);
  if (!el) return;
  steer(true);
  if (el !== at) choose(el);
  // Een klik uit code krijgt geen :active; dit knijpje laat zien dat de knop is ingedrukt.
  if (!reducedMotion()) el.animate([{ scale: 0.93 }, { scale: 1.03, offset: 0.6 }, { scale: 1 }], { duration: 170, easing: 'ease-out' });
  el.click();
}

const key = (type: 'keydown' | 'keyup', code: string) => (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent(type, { code, key: code === 'Space' ? ' ' : code === 'KeyX' ? 'x' : code, bubbles: true, cancelable: true }));
/** Start: het menu van de race, of daarbuiten hetzelfde als A. */
function menu() {
  const b = document.querySelector<HTMLElement>('.mg-tools [data-back]') ?? document.querySelector<HTMLElement>('.hud [data-menu], .hud .tools .btn:last-child');
  if (document.querySelector('.hud.asking')) key('keydown', 'Escape'); else if (b && shown(b)) b.click(); else press();
}

interface Held { down: boolean[]; way: Way | null; next: number }
const held = new Map<number, Held>();
/** Tijdstip tot wanneer A en B nog niets doen: wie aan het eind van een minigame doorramt, klikt zo niet per ongeluk de uitslag weg. */
let quiet = 0;
let polling = false;
/** Leest alle controllers; loopt alleen zolang er een aangesloten is. */
function poll(now: number) {
  const pads = navigator.getGamepads().filter((p) => p?.connected) as Gamepad[], live = playing();
  polling = pads.length > 0;
  if (polling) requestAnimationFrame(poll);
  if (live) quiet = now + 600; else if (document.querySelector('.hud.asking')) quiet = 0;
  pads.forEach((pad, k) => {
    const h = held.get(pad.index) ?? { down: [], way: null, next: 0 }; held.set(pad.index, h);
    for (const b of [0, 1, 2, 3, 9]) {
      const is = !!pad.buttons[b]?.pressed, was = !!h.down[b]; h.down[b] = is;
      if (is === was) continue;
      if (is) audio.unlock();
      if (live && b < 4) { if (PLAYER_KEYS[k] && !arcade()) key(is ? 'keydown' : 'keyup', PLAYER_KEYS[k]); } else if (is && !covered()) { if (b === 9) menu(); else if (now > quiet) { if (b === 0) press(); else if (b === 1) key('keydown', 'Escape'); } }
    }
    // De stick moet verder uit om te beginnen dan om vast te houden, anders trilt de keuze op de grens.
    const [x = 0, y = 0] = pad.axes, need = h.way ? 0.35 : 0.55, stick: Way | null = Math.max(Math.abs(x), Math.abs(y)) < need ? null : Math.abs(x) > Math.abs(y) ? (x < 0 ? 'left' : 'right') : y < 0 ? 'up' : 'down';
    const way = CROSS.find((_, i) => pad.buttons[12 + i]?.pressed) ?? stick, fresh = way !== h.way;
    h.way = way;
    if (way && !live && !covered() && (fresh || now >= h.next)) { h.next = now + (fresh ? 380 : 120); walk(way, !fresh, true); }
  });
}

/** Spelcontroller en pijltjestoetsen: springt van knop naar knop, zoals op een spelcomputer. */
export function startPad() {
  let last = 0, timer = 0;
  addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || playing()) return;
    if (e.key === 'Tab') return steer(true);
    if (e.key === 'Enter') { if (e.isTrusted && !e.repeat && document.activeElement === document.body && !covered() && main(choices())) { e.preventDefault(); press(); } return; }
    const way = WAYS[e.key];
    if (!way) return;
    // Een vastgehouden toets herhaalt sneller dan het oog kan volgen; sla de stappen ertussen over.
    if (covered() || (e.repeat && e.timeStamp - last < 110)) return e.preventDefault();
    if (walk(way, e.repeat, false)) { e.preventDefault(); last = e.timeStamp; }
  });
  // Nieuw scherm of venster terwijl iemand met toetsen speelt: de hoofdknop is meteen gekozen.
  new MutationObserver(() => { clearTimeout(timer); timer = window.setTimeout(() => {
    if (!page.classList.contains('keys') || playing()) return;
    const list = choices(), first = main(list);
    if (first && !list.includes(document.activeElement as HTMLElement)) choose(first);
  }, 90); }).observe(ui(), { childList: true, subtree: true });
  addEventListener('gamepadconnected', () => { if (!polling) { polling = true; requestAnimationFrame(poll); } });
  addEventListener('gamepaddisconnected', (e) => held.delete(e.gamepad.index));
}
