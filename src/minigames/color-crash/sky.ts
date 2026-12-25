import { BackSide, Color, DirectionalLight, Fog, Group, HemisphereLight, InstancedMesh, Mesh, MeshLambertMaterial, Object3D, PlaneGeometry, type Scene, ShaderMaterial, SphereGeometry } from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { makeRandom } from '../../core/rng';

const HAZE = '#f9e9d6', DECK = -25;
/** Een wolk van ronde bollen. De onderkant ziet niemand, dus die is weggelaten. */
const puff = () => mergeGeometries([[0, 0.1, 0, 0.8], [0.8, -0.06, 0.15, 0.62], [-0.78, -0.08, -0.1, 0.64], [0.3, -0.1, 0.72, 0.56], [-0.35, -0.1, -0.7, 0.55], [1.4, -0.24, -0.1, 0.42], [-1.38, -0.26, 0.2, 0.4], [-0.5, -0.12, 0.66, 0.5], [0.55, -0.08, -0.62, 0.54]].map(([x, y, z, r]) => { const g = new SphereGeometry(r, 11, 5, 0, Math.PI * 2, 0, Math.PI * 0.7); g.scale(1, 0.86, 1); g.translate(x, y, z); return g; }))!;

/** Heldere ochtend boven de wolken: een zachte lucht en een wolkendek tot aan de horizon. */
export class Sky extends Group {
  private drift: InstancedMesh; private seeds: { x: number; y: number; z: number; s: number; v: number }[] = []; private spot = new Object3D();

  constructor(scene: Scene, shadow: number) {
    super();
    scene.fog = new Fog(HAZE, 30, 165);
    const dome = new Mesh(new SphereGeometry(280, 32, 20), new ShaderMaterial({
      side: BackSide, depthWrite: false, fog: false, toneMapped: false, uniforms: { low: { value: new Color(HAZE) }, mid: { value: new Color('#cfe5ea') }, high: { value: new Color('#7fb6d6') } },
      vertexShader: 'varying vec3 v; void main() { v = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: 'uniform vec3 low, mid, high; varying vec3 v; void main() { float h = normalize(v).y; vec3 c = mix(low, mid, smoothstep(-.02, .22, h)); c = mix(c, high, smoothstep(.15, .85, h)); gl_FragColor = vec4(c, 1.);\n#include <colorspace_fragment>\n}',
    })); dome.renderOrder = -2;
    const deck = new Mesh(new PlaneGeometry(640, 640), new MeshLambertMaterial({ color: '#e3eef4', emissive: '#cfe0ec', emissiveIntensity: 0.3 })); deck.rotation.x = -Math.PI / 2; deck.position.y = DECK - 1.2;
    // Dichtbij kleine wolken net onder het plein, verder weg steeds grotere.
    const r = makeRandom(7), n = 84; this.drift = new InstancedMesh(puff(), new MeshLambertMaterial({ color: '#ffffff', emissive: '#cfe0ec', emissiveIntensity: 0.38 }), n); this.drift.frustumCulled = false;
    for (let i = 0; i < n; i++) {
      const a = i * 2.4, d = 4 + 128 * (i / n) ** 0.9, far = d / 130, s = 4 + far * 9 + r() * 4;
      this.seeds.push({ x: Math.cos(a) * d, z: Math.sin(a) * d, y: i % 6 === 5 && d > 16 ? DECK + 9 + r() * 7 : DECK + r() * 2.5, s, v: 0.2 + r() * 0.3 });
    }
    this.add(dome, deck, this.drift);

    const key = new DirectionalLight('#ffeed2', 2.5); key.position.set(-9, 15, -7);
    if (shadow) { key.castShadow = true; key.shadow.mapSize.set(shadow, shadow); key.shadow.bias = -0.0005; key.shadow.normalBias = 0.04; key.shadow.radius = 5; const c = key.shadow.camera; c.left = c.bottom = -12; c.right = c.top = 12; c.near = 1; c.far = 34; }
    const fill = new DirectionalLight('#d8ecff', 0.7); fill.position.set(8, 6, 10);
    this.add(key, fill, new HemisphereLight('#e4f1fa', '#f3e2cf', 1.75)); this.update(0);
  }

  update(time: number) {
    const { spot } = this;
    this.seeds.forEach(({ x, y, z, s, v }, i) => { spot.position.set(x + Math.sin(time * 0.05 * v * 4 + i) * 2, y + Math.sin(time * v + i) * 0.15, z); spot.rotation.y = i * 1.3; spot.scale.set(s, s * 0.8, s); spot.updateMatrix(); this.drift.setMatrixAt(i, spot.matrix); });
    this.drift.instanceMatrix.needsUpdate = true;
  }
}
