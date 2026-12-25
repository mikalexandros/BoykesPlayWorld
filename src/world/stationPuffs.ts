import { Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Matrix4, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { shared } from './materials';

/** Vlakke stripwolk: wit met één koele schaduwkant. 's Avonds wat blauwer, zodat hij geen licht lijkt te geven. */
const CLOUD = new ShaderMaterial({
  uniforms: { uDusk: shared.uDusk },
  vertexShader: `varying vec3 vN; varying vec3 vC; void main(){ vC = instanceColor; vN = normalize(mat3(viewMatrix * modelMatrix) * (mat3(instanceMatrix) * normal)); gl_Position = projectionMatrix * viewMatrix * modelMatrix * instanceMatrix * vec4(position, 1.); }`,
  fragmentShader: `varying vec3 vN; varying vec3 vC; uniform float uDusk; void main(){ float l = dot(normalize(vN), normalize(vec3(-.4,.8,.45))); gl_FragColor = vec4(vC * mix(vec3(.60,.76,.90), vec3(1.), smoothstep(-.12,.10,l)) * mix(vec3(1.), vec3(.55,.58,.80), uDusk), 1.);
    #include <colorspace_fragment>
  }`,
});

interface Puff { on: boolean; p: Vector3; v: Vector3; age: number; life: number; size: number; drag: number; color: number }
export interface Burst { count?: number; size?: number; speed?: number; up?: number; life?: number; /** Straal van de kring waarin de wolkjes beginnen. */ ring?: number; /** Hoe snel een wolkje tot stilstand komt: 5 bij een plof, 0.4 voor rook die blijft stijgen. */ drag?: number; /** Rechtop naar de kijker (voor het logo) in plaats van plat over de grond. */ upright?: boolean; color?: number }

/** Dikke wolkjes bij een landing, een wissel of uit een schoorsteen: weinig, groot en kort. */
export class Puffs extends InstancedMesh {
  private all: Puff[];
  private next = 0; private m = new Matrix4(); private q = new Quaternion(); private s = new Vector3(); private c = new Color();
  constructor(n = 72, detail = 3) {
    super(mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal')), CLOUD, n);
    this.all = Array.from({ length: n }, () => ({ on: false, p: new Vector3(), v: new Vector3(), age: 0, life: 1, size: 1, drag: 5, color: 0xffffff }));
    this.geometry.computeVertexNormals();
    this.instanceMatrix.setUsage(DynamicDrawUsage); this.frustumCulled = false; this.visible = false;
    for (let i = 0; i < n; i++) this.setColorAt(i, this.c.setHex(0xffffff));
    this.count = 0;
  }

  burst(at: Vector3, { count = 7, size = 0.34, speed = 2.6, up = 0.9, life = 0.5, ring = 0.35, upright = false, color = 0xffffff, drag = 5 }: Burst = {}) {
    this.visible = true;
    const turn = Math.random() * 6.28;
    for (let k = 0; k < count; k++) {
      const o = this.all[this.next++ % this.all.length], a = turn + (k + Math.random() * 0.4) / count * Math.PI * 2, c = Math.cos(a), s = Math.sin(a), f = 0.7 + Math.random() * 0.5;
      o.on = true; o.age = 0; o.drag = drag; o.life = life * (0.75 + Math.random() * 0.45); o.size = size * (0.6 + Math.random() * 0.6);
      if (upright) { o.p.set(c * ring, s * ring * 0.35, 0); o.v.set(c * speed * f, Math.abs(s) * speed * 0.5 * f + up * f, 0); } else { o.p.set(c * ring, size * 0.3, s * ring); o.v.set(c * speed * f, up * f, s * speed * f); }
      o.p.add(at); o.color = color;
    }
  }

  update(dt: number) {
    if (!this.visible) return;
    // Alleen wat leeft wordt getekend: de levende wolkjes staan vooraan in de rij.
    let live = 0;
    for (const o of this.all) {
      if (!o.on) continue;
      o.age += dt; const k = o.age / o.life;
      if (k >= 1) { o.on = false; continue; }
      o.v.multiplyScalar(Math.max(0, 1 - dt * o.drag)); o.p.addScaledVector(o.v, dt);
      // Schiet op tot volle maat en smelt dan weg
      const g = k < 0.22 ? 1.12 * Math.sin(k / 0.22 * Math.PI / 2) : 1.12 * (1 - ((k - 0.22) / 0.78) ** 2);
      this.setMatrixAt(live, this.m.compose(o.p, this.q, this.s.setScalar(o.size * g))); this.setColorAt(live++, this.c.setHex(o.color));
    }
    this.instanceMatrix.needsUpdate = this.instanceColor!.needsUpdate = true; this.count = live; this.visible = live > 0;
  }
}
