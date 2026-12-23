import { AdditiveBlending, type BufferAttribute, Color, CylinderGeometry, DynamicDrawUsage, Euler, Group, IcosahedronGeometry, InstancedMesh, Matrix4, MeshBasicMaterial, MeshStandardMaterial, Object3D, PlaneGeometry, Quaternion, Vector3 } from 'three';
import { drawn, softDot } from '../kit';
import type { SeatState } from './sim';
import { AXLE, type Show, type Station } from './station';

const PER_WHEEL = 32;
const WARM = new Color(1, 0.72, 0.32), WHITE = new Color(1, 0.94, 0.8), ALARM = new Color(1, 0.16, 0.1);

/** Lampjes rond alle raderen samen: één tekenopdracht voor de bolletjes en één voor hun gloed. */
export class Bulbs extends Group {
  readonly lamps: InstancedMesh; private halos: InstancedMesh; private own: Color[];
  constructor(private stations: Station[]) {
    super();
    const n = stations.length * PER_WHEEL; this.own = stations.map((s) => new Color(s.cast.teamColor).lerp(WARM, 0.35));
    this.lamps = new InstancedMesh(new IcosahedronGeometry(0.08, 1), new MeshBasicMaterial(), n);
    this.halos = new InstancedMesh(new PlaneGeometry(0.62, 0.62), new MeshBasicMaterial({ map: softDot(), transparent: true, depthWrite: false, blending: AdditiveBlending }), n);
    this.halos.renderOrder = 2;
    for (const m of [this.lamps, this.halos]) { m.frustumCulled = false; for (let i = 0; i < n; i++) m.setColorAt(i, WARM); m.instanceColor!.setUsage(DynamicDrawUsage); this.add(m); }
  }
  /** Zet de lampjes op de ringen; opnieuw nodig als de raderen verhuizen. */
  place() {
    const o = new Object3D(), m = new Matrix4();
    this.stations.forEach((s, k) => {
      s.updateMatrixWorld(true);
      for (let i = 0; i < PER_WHEEL; i++) {
        const a = Math.PI / 2 - (i + 0.5) / PER_WHEEL * Math.PI * 2;
        o.position.set(Math.cos(a) * 3.075, AXLE + Math.sin(a) * 3.075, 0.2); o.updateMatrix(); this.lamps.setMatrixAt(k * PER_WHEEL + i, m.multiplyMatrices(s.matrixWorld, o.matrix));
        o.position.z = 0.3; o.updateMatrix(); this.halos.setMatrixAt(k * PER_WHEEL + i, m.multiplyMatrices(s.matrixWorld, o.matrix));
      }
    });
    this.lamps.instanceMatrix.needsUpdate = this.halos.instanceMatrix.needsUpdate = true;
  }
  /** Looplicht: rustig bij het kiezen, mee met het rad tijdens het draaien, knipperend bij een treffer. `left` = tijd tot het rad vanzelf remt, 0..1. */
  chase(k: number, time: number, seat: SeatState, show: Show, left: number) {
    for (let i = 0; i < PER_WHEEL; i++) {
      let v = 0.2, c = WARM; const u = i / PER_WHEEL;
      if (show === 'win') { v = (i + Math.floor(time * 9)) % 2 ? 1.25 : 0.25; c = WHITE; }
      else if (show === 'lose') v = 0.12;
      else if (show === 'spin') {
        const tail = (seat.angle * 1.5 - u * 3 + 90) % 1; v = 0.16 + (1 - tail) ** 2.2 * 1.05; c = WHITE;
        // De ring loopt van boven af rood vol: zo zie je hoeveel tijd er nog is om te remmen.
        if (seat.stage === 'spin' && u > left) { c = ALARM; v = 0.5 + 0.5 * Math.sin(time * 16) ** 2; }
      } else if (seat.locked) { v = 0.75 + 0.2 * Math.sin(time * 3 + u * 12.57); c = this.own[k]; }
      else v = 0.18 + 0.9 * Math.max(0, Math.cos((u * 4 - time * 0.9) * Math.PI * 2)) ** 4;
      const j = k * PER_WHEEL + i;
      this.lamps.instanceColor!.setXYZ(j, c.r * (0.25 + v * 1.3), c.g * (0.2 + v * 1.3), c.b * (0.16 + v * 1.3)); this.halos.instanceColor!.setXYZ(j, c.r * v * 0.62, c.g * v * 0.55, c.b * v * 0.5);
    }
    this.lamps.instanceColor!.needsUpdate = this.halos.instanceColor!.needsUpdate = true;
  }
}

/** Een echte munt: geslagen rand en een ster in reliëf. De zijkant gebruikt een stukje van de gouden rand. */
function coinMap() {
  return drawn(128, 128, (g, w) => {
    const c = w / 2, disc = (r: number, fill: string | CanvasGradient) => { g.fillStyle = fill; g.beginPath(); g.arc(c, c, r, 0, 7); g.fill(); };
    const shine = (a: string, b: string) => { const f = g.createLinearGradient(20, 10, w - 20, w - 10); f.addColorStop(0, a); f.addColorStop(1, b); return f; };
    g.fillStyle = '#e9a832'; g.fillRect(0, 0, w, w); disc(c, shine('#fff0b4', '#b06a14')); disc(c - 8, '#8a4c0c'); disc(c - 11, shine('#c87f1c', '#f6c353'));
    const star = (o: number) => { g.beginPath(); for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 15 : 35; g.lineTo(c + o + Math.cos(a) * r, c + o + Math.sin(a) * r); } g.fill(); };
    g.fillStyle = '#7c420a'; star(4); g.fillStyle = shine('#fff6c8', '#e8a02e'); star(0);
  }).map;
}
function coinShape() {
  const geo = new CylinderGeometry(0.2, 0.2, 0.05, 18), uv = geo.attributes.uv as BufferAttribute, normal = geo.attributes.normal;
  for (let i = 0; i < uv.count; i++) if (Math.abs(normal.getY(i)) < 0.5) uv.setXY(i, 0.5, 0.98);
  return geo;
}

interface Coin { p: Vector3; v: Vector3; r: Vector3; w: Vector3; life: number; floor: number; size: number }
const COINS = 170;
/** Gouden munten die uit een rad spuiten, op de vloer stuiteren en verdwijnen. */
export class Coins extends InstancedMesh {
  private list: Coin[] = Array.from({ length: COINS }, () => ({ p: new Vector3(), v: new Vector3(), r: new Vector3(), w: new Vector3(), life: 0, floor: 0, size: 1 }));
  private at = 0; private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private s = new Vector3();
  constructor() {
    const map = coinMap(); super(coinShape(), new MeshStandardMaterial({ map, metalness: 0.55, roughness: 0.3, emissive: 0xffffff, emissiveMap: map, emissiveIntensity: 0.18 }), COINS);
    this.visible = this.frustumCulled = false; this.instanceMatrix.setUsage(DynamicDrawUsage); this.m.makeScale(0, 0, 0);
    for (let i = 0; i < COINS; i++) this.setMatrixAt(i, this.m);
  }
  spray(from: Vector3, floor: number, count: number, power = 1, spread = 1) {
    for (let i = 0; i < count; i++) {
      const c = this.list[this.at++ % COINS], a = Math.random() * 6.283, k = Math.random();
      c.p.copy(from); c.p.x += (Math.random() - 0.5) * spread; c.p.y += (Math.random() - 0.5) * spread * 0.4; c.p.z += Math.random() * 0.3;
      c.v.set(Math.cos(a) * (1 + k * 2.6) * power, (3.2 + Math.random() * 5) * power, (1.4 + Math.abs(Math.sin(a)) * 3) * power);
      c.r.set(Math.random() * 6, Math.random() * 6, Math.random() * 6); c.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(22);
      c.life = 2.4 + Math.random() * 0.9; c.floor = floor + 0.05; c.size = 0.8 + Math.random() * 0.5;
    }
  }
  update(dt: number) {
    let any = false;
    this.list.forEach((c, i) => {
      if (c.life <= 0) return;
      any = true; c.life -= dt; c.v.y -= 15 * dt; c.p.addScaledVector(c.v, dt); c.r.addScaledVector(c.w, dt);
      if (c.p.y < c.floor && c.v.y < 0) { c.p.y = c.floor; const soft = c.v.y > -2; c.v.y *= soft ? 0 : -0.42; c.v.x *= 0.6; c.v.z *= 0.6; if (soft) { c.w.set(0, 0, 0); c.r.x += (Math.round(c.r.x / Math.PI) * Math.PI - c.r.x) * Math.min(1, dt * 14); c.r.z += (Math.round(c.r.z / Math.PI) * Math.PI - c.r.z) * Math.min(1, dt * 14); } else c.w.multiplyScalar(0.6); }
      this.setMatrixAt(i, this.m.compose(c.p, this.q.setFromEuler(this.e.set(c.r.x, c.r.y, c.r.z)), this.s.setScalar(c.size * Math.min(1, Math.max(0, c.life) * 3))));
    });
    this.visible = any; if (any) this.instanceMatrix.needsUpdate = true;
  }
}
