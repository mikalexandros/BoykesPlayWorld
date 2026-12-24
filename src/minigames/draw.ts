import type { Portraits } from '../ui/screens';
import { h, svg } from '../ui/dom';
import { CATALOG, MODE_NAME, type Meta } from './catalog';
import { confetti, paint, pause, poster, star } from './parts';
import type { Synth } from './synth';
import type { Cast } from './types';
import type { Mode } from '../game/minigame-rules';
import './draw.css';
import './posters.css';

/** Vakken op het letterbord, en de letters waar het langs ratelt voordat het stilstaat. */
const FLAPS = 13, RATTLE = 'KOSBARMELPUNT';
const WHITE = 'fill="#fff" stroke="#fff" stroke-linejoin="round"', leaf = (turn: number, flip: 1 | -1, tone: string) => `<path transform="translate(105 5) scale(${flip * 1.15} 1.15) rotate(${turn})" d="M0 0C10-12 26-14 40-6c-5 1-7 3-8 6-4-2-7-1-9 2-4-2-8-1-10 2C8 5 4 4 0 0Z" fill="${tone}"/>`;
const NUT = '<circle cx="105" cy="19" r="17.5" fill="#8a4a22"/>', studs = [[28.5, 74], [181.5, 74], [28.5, 224], [181.5, 224]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" fill="var(--rood-d)"/><circle cx="${x}" cy="${y - 1}" r="2.6" fill="#fff"/>`).join('');
/**
 * De automaat in tienden van een em: emaille kast op pootjes, een geel raam met lampjes, het letterbord en een kokosnoot die eroverheen gluurt.
 * Elk deel ligt eerst wit en dik op tafel (de rand), dan als donkere zijkant en dan pas in kleur.
 */
const CASE = `<g ${WHITE} stroke-width="10"><rect x="20" y="52" width="170" height="194" rx="22"/><path d="M36 240h30v16H36zM144 240h30v16h-30zM188 126h24v36h-24z"/></g>
  <path d="M38 236h26v18H38zM146 236h26v18h-26z" fill="var(--inkt)"/><rect x="180" y="130" width="34" height="30" rx="7" fill="var(--geel-d)"/><rect x="180" y="125" width="34" height="28" rx="7" fill="var(--geel)"/>
  <rect x="20" y="52" width="170" height="194" rx="22" fill="var(--rood-d)"/><rect x="20" y="48" width="170" height="189" rx="22" fill="var(--rood)"/>${studs}
  <rect x="37" y="72" width="136" height="158" rx="15" fill="var(--rood-d)"/><rect x="37" y="68" width="136" height="156" rx="15" fill="var(--geel)"/>
  <g class="mg-bulbs" fill="none" stroke-linecap="round" stroke-width="5.4"><rect x="41" y="72" width="128" height="148" rx="11.5" stroke="var(--geel-d)" pathLength="720" stroke-dasharray="0 20"/><rect x="41" y="72" width="128" height="148" rx="11.5" stroke="#fffbe6" pathLength="720" stroke-dasharray="0 40"/></g>
  <g class="mg-nut"><g stroke="#fff" stroke-width="8" stroke-linejoin="round" paint-order="stroke">${[-38, -8].flatMap((turn) => [leaf(turn, -1, '#fff'), leaf(turn, 1, '#fff')]).join('')}${NUT}</g>${leaf(-8, -1, 'var(--groen-d)')}${leaf(-8, 1, 'var(--groen-d)')}${leaf(-38, -1, 'var(--groen)')}${leaf(-38, 1, 'var(--groen)')}
    ${NUT}<path d="M89.5 11a17.5 17.5 0 0 1 31 0A20 20 0 0 0 89.5 11Z" fill="#b06a35"/><g fill="#fff"><circle cx="98.5" cy="15" r="4"/><circle cx="111.5" cy="15" r="4"/></g><g fill="#2a1206"><circle cx="99" cy="15.8" r="2.3"/><circle cx="111" cy="15.8" r="2.3"/><ellipse cx="105" cy="26" rx="3" ry="4"/></g></g>
  <g ${WHITE} stroke-width="8"><rect x="9" y="27" width="192" height="38" rx="9"/></g><rect x="9" y="30" width="192" height="36" rx="9" fill="#0d1530"/><rect x="9" y="26" width="192" height="36" rx="9" fill="var(--inkt)"/>`;

/**
 * Loting van een minigame. Een kermisautomaat valt op het bord en blijft staan, wie op het vakje kwam trekt aan de hendel, en de rol met affiches
 * lijkt bij de buurman te stoppen voordat hij doorvalt naar de game. Daarna knalt de strook met wie tegen wie erin. Samen zo'n drieënhalve seconde.
 */
export class Draw {
  readonly el: HTMLElement;
  private readonly all = Object.values(CATALOG); private readonly at: number;
  private reel: HTMLElement; private flaps: HTMLElement[]; private arrows: HTMLElement[];

  constructor(private meta: Meta, mode: Mode, host: Cast | undefined, portraits: Portraits, versus: HTMLElement, sides: string) {
    const { all } = this; this.at = all.indexOf(meta);
    // Het eerste affiche hangt er onderaan nog een keer, zodat de rol rond kan lopen.
    this.reel = h('div', { class: 'mg-reel' }, ...all.map(poster), poster(all[0])); this.reel.children[this.at].classList.add('chosen');
    this.flaps = Array.from({ length: FLAPS }, () => h('i', {})); this.arrows = [h('i', { class: 'mg-arrow' }), h('i', { class: 'mg-arrow' })];
    this.spell('Minigame!').forEach((c, i) => { this.flaps[i].textContent = c; });
    this.el = h('div', { class: 'mg-draw', style: paint(meta) },
      h('p', { class: 'sr', role: 'status' }, `Minigame: ${meta.title}, ${MODE_NAME[mode]}`),
      h('div', { class: 'mg-machine', 'aria-hidden': 'true' },
        svg('-100 -100 200 200', 'mg-burst', `<g stroke-linejoin="round" stroke-width="5"><path d="${star(20, 94, 76)}" stroke="#fff" fill="#fff" stroke-width="10"/><path d="${star(20, 92, 74)}" stroke="var(--g1)" fill="var(--g1)"/><path d="${star(20, 71, 56)}" stroke="var(--g2)" fill="var(--g2)"/></g>`),
        h('span', { class: 'mg-dust' }, ...Array.from({ length: 8 }, () => h('i', {}))),
        h('div', { class: 'mg-case' },
          h('span', { class: 'mg-lever' }, h('i', {}), host ? h('img', { src: portraits[host.def.id], alt: '', style: `--c:${host.color}` }) : null),
          svg('0 0 210 256', 'mg-kast', CASE), h('div', { class: 'mg-sign' }, ...this.flaps), h('div', { class: 'mg-window' }, this.reel), ...this.arrows)),
      h('div', { class: 'mg-mode', style: sides }, h('strong', {}, MODE_NAME[mode]), versus));
  }

  /** Verdeelt een tekst over de vakken, netjes in het midden. */
  private spell(text: string) { const start = Math.floor((FLAPS - text.length) / 2); return this.flaps.map((_, i) => text[i - start]?.toUpperCase() ?? ''); }
  /** De rol `left` affiches vóór het eind. De affiches zakken, dus hij telt terug. */
  private roll(left: number) { const n = this.all.length; this.reel.style.transform = `translateY(${-(((this.at + left) % n + n) % n) / (n + 1) * 100}%)`; }

  /** Elk vakje klapt langs een paar letters en blijft op de goede staan. */
  private flip(text: string) {
    this.spell(text).forEach((to, i) => {
      const flap = this.flaps[i], turns = to || flap.textContent ? 3 : 0;
      for (let k = 0; k < turns; k++) {
        const last = k === turns - 1;
        flap.animate([{ transform: 'perspective(5em) rotateX(88deg)' }, ...(last ? [{ transform: 'perspective(5em) rotateX(-22deg)', offset: 0.6 }] : []), { transform: 'none' }], { duration: last ? 170 : 62, delay: 26 * i + 62 * k });
        setTimeout(() => { flap.textContent = last ? to : RATTLE[(i * 5 + k * 3) % RATTLE.length]; }, 26 * i + 62 * k);
      }
    });
  }

  /** Draait de rol. De tijd komt van de klok en niet van het aantal beelden, dus hij is ook op een traag of verborgen scherm op tijd klaar. */
  private async spin(ms: number, laps: number, fx: Synth) {
    const total = laps * this.all.length + 4, t0 = performance.now(); let seen = total;
    const left = (k: number) => {
      // Eerst een tikje terug, dan los; op het eind hangt hij half om de buurman heen en valt dan door.
      if (k < 0.1) return total + 0.2 * Math.sin(k / 0.1 * Math.PI / 2);
      if (k < 0.86) { const u = (k - 0.1) / 0.76; return 0.54 + (total + 0.2 - 0.54) * (1 - u) ** 2.5; }
      return 0.54 * (1 - ((k - 0.86) / 0.14) ** 2.6);
    };
    const step = () => {
      const k = (performance.now() - t0) / ms; if (k >= 1 || !this.el.isConnected) return;
      const now = left(k), cell = Math.round(now);
      if (cell !== seen) { seen = cell; fx.fx('tick', 7 - cell / 2); this.arrows.forEach((a) => a.animate([{ scale: '.72 1.1' }, { scale: '1' }], 110)); }
      this.roll(now); requestAnimationFrame(step);
    };
    step(); await pause(ms);
    this.roll(0);
  }

  /** `still` = geen vallende kast en geen draaiende rol, voor wie rustige beelden wil. */
  async run(still: boolean, fx: Synth, quake: (strength: number) => void) {
    const { el, meta } = this;
    if (still) { this.roll(0); this.spell(meta.title).forEach((c, i) => { this.flaps[i].textContent = c; }); el.classList.add('still', 'landed'); fx.fx('coin'); await pause(350); el.classList.add('paired'); await pause(1500); return; }
    this.roll(4);
    await pause(400); el.classList.add('down'); quake(0.22); fx.fx('thud', -5);
    await pause(230); el.classList.add('pull');
    await pause(190); fx.fx('thud', 4); el.classList.add('spin');
    await this.spin(1480, 2, fx); if (!el.isConnected) return;
    el.classList.remove('spin'); el.classList.add('landed'); quake(0.3); fx.fx('thud'); fx.fx('coin'); this.flip(meta.title);
    el.append(confetti(40, ['#ffc61a', '#ef3e36', '#1789e6', '#2fb457', '#fff', ...meta.colors]));
    await pause(330); el.classList.add('paired'); quake(0.16); fx.fx('whoosh'); fx.fx('thud', 3);
    await pause(1000);
  }
}
