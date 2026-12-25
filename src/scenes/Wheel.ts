import { CanvasTexture, CircleGeometry, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry, SRGBColorSpace, Vector3, type PerspectiveCamera } from 'three';
import { clamp } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';

const TAU = Math.PI * 2, ORDER = 50, SPIN = 3;
const INK = '#22304a', PAPER = '#fffaf1', TEAL = '#2e9ca6', SOFT = '#d9eeec', CORAL = '#f26b4e';

/** De schijf: vakken om en om licht en wit, met alleen het getal erin. `won` licht op. */
function face(numbers: readonly number[], won: number) {
  const S = 1024, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!, n = numbers.length, slot = TAU / n, R = S / 2;
  g.translate(R, R);
  g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill();
  numbers.forEach((v, i) => {
    g.save(); g.rotate(i * slot);
    g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, R * 0.92, -Math.PI / 2 - slot / 2, -Math.PI / 2 + slot / 2); g.closePath();
    // Bij een oneven aantal vakken zouden er twee gelijke naast elkaar liggen: die krijgt een tussentint.
    g.fillStyle = i === won ? CORAL : n % 2 && i === n - 1 ? '#ecf3ea' : i % 2 ? SOFT : TEAL; g.fill();
    g.fillStyle = i === won || (!(i % 2) && !(n % 2 && i === n - 1)) ? '#fff' : INK; g.font = '400 170px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(v), 0, -R * 0.66);
    // Een streepje eronder, want een 6 op zijn kop is een 9.
    if ((v === 6 || v === 9) && n >= 6) g.fillRect(-R * 0.075, -R * 0.515, R * 0.15, R * 0.022);
    g.restore();
  });
  g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, R * 0.2, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, R * 0.07, 0, TAU); g.fill();
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return map;
}

/** Het gedraaide getal, dat groot midden op het rad landt. */
function plate(n: number) {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S;
  const g = c.getContext('2d')!; g.translate(S / 2, S / 2);
  g.fillStyle = PAPER; g.beginPath(); g.arc(0, 0, S / 2, 0, TAU); g.fill(); g.fillStyle = CORAL; g.beginPath(); g.arc(0, 0, S * 0.455, 0, TAU); g.fill();
  g.fillStyle = '#fff'; g.font = '400 300px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(n), 0, 14);
  const map = new CanvasTexture(c); map.colorSpace = SRGBColorSpace; map.anisotropy = 8; return map;
}

/** Het rad met getallen. Hangt voor de camera, zodat er nooit iets uit de wereld voor staat. */
export class Wheel extends Group {
  /** Er schuift een vak onder de wijzer door; `force` is 0-1. */
  onTick: (force: number) => void = () => {};
  private body = new Group(); private disc: Mesh<CircleGeometry, MeshBasicMaterial>; private pointer: Mesh; private prize: Mesh<CircleGeometry, MeshBasicMaterial>;
  private plain: CanvasTexture; private marked: CanvasTexture | null = null;
  private gate = 0; private flick = 0; private size = 1; private pop = 0; private landed = 0;

  constructor(private numbers: readonly number[]) {
    super();
    const flat = (color: string, opacity = 1) => new MeshBasicMaterial({ color, transparent: true, opacity, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    this.plain = face(numbers, -1);
    this.disc = new Mesh(new CircleGeometry(1, 72), new MeshBasicMaterial({ map: this.plain, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }));
    const shade = new Mesh(new CircleGeometry(1.03, 72), flat(INK, 0.22)); shade.position.set(0.03, -0.06, 0);
    const tip = new Shape(); tip.moveTo(-0.13, 0.12); tip.lineTo(0.13, 0.12); tip.lineTo(0, -0.17); tip.closePath();
    this.pointer = new Mesh(new ShapeGeometry(tip), flat(CORAL)); this.pointer.position.y = 1.02;
    this.prize = new Mesh(new CircleGeometry(0.56, 64), new MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false })); this.prize.visible = false;
    [shade, this.disc, this.pointer, this.prize].forEach((m, i) => { m.renderOrder = ORDER + i; m.frustumCulled = false; });
    this.body.add(shade, this.disc, this.pointer, this.prize); this.add(this.body); this.visible = false;
  }

  /** Aanroepen bij elke schermmaat. */
  layout(camera: PerspectiveCamera) {
    const d = 8, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), a = camera.aspect, tall = a < 1.15, s = tall ? Math.min(0.4 * a, 0.2) : Math.min(0.28, 0.17 * a);
    this.position.set((tall ? 0 : Math.min(0.55, a / 2 - s - 0.06)) * h, 0, -d); this.scale.setScalar(s * h);
  }
  /** Verborgen zolang de kaart open is; het draaien loopt gewoon door. */
  cover(on: boolean) { this.body.visible = !on; }

  private mark(slot: number) {
    this.marked?.dispose(); this.marked = slot < 0 ? null : face(this.numbers, slot); this.disc.material.map = this.marked ?? this.plain;
    this.prize.material.map?.dispose(); this.prize.material.map = slot < 0 ? null : plate(this.numbers[slot]); this.prize.material.needsUpdate = true; this.prize.visible = slot >= 0; this.landed = 0;
  }

  async appear(tl: Timeline) {
    if (this.visible) return;
    this.mark(-1); this.visible = true;
    await tl.tween(reducedMotion() ? 0.15 : 0.32, (t) => { this.size = Math.max(0.001, t); }, reducedMotion() ? ease.out : ease.back);
  }
  /** De toverslinger klikt op de naaf. */
  async crank(tl: Timeline) { this.pop = 1; this.onTick(1); await tl.wait(0.2); }
  /** Plek op de naaf waar de slinger naartoe vliegt. */
  hub(out: Vector3) { return this.localToWorld(out.set(0, 0, 0.2)); }

  /** Draait en komt tot stilstand op vak `slot`. */
  async spin(tl: Timeline, slot: number) {
    const n = this.numbers.length, step = TAU / n, from = this.disc.rotation.z, calm = reducedMotion(), turns = calm ? 1 : 4;
    // Vak `slot` staat boven als de schijf `slot` vakken is teruggedraaid. Hij stopt nooit precies in het midden.
    let to = slot * step + (Math.random() - 0.5) * step * 0.5; while (to > from - turns * TAU) to -= TAU;
    await tl.tween(calm ? 1 : SPIN, (t) => { this.disc.rotation.z = from + (to - from) * (1 - (1 - t) ** 3.2); }, ease.linear);
    this.mark(slot); this.pop = 1;
  }
  async hide(tl: Timeline) { if (!this.visible) return; await tl.tween(0.2, (t) => { this.size = Math.max(0.001, 1 - t); }); this.visible = false; }

  update(dt: number, _time: number) {
    if (!this.visible || dt <= 0) return;
    const gate = Math.floor(this.disc.rotation.z / (TAU / this.numbers.length) + 0.5);
    if (gate !== this.gate) { const force = clamp(Math.abs(gate - this.gate) / dt / 40, 0.2, 1); this.gate = gate; this.flick = 0.35; this.onTick(force); }
    this.flick *= Math.exp(-dt * 14); this.pop *= Math.exp(-dt * 7);
    this.landed = Math.min(1, this.landed + dt / (reducedMotion() ? 0.01 : 0.28)); this.prize.scale.setScalar(Math.max(0.001, ease.back(this.landed)));
    this.pointer.rotation.z = this.flick; this.body.scale.setScalar(this.size * (1 + this.pop * 0.06));
  }
  dispose() { this.body.children.forEach((c) => { const m = c as Mesh; m.geometry.dispose(); (m.material as MeshBasicMaterial).dispose(); }); this.plain.dispose(); this.marked?.dispose(); this.prize.material.map?.dispose(); }
}
