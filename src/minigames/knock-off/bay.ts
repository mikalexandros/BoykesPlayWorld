import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, Euler, ExtrudeGeometry, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Path, Quaternion, Shape, TorusGeometry, Vector3, type Scene } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Quality } from '../../core/settings';
import { clay, MAT } from '../../world/materials';
import { BLUE, bunting, fence, RED, rope, WHITE } from '../../world/props';
import { V } from '../../world/sculpt';
import { Joiner } from '../../world/stationKit';
import { canopy, drop, pier, Shore, striped, white } from '../fp/shore';
import { WATER } from './sim';

/** Het hout van de ring en de twee kleuren van alles wat bij het boksen hoort. */
export const HUE = { wood: ['#ecd9b6', '#e0c79f', '#fffaf0'], dark: '#b98d62', cream: '#fffaf0', coral: '#e65545' };
const THICK = 0.42, SHARDS = [30, 26, 20], COLORS = [RED, WHITE, BLUE, WHITE] as const;

const tinted = (g: BufferGeometry, color: string) => { const c = new Color(color), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g; };
const flat = (s: Shape, depth: number, bevel = 0.035) => new ExtrudeGeometry(s, { depth: depth - bevel * 2, bevelEnabled: true, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 1, curveSegments: 10 }).rotateX(-Math.PI / 2).translate(0, bevel - depth, 0);

/** De boksring op palen voor de steiger: witte en lichte planken die stukje bij beetje afbreken, touwen in rood, wit en blauw, en het eiland eromheen. */
export class Bay extends Shore {
  private bands: InstancedMesh[] = []; private edges: Mesh[] = []; private edgeMat = new MeshBasicMaterial({ color: HUE.cream });
  /** Per buitenring: seconden sinds hij viel, of -1. */
  private gone: number[] = [-1, -1, -1]; private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private v = new Vector3(); private one = new Vector3(1, 1, 1); private c = new Color(); private base: Color[]; private red = new Color(HUE.coral);
  /** De touwen tussen de palen; in het slotbeeld hangen ze voor de gezichten, dus dan zijn ze weg. */
  ropes!: Mesh;
  private tinted = [false, false, false];

  constructor(scene: Scene, private rings: readonly number[], quality: Quality) {
    const R = rings[0] + 3.4, posts = [0, 1, 2, 3].map((i) => V(Math.sin(Math.PI / 4 + i * Math.PI / 2) * R, 0, Math.cos(Math.PI / 4 + i * Math.PI / 2) * R)), y = -WATER;
    super(scene, {
      quality, sea: WATER, shade: 10, shoal: 10, lands: [{ x: -4, z: -31, r: 10, top: 0.9 }, { x: 25, z: 22, r: 6.5, top: 1, green: true }, { x: -27, z: 17, r: 7, top: 1.1, green: true }],
      sign: { text: 'Bokseiland', at: { y: 7, z: -18.5 }, w: 6.6, h: 1.6 },
      build({ j, palm }) {
        posts.forEach((p, i) => { striped(j, { x: p.x, y: -2, z: p.z }, 6 + y, 0.22, i % 2 ? BLUE : RED, WHITE, 8); j.turned([[0.5, -2], [0.46, 0.4]], WHITE, { x: p.x, z: p.z }, 12); });
        const side = (ry: number, far: number, w: number, hex: number) => j.at({ ry }, () => {
          pier(j, { y: 1.3, z: -far - 2.2 }, w, 4.4, 3.4, 1); fence(j, [[-w / 2 + 0.2, 1.3, -far - 0.2], [w / 2 - 0.2, 1.3, -far - 0.2]], WHITE, 0.6);
          for (const x of [-1, 1]) striped(j, { x: x * (w / 2 - 0.3), y: 1.3, z: -far - 4 }, 3.7, 0.14, hex);
          canopy(j, { y: 4.7, z: -far - 4, rx: 0.26 }, w - 0.4, 2.9, hex); bunting(j, V(-w / 2 + 0.3, 3.9, -far - 0.5), V(w / 2 - 0.3, 3.9, -far - 0.5), { sag: 0.45, n: Math.round(w), colors: COLORS });
          for (const x of [-1, 1]) j.turned([[0.07, 0], [0.06, 2.7]], WHITE, { x: x * (w / 2 - 0.3), y: 1.3, z: -far - 0.5 }, 7);
          // Reddingsboei aan de leuning.
          j.tube((t) => V(Math.cos(t * 6.2832) * 0.42, 1.45 + Math.sin(t * 6.2832) * 0.42, -far - 0.02), () => 0.13, (t) => new Color(Math.floor(t * 8) % 2 ? WHITE : RED), 24, 7);
        });
        for (const x of [-2.4, 2.4]) j.turned([[0.12, 4.4], [0.12, 7]], WHITE, { x, z: -18.65 }, 7); // Het naambord staat boven de luifel en het bovenste touw uit, ook gezien vanuit de ring
        side(0, 14, 14, BLUE); side(Math.PI / 2, 15, 8, RED); side(-Math.PI / 2, 15, 8, RED); pier(j, { x: -4, y: 1.2, z: -21.5, ry: Math.PI / 2 }, 7, 2.2, 3.4);
        palm(-9, 0.6, -30, 1.35); palm(-12, 0.3, -32, 1.1, false); palm(3, 0.4, -30, 1.3, false); palm(25, 0.9, 22, 1.3, false); palm(28, 0.6, 20, 1.05, false); palm(-27, 1, 17, 1.3, false); palm(-24, 0.7, 19, 1.05, false);
      },
      guests: [...[-4.8, -2.4, 0, 2.4, 4.8].map((x, i) => ({ species: i % 2 ? 'pinguin' as const : 'kokko' as const, x, y: 1.3, z: -15.3 - (i % 2) * 0.7, hat: (['strohoed', 'geen', 'conducteur', 'geen', 'bloem'] as const)[i], hold: (['vlag', 'geen', 'geen', 'vlag', 'geen'] as const)[i], act: (['idle', 'wave', 'clap', 'idle', 'wave'] as const)[i] })),
        ...[[-16.4, -1.6], [-16.4, 1.4], [16.4, -1.4], [16.4, 1.6]].map(([x, z], i) => ({ species: i % 2 ? 'kokko' as const : 'pinguin' as const, x, y: 1.3, z, act: i % 2 ? 'idle' as const : 'wave' as const }))],
    });
    this.base = HUE.wood.map((w) => new Color(w)); this.deck();
    const j = new Joiner(); posts.forEach((p, i) => { const n = posts[(i + 1) % 4]; [BLUE, WHITE, RED].forEach((c, k) => rope(j, V(p.x, 1.25 + k * 0.75, p.z), V(n.x, 1.25 + k * 0.75, n.z), 0.22, 0.075, c)); });
    this.ropes = new Mesh(j.build(), MAT.solid); this.add(this.ropes);
  }
  override dispose() { drop(this.ropes); super.dispose(); }

  private deck() {
    const { rings } = this, wood = clay({ rim: 0.2 });
    SHARDS.forEach((n, k) => {
      // Eén duig met een kiertje aan elke kant; de rest van de cirkel is dezelfde vorm.
      const [out, inn] = [rings[k], rings[k + 1] + 0.05], a = Math.PI / n, s = new Shape(), p = new Path(), gap = (r: number) => 0.075 / r;
      p.absarc(0, 0, out - 0.035, -a + gap(out), a - gap(out), false); p.absarc(0, 0, inn, a - gap(inn), -a + gap(inn), true); s.setFromPoints(p.getPoints(3));
      const band = new InstancedMesh(white(flat(s, THICK)), wood, n); band.receiveShadow = true; band.castShadow = true; band.frustumCulled = false; this.bands.push(band); this.add(band); this.rest(k); this.paint(k, 0);
    });
    // Het hart van de ring: rechte planken, rond afgezaagd.
    const r = rings[3], wide = 0.62, planks: BufferGeometry[] = [], count = Math.ceil(r / wide) * 2;
    for (let i = 0; i < count; i++) {
      const x0 = (i - count / 2) * wide + 0.03, x1 = x0 + wide - 0.06, s = new Shape(), at = (x: number) => Math.sqrt(Math.max(0, (r - 0.02) ** 2 - x * x)), N = 8, xs = Array.from({ length: N + 1 }, (_, j) => Math.max(-r, Math.min(r, x0 + (x1 - x0) * j / N)));
      if (Math.min(Math.abs(x0), Math.abs(x1)) > r - 0.12) continue;
      xs.forEach((x, j) => (j ? s.lineTo(x, at(x)) : s.moveTo(x, at(x)))); [...xs].reverse().forEach((x) => s.lineTo(x, -at(x))); s.closePath();
      planks.push(tinted(flat(s, THICK), HUE.wood[(i * 2 + (i >> 1)) % 3]));
    }
    planks.push(tinted(new CylinderGeometry(r - 0.5, r - 0.9, 3, 28, 1, true).translate(0, -THICK - 1.5, 0), HUE.dark));
    const core = new Mesh(mergeGeometries(planks), clay({ rim: 0.2 })); core.receiveShadow = true; core.castShadow = true; this.add(core);
    // Een wit touw om de rand die er nog is, zodat je altijd ziet waar het ophoudt.
    rings.forEach((radius) => { const t = new Mesh(new TorusGeometry(radius - 0.02, 0.085, 5, 64).rotateX(Math.PI / 2), this.edgeMat); t.castShadow = false; this.edges.push(t); this.add(t); });
  }

  private rest(k: number) { const n = SHARDS[k], band = this.bands[k]; for (let i = 0; i < n; i++) band.setMatrixAt(i, this.m.makeRotationY(i / n * Math.PI * 2)); band.instanceMatrix.needsUpdate = true; }
  private paint(k: number, red: number) { const band = this.bands[k]; for (let i = 0; i < SHARDS[k]; i++) band.setColorAt(i, this.c.copy(this.base[(i + (i >> 2) + k) % 3]).lerp(this.red, red)); band.instanceColor!.needsUpdate = true; }

  /** `ring` = hoeveel buitenringen weg zijn; `warn` = 0..1, hoe dichtbij het breken van de volgende is. */
  tick(dt: number, time: number, ring: number, warn: number, still: boolean) {
    this.update(dt, time);
    this.edges.forEach((e, k) => { e.visible = k === ring; });
    const beat = warn ? 0.5 + 0.5 * Math.sin(time * (7 + warn * 9)) : 0; this.edgeMat.color.set(HUE.cream).lerp(this.red, warn ? 0.4 + 0.6 * beat : 0);
    this.bands.forEach((band, k) => {
      const n = SHARDS[k], down = k < ring;
      if (!down) {
        if (this.gone[k] >= 0) { this.gone[k] = -1; band.visible = true; this.rest(k); this.paint(k, 0); }
        const hot = k === ring && warn > 0;
        if (hot || this.tinted[k]) { this.paint(k, hot ? 0.36 + 0.34 * beat : 0); this.tinted[k] = hot; if (!hot || still) this.rest(k); else for (let i = 0; i < n; i++) band.setMatrixAt(i, this.m.makeRotationY(i / n * Math.PI * 2).setPosition(0, Math.sin(time * 31 + i * 2.1) * 0.03 * warn - 0.02, 0)); band.instanceMatrix.needsUpdate = true; }
        return;
      }
      if (this.gone[k] > 3) return;
      // Valt duig voor duig: eerst los, dan kantelend de zee in.
      this.gone[k] = Math.max(0, this.gone[k]) + dt; const t = this.gone[k];
      for (let i = 0; i < n; i++) {
        const own = Math.max(0, t - ((i * 7) % n) / n * 0.45), a = i / n * Math.PI * 2, r = (this.rings[k] + this.rings[k + 1]) / 2, y = -9 * own * own;
        this.q.setFromEuler(this.e.set(0, a, -own * (0.9 + (i % 3) * 0.5), 'YXZ')); this.v.set(-r, 0, 0).applyQuaternion(this.q); this.v.x += Math.cos(a) * (r + own * 1.1); this.v.z -= Math.sin(a) * (r + own * 1.1); this.v.y += y;
        band.setMatrixAt(i, this.m.compose(this.v, this.q, this.one));
      }
      band.instanceMatrix.needsUpdate = true; band.visible = t < 2.4;
    });
  }
}
