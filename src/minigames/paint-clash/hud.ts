import { h, svg } from '../../ui/dom';
import type { Eye } from '../fp/eyes';
import './style.css';

const BLOT = 'M50 4c10 0 9 11 18 14s17-6 23 2-5 14-4 23 11 10 8 19-14 4-19 11 1 17-8 20-10-9-20-9-14 11-23 7-1-15-7-22S4 68 3 58s12-8 14-17-9-15-2-23 14 2 21-3S40 4 50 4Z';
const DROP = 'M10 1C13 7 18 11 18 17a8 8 0 0 1-16 0C2 11 7 7 10 1Z';

/** Wat er in het vak van één speler staat: richtkruis, treffers, meldingen en de verf op zijn bril. */
export class PaneHud {
  private cross = h('div', { class: 'fp-cross pc-cross' }, h('i', {}), h('i', {}), h('i', {}), h('i', {}), h('b', {}));
  private mark = h('div', { class: 'pc-mark' }, h('i', {}), h('i', {}), h('i', {}), h('i', {}));
  private note = h('p', { class: 'pc-note' }); private edge = h('div', { class: 'pc-edge' });
  private drops = [0, 1, 2].map(() => svg('0 0 20 26', 'pc-drop', `<path d="${DROP}"/>`)); private bomb = h('span', { class: 'pc-bomb' }, h('i', {}));
  private tray = h('div', { class: 'pc-tray' }, h('span', { class: 'pc-lives' }, ...this.drops), this.bomb);
  private over = h('div', { class: 'pc-out' }, h('strong', {}), h('span', {}, 'Zo weer terug')); private timer = 0; private before = ''; private load = -1; private aimed = false; private down = false;
  constructor(eye: Eye) { eye.pane.append(this.edge, this.cross, this.mark, this.tray, this.over, this.note); }

  /** `hits` = kleuren van de verf op jou, `load` = hoe vol de bom is (0..1), `aimed` = er staat iemand op de korrel. */
  update(hits: string[], load: number, aimed: boolean, out: boolean) {
    const key = hits.join(); if (key !== this.before) { this.before = key; this.drops.forEach((d, i) => { d.classList.toggle('on', i < hits.length); d.style.color = hits[i] ?? ''; }); }
    const l = Math.round(load * 60) / 60; if (l !== this.load) { this.load = l; this.bomb.style.setProperty('--k', String(l)); this.bomb.classList.toggle('full', l === 1); }
    if (aimed !== this.aimed) { this.aimed = aimed; this.cross.classList.toggle('on', aimed); }
    if (out !== this.down) { this.down = out; for (const e of [this.over, this.cross, this.tray]) e.classList.toggle('out', out); if (!out) this.edge.replaceChildren(); }
  }
  /** Jij raakte iemand. */
  hit(text: string, color: string, big: boolean) { this.flash(this.mark, 'on'); this.mark.classList.toggle('big', big); this.say(text, color, big); }
  say(text: string, color: string, big = false) {
    this.note.textContent = text; this.note.style.setProperty('--c', color); this.note.classList.toggle('big', big); this.flash(this.note, 'on');
    clearTimeout(this.timer); this.timer = window.setTimeout(() => this.note.classList.remove('on'), big ? 1500 : 900);
  }
  /** Verf op je bril, aan de kant waar het vandaan kwam. `angle` 0 = van voren, rechtsom positief. */
  smear(color: string, angle: number, much: number) {
    for (let k = 0; k < much; k++) {
      const a = angle + (Math.random() - 0.5) * 0.9 * (k + 0.4), s = svg('0 0 100 100', 'pc-blot', `<path d="${BLOT}"/>`);
      s.style.cssText = `color:${color};left:${50 + Math.sin(a) * 54}%;top:${50 - Math.cos(a) * 54}%;rotate:${Math.random() * 360}deg;--s:${0.75 + Math.random() * 0.4}`; this.edge.append(s);
    }
  }
  out(by: string, color: string) { this.over.style.setProperty('--c', color); this.over.firstElementChild!.textContent = `${by} schakelde je uit`; this.note.classList.remove('on'); }
  private flash(el: HTMLElement, cls: string) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
  dispose() { clearTimeout(this.timer); }
}
