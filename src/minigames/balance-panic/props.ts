import { BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide, Group, InstancedBufferAttribute, InstancedMesh, Mesh, MeshStandardMaterial, PlaneGeometry, RepeatWrapping, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3, Vector4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { makeRandom } from '../../core/rng';
import { INK, panelArt } from './paint';
import { brass, lathe } from './plate';
import { FLOOR } from './tent';
import type { Vec } from './sim';

const TAU = Math.PI * 2, IN = 5.9, OUT = 14.4, TOP = -6.5;
/** Hoogte van het luchtkussen op afstand `r` van het midden. */
export const cushionY = (r: number) => { const u = Math.min(1, Math.max(0, (r - IN) / (OUT - IN))); return FLOOR + 0.15 + (TOP - FLOOR - 0.15) * Math.min(1, Math.sin(Math.PI * u) * 1.5) ** 0.6; };

/** Opgeblazen vangkussen rond de reuzenbal. Waar iemand neerkomt veert het in. */
export class Cushion extends Mesh<BufferGeometry, MeshStandardMaterial> {
  private dents = Array.from({ length: 4 }, () => ({ v: new Vector4(0, 0, 0, 1), depth: 0, speed: 0 })); private at = 0;
  constructor() {
    const lobes = 40, seg = lobes * 8, rows = 22, pos: number[] = [], col: number[] = [], idx: number[] = [], blue = new Color('#1d5468'), cream = new Color('#a68a64'), c = new Color();
    for (let i = 0; i <= seg; i++) for (let j = 0; j <= rows; j++) {
      const a = i / seg * TAU, u = j / rows, r = IN + (OUT - IN) * u, f = i / 8 % 1, puff = Math.sin(Math.PI * f) ** 0.55, ring = 1 - 0.1 * Math.abs(Math.sin(u * Math.PI * 3)) ** 8;
      const y = FLOOR + (cushionY(r) - FLOOR) * (0.66 + 0.34 * puff) * ring;
      pos.push(Math.cos(a) * r, y, Math.sin(a) * r);
      c.copy(Math.floor(i / 8) % 2 ? blue : cream).multiplyScalar((0.45 + 0.55 * puff ** 0.6) * (1 - 0.45 * u ** 2)); col.push(c.r, c.g, c.b);
      if (i < seg && j < rows) { const p = i * (rows + 1) + j; idx.push(p, p + rows + 1, p + 1, p + 1, p + rows + 1, p + rows + 2); }
    }
    // De kleur springt precies in de naad; daarom staat elk vlak op zichzelf in de breedte.
    const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals();
    super(g, new MeshStandardMaterial({ vertexColors: true, roughness: 0.5, envMapIntensity: 0.55 }));
    this.receiveShadow = true;
    const uDents = { value: this.dents.map((d) => d.v) };
    this.material.onBeforeCompile = (s) => {
      s.uniforms.uDents = uDents;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform vec4 uDents[4];').replace('#include <begin_vertex>', `#include <begin_vertex>
        for (int i = 0; i < 4; i++) { float d = distance(position.xz, uDents[i].xy); transformed.y -= uDents[i].z * (exp(-d * d * .28) - .35 * exp(-(d - 2.9) * (d - 2.9) * .8)); }`);
    };
  }
  hit(x: number, z: number, power: number) { const d = this.dents[this.at++ % this.dents.length]; d.v.x = x; d.v.y = z; d.speed = power * 9; }
  update(dt: number) { for (const d of this.dents) { const h = Math.min(dt, 0.033); d.speed += (-d.depth * 170 - d.speed * 7) * h; d.depth += d.speed * h; d.v.z = d.depth; } }
}

/** Hoogte van het podium, en hoeveel groter het is dan getekend: het staat ver weg en moet toch opvallen. */
const HEIGHT = 7.4, BIG = 1.12;

/** Podium van de spelleider met een stuurwiel dat meekantelt met de plaat. */
export class Podium extends Group {
  private wheel = new Group(); private lean = { x: 0, y: 0 };
  constructor() {
    super();
    const H = HEIGHT, m = panelArt(); m.wrapS = RepeatWrapping; m.repeat.x = 8;
    const m2 = panelArt(); m2.wrapS = RepeatWrapping; m2.repeat.x = 6;
    const tub = new Mesh(lathe([[1.45, H - 1.15], [1.72, H - 0.12]], 48), new MeshStandardMaterial({ map: m, roughness: 0.45 })), foot = new Mesh(lathe([[2.2, 0], [1.8, 2.6]], 48), new MeshStandardMaterial({ map: m2, roughness: 0.45 }));
    const waist = new Mesh(lathe([[1.78, 2.6], [1.15, 3.1], [0.85, 3.9], [0.8, 4.8], [1.0, 5.6], [1.4, H - 1.15]], 40), new MeshStandardMaterial({ color: 0x17505c, roughness: 0.4 }));
    const trim = new Mesh(mergeGeometries([[1.76, H - 0.1, 0.1], [1.46, H - 1.15, 0.09], [0.84, 4.35, 0.1], [1.82, 2.6, 0.12], [2.22, 0.1, 0.13]].map(([r, y, w]) => new TorusGeometry(r, w, 8, 48).rotateX(Math.PI / 2).translate(0, y, 0))), brass());
    const deck = new Mesh(lathe([[1.74, H], [0, H]], 40), new MeshStandardMaterial({ color: 0xe8cf9a, roughness: 0.7 })); deck.receiveShadow = true;
    // Het stuur is een klein broertje van de plaat: een schijf op een kogel.
    const ring = mergeGeometries([new TorusGeometry(0.72, 0.075, 10, 40).rotateX(Math.PI / 2), ...Array.from({ length: 8 }, (_, i) => new CylinderGeometry(0.045, 0.045, 1.5, 6).rotateZ(Math.PI / 2).translate(0.2, 0, 0).rotateY(i / 8 * TAU))]);
    const knobs = mergeGeometries(Array.from({ length: 8 }, (_, i) => new SphereGeometry(0.115, 10, 8).translate(Math.cos(i / 8 * TAU) * 1.0, 0, Math.sin(i / 8 * TAU) * 1.0)));
    this.wheel.add(new Mesh(ring, brass(0.22)), new Mesh(knobs, new MeshStandardMaterial({ color: 0xc4202b, roughness: 0.3 })), new Mesh(new SphereGeometry(0.2, 16, 12), new MeshStandardMaterial({ color: 0xc4202b, roughness: 0.25 })));
    this.wheel.position.set(0, H + 0.92, 1.28);
    const stem = new Mesh(lathe([[0.4, H], [0.3, H + 0.12], [0.09, H + 0.3], [0.085, H + 0.85]], 16).translate(0, 0, 1.28), brass());
    this.add(tub, foot, waist, trim, deck, stem, this.wheel);
    for (const o of [tub, foot, waist, this.wheel.children[0]]) o.castShadow = true;
  }
  /** Zet het podium neer, met het gezicht naar de plaat. Geeft de plek van de uitdager. */
  put(x: number, z: number) { this.scale.setScalar(BIG); this.position.set(x, FLOOR, z); this.rotation.y = Math.atan2(-x, 2.5 - z); return new Vector3(x, FLOOR + HEIGHT * BIG, z); }
  /** Kantelt het stuur mee met `aim`, in schermrichtingen; het podium zelf staat gedraaid. */
  steer(aim: Vec, dt: number) {
    const k = 1 - Math.exp(-dt * 12), c = Math.cos(this.rotation.y), s = Math.sin(this.rotation.y), x = aim.x * c + aim.y * s, z = aim.x * s - aim.y * c;
    this.lean.x += (x - this.lean.x) * k; this.lean.y += (z - this.lean.y) * k;
    this.wheel.rotation.set(this.lean.y * 1.7 + 0.3, 0, -this.lean.x * 1.7);
  }
}

/** Papiersnippers die uit de nok dwarrelen; de shader rekent alles uit, dus het kost bijna niets. */
export class Confetti extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  constructor(n = 320) {
    const g = new PlaneGeometry(0.2, 0.34), random = makeRandom(8), colors = [INK.red, INK.cream, INK.shine, INK.gold, '#2f86b0', '#e8623a'].map((c) => new Color(c));
    super(g, new ShaderMaterial({
      side: DoubleSide, uniforms: { uT: { value: 0 } },
      vertexShader: `attribute vec4 seed; varying vec3 vC; varying float vL; uniform float uT;
        void main(){ vC = instanceColor; float t = uT - seed.w * 2.6, life = max(t, 0.), a = life * (2. + seed.x * 4.) + seed.y * 6.3, b = life * (1.4 + seed.z * 5.);
          vec3 p = position; p.yz = mat2(cos(a), sin(a), -sin(a), cos(a)) * p.yz; p.xz = mat2(cos(b), sin(b), -sin(b), cos(b)) * p.xz;
          vec3 o = vec3((seed.x - .5) * 24., 8. + seed.y * 4. - life * (2.6 + seed.z * 1.8), (seed.z - .5) * 20.); o.x += sin(life * 1.7 + seed.y * 9.) * .7; o.z += cos(life * 1.3 + seed.x * 9.) * .7;
          vL = .62 + .5 * abs(cos(a)); vec4 v = viewMatrix * vec4(o, 1.); v.xyz += mat3(viewMatrix) * p * step(0., t) * smoothstep(3., 6., -v.z); gl_Position = projectionMatrix * v; }`,
      fragmentShader: `varying vec3 vC; varying float vL; void main(){ gl_FragColor = vec4(vC * vL, 1.);
        #include <colorspace_fragment>
      }`,
    }), n);
    g.setAttribute('seed', new InstancedBufferAttribute(new Float32Array(Array.from({ length: n * 4 }, () => random())), 4));
    for (let i = 0; i < n; i++) this.setColorAt(i, colors[i % colors.length]);
    this.frustumCulled = false; this.visible = false;
  }
  start() { this.visible = true; this.material.uniforms.uT.value = 0; }
  update(dt: number) { if (this.visible) this.material.uniforms.uT.value += dt; }
}
