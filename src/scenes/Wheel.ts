import { CircleGeometry, Group, Mesh, MeshBasicMaterial, type PerspectiveCamera } from 'three';
import { WHEEL } from '../game/wheel';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';

const TAU = Math.PI * 2, SLOT = TAU / WHEEL.length;

/** Het rad. Hangt voor de camera, zodat het nergens achter een palm of rots verdwijnt. */
export class Wheel extends Group {
  /** Een pin tikt langs de wijzer; `force` is 0-1. */
  onTick: (force: number) => void = () => {};
  private disc = new Group(); private angle = 0; private idle = true; private pins = 0;

  constructor() {
    super();
    WHEEL.forEach((_, i) => {
      const m = new Mesh(new CircleGeometry(1, 12, Math.PI / 2 - (i + 0.5) * SLOT, SLOT), new MeshBasicMaterial({ color: `hsl(${i * 40} 70% 60%)`, depthTest: false }));
      this.disc.add(m);
    });
    this.add(this.disc); this.visible = false;
  }

  /** Aanroepen bij elke schermmaat. */
  layout(camera: PerspectiveCamera) {
    const d = 8, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), tall = camera.aspect < 1.15;
    this.position.set(tall ? 0 : h * camera.aspect * 0.24, h * (tall ? 0.12 : 0.05), -d); this.scale.setScalar(h * (tall ? 0.2 : 0.33));
  }

  async appear(tl: Timeline) { this.visible = true; this.idle = true; const s = this.scale.x; await tl.tween(0.45, (t) => this.scale.setScalar(Math.max(0.01, s * t)), ease.back); }

  /** Draait en komt tot stilstand op vak `slot` (index in WHEEL). Klaar als het rad stilstaat en het vak is uitgelicht. */
  async spin(tl: Timeline, slot: number) {
    this.idle = false;
    const from = this.angle, turns = reducedMotion() ? 1 : 5, to = Math.ceil(from / TAU + turns) * TAU + slot * SLOT + (Math.random() - 0.5) * SLOT * 0.6;
    await tl.tween(3.4, (t) => { this.angle = from + (to - from) * t; }, (t) => 1 - (1 - t) ** 3.2);
    await tl.wait(0.7);
  }

  async hide(tl: Timeline) { const s = this.scale.x; await tl.tween(0.25, (t) => this.scale.setScalar(Math.max(0.01, s * (1 - t)))); this.visible = false; this.scale.setScalar(s); }

  update(dt: number, _time: number) {
    if (!this.visible) return;
    if (this.idle) this.angle += dt * 0.25;
    this.disc.rotation.z = this.angle;
    const pin = Math.floor(this.angle / SLOT + 0.5);
    if (pin !== this.pins) { this.pins = pin; if (!this.idle) this.onTick(1); }
  }
  dispose() {}
}
