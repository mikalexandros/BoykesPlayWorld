import { Group, Mesh, Quaternion, SphereGeometry, Vector3, type Camera } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { ease, type Timeline } from '../core/tween';
import { merge, part } from '../world/geo';
import { MAT } from '../world/materials';

const NORMAL: Record<number, Vector3> = { 1: new Vector3(0, 0, 1), 6: new Vector3(0, 0, -1), 2: new Vector3(0, 1, 0), 5: new Vector3(0, -1, 0), 3: new Vector3(1, 0, 0), 4: new Vector3(-1, 0, 0) };
const PIPS: Record<number, [number, number][]> = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, 1], [-1, 1], [1, -1]], 5: [[-1, -1], [1, 1], [-1, 1], [1, -1], [0, 0]], 6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]] };

function build() {
  const g = [part(new RoundedBoxGeometry(1.3, 1.3, 1.3, 5, 0.24), 0xffe3b0, 0xfffaf0, { sharp: true })];
  for (let v = 1; v <= 6; v++) {
    const n = NORMAL[v], q = new Quaternion().setFromUnitVectors(new Vector3(0, 0, 1), n), c = v === 1 ? 0xf0437e : 0x2b1b4d, s = v === 1 ? 0.21 : 0.125;
    for (const [x, y] of PIPS[v]) g.push(part(new SphereGeometry(1, 14, 10), c, c, { s: [s, s, 0.05] }).translate(x * 0.32, y * 0.32, 0.645).applyQuaternion(q));
  }
  return merge(g);
}

let geometry: ReturnType<typeof build> | undefined;

/** Dobbelsteen die boven de speler zweeft. `reveal` laat hem landen op de worp die de spelregels bepaalden. */
export class Dice extends Group {
  private cube = new Mesh((geometry ??= build()), MAT.character);
  private spin = 0; private target: Quaternion | null = null;
  constructor() { super(); this.add(this.cube); this.visible = false; }

  async appear(tl: Timeline, at: Vector3) {
    this.position.copy(at); this.visible = true; this.target = null; this.spin = 7;
    await tl.tween(0.35, (t) => this.scale.setScalar(Math.max(0.01, t)), ease.back);
  }
  async reveal(tl: Timeline, value: number) {
    this.target = new Quaternion().setFromUnitVectors(NORMAL[value], new Vector3(0, 0, 1));
    const y = this.position.y;
    await tl.tween(0.5, (t) => { this.position.y = y + Math.sin(t * Math.PI) * 0.9; this.scale.setScalar(1 + Math.sin(t * Math.PI) * 0.35); }, ease.out);
    await tl.wait(0.55);
    await tl.tween(0.2, (t) => this.scale.setScalar(Math.max(0.01, 1 - t)));
    this.visible = false;
  }
  update(dt: number, camera: Camera) {
    if (!this.visible) return;
    this.lookAt(camera.position);
    if (this.target) this.cube.quaternion.slerp(this.target, 1 - Math.exp(-dt * 16));
    else { this.cube.rotation.x += dt * this.spin; this.cube.rotation.y += dt * this.spin * 0.83; this.cube.rotation.z += dt * 1.3; }
  }
}
