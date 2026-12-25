import { BufferGeometry, Color, DynamicDrawUsage, Group, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Object3D, Shape, ShapeGeometry, type Vector3 } from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { ease } from '../../core/tween';
import { marks, TINTS } from './palette';
import { HALF, SIZE, SOLID, TILE, tileX, tileY, type CrashState } from './sim';

const COUNT = SIZE * SIZE, THICK = 0.5, SIGNS = 4, PAPER = new Color('#fffaf1'), clamp = (v: number) => Math.min(1, Math.max(0, v));

/** Het plein: tegels met hun teken, een smalle rand, en aan elke kant een grote tegel die de geroepen kleur laat zien. */
export class Floor extends Group {
  private body: InstancedMesh; private marks: InstancedMesh[]; private slab: InstancedMesh; private face: InstancedMesh; private icons: InstancedMesh[];
  private tints = TINTS.map((t) => new Color(t.hex)); private tint = new Color(); private spot = new Object3D(); private none = new Matrix4().makeScale(0, 0, 0);
  /** Hoe ver een tegel omhoog komt, voor het slotbeeld. */
  readonly lift = Array<number>(COUNT).fill(0);

  constructor() {
    super();
    const inst = (g: BufferGeometry, m: MeshStandardMaterial | MeshBasicMaterial, n: number, shadow = true) => { const i = new InstancedMesh(g, m, n); i.instanceMatrix.setUsage(DynamicDrawUsage); i.frustumCulled = false; i.receiveShadow = shadow; this.add(i); return i; };
    const matte = () => new MeshStandardMaterial({ roughness: 0.85 });
    this.body = inst(new RoundedBoxGeometry(TILE - 0.1, THICK, TILE - 0.1, 3, 0.13), matte(), COUNT);
    // De grote tegels geven zelf licht: ze moeten van elke kant even goed te lezen zijn.
    const flat = () => new MeshBasicMaterial({ toneMapped: false, fog: false }), square = new Shape(), q = 2.3, r = 0.5;
    square.moveTo(-q + r, -q); square.lineTo(q - r, -q); square.quadraticCurveTo(q, -q, q, -q + r); square.lineTo(q, q - r); square.quadraticCurveTo(q, q, q - r, q); square.lineTo(-q + r, q); square.quadraticCurveTo(-q, q, -q, q - r); square.lineTo(-q, -q + r); square.quadraticCurveTo(-q, -q, -q + r, -q);
    this.slab = inst(new RoundedBoxGeometry(5.2, 5.2, 0.5, 3, 0.25), new MeshStandardMaterial({ color: '#fffaf1', emissive: '#fff3df', emissiveIntensity: 0.35, roughness: 0.9 }), SIGNS, false); this.face = inst(new ShapeGeometry(square, 8), flat(), SIGNS, false);
    for (let i = 0; i < COUNT; i++) this.body.setColorAt(i, PAPER); for (let i = 0; i < SIGNS; i++) this.face.setColorAt(i, PAPER);
    this.icons = marks().map((s, k) => { const m = flat(); m.color.set(TINTS[k].mark); return inst(new ShapeGeometry(s, 24), m, SIGNS, false); });
    this.marks = marks().map((s, k) => { const g = new ShapeGeometry(s, 20); g.rotateX(-Math.PI / 2); return inst(g, new MeshStandardMaterial({ color: TINTS[k].mark, roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), COUNT); });
    const rim = new MeshStandardMaterial({ color: '#fbf4e6', roughness: 0.9 }), side = new RoundedBoxGeometry(HALF * 2 + 0.9, 0.4, 0.36, 2, 0.12);
    for (let k = 0; k < 4; k++) { const m = new Mesh(side, rim), a = k * Math.PI / 2; m.position.set(Math.sin(a) * (HALF + 0.27), -0.12, Math.cos(a) * (HALF + 0.27)); m.rotation.y = a; m.receiveShadow = true; this.add(m); }
  }

  /** `calm` = het slotbeeld: alles ligt er weer. `from` = van buitenaf bekeken; dan staan de grote tegels aan die kant niet in de weg. */
  update(s: CrashState, time: number, calm: boolean, from: Vector3 | null) {
    const { spot, body, tint } = this;
    for (let i = 0; i < COUNT; i++) {
      const x = tileX(i), z = -tileY(i), out = Math.hypot(x, z) / HALF; let y = this.lift[i], turn = 0, size = 1, color = s.tiles[i], mark = 1;
      tint.copy(this.tints[color]);
      if (calm) { /* ligt stil */ } else if (s.phase === 'drop' && s.gone[i]) {
        // Eerst een tikje omhoog, dan klapt hij open om zijn eigen rand en zakt weg.
        const t = s.t - out * 0.05, k = clamp(t / 0.34); turn = ease.inOut(k) * 1.75; y -= 16 * Math.max(0, t - 0.12) ** 2; size = clamp(1.5 - t); if (t > 1.5) size = 0;
      } else if (s.phase === 'ready') {
        const t = clamp((s.t - out * 0.18) / 0.4), was = s.old[i];
        if (s.round > 0 && was !== s.was) { const u = ease.out(clamp(s.t / SOLID)); y -= (1 - u) * 5; size = 0.4 + 0.6 * u; mark = ease.out(t); }
        else if (was !== color) { if (t < 0.5) color = was; tint.lerpColors(this.tints[was], this.tints[s.tiles[i]], t); mark = Math.abs(1 - 2 * t); }
      }
      // Scharnier aan de rand die van het midden af ligt.
      const h = TILE / 2, dir = Math.abs(x) > Math.abs(z) ? Math.sign(x) : Math.sign(z), flat = Math.abs(x) > Math.abs(z);
      spot.rotation.set(0, 0, 0); spot.scale.setScalar(size); spot.position.set(x, y, z);
      if (turn) {
        const c = Math.cos(turn) * h, d = Math.sin(turn) * h;
        if (flat) { spot.rotation.z = dir * turn; spot.position.x = x + dir * (h - c); } else { spot.rotation.x = -dir * turn; spot.position.z = z + dir * (h - c); }
        spot.position.y -= d;
      }
      spot.translateY(-THICK / 2 * size); spot.updateMatrix(); body.setMatrixAt(i, spot.matrix); body.setColorAt(i, tint);
      spot.translateY((THICK / 2 + 0.006) * size); spot.scale.setScalar(size * mark * 0.62); spot.updateMatrix();
      this.marks.forEach((m, k) => m.setMatrixAt(i, k === color && size * mark > 0.02 ? spot.matrix : this.none));
    }
    this.signs(s, time, calm, from);
    for (const m of [body, this.slab, this.face, ...this.marks, ...this.icons]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
  }

  /** De grote tegels komen tevoorschijn zodra er geroepen wordt. */
  private signs(s: CrashState, time: number, calm: boolean, from: Vector3 | null) {
    const { spot } = this, open = calm ? 0 : s.phase === 'call' ? ease.back(clamp(s.t / 0.35)) : s.phase === 'drop' ? 1 - ease.inOut(clamp((s.t - 1.4) / 0.3)) : 0;
    for (let k = 0; k < SIGNS; k++) {
      const a = k * Math.PI / 2, far = HALF + 5.5, y = 5.5 + Math.sin(time * 0.7 + k * 1.6) * 0.1, show = open > 0.02 && !(from && Math.sin(a) * from.x + Math.cos(a) * from.z > 0);
      const place = (m: InstancedMesh, z: number, size: number) => { spot.position.set(Math.sin(a) * far, y, Math.cos(a) * far); spot.rotation.set(0, a + Math.PI, 0); spot.scale.set(size, size, open); spot.translateZ(z); spot.updateMatrix(); m.setMatrixAt(k, show && size > 0.01 ? spot.matrix : this.none); };
      place(this.slab, 0, open); place(this.face, 0.27, open); this.face.setColorAt(k, this.tints[s.color]);
      this.icons.forEach((m, c) => place(m, 0.29, c === s.color ? open * 1.5 : 0));
    }
  }
}
