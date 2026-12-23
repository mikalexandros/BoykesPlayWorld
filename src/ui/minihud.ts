import type { CharacterDef } from '../characters/roster';
import { audio } from '../core/audio';
import type { MiniId, MiniInfo } from '../game/minigames/list';
import type { GoodsIcons } from '../world/goods';
import { button, h, svg } from './dom';
import { CROWN, dots, fit, star, versus } from './hud';
import type { Portraits } from './screens';
import { gemTag } from './shop';

/** Eén regel van de uitslag: `place` telt vanaf 0, en wie even goed was deelt een plaats. */
export interface MiniScore { seat: number; place: number; gems: number }
export interface MiniSeat { def: CharacterDef; name: string; /** Drukt iemand op dit apparaat zelf? */ local: boolean }

/** Toets per speler op dit apparaat. Fysieke plekken, dus ook goed op AZERTY. */
const KEYS = [['Space', 'Spatie'], ['Enter', 'Enter'], ['ArrowUp', '↑'], ['KeyX', 'X']] as const;

/** Kleur en beeldmerk per spel, voor de kop van de uitlegkaart. */
const LOOK: Record<MiniId, { color: string; art: string }> = {
  golf: { color: '#1fa3c4', art: `<path d="M2 78 C14 78 20 66 24 52 C30 28 50 14 70 20 C86 25 92 40 84 50 C80 40 68 36 60 44 C52 54 60 70 98 74 V92 H2Z" fill="#d6fbf2"/><path d="M2 84 C24 84 28 72 33 58 C38 42 48 32 62 32 C44 44 46 76 98 82 V92 H2Z" fill="#6fdce0"/><path d="M30 44 C38 28 54 20 68 24" fill="none" stroke="#fff" stroke-width="5" stroke-linecap="round"/><g fill="#fff"><circle cx="88" cy="22" r="5"/><circle cx="78" cy="10" r="3.500"/><circle cx="94" cy="60" r="3.500"/></g>` },
  palm: { color: '#3fae5c', art: `<path d="M46 94 C44 74 48 56 56 40 L66 44 C58 60 56 76 60 94Z" fill="#e9a765"/><path d="M48 80 L59 82 M49 68 L60 70 M52 56 L62 59" stroke="#b9713c" stroke-width="4" stroke-linecap="round"/><g fill="#d9f79a" stroke="#fffbe6" stroke-width="2.500" stroke-linejoin="round"><path d="M60 38 C42 22 22 24 10 42 C28 38 44 40 60 44Z"/><path d="M60 38 C52 16 34 6 18 12 C34 18 46 28 58 42Z"/><path d="M60 38 C66 16 82 8 94 16 C80 20 70 30 63 43Z"/><path d="M60 38 C78 26 94 32 98 50 C84 42 72 42 61 45Z"/></g><circle cx="54" cy="46" r="7" fill="#a8623c"/><circle cx="67" cy="48" r="7" fill="#c07a4a"/><circle cx="52" cy="44" r="2" fill="#ffe1bd"/><circle cx="65" cy="46" r="2" fill="#ffe1bd"/>` },
  parel: { color: '#9a6fdc', art: `<circle cx="50" cy="52" r="42" fill="#fff3e2"/><circle cx="50" cy="52" r="33" fill="#ff9fb8"/><circle cx="50" cy="52" r="24" fill="#fff3e2"/><circle cx="50" cy="52" r="16" fill="#ffc94d"/><circle cx="55" cy="47" r="14" fill="#c9a6e0"/><circle cx="54" cy="46" r="13" fill="#fdeef4"/><circle cx="49" cy="41" r="4.500" fill="#fff"/><path d="M76 24 L93 7 M84 32 L98 22 M68 16 L77 3" stroke="#fff" stroke-width="5" stroke-linecap="round"/>` },
  vang: { color: '#f28a3c', art: `<path d="M26 8 V24 M50 2 V16 M74 8 V24" stroke="#fff" stroke-opacity=".85" stroke-width="5" stroke-linecap="round"/><circle cx="50" cy="42" r="22" fill="#a8623c"/><path d="M29 46 A22 22 0 0 0 71 46 A24 17 0 0 1 29 46Z" fill="#7c4230"/><path d="M36 34 Q40 27 49 26" fill="none" stroke="#e9b184" stroke-width="5" stroke-linecap="round"/><g fill="#5a2c28"><circle cx="45" cy="42" r="2.800"/><circle cx="56" cy="42" r="2.800"/><circle cx="50.500" cy="50" r="2.800"/></g><path d="M8 58 H92 C90 82 76 96 50 96 C24 96 10 82 8 58Z" fill="#ffd36a"/><path d="M8 58 H92" stroke="#fff6cf" stroke-width="8" stroke-linecap="round"/><path d="M24 70 L34 92 M42 68 L46 94 M60 68 L56 94 M77 70 L68 92 M14 76 H86" stroke="#d98a2e" stroke-width="3.500" stroke-linecap="round" fill="none"/>` },
  perron: { color: '#2f6fd0', art: `<rect x="8" y="70" width="84" height="18" rx="4" fill="#ffd98a"/><path d="M8 78 H92" stroke="#e0a04a" stroke-width="4"/><path d="M40 70 V46 a14 14 0 0 1 28 0 V70Z" fill="#1d2b53"/><ellipse cx="54" cy="56" rx="8" ry="12" fill="#fff6e0"/><path d="M36 34 H72 L68 22 H40Z" fill="#ef3e36"/><circle cx="49" cy="42" r="3.4" fill="#fff"/><circle cx="59" cy="42" r="3.4" fill="#fff"/><path d="M50 47 H58 L54 52Z" fill="#ff8a1f"/>` },
  koffer: { color: '#e8793a', art: `<rect x="22" y="66" width="56" height="22" rx="5" fill="#1789e6"/><rect x="28" y="42" width="50" height="22" rx="5" fill="#ffc61a"/><rect x="20" y="18" width="48" height="22" rx="5" fill="#ef3e36"/><path d="M36 18 V13 h16 V18 M45 42 V38 h16 V42 M42 66 V62 h16 V66" stroke="#1d2b53" stroke-width="4" fill="none" stroke-linecap="round"/>` },
  trommel: { color: '#d8433a', art: `<ellipse cx="50" cy="48" rx="36" ry="13" fill="#fff6e0"/><path d="M14 48 V74 a36 13 0 0 0 72 0 V48 a36 13 0 0 1 -72 0Z" fill="#ffc61a"/><path d="M18 58 L34 82 L50 62 L66 82 L82 58" stroke="#1d2b53" stroke-width="4" fill="none" stroke-linejoin="round"/><path d="M20 14 L46 42 M84 10 L58 40" stroke="#b9713c" stroke-width="6" stroke-linecap="round"/><circle cx="47" cy="43" r="6" fill="#fff"/><circle cx="57" cy="41" r="6" fill="#fff"/>` },
  ballon: { color: '#17a3b8', art: `<path d="M50 6 C76 6 86 26 80 44 C75 58 62 66 58 74 H42 C38 66 25 58 20 44 C14 26 24 6 50 6Z" fill="#ef3e36"/><path d="M50 6 C62 6 66 26 63 44 C61 58 56 66 54 74 H46 C44 66 39 58 37 44 C34 26 38 6 50 6Z" fill="#fff6e0"/><path d="M43 78 V84 M57 78 V84" stroke="#1d2b53" stroke-width="3"/><rect x="40" y="83" width="20" height="13" rx="4" fill="#b9713c"/>` },
};
/** Elke tel van het aftellen een eigen kleur. */
const SHOUT: Record<string, string> = { 3: '#e2497a', 2: '#f29a2e', 1: '#1fa3b6' };

/** Scherm van een minigame: uitleg, aftellen, standen en per speler één grote knop. */
export class MiniHud {
  readonly root: HTMLElement;
  private pills: { el: HTMLElement; text: HTMLElement }[];
  private pads: HTMLElement[] = [];
  private center = h('div', { class: 'mini-center', role: 'status' });
  private onPress: (seat: number) => void = () => {};
  private offs: (() => void)[] = [];
  /** Toets per zitplaats, alleen voor wie op dit apparaat speelt. */
  private keys: (string | undefined)[];

  constructor(private info: MiniInfo, private seats: MiniSeat[], private portraits: Portraits, private icons: GoodsIcons, private duel: boolean) {
    this.pills = seats.map((s) => { const text = h('b', {}); return { text, el: h('div', { class: 'mini-pill', style: `--c:${s.def.color};${fit(s.name)}` }, h('img', { src: portraits[s.def.id], alt: '' }), h('div', {}, h('span', {}, s.name), text)) }; });
    const mine = seats.flatMap((s, i) => (s.local ? [i] : []));
    this.keys = seats.map((_, i) => KEYS[mine.indexOf(i)]?.[1]);
    this.pads = mine.map((seat, k) => {
      const s = seats[seat], pad = h('div', { class: 'mini-pad', style: `--c:${s.def.color}` }, h('span', { class: 'cap' }, h('img', { src: portraits[s.def.id], alt: '' }), h('strong', {}, info.verb), h('kbd', {}, KEYS[k][1])));
      const press = () => { pad.classList.remove('hit'); void pad.offsetWidth; pad.classList.add('hit'); this.onPress(seat); };
      pad.addEventListener('pointerdown', (e) => { e.preventDefault(); press(); });
      pad.addEventListener('contextmenu', (e) => e.preventDefault());
      const key = (e: KeyboardEvent) => {
        // Staat 'Race verlaten?' open, dan horen de toetsen bij dat venster.
        if (e.code !== KEYS[k][0] || !this.root.classList.contains('live') || document.querySelector('.hud.asking')) return;
        e.preventDefault(); if (!e.repeat) press();
      };
      addEventListener('keydown', key); this.offs.push(() => removeEventListener('keydown', key));
      return pad;
    });
    this.root = h('section', { class: `mini count-${mine.length} of-${seats.length}` }, h('div', { class: 'mini-pills' }, ...this.pills.map((p) => p.el)), this.center, h('div', { class: 'mini-pads' }, ...this.pads));
  }

  /** Uitleg vooraf. Klaar zodra iemand op dit apparaat op de knop tikt (of vanzelf als er alleen gekeken wordt). */
  intro(): Promise<void> {
    const s = this.seats, plays = s.some((x) => x.local), look = LOOK[this.info.id];
    return new Promise((done) => {
      const face = (x: MiniSeat, i: number) => h('span', { class: `mini-face${x.local ? ' mine' : ''}`, style: `--c:${x.def.color};--i:${i};${fit(x.name)}` }, h('span', { class: 'medal' }, h('img', { src: this.portraits[x.def.id], alt: '' })), h('strong', {}, x.name),
        x.local ? h('kbd', {}, h('span', { class: 'key' }, this.keys[i]!), h('span', { class: 'tap' }, 'Jouw knop')) : null);
      const go = button(plays ? 'Klaar!' : 'Kijken', () => { go.disabled = true; go.replaceChildren('Wachten op de rest', dots()); done(); }, 'primary large');
      this.root.classList.add('intro');
      this.center.replaceChildren(h('div', { class: 'mini-card', style: `--c:${look.color};${fit(this.info.name)}` },
        h('header', {}, h('p', { class: `mini-kicker${this.duel ? ' duel' : ''}` }, this.duel ? 'Duel' : 'Ieder voor zich'), svg('0 0 100 100', 'mini-art', look.art), h('h2', {}, this.info.name)),
        h('div', { class: 'mini-body' }, h('p', {}, this.info.goal),
          h('div', { class: 'mini-faces' }, ...s.flatMap((x, i) => (this.duel && i ? [versus(), face(x, i)] : [face(x, i)]))), go)));
      go.focus({ preventScroll: true });
      if (!plays) setTimeout(() => { if (!go.disabled) go.click(); }, 3500);
    });
  }

  /** Groot woord in beeld: 3, 2, 1, Go! */
  shout(text: string) { this.center.replaceChildren(h('div', { class: `mini-shout${SHOUT[text] ? '' : ' go'}`, style: `--c:${SHOUT[text] ?? '#d43d8c'}` }, star(), h('b', {}, text))); this.root.classList.remove('intro'); }
  clearCenter() { this.center.replaceChildren(); this.root.classList.remove('intro'); }

  play(onPress: (seat: number) => void) { this.onPress = onPress; this.root.classList.add('live'); }
  stop() { this.onPress = () => {}; this.root.classList.remove('live'); }

  setLabel(seat: number, text: string) { const t = this.pills[seat].text; if (t.textContent !== text) t.textContent = text; }

  /** Uitslag van winnaar naar laatste, met wat iedereen verdient. Meer winnaars staan samen op het bord. */
  result(scores: MiniScore[], title: string, line: string) {
    audio.play('fanfare');
    for (const { seat, place, gems } of scores) {
      const { el } = this.pills[seat];
      el.classList.toggle('winner', !place); el.dataset.place = String(place + 1); el.append(gemTag(this.icons, `+${gems}`, 'won'));
    }
    const best = scores.filter((s) => !s.place).map((s) => this.seats[s.seat].def);
    this.center.replaceChildren(h('div', { class: 'mini-win', style: `--c:${best[0].color};${fit(title)}` },
      h('div', { class: 'medals' }, ...best.map((def, i) => h('div', { class: 'medal' }, i ? null : h('span', { class: 'burst' }), h('img', { src: this.portraits[def.id], alt: '' }), svg('0 0 100 44', 'crown', CROWN)))), h('h2', {}, title), h('p', {}, line)));
  }

  dispose() { this.offs.forEach((f) => f()); this.root.remove(); }
}
