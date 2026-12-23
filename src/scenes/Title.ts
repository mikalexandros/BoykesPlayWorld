import { AdditiveBlending, BufferGeometry, Color, Float32BufferAttribute, Group, Mesh, Raycaster, ShaderMaterial, SphereGeometry, Vector2, type PerspectiveCamera } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { merge, part } from '../world/geo';
import { gloss, shared } from '../world/materials';
import { PAL } from '../world/palette';
import fontData from '../assets/title-font.json';
import { balloon } from './balloon';

const font = new Font(fontData as unknown as FontData);
const mix = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), t).getHex();

interface Word {
  text: string; size: number;
  /** Verloop van onder naar boven. */
  tones: number[];
  /** Per letter: maat, hoogte en draaiing, zodat het woord danst in plaats van in het gelid staat. */
  dance: [scale: number, lift: number, tilt: number][];
}
const WORDS: Word[] = [
  { text: 'boykes', size: 1.16, tones: [mix(PAL.rose[0], PAL.orchid[0], 0.25), mix(PAL.rose[0], PAL.rose[1], 0.45), PAL.coral[1], PAL.apricot[1]], dance: [[1.1, 0, 0.07], [0.98, 0.02, -0.03], [1, 0.05, 0.05], [1.04, 0, -0.05], [0.96, 0.03, 0.04], [1.04, 0, -0.06]] },
  { text: 'Play', size: 1.5, tones: [mix(PAL.coral[0], PAL.coral[1], 0.3), PAL.apricot[0], PAL.gold[1], mix(PAL.gold[1], PAL.gold[2], 0.5)], dance: [[1.06, 0, 0.06], [1, 0.02, -0.04], [1, -0.02, 0.05], [1.03, 0.05, -0.05]] },
  { text: 'World', size: 1.24, tones: [PAL.lilac[0], PAL.sky[0], PAL.lagoon[1], mix(PAL.mint[1], PAL.lagoon[1], 0.25)], dance: [[1.1, 0, 0.05], [1, 0.02, -0.05], [0.98, 0.03, 0.05], [1.03, 0, -0.04], [1.06, 0.02, -0.07]] },
];

/** Snoepglas-glazuur met een lichte bovenkant; en gepolijst goud voor de rand erachter. */
const CANDY = gloss(0.2, 0, { rim: 0.3, glow: 0.12, colorGLSL: 'diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.,.96,.88), smoothstep(.45,1.,vWN.y)*.3) * mix(vec3(.80,.62,.86), vec3(1.), smoothstep(-1.,.15,vWN.y));' });
const RIM = gloss(0.3, 0.75, { rim: 0.5, glow: 0.32 });
CANDY.fog = RIM.fog = false;

const ball = new SphereGeometry(1, 24, 16);
/** Parel, bloesem en schelp: elk hoort bij één letter en ligt op een vaste plek ten opzichte van zijn omtrek. */
const pearl = (x: number, y: number, z: number, r: number) => part(ball, PAL.orchid[2], PAL.pearl, { p: [x, y, z], s: r });
function blossom(x: number, y: number, z: number, r: number): BufferGeometry[] {
  return [...Array.from({ length: 5 }, (_, i) => {
    const a = (i / 5) * Math.PI * 2 + 0.3;
    return part(ball, PAL.rose[1], PAL.rose[2], { p: [x + Math.cos(a) * r * 0.62, y + Math.sin(a) * r * 0.62, z], r: [0, 0, a], s: [r * 0.5, r * 0.43, r * 0.24] });
  }), part(ball, PAL.gold[0], PAL.gold[2], { p: [x, y, z + r * 0.16], s: [r * 0.3, r * 0.3, r * 0.22] })];
}
function shell(x: number, y: number, z: number, r: number, tilt: number): BufferGeometry[] {
  return [...Array.from({ length: 7 }, (_, i) => {
    const a = (i - 3) * 0.36, l = r * (1 - Math.abs(i - 3) * 0.07), t = a + tilt;
    return part(ball, PAL.apricot[0], i % 2 ? PAL.pearl : PAL.apricot[2], { p: [x + Math.sin(t) * l * 0.55, y + Math.cos(t) * l * 0.55, z], r: [0, 0, -t], s: [r * 0.17, l * 0.56, r * 0.2] });
  }), pearl(x - Math.sin(tilt) * r * 0.02, y - r * 0.02, z + r * 0.06, r * 0.2)];
}

interface Letter { mesh: Group; x: number; y: number; arc: number; lean: number; hop: number; tilt: number; i: number }

/** 3D-titel die aan de camera hangt. Letters vallen binnen, deinen mee en springen op als je ze aanraakt. */
export class Title extends Group {
  private letters: Letter[] = [];
  private words: { group: Group; width: number; letters: Letter[] }[] = [];
  private ray = new Raycaster();
  private shown = 0;
  /** Telt elke opkomst en aftocht, zodat een oudere animatie de letters loslaat. */
  private run = 0;
  private dust: ShaderMaterial;

  constructor() {
    super();
    let i = 0;
    for (const w of WORDS) {
      const group = new Group(), letters: Letter[] = [], tones = w.tones.map((c) => new Color(c));
      let x = 0;
      [...w.text].forEach((ch, k) => {
        const [scale, lift, tilt] = w.dance[k], size = w.size * scale;
        const { face, rim, width } = buildLetter(ch, size, tones, w.text);
        const mesh = new Group();
        mesh.add(new Mesh(face, CANDY), new Mesh(rim, RIM));
        const l: Letter = { mesh, x: x + width / 2, y: lift * w.size, arc: 0, lean: 0, hop: 0, tilt, i: i++ };
        letters.push(l); group.add(mesh);
        x += width + 0.05 * w.size;
      });
      x -= 0.05 * w.size;
      for (const l of letters) l.x -= x / 2;
      this.letters.push(...letters); this.words.push({ group, width: x, letters });
      this.add(group);
    }
    const dust = makeDust(); this.dust = dust.material as ShaderMaterial; this.add(dust);
    this.visible = false;
  }

  /** Eén regel op brede schermen, drie gestapelde regels op smalle; in beide gevallen op een flauwe boog. */
  layout(camera: PerspectiveCamera) {
    const d = 12, h = 2 * d * Math.tan((camera.fov * Math.PI) / 360), w = h * camera.aspect, [a, b, c] = this.words, stacked = camera.aspect < 1.15;
    const bend = stacked ? 0.045 : 0.011;
    if (stacked) {
      a.group.position.set(-0.35, 2.3, 0); b.group.position.set(0.1, 0.85, 0.3); c.group.position.set(0.05, -0.55, 0);
      const s = Math.min((w * 0.86) / (Math.max(a.width, c.width) + 0.5), (h * 0.32) / 4.3);
      this.scale.setScalar(s); this.position.set(0, h * 0.5 - s * 3.6 - h * 0.035, -d);
    } else {
      const gap = 0.2, total = a.width + b.width + c.width + gap * 2;
      a.group.position.set(-total / 2 + a.width / 2, 0.12, 0); b.group.position.set(a.group.position.x + a.width / 2 + gap + b.width / 2, -0.06, 0.3); c.group.position.set(total / 2 - c.width / 2, 0.08, 0);
      const s = Math.min((w * 0.84) / total, (h * 0.23) / 1.5);
      this.scale.setScalar(s); this.position.set(0, h * 0.5 - s * 1.62 - h * 0.045, -d);
    }
    for (const word of this.words) for (const l of word.letters) {
      const x = l.x + (stacked ? 0 : word.group.position.x);
      l.arc = -bend * x * x; l.lean = -2 * bend * x;
    }
    this.dust.uniforms.uSpan.value.set(stacked ? 2.6 : 5.6, stacked ? 2.6 : 1.3);
    this.rotation.x = 0.06;
  }

  async show(tl: Timeline) {
    const run = ++this.run, fresh = !this.visible;
    this.visible = true; this.shown = 1;
    if (reducedMotion()) { for (const l of this.letters) l.hop = 0; return; }
    await Promise.all(this.letters.map(async (l) => {
      const from = fresh ? (l.hop = 9) : l.hop;
      await tl.wait(0.055 * l.i);
      await tl.tween(0.85, (t) => { if (run === this.run) l.hop = (1 - t) * from; }, ease.bounce);
    }));
  }
  async hide(tl: Timeline) {
    if (!this.shown) return;
    this.shown = 0;
    const run = ++this.run, from = this.letters.map((l) => l.hop);
    if (!reducedMotion()) await tl.tween(0.45, (t) => { if (run === this.run) this.letters.forEach((l, i) => { l.hop = from[i] + (9 - from[i]) * t; }); }, (t) => t * t * t);
    if (run === this.run) this.visible = false;
  }

  /** Aanraking (NDC). Geeft true als er een letter is geraakt. */
  poke(p: Vector2, camera: PerspectiveCamera, tl: Timeline) {
    if (!this.shown) return false;
    this.ray.setFromCamera(p, camera);
    const hit = this.ray.intersectObjects(this.letters.map((l) => l.mesh), true)[0], l = hit && this.letters.find((k) => k.mesh === hit.object.parent);
    if (!l || l.hop > 0.01) return false;
    const run = this.run;
    tl.tween(0.55, (t) => { if (run === this.run) l.hop = Math.sin(t * Math.PI) * 0.55 * (1 - t * 0.3); l.mesh.rotation.y = ease.out(t) * Math.PI * 2; }, ease.linear);
    return true;
  }

  update(time: number) {
    if (!this.visible) return;
    this.dust.uniforms.uShow.value += ((this.shown && this.letters.at(-1)!.hop < 1 ? 1 : 0) - this.dust.uniforms.uShow.value) * 0.05;
    for (const l of this.letters) {
      l.mesh.position.set(l.x, l.y + l.arc + l.hop + Math.sin(time * 1.3 + l.i * 0.55) * 0.035, (l.i % 2) * 0.012);
      l.mesh.rotation.z = l.tilt + l.lean + Math.sin(time * 1.1 + l.i) * 0.014;
      l.mesh.rotation.x = Math.sin(time * 1.3 + l.i * 0.4) * 0.05;
    }
  }
}

/** Eén letter: bolle glazen voorkant op een parelmoeren kraag, met daaromheen een gouden rand die ook de achterkant sluit. */
function buildLetter(ch: string, size: number, tones: Color[], word: string) {
  const shapes = font.generateShapes(ch, size), tint = new Color(), low = new Color(mix(PAL.orchid[1], PAL.shell, 0.45)), high = new Color(PAL.pearl), gold = [new Color(PAL.gold[0]), new Color(PAL.gold[2])];
  const top = size * 0.74, sky = (y: number) => Math.min(0.999, Math.max(0, (y + 0.06 * size) / top)) * (tones.length - 1);
  const face = balloon(shapes, { step: 0.024 * size, tint, z: 0.03,
    profile: (r) => [r * 0.95, 0.95],
    color: (_x, y, _r, c) => { const t = sky(y), n = Math.floor(t); c.lerpColors(tones[n], tones[n + 1], t - n); } });
  const plate = (H: number, q: number) => (r: number): [number, number] => { const e = Math.exp(-r * q); return [H * (1 - e), H * q * e]; };
  const collar = balloon(shapes, { step: 0.032 * size, grow: 0.052 * size, tint, z: -0.03, profile: plate(0.05, 22), color: (_x, _y, r, c) => { c.lerpColors(high, low, Math.min(1, r / (0.12 * size)) ** 2); } });
  const rim = balloon(shapes, { step: 0.034 * size, grow: 0.086 * size, tint, z: -0.115, depth: 0.15, profile: plate(0.04, 22), color: (_x, y, _r, c) => { c.lerpColors(gold[0], gold[1], Math.min(1, Math.max(0, y / top))); } });
  face.computeBoundingBox();
  const b = face.boundingBox!, width = b.max.x - b.min.x, cx = b.min.x + width / 2, cy = (b.min.y + b.max.y) / 2;
  const extra = word === 'boykes' && ch === 'o' ? [pearl(cx, cy, 0.04, 0.12)]
    : word === 'World' && ch === 'o' ? blossom(cx, cy, 0.12, 0.2)
    : ch === 'W' ? shell(b.max.x - 0.04, 0.02, 0.2, 0.3, 0.3) : [];
  const candy = merge([face, collar, ...extra]).translate(-cx, 0, 0);
  rim.translate(-cx, 0, 0);
  return { face: candy, rim, width };
}

/** Een handvol lichtvonkjes die traag langs de letters opstijgen. */
function makeDust(): Mesh {
  const n = 26, pos: number[] = [], uv: number[] = [], seed: number[] = [], idx: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = Math.random() * 2 - 1, b = Math.random(), c = Math.random();
    for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { pos.push(0, 0, 0); uv.push(x, y); seed.push(a, b, c); }
    idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setAttribute('seed', new Float32BufferAttribute(seed, 3)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uSpan: { value: new Vector2(5, 1) }, uShow: { value: 0 } },
    vertexShader: `attribute vec3 seed; uniform float uTime, uShow; uniform vec2 uSpan; varying vec2 vUv; varying float vA; varying vec3 vC;
      void main(){ vUv = uv; float t = fract(uTime*(.035+.03*seed.z) + seed.y);
        vec3 p = vec3(seed.x*uSpan.x + sin(uTime*.4+seed.z*20.)*.22, mix(-.6,1.5,t)*uSpan.y + .3, .55);
        vA = sin(t*3.1416) * (.55+.45*sin(uTime*2.+seed.y*40.)) * uShow; vC = mix(vec3(1.,.86,.55), vec3(1.,.8,.92), step(.6,seed.z));
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p.xy + uv*(.07+.13*seed.z*seed.z), p.z, 1.); }`,
    fragmentShader: `varying vec2 vUv; varying float vA; varying vec3 vC;
      void main(){ float r = length(vUv), ray = max(0., 1.-abs(vUv.x)*9.) * max(0.,1.-abs(vUv.y)) + max(0., 1.-abs(vUv.y)*9.) * max(0.,1.-abs(vUv.x));
        float a = (pow(max(0.,1.-r), 3.) + ray*.7) * vA; gl_FragColor = vec4(mix(vC, vec3(1.), a*.6) * a, 1.); }`,
  }));
  m.frustumCulled = false; m.renderOrder = 5; m.raycast = () => {};
  return m;
}
