import { BackSide, BoxGeometry, BufferGeometry, Color, Euler, Float32BufferAttribute, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PMREMGenerator, Quaternion, Scene, SphereGeometry, Vector2, Vector3, type Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer, type WebGLRenderTarget } from 'three';
import type { Kind } from './wheel';

/** Kleuren en materialen van het casino: zwarte lak, smaragd en gepoetst goud. */
export const INK = { night: 0x03100d, lacquer: 0x0b1210, emerald: 0x0b6a4f, deep: 0x04352a, jade: 0x38e0a8, gold: 0xf2b44a, pale: 0xffe3a0, bronze: 0x9a5f1e, ivory: 0xfff0d2 };
/** Emailkleur per vak: donker aan de binnenkant, vol aan de rand. Muntrood, klavergroen, sterrenblauw, kroonpaars, diamantijs. */
export const ENAMEL: Record<Kind, [inner: string, full: string, bright: string]> = {
  coin: ['#6d0817', '#d3203c', '#ff6b7d'], clover: ['#03482e', '#10a463', '#5df2a6'], star: ['#0c1f73', '#2a62ea', '#86b0ff'], crown: ['#3b0f70', '#9138dc', '#cf90ff'],
  gem: ['#1a93b8', '#8ff0ff', '#e9fdff'], double: ['#8f5410', '#f7bd48', '#fff0b8'], gift: ['#c7a468', '#fff0cf', '#ffffff'], blank: ['#050807', '#131a18', '#3b4a45'],
};

/** Afwerking van een oppervlak: hoe metaalachtig, hoe ruw en hoeveel licht het zelf geeft. */
export type Finish = [metal: number, rough: number, glow: number];
export const GOLD: Finish = [1, 0.24, 0], SATIN: Finish = [1, 0.45, 0], LACQUER: Finish = [0.25, 0.16, 0], LAMP: Finish = [0, 0.5, 2.2];

/** Bouwt van losse vormen één geometrie waarin elk punt zijn eigen kleur en afwerking heeft; zo is een heel meubel één tekenopdracht. */
export class Solid {
  private pos: number[] = []; private nor: number[] = []; private col: number[] = []; private fin: number[] = []; private seg: number[] = [];
  private m = new Matrix4(); private v = new Vector3(); private c = new Color();
  /** Vaknummer voor de lichtsterkte; het laatste nummer is altijd aan. */
  constructor(private slot = 0) {}
  at(slot: number) { this.slot = slot; return this; }

  add(source: BufferGeometry, color: number | string, fin: Finish, p: [number, number, number] = [0, 0, 0], r: [number, number, number] = [0, 0, 0], s: number | [number, number, number] = 1) {
    const g = source.index ? source.toNonIndexed() : source, { position, normal } = g.attributes;
    this.m.compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s));
    const n = new Matrix4().copy(this.m).invert().transpose(); this.c.set(color);
    for (let i = 0; i < position.count; i++) {
      this.v.fromBufferAttribute(position, i).applyMatrix4(this.m); this.pos.push(this.v.x, this.v.y, this.v.z);
      this.v.fromBufferAttribute(normal, i).transformDirection(n); this.nor.push(this.v.x, this.v.y, this.v.z);
      this.col.push(this.c.r, this.c.g, this.c.b); this.fin.push(...fin); this.seg.push(this.slot);
    }
    if (g !== source) g.dispose();
    source.dispose();
    return this;
  }
  /** Blok op zijn onderkant: midden x, onderkant y, midden z. */
  box(w: number, h: number, d: number, x: number, y: number, z: number, color: number | string, fin: Finish, rz = 0) { return this.add(new BoxGeometry(w, h, d), color, fin, [x, y + h / 2, z], [0, 0, rz]); }
  /** Ring in het xy-vlak uit een profiel van [straal, z]. */
  ring(profile: [number, number][], color: number | string, fin: Finish, p: [number, number, number] = [0, 0, 0], seg = 96) { return this.add(new LatheGeometry(profile.map(([r, z]) => new Vector2(r, z)), seg), color, fin, p, [Math.PI / 2, 0, 0]); }
  /** Rond voetstuk uit een profiel van [straal, y]. */
  turned(profile: [number, number][], color: number | string, fin: Finish, p: [number, number, number] = [0, 0, 0], seg = 40) { return this.add(new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)), seg), color, fin, p); }

  build() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3));
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3)); g.setAttribute('fin', new Float32BufferAttribute(this.fin, 3)); g.setAttribute('seg', new Float32BufferAttribute(this.seg, 1));
    return g;
  }
}

/** Aantal lichtgroepen op een rad: elk vak één, plus één voor alles wat altijd aan is. */
const SLOTS = 28;
export const ALWAYS = SLOTS - 1;
interface Lit { /** Lichtsterkte per vak: 0 = gedimd, 1 = gewoon, hoger = geeft zelf licht. */ uLit: { value: Float32Array }; /** Sterkte van ingebouwde lampen. */ uLamp: { value: number } }
export const litUniforms = (): Lit => ({ uLit: { value: new Float32Array(SLOTS).fill(1) }, uLamp: { value: 1 } });

const vertexHead = `attribute float seg; uniform float uLit[${SLOTS}]; varying float vLit;`;
const dimming = `float lit = min(vLit, 1.), over = max(vLit - 1., 0.); diffuseColor.rgb *= mix(.13, 1., lit);`;

/** Goud, lak en lampen in één materiaal; zie `Solid`. */
export function deco(lit: Lit = litUniforms()) {
  const m = new MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 1 });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, lit);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 fin; varying vec3 vFin; ${vertexHead}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvFin = fin; vLit = uLit[int(seg + .5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vFin; varying float vLit; uniform float uLamp;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${dimming}`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = vFin.y;')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = vFin.x;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (vFin.z * uLamp + over * .35);');
  };
  m.customProgramCacheKey = () => 'casino-deco';
  return m;
}

/** Glanzend email op het rad, met een tekening uit een canvas en licht per vak. */
export function enamel(map: Texture, lit: Lit) {
  const m = new MeshStandardMaterial({ map, metalness: 0.1, roughness: 0.2 });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, lit);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${vertexHead}`).replace('#include <begin_vertex>', '#include <begin_vertex>\nvLit = uLit[int(seg + .5)];');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLit;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${dimming}`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * (.22 * lit + over);');
  };
  m.customProgramCacheKey = () => 'casino-enamel';
  return m;
}

/** Omgeving waar goud, lak en email in spiegelen: een donkere zaal met warme lichtbanen en een groene gloed van onderen. */
export function makeHall(renderer: WebGLRenderer): WebGLRenderTarget {
  const scene = new Scene(), lamp = (w: number, h: number, x: number, y: number, z: number, color: number, k: number) => {
    const m = new Mesh(new BoxGeometry(w, h, 0.5), new MeshBasicMaterial({ color: new Color(color).multiplyScalar(k) }));
    m.position.set(x, y, z); m.lookAt(0, 0, 0); scene.add(m);
  };
  scene.add(new Mesh(new SphereGeometry(60, 24, 12), new MeshBasicMaterial({ color: 0x0c1a16, side: BackSide })));
  lamp(34, 5, 0, 26, 18, 0xffd9a0, 9); lamp(20, 3, 0, 12, 34, 0xffe8c8, 4);
  for (const s of [-1, 1]) { lamp(3, 26, s * 26, 6, 16, 0xffc070, 6); lamp(2, 20, s * 14, 4, 30, 0xfff0d8, 3); lamp(5, 22, s * 30, 0, -10, 0x1fae83, 2.4); }
  lamp(60, 8, 0, -20, 20, 0x0a4a38, 1.6); lamp(16, 3, 0, 20, -28, 0xffcf88, 4);
  const gen = new PMREMGenerator(renderer), target = gen.fromScene(scene, 0.02);
  gen.dispose(); scene.traverse((o) => { if (o instanceof Mesh) { o.geometry.dispose(); (o.material as MeshBasicMaterial).dispose(); } });
  return target;
}
