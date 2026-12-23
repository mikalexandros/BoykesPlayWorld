import type { MinigameSetup, Outcome } from '../game/minigames';
import { button, h, svg } from '../ui/dom';
import type { Portraits } from '../ui/screens';
import { CATALOG, MODE_NAME, TEAMS } from './catalog';
import type { Controls } from './input';
import type { Goal, LiveSeat } from './sim';
import type { Cast, GameMeta } from './types';

export const emblem = (m: GameMeta, cls = 'mg-emblem') => svg('0 0 100 100', cls, m.emblem);
const plural = (n: number) => `${Math.abs(n)} ${Math.abs(n) === 1 ? 'stap' : 'stappen'}`;
export const stepText = (n: number) => (n === 0 ? 'blijft staan' : `${plural(n)} ${n > 0 ? 'vooruit' : 'terug'}`);
const pause = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

/** Alle gedeelde schermdelen van een minigame. De stijl per game komt uit CSS-variabelen op `[data-game]`. */
export class MiniUi {
  readonly root: HTMLElement;
  /** Laag voor extra HUD van de game zelf. */
  readonly layer = h('div', { class: 'mg-layer' });
  private clockEl = h('div', { class: 'mg-clock', 'aria-hidden': 'true' });
  private labelEl = h('div', { class: 'mg-label' });
  private goalEl = h('div', { class: 'mg-goal' }); private goalFill = h('i', {}); private goalMark = h('b', {}); private goalText = h('span', {});
  private sayEl = h('div', { class: 'mg-say', role: 'status' }); private sayTimer = 0;
  private countEl = h('div', { class: 'mg-count', 'aria-hidden': 'true' });
  private iris: HTMLElement; private hud: HTMLElement; private box = h('div', { class: 'mg-box' });
  private chips: { el: HTMLElement; points: HTMLElement; note: HTMLElement; shown: string }[] = [];
  private totals: HTMLElement[] = []; private lastClock = '';
  private meta: GameMeta;
  readonly tools = h('div', { class: 'mg-tools' });

  constructor(private setup: MinigameSetup, private cast: Cast[], private portraits: Portraits) {
    this.meta = CATALOG[setup.game];
    const chip = (c: Cast) => {
      const points = h('b', {}, '0'), note = h('small', {}), el = h('div', { class: `mg-chip${c.human ? ' human' : ''}`, style: `--c:${c.color};--t:${c.teamColor}` }, h('img', { src: portraits[c.def.id], alt: '' }), h('div', {}, h('span', {}, c.def.name), note), points);
      this.chips[c.seat] = { el, points, note, shown: '' };
      return el;
    };
    const teams = TEAMS[setup.mode], groups = teams
      ? teams.map((t, i) => { const total = h('b', {}, '0'); this.totals.push(total); return h('div', { class: 'mg-team', style: `--t:${t.color}` }, h('header', {}, h('span', {}, t.name), total), ...cast.filter((c) => c.team === i).map(chip)); })
      : [h('div', { class: 'mg-team' }, ...cast.map(chip))];
    this.goalEl.append(this.goalText, h('div', { class: 'mg-bar' }, this.goalFill, this.goalMark)); this.goalEl.hidden = true;
    this.hud = h('div', { class: 'mg-hud' }, h('div', { class: 'mg-seats' }, ...groups), h('div', { class: 'mg-mid' }, this.clockEl, this.labelEl, this.goalEl), this.tools);
    this.iris = h('div', { class: 'mg-iris', 'aria-hidden': 'true' }, emblem(this.meta));
    const [deep, full, light] = this.meta.colors;
    this.root = h('section', { class: 'screen mini', 'data-game': setup.game, 'data-mode': setup.mode, 'aria-label': `Minigame ${this.meta.title}`, style: `--g0:${deep};--g1:${full};--g2:${light}` }, this.layer, this.hud, this.sayEl, this.countEl, this.box, this.iris);
  }

  /** Klapt een venster open en wacht op een knop. */
  private open(el: HTMLElement) { this.box.replaceChildren(el); el.querySelector<HTMLElement>('.btn.primary')?.focus({ preventScroll: true }); }
  closeBox() { this.box.replaceChildren(); }

  /** Loting op het bord: de emblemen draaien langs en stoppen op de game, daarna volgt de speelvorm. */
  async reveal(still: boolean) {
    const all = Object.values(CATALOG), at = all.indexOf(this.meta), loops = still ? 0 : 3, order = Array.from({ length: loops * all.length + 1 }, (_, i) => all[(at + i) % all.length]);
    const reel = h('div', { class: 'mg-reel', style: `--n:${order.length - 1}` }, ...order.map((m) => h('div', { class: 'mg-cell', style: `--g0:${m.colors[0]};--g1:${m.colors[1]};--g2:${m.colors[2]}` }, emblem(m), h('strong', {}, m.title))));
    const box = h('div', { class: 'mg-draw' }, h('p', {}, 'Minigame!'), h('div', { class: 'mg-window' }, reel), h('div', { class: 'mg-mode' }, MODE_NAME[this.setup.mode]));
    this.root.classList.add('drawing'); this.open(box);
    await pause(30); box.classList.add('spin');
    await pause(still ? 500 : 2100); box.classList.add('landed');
    await pause(still ? 900 : 1300);
  }

  /** Dekt het beeld af met een cirkel in de kleur van de game, of haalt die weer weg. */
  async cover(on: boolean) { this.iris.classList.toggle('on', on); await pause(on ? 620 : 40); }

  private versus() {
    const face = (c: Cast) => h('figure', { style: `--c:${c.color};--t:${c.teamColor}` }, h('img', { src: this.portraits[c.def.id], alt: '' }), h('figcaption', {}, c.def.name));
    const teams = TEAMS[this.setup.mode];
    if (teams) return h('div', { class: 'mg-versus' }, ...teams.flatMap((t, i) => [i ? h('em', {}, 'tegen') : null, h('div', { class: 'mg-side', style: `--t:${t.color}` }, h('strong', {}, t.name), h('div', {}, ...this.cast.filter((c) => c.team === i).map(face)))]).filter((e): e is HTMLElement => !!e));
    if (this.setup.mode === 'duel') return h('div', { class: 'mg-versus' }, h('div', { class: 'mg-side' }, face(this.cast[0])), h('em', {}, 'tegen'), h('div', { class: 'mg-side' }, face(this.cast[1])));
    return h('div', { class: 'mg-versus' }, h('div', { class: 'mg-side' }, h('div', {}, ...this.cast.map(face))));
  }

  /** Uitlegkaart. Klaar zodra iemand op Start drukt; `auto` start vanzelf als alleen bots spelen. */
  intro(controls: Controls, auto: boolean): Promise<void> {
    const { meta, setup } = this;
    this.root.classList.remove('drawing');
    return new Promise((done) => {
      const go = () => { clearTimeout(timer); this.closeBox(); done(); }, timer = auto ? window.setTimeout(go, 3600) : 0;
      const hints = controls.hints().map(({ cast, lines }) => h('div', { class: 'mg-keys', style: `--c:${cast.color}` }, controls.hints().length > 1 ? h('span', {}, cast.def.name) : null, ...lines.map((l) => h('p', {}, h('kbd', {}, l.key), l.does))));
      this.open(h('article', { class: 'mg-card' },
        h('div', { class: 'mg-title' }, emblem(meta), h('div', {}, h('h2', {}, meta.title), h('p', {}, meta.tagline))),
        h('div', { class: 'mg-modeline' }, h('strong', {}, MODE_NAME[setup.mode]), h('p', {}, meta.modes[setup.mode])),
        this.versus(),
        h('p', { class: 'mg-aim' }, meta.goal),
        h('ul', { class: 'mg-how' }, ...meta.how.map((t) => h('li', {}, t))),
        hints.length ? h('div', { class: 'mg-hints' }, ...hints) : null,
        h('div', { class: 'mg-row' }, button(auto ? 'Bots spelen' : 'Start', go, 'primary mg-start'))));
    });
  }

  count(text: string) { this.countEl.textContent = text; this.countEl.classList.remove('on'); void this.countEl.offsetWidth; this.countEl.classList.toggle('on', !!text); }
  say(text: string, color = '', ms = 1500) {
    this.sayEl.textContent = text; this.sayEl.style.setProperty('--c', color || 'var(--mg-a)');
    this.sayEl.classList.remove('on'); void this.sayEl.offsetWidth; this.sayEl.classList.add('on');
    clearTimeout(this.sayTimer); this.sayTimer = window.setTimeout(() => this.sayEl.classList.remove('on'), ms);
  }

  /** Werkt punten, klok en doel bij; raakt de pagina alleen aan als er iets verandert. */
  update(live: LiveSeat[], teams: number[], clock: number | null, label: string, goal: Goal | null) {
    live.forEach((s, i) => {
      const c = this.chips[i], key = `${Math.round(s.points)}|${s.out}|${s.note ?? ''}`;
      if (c.shown === key) return;
      c.shown = key; c.points.textContent = String(Math.round(s.points)); c.note.textContent = s.note ?? ''; c.el.classList.toggle('out', s.out);
    });
    this.totals.forEach((t, i) => { const v = String(Math.round(teams[i] ?? 0)); if (t.textContent !== v) t.textContent = v; });
    const shown = clock === null ? '' : String(Math.max(0, Math.ceil(clock)));
    if (shown !== this.lastClock) { this.lastClock = shown; this.clockEl.textContent = shown; this.clockEl.classList.toggle('low', clock !== null && clock <= 5); this.clockEl.hidden = clock === null; }
    if (this.labelEl.textContent !== label) this.labelEl.textContent = label;
    this.goalEl.hidden = !goal;
    if (goal) {
      const max = Math.max(goal.target * 1.15, goal.value, 1);
      this.goalFill.style.width = `${goal.value / max * 100}%`; this.goalMark.style.left = `${goal.target / max * 100}%`;
      const text = `${goal.label}: ${Math.round(goal.value)} van ${Math.round(goal.target)}`; if (this.goalText.textContent !== text) this.goalText.textContent = text;
      this.goalEl.classList.toggle('met', goal.value >= goal.target);
    }
  }

  playing(on: boolean) { this.root.classList.toggle('playing', on); }

  /** Kop boven de uitslag. */
  static headline(setup: MinigameSetup, o: Outcome, cast: Cast[]) {
    if (o.success !== null) return o.success ? 'Samen gelukt!' : 'Net niet gelukt';
    if (o.winner === null) return 'Gelijkspel!';
    const team = TEAMS[setup.mode]?.[o.winner];
    return `${team ? team.name : cast[o.placings[0].seat].def.name} wint!`;
  }

  /** Uitslag met plaatsen, punten en wat het op het bord oplevert. */
  results(o: Outcome, opt: { practice: boolean; auto: boolean }): Promise<'next' | 'again'> {
    const { setup, cast } = this;
    return new Promise((done) => {
      const end = (v: 'next' | 'again') => () => { clearTimeout(timer); done(v); }, timer = opt.auto ? window.setTimeout(end('next'), 5200) : 0;
      const coop = o.success !== null, host = cast.find((c) => c.player === setup.host);
      const rows = o.placings.map((p, i) => {
        const c = cast[p.seat];
        return h('li', { class: p.place === 1 && !coop ? 'first' : '', style: `--c:${c.color};--t:${c.teamColor};--i:${i};--w:${p.score / 1000}` },
          h('i', { class: 'mg-place' }, coop ? '' : `${p.place}e`), h('img', { src: this.portraits[c.def.id], alt: '' }),
          h('div', { class: 'mg-who' }, h('strong', {}, c.def.name), h('div', { class: 'mg-score' }, h('i', {}))), h('b', {}, String(p.score)),
          opt.practice ? null : h('span', { class: `mg-steps ${p.steps > 0 ? 'up' : p.steps < 0 ? 'down' : 'none'}` }, stepText(p.steps)));
      });
      this.root.classList.add('ended');
      this.open(h('article', { class: `mg-results${coop ? (o.success ? ' won' : ' lost') : ''}` }, h('h2', {}, MiniUi.headline(setup, o, cast)),
        setup.stake === 'host' && !opt.practice ? h('p', {}, `Alleen ${host?.def.name} kan hiermee stappen verdienen.`) : null,
        h('ol', {}, ...rows),
        h('div', { class: 'mg-row' }, ...(opt.practice ? [button('Nog een keer', end('again'), 'primary'), button('Andere game', end('next'), '', { 'data-back': true })] : [button('Terug naar het bord', end('next'), 'primary', { 'data-back': true })]))));
    });
  }

  /** Pauzevenster. */
  paused(resume: () => void, leave: () => void, practice: boolean) {
    this.open(h('article', { class: 'mg-results mg-pause' }, h('h2', {}, 'Pauze'), h('div', { class: 'mg-row' }, button('Doorspelen', () => { this.closeBox(); resume(); }, 'primary', { 'data-back': true }), button(practice ? 'Stoppen' : 'Race verlaten', leave))));
  }
}
