import { PerspectiveCamera, type Object3D, type Scene } from 'three';
import type { Pane } from '../../core/Engine';
import { h } from '../../ui/dom';
import { Shake } from '../kit';
import type { StagePhase, ViewContext } from '../types';
import './fp.css';

/** Lagen: 0 ziet iedereen, `BODY + seat` is het eigen lijf (dat zie je zelf niet), `HANDS + seat` is wat je zelf in je handen hebt (dat ziet de rest niet). */
const BODY = 1, HANDS = 8;
const onLayer = (o: Object3D, layer: number) => o.traverse((c) => c.layers.set(layer));

/** Wat één speler op dit apparaat ziet. */
export interface Eye {
  readonly seat: number;
  /** Hang hier de handen aan met `hold`. */
  readonly camera: PerspectiveCamera;
  /** Eigen stukje scherm voor richtkruis, meldingen en randen. Zit precies op het vak van deze speler. */
  readonly pane: HTMLElement;
  readonly shake: Shake;
}

/** Waar de ogen zijn, in simulatiecoördinaten: `x` opzij, `y` van de camera af, `h` hoogte. */
export interface Stand {
  x: number; y: number; h: number;
  /** Kijkrichting als de speler zelf niet kijkt, bijvoorbeeld als hij uit is. Anders telt de invoer. */
  yaw?: number; pitch?: number;
  /** Scheef hangen in radialen, bij klappen of opzij stappen. */
  roll?: number;
}

/**
 * Kijken door de ogen van de spelers op dit apparaat: één mens vult het scherm, met meer mensen is het scherm verdeeld.
 * De view roept elk beeld per mens `place` aan. Tijdens de uitleg en de uitslag, en als er alleen bots spelen, geldt de gewone camera uit de context.
 */
export class Eyes {
  readonly list: Eye[]; private areas: Pane[] = []; private split = false;

  /** `scene` krijgt de camera's erbij, zodat wat je vasthoudt ook getekend wordt. */
  constructor(private ctx: ViewContext, scene: Scene, private o: { /** Blikveld van boven naar onder, in graden. */ fov?: number; near?: number } = {}) {
    this.list = ctx.cast.filter((c) => c.human).map(({ seat, color }) => {
      const camera = new PerspectiveCamera(o.fov ?? 74, 1, o.near ?? 0.05, 400); camera.rotation.order = 'YXZ';
      for (let i = 0; i < 4; i++) if (i !== seat) camera.layers.enable(BODY + i);
      camera.layers.enable(HANDS + seat); scene.add(camera);
      const pane = h('div', { class: 'fp-pane', style: `--c:${color}` }); ctx.layer.append(pane);
      return { seat, camera, pane, shake: new Shake(ctx.still) };
    });
    for (let i = 0; i < 4; i++) ctx.camera.layers.enable(BODY + i);
    ctx.layer.classList.add('fp'); ctx.layer.dataset.eyes = String(this.list.length);
  }

  of(seat: number) { return this.list.find((e) => e.seat === seat) ?? null; }
  /** Zet het lijf van een speler op zijn eigen laag, zodat hij niet tegen de binnenkant van zijn hoofd aankijkt. Doe dit na het opbouwen, en opnieuw als er iets bijkomt. */
  body(seat: number, o: Object3D) { onLayer(o, BODY + seat); }
  /** Hangt handschoenen, een geweer enzovoort voor de camera van deze speler. De camera kijkt langs -z. */
  hold(seat: number, o: Object3D) { const eye = this.of(seat); if (!eye) return; onLayer(o, HANDS + seat); eye.camera.add(o); }

  /** Zet de ogen van een speler neer. Kijkt hij zelf, dan volgt het beeld zijn muis zonder vertraging. */
  place(seat: number, { x, y, h: up, yaw, pitch, roll = 0 }: Stand, dt: number) {
    const eye = this.of(seat); if (!eye) return;
    const own = this.ctx.look(seat); eye.shake.update(dt);
    eye.camera.position.set(x, up, -y).add(eye.shake.offset);
    eye.camera.rotation.set(pitch ?? own?.pitch ?? 0, -(yaw ?? own?.yaw ?? 0), roll);
  }

  /** Roep dit elk beeld aan, na `place`. `on` = nu door de ogen kijken. */
  update(phase: StagePhase, on = phase === 'countdown' || phase === 'play') {
    this.split = on && this.list.length > 0; this.ctx.layer.classList.toggle('fp-on', this.split);
    if (!this.split) { this.areas = []; return; }
    const W = innerWidth, H = innerHeight, n = this.list.length, wide = W >= H, gap = n > 1 ? 4 : 0, cols = n === 1 ? 1 : n === 2 ? (wide ? 2 : 1) : 2, rows = Math.ceil(n / cols);
    this.areas = this.list.map(({ camera, pane }, i) => {
      // Met drie spelers krijgt de derde de hele onderste rij.
      const last = n === 3 && i === 2, w = last ? W : (W - gap * (cols - 1)) / cols, hh = (H - gap * (rows - 1)) / rows, x = last ? 0 : (i % cols) * (w + gap), y = Math.floor(i / cols) * (hh + gap);
      const aspect = w / hh, fov = this.o.fov ?? 74;
      // Op een smal vak telt de breedte: anders kijk je door een brievenbus. Op een heel breed vak juist niet te wijd.
      const tall = aspect < 1.2 ? Math.min(98, 2 * Math.atan(Math.tan(fov * Math.PI / 360) * 1.2 / aspect) * 180 / Math.PI) : aspect > 2.2 ? fov * 0.8 : fov;
      if (camera.aspect !== aspect || camera.fov !== tall) { camera.aspect = aspect; camera.fov = tall; camera.updateProjectionMatrix(); }
      pane.style.cssText = `--c:${this.ctx.cast[this.list[i].seat].color};left:${x}px;top:${y}px;width:${w}px;height:${hh}px`;
      return { camera, x, y, w, h: hh };
    });
  }

  panes(): readonly Pane[] | null { return this.split ? this.areas : null; }
  dispose() { this.list.forEach((e) => { e.camera.removeFromParent(); e.pane.remove(); }); }
}
