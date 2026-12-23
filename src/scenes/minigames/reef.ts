import { Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector3, type BufferGeometry, type PerspectiveCamera } from 'three';
import type { Actor } from '../../characters/Actor';
import type { Engine, Pose } from '../../core/Engine';
import { ease, type Timeline } from '../../core/tween';
import { merge } from '../../world/geo';
import { GLSL_NOISE, shared } from '../../world/materials';
import { blend, put, PORCELAIN, smooth, tube, type V3 } from '../../world/models/craft';
import { PAL } from '../../world/palette';

/** Gedeeld gereedschap van Parelmikken en Kokosvangen: kadrering, schuimranden, punten in deeg en de slotscène. */
export type Hues = readonly [deep: number, full: number, light: number];

/** Kleurfamilie rond de hoofdkleur van een personage; diep neigt naar pruim, licht naar parel. */
export function hues(color: string): Hues {
  const c = new Color(color), mix = (to: number, t: number) => c.clone().lerp(new Color(to), t).getHex();
  return [mix(PAL.plum, 0.32), mix(PAL.pearl, 0.1), mix(PAL.pearl, 0.6)];
}

/** Randen van het scherm (in pixels) waar niets belangrijks mag staan. */
interface Insets { top: number; bottom: number; left?: number; right?: number }
/** Vrij gebied tussen de standen bovenaan en de knoppen onderaan. */
export const playArea = (): Insets => ({ top: Math.min(84, innerHeight * 0.18), bottom: Math.min(innerWidth < innerHeight ? 158 : 128, innerHeight * 0.28), left: 6, right: 6 });

/** Dichtstbijzijnde camera met vaste hoek die alle punten binnen het vrije gebied houdt, op elk schermformaat. */
export function frame(camera: PerspectiveCamera, points: readonly Vector3[], pitch: number, { top, bottom, left = 0, right = 0 }: Insets): Pose {
  const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * camera.aspect, s = Math.sin(pitch), c = Math.cos(pitch);
  const T = tv * (1 - 2 * top / innerHeight), B = tv * (1 - 2 * bottom / innerHeight), L = th * (1 - 2 * left / innerWidth), R = th * (1 - 2 * right / innerWidth);
  let r = -1e9, l = 1e9, t = -1e9, b = 1e9;
  // u = rechts, v = omhoog, w = van de camera af
  for (const p of points) {
    const v = p.y * c - p.z * s, w = -p.y * s - p.z * c;
    r = Math.max(r, p.x - R * w); l = Math.min(l, p.x + L * w); t = Math.max(t, v - T * w); b = Math.min(b, v + B * w);
  }
  const d = Math.max((r - l) / (L + R), (t - b) / (T + B)), x = (r - R * d + l + L * d) / 2, v = (t - T * d + b + B * d) / 2;
  const at = (w: number) => new Vector3(x, v * c - w * s, -v * s - w * c);
  let mid = 0; for (const p of points) mid += (-p.y * s - p.z * c) / points.length;
  return { pos: at(-d), look: at(mid) };
}

const foamMaterial = () => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime },
  vertexShader: 'varying vec2 vP; varying vec2 vS; varying vec2 vW; void main(){ vP=position.xz; vS=vec2(length(modelMatrix[0].xyz),length(modelMatrix[2].xyz)); vec4 w=modelMatrix*vec4(position,1.); vW=w.xz; gl_Position=projectionMatrix*viewMatrix*w; }',
  fragmentShader: `varying vec2 vP; varying vec2 vS; varying vec2 vW; uniform float uTime; ${GLSL_NOISE}
    void main(){
      // Afstand in meters tot de rand (superellips met straal 1), zodat schuim overal even breed is
      float r=pow(pow(abs(vP.x),2.6)+pow(abs(vP.y),2.6),1./2.6); vec2 g=normalize(vP/vS+1e-5);
      float d=(r-1.)*length(vP*vS)/max(r,.01); d=mix(d,(r-1.)*min(vS.x,vS.y),.35);
      float n=vn(vW*1.5+uTime*.25), m=vn(vW*3.1-uTime*.2);
      float e=d-.16-.07*sin(uTime*.9+vW.x*.5)-(n*.7+m*.3-.5)*.34, fw=max(fwidth(e),.02);
      float edge=1.-smoothstep(-fw,fw,e), halo=(1.-smoothstep(0.,.95,e))*(1.-edge);
      float roll=fract(uTime*.11+n*.25), wave=(1.-smoothstep(.03,.03+fw+.05,abs(d-.35-roll*1.05-(m-.5)*.3)))*sin(roll*3.1416)*smoothstep(.3,.6,n);
      vec3 c=mix(vec3(.62,1.,.90),mix(vec3(1.,.94,.92),vec3(1.),n),max(edge,wave));
      float a=max(max(edge*.96,wave*.75),halo*.42); if(a<.01) discard; gl_FragColor=vec4(c,a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
let foam: { geo: BufferGeometry; mat: ShaderMaterial } | undefined;
/** Schuimrand op de waterlijn rond iets met halve maten rx bij rz. */
export function foamRing(x: number, z: number, rx: number, rz: number): Mesh {
  foam ??= { geo: new PlaneGeometry(3.4, 3.4).rotateX(-Math.PI / 2), mat: foamMaterial() };
  const m = new Mesh(foam.geo, foam.mat);
  m.position.set(x, 0.05, z); m.scale.set(rx, 1, rz); m.renderOrder = 2;
  return m;
}

/** Cijfers en tekens als deegrollen, hoogte 1. */
const GLYPH: Record<string, { w: number; lines: V3[][] }> = {
  '+': { w: 0.5, lines: [[[0, 0.48, 0], [0.25, 0.5, 0], [0.5, 0.48, 0]], [[0.25, 0.24, 0], [0.26, 0.5, 0], [0.25, 0.74, 0]]] },
  '-': { w: 0.42, lines: [[[0, 0.47, 0], [0.21, 0.5, 0], [0.42, 0.47, 0]]] },
  1: { w: 0.26, lines: [[[0, 0.78, 0], [0.13, 0.88, 0], [0.24, 1, 0], [0.26, 0.5, 0], [0.24, 0, 0]]] },
  2: { w: 0.52, lines: [[[0.01, 0.76, 0], [0.12, 0.96, 0], [0.36, 0.98, 0], [0.5, 0.76, 0], [0.38, 0.46, 0], [0.02, 0.03, 0], [0.26, 0.02, 0], [0.54, 0.04, 0]]] },
  3: { w: 0.5, lines: [[[0.02, 0.88, 0], [0.24, 1, 0], [0.45, 0.82, 0], [0.38, 0.6, 0], [0.18, 0.54, 0], [0.4, 0.47, 0], [0.51, 0.24, 0], [0.32, 0.01, 0], [0.01, 0.1, 0]]] },
};
const TINT: Record<string, { face: readonly number[]; shade: readonly number[] }> = {
  '+1': { face: [PAL.apricot[0], PAL.apricot[1], PAL.apricot[2]], shade: [0x7a3450, 0x9a4a52] },
  '+2': { face: [PAL.lagoon[1], PAL.mint[2], 0xffffff], shade: [PAL.lagoon[0], PAL.mint[0]] },
  '+3': { face: [PAL.gold[1], PAL.gold[2], 0xffffff], shade: [PAL.rose[0], PAL.coral[0]] },
  '-2': { face: [PAL.orchid[0], PAL.orchid[1], PAL.orchid[2]], shade: [PAL.plum, 0x6c2a78] },
};
const words = new Map<string, BufferGeometry>();
function word(text: string): BufferGeometry {
  const known = words.get(text); if (known) return known;
  const { face, shade } = TINT[text], glyphs = [...text].map((c) => GLYPH[c]), gap = 0.44, total = glyphs.reduce((a, g) => a + g.w, 0) + gap * (text.length - 1), parts: BufferGeometry[] = [];
  let x = -total / 2;
  for (const g of glyphs) {
    for (const line of g.lines) {
      const pts = smooth(line.map(([a, b]) => [a + x, b - 0.5, 0]), line.length * 4);
      for (const back of [true, false]) parts.push(put(tube(pts, back ? 0.215 : 0.125, (_, t) => blend(back ? shade : face, pts[Math.round(t * (pts.length - 1))][1] + 0.5), { sides: 9, flat: back ? 0.6 : 1 }), { p: [0, 0, back ? -0.13 : 0.03] }));
    }
    x += g.w + gap;
  }
  const g = merge(parts); words.set(text, g);
  return g;
}
export type PopText = '+1' | '+2' | '+3' | '-2';

/** Opspringende punten: per plek één cijfer dat hergebruikt wordt. */
export class Pops extends Group {
  private pops = [] as { mesh: Mesh; age: number; from: Vector3; size: number }[];
  constructor(seats: number) {
    super();
    for (let i = 0; i < seats; i++) { const mesh = new Mesh(word('+1'), PORCELAIN); mesh.visible = false; this.pops.push({ mesh, age: 9, from: new Vector3(), size: 1 }); this.add(mesh); }
  }
  show(seat: number, text: PopText, x: number, y: number, z: number, size = 0.8) {
    const p = this.pops[seat]; p.mesh.geometry = word(text); p.from.set(x, y, z); p.size = size; p.age = 0; p.mesh.visible = true;
  }
  update(dt: number, camera: PerspectiveCamera) {
    for (const p of this.pops) {
      if (!p.mesh.visible) continue;
      p.age += dt;
      const t = p.age / 1.05;
      if (t >= 1) { p.mesh.visible = false; continue; }
      p.mesh.position.copy(p.from); p.mesh.position.y += ease.out(Math.min(1, t * 1.6)) * 0.55;
      p.mesh.quaternion.copy(camera.quaternion); p.mesh.rotateZ(Math.sin(t * 9) * 0.1 * (1 - t));
      p.mesh.scale.setScalar(Math.max(0.01, p.size * ease.back(Math.min(1, t * 4)) * (1 - ease.inOut(Math.max(0, (t - 0.72) / 0.28)))));
    }
  }
}

/** Slotscène: zodra de uitslag de winnaar laat juichen, komt de camera dichtbij, naast of onder de uitslagkaart. */
export class Finale {
  private shown = false;
  constructor(private engine: Engine, private actors: readonly Actor[], private tl: Timeline) {}
  /** Alleen aanroepen als het spel klaar is. */
  update() {
    if (this.shown) return;
    const w = this.actors.find((a) => a.mood === 'cheer');
    if (!w) return;
    this.shown = true;
    const box = (h: number, { x, y, z } = w.position) => [-1.25, 1.25].flatMap((s) => [new Vector3(x + s, y - 0.25, z), new Vector3(x + s, y + h, z)]);
    void this.engine.fly(1.1, () => {
      const card = 260, wide = innerWidth > innerHeight;
      return wide ? frame(this.engine.camera, box(3.5), 0.12, { top: innerHeight * 0.14, bottom: innerHeight * 0.06, left: 12, right: innerWidth / 2 + Math.min(card, innerWidth * 0.3) })
        : frame(this.engine.camera, box(2.9), 0.16, { top: innerHeight / 2 + 150, bottom: 14 });
    }, 0, this.tl);
  }
}
