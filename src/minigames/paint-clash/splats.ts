import { Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, MeshLambertMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3, type Object3D } from 'three';
import { drawn } from '../kit';
import { HALF, type Impact } from './arena';
/** Verf blijft fris naast de klei van het eiland, ook in de schaduw. */
export const FRESH = new Color(1.35, 1.35, 1.35);

const MAX = 1100, DROPS = 160, UP = new Vector3(0, 0, 1);
const spot = new Vector3(), normal = new Vector3(), side = new Vector3(), rise = new Vector3(), size = new Vector3(), turn = new Quaternion(), basis = new Matrix4(), mat = new Matrix4(), hue = new Color();

/** Vier vlekken op één blad: drie spatten en één die uitloopt. */
const sheet = () => drawn(1024, 1024, (g) => {
  g.fillStyle = '#fff'; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, dot = (x: number, y: number, a: number) => { g.beginPath(); g.arc(x, y, a, 0, 7); g.fill(); };
  for (let k = 0; k < 4; k++) {
    const cx = 256 + (k % 2) * 512, cy = 256 + (k >> 1) * 512, n = 11 + k * 2, drip = k === 3;
    dot(cx, cy, 118);
    for (let i = 0; i < n; i++) {
      const a = (i + r() * 0.6) / n * 6.283, long = 118 + r() * (drip ? 30 : 74), w = 17 + r() * 18;
      // Een arm: smal in het midden, met een druppel aan het eind.
      g.beginPath(); g.moveTo(cx + Math.cos(a - 0.38) * 108, cy + Math.sin(a - 0.38) * 108); g.quadraticCurveTo(cx + Math.cos(a - 0.05) * 128, cy + Math.sin(a - 0.05) * 128, cx + Math.cos(a) * long, cy + Math.sin(a) * long); g.quadraticCurveTo(cx + Math.cos(a + 0.05) * 128, cy + Math.sin(a + 0.05) * 128, cx + Math.cos(a + 0.38) * 108, cy + Math.sin(a + 0.38) * 108); g.fill();
      dot(cx + Math.cos(a) * long, cy + Math.sin(a) * long, w * 0.8); if (r() < 0.4 && !drip) dot(cx + Math.cos(a) * Math.min(226, long + 34), cy + Math.sin(a) * Math.min(226, long + 34), 5 + r() * 8);
    }
    if (drip) for (const [dx, long, w] of [[-62, 168, 11], [-8, 222, 15], [48, 150, 10], [84, 190, 9]]) { g.fillRect(cx + dx - w, cy, w * 2, long); dot(cx + dx, cy + long, w * 1.25); }
  }
}).map;

/**
 * Alle verf op muren en vloer, in één keer getekend. Puur beeld: elk apparaat rekent zelf uit waar een bal eindigt.
 * Een vlek houdt op bij de rand van zijn vlak. Is het blad vol, dan verdwijnt de oudste.
 */
export class Splats {
  readonly mesh: InstancedMesh<PlaneGeometry, MeshLambertMaterial>;
  private clip = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private spin = new InstancedBufferAttribute(new Float32Array(MAX * 4), 4); private born = new InstancedBufferAttribute(new Float32Array(MAX), 1);
  private next = 0; private time = { value: 0 };
  constructor() {
    const g = new PlaneGeometry(1, 1), m = new MeshLambertMaterial({ map: sheet(), color: FRESH, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
    g.setAttribute('aClip', this.clip); g.setAttribute('aSpin', this.spin); g.setAttribute('aBorn', this.born);
    m.onBeforeCompile = (s) => {
      s.uniforms.uTime = this.time;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aClip, aSpin; attribute float aBorn; uniform float uTime; varying vec2 vAt, vCell; varying vec4 vClip;')
        .replace('#include <begin_vertex>', `#include <begin_vertex>
          float grow = clamp((uTime - aBorn) / .14, 0., 1.); grow = 1. - (1. - grow) * (1. - grow) * (1. - 1.4 * grow); transformed *= grow;
          vClip = aClip; vCell = aSpin.xy; vAt = transformed.xy; vec2 q = position.xy; vMapUv = vec2(q.x * aSpin.z - q.y * aSpin.w, q.x * aSpin.w + q.y * aSpin.z) + .5;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vAt, vCell; varying vec4 vClip;')
        .replace('#include <map_fragment>', `if (vAt.x < vClip.x || vAt.x > vClip.y || vAt.y < vClip.z || vAt.y > vClip.w || vMapUv.x < .01 || vMapUv.x > .99 || vMapUv.y < .01 || vMapUv.y > .99) discard;
          float ink = texture2D(map, (vMapUv + vCell) * .5).a; if (ink < .02) discard; diffuseColor.a *= ink;`);
    };
    this.mesh = new InstancedMesh(g, m, MAX); this.mesh.count = 0; this.mesh.frustumCulled = false; this.mesh.receiveShadow = true; this.mesh.renderOrder = 1;
    for (const a of [this.clip, this.spin, this.born, this.mesh.instanceMatrix]) a.setUsage(DynamicDrawUsage);
    this.mesh.setColorAt(0, hue); this.mesh.instanceColor!.setUsage(DynamicDrawUsage);
  }
  update(dt: number) { this.time.value += dt; }

  /** Verf op de plek (x, y, h) waar een muur, helling of vloer geraakt werd. */
  add(x: number, y: number, h: number, hit: Impact, wide: number, color: string) {
    const i = this.next; this.next = (i + 1) % MAX; this.mesh.count = Math.max(this.mesh.count, i + 1);
    normal.set(hit.nx, hit.nh, -hit.ny); spot.set(x, h, -y);
    const wall = Math.abs(hit.nh) < 0.5;
    // Assen in het vlak: opzij en omhoog. Op de vloer is dat x en -z, op een helling langs de schuinte.
    if (wall) { side.set(-hit.ny, 0, -hit.nx); rise.set(0, 1, 0); side.crossVectors(rise, normal); } else { rise.set(0, 0, -1); side.crossVectors(rise, normal).normalize(); }
    basis.makeBasis(side, rise, normal); turn.setFromRotationMatrix(basis); size.setScalar(wide);
    this.mesh.setMatrixAt(i, mat.compose(spot.addScaledVector(normal, 0.006 + (i % 7) * 0.0006), turn, size)); this.mesh.setColorAt(i, hue.set(color));
    // Hoe ver het vlak doorloopt vanaf hier, in deze vier richtingen.
    const b = hit.box, r = hit.ramp, inset = 0.03; let u0 = -9, u1 = 9, v0 = -9, v1 = 9;
    const span = (dx: number, dy: number, lx: number, hx: number, ly: number, hy: number) => { const a = dx ? (dx > 0 ? hx - x : x - lx) : dy > 0 ? hy - y : y - ly; return Math.max(0, a - inset); };
    const [lx, hx, ly, hy] = b ? [Math.max(-HALF, b.x0), Math.min(HALF, b.x1), Math.max(-HALF, b.y0), Math.min(HALF, b.y1)] : r ? [Math.min(r.low, r.high), Math.max(r.low, r.high), r.y0, r.y1] : [-HALF, HALF, -HALF, HALF];
    const sx = Math.round(side.x), sy = Math.round(-side.z); u1 = span(sx, sy, lx, hx, ly, hy); u0 = -span(-sx, -sy, lx, hx, ly, hy);
    if (wall) { v1 = (b?.top ?? 0) - 0.02 - h; v0 = 0.01 - h; } else { v1 = Math.max(0, hy - y - (b ? inset : 0)); v0 = -Math.max(0, y - ly - (b ? inset : 0)); }
    this.clip.setXYZW(i, u0 / wide, u1 / wide, v0 / wide, v1 / wide);
    const runs = wall && Math.random() < 0.55, k = runs ? 3 : Math.floor(Math.random() * 3), a = runs ? 0 : Math.random() * 6.283;
    // Het blad staat op zijn kop ten opzichte van de textuurcoördinaten.
    this.spin.setXYZW(i, k % 2, 1 - (k >> 1), Math.cos(a), Math.sin(a)); this.born.setX(i, this.time.value);
    for (const t of [this.clip, this.spin, this.born, this.mesh.instanceMatrix, this.mesh.instanceColor!]) t.needsUpdate = true;
  }
}

/** Rondvliegende druppels. Een vaste voorraad die steeds opnieuw gebruikt wordt. */
export class Drops {
  readonly mesh = new InstancedMesh(new SphereGeometry(1, 8, 6), new MeshLambertMaterial({ color: FRESH }), DROPS);
  private at = new Float32Array(DROPS * 8); private next = 0; private busy = 0;
  constructor() { this.mesh.frustumCulled = false; this.mesh.instanceMatrix.setUsage(DynamicDrawUsage); mat.makeScale(0, 0, 0); for (let i = 0; i < DROPS; i++) { this.mesh.setMatrixAt(i, mat); this.mesh.setColorAt(i, hue); } }
  /** `n` druppels vanaf een plek, in de richting van (dx, dy, dz) en alle kanten op. Three-coördinaten. */
  burst(x: number, y: number, z: number, color: string, n: number, force: number, dx = 0, dy = 0, dz = 0) {
    hue.set(color); this.busy = 1.2;
    for (let k = 0; k < n; k++) {
      const i = this.next; this.next = (i + 1) % DROPS; const a = Math.random() * 6.283, up = Math.random();
      this.at.set([x, y, z, Math.cos(a) * force * (0.3 + Math.random() * 0.7) + dx, up * force + dy, Math.sin(a) * force * (0.3 + Math.random() * 0.7) + dz, 0.025 + Math.random() * 0.05 + force * 0.004, 0.35 + Math.random() * 0.45], i * 8); this.mesh.setColorAt(i, hue);
    }
    this.mesh.instanceColor!.needsUpdate = true;
  }
  /** Vlak voor de ogen van een speler op dit apparaat zijn druppels klein, anders nemen ze het zicht weg. */
  update(dt: number, eyes: readonly { camera: Object3D }[]) {
    this.mesh.visible = this.busy > 0; if (this.busy <= 0) return;
    this.busy -= dt; const p = this.at;
    for (let o = 0, i = 0; i < DROPS; i++, o += 8) {
      if (p[o + 7] > 0) { p[o + 7] -= dt; p[o + 4] -= 15 * dt; for (let c = 0; c < 3; c++) p[o + c] += p[o + 3 + c] * dt; if (p[o + 1] < 0.02) p[o + 7] = 0; }
      let s = p[o + 7] > 0 ? p[o + 6] * Math.min(1, p[o + 7] * 6) : 0; if (s) for (const e of eyes) s *= Math.min(1, Math.max(0.1, Math.hypot(p[o] - e.camera.position.x, p[o + 1] - e.camera.position.y, p[o + 2] - e.camera.position.z) / 2.4)); mat.compose(spot.set(p[o], p[o + 1], p[o + 2]), turn.setFromUnitVectors(UP, UP), size.setScalar(s)); this.mesh.setMatrixAt(i, mat);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
