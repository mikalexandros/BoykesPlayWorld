import { Color, ConeGeometry, Group, IcosahedronGeometry, LatheGeometry, Mesh, TorusGeometry, Vector2, Vector3, type BufferGeometry, type CanvasTexture } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { pillow } from '../../scenes/shapes';
import { drawn } from '../kit';
import { hull, ink, Kit, POP, type V3 } from './ink';
import type { Kind } from './sim';

/** De ballonnen. Oorsprong bij de tuit, ongeveer twee breed op schaal 1. Kleur, patroon, gezicht en gebibber zitten in de shader. */
export interface Rubber { main: number; second: number; pattern: number }
const TAU = Math.PI * 2;

const ball = (detail: number) => mergeVertices(new IcosahedronGeometry(1, detail).deleteAttribute('uv').deleteAttribute('normal'), 1e-3);
/** Bol met gladde normalen, uitgerekt tot een ellipsoïde. */
const orb = (kit: Kit, color: number, p: V3, s: V3, r: V3 = [0, 0, 0], detail = 3) => { const g = ball(detail); g.computeVertexNormals(); kit.add(g, color, p, r, s); };

/** Straal per hoek van een ster met ronde punten; de eerste punt wijst omhoog. */
const star = (a: number) => { const m = TAU / 5, d = Math.abs(((a - Math.PI / 2 + m * 10.5) % m) - m / 2) / (m / 2); return 1.06 - 0.5 * (Math.sqrt(d * d + 0.035) - 0.187) ** 0.9; };
/** Straal per hoek van een hart, uitgelezen uit de bekende hartkromme. */
const heart = (() => {
  const table = Array.from({ length: 721 }, (_, i) => { const t = i / 720 * TAU, x = 16 * Math.sin(t) ** 3, y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t) + 1.5; return [Math.atan2(y, x), Math.hypot(x, y) / 15.2]; }).sort((a, b) => a[0] - b[0]);
  return (a: number) => { const w = Math.atan2(Math.sin(a), Math.cos(a)); let lo = 0, hi = table.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (table[m][0] < w) lo = m; else hi = m; } return (table[lo][1] + table[hi][1]) / 2; };
})();

const MAIN = 0xffffff, SECOND = 0x000000;
/** Vormen; wit wordt de hoofdkleur met patroon, zwart de tweede kleur. */
const SHAPES: Record<Kind, { build: (k: Kit) => void; face: V3 }> = {
  round: { face: [0, 1.16, 0.74], build: (k) => {
    const profile = Array.from({ length: 33 }, (_, i) => { const t = i / 32, a = t * Math.PI; return new Vector2(Math.max(0.0001, Math.sin(a) * (0.62 + 0.38 * Math.min(1, t * 1.9)) + (t < 0.12 ? 0.1 * (1 - t / 0.12) : 0)), 0.06 + (1 - Math.cos(a)) * 1.06); });
    k.add(new LatheGeometry(profile, 48), MAIN);
  } },
  star: { face: [0, 0.86, 0.62], build: (k) => { k.add(pillow(star, 0.56, 90, 10), MAIN, [0, 0.86, 0], [0, 0, 0], 1.12); } },
  heart: { face: [0, 1.12, 0.66], build: (k) => { k.add(pillow(heart, 0.62, 96, 10), MAIN, [0, 1.02, 0]); } },
  rabbit: { face: [0, 0.92, 0.66], build: (k) => {
    orb(k, MAIN, [0, 0.92, 0], [0.95, 0.88, 0.84], [0, 0, 0], 7);
    for (const s of [-1, 1]) { orb(k, MAIN, [s * 0.42, 2.02, -0.05], [0.25, 0.66, 0.2], [0, 0, -s * 0.2]); orb(k, POP.pink, [s * 0.42, 2.02, 0.1], [0.13, 0.46, 0.1], [0, 0, -s * 0.2]); }
    orb(k, SECOND, [0, 0.16, 0.2], [0.42, 0.2, 0.42]);
  } },
  fish: { face: [0, 1.0, 0.7], build: (k) => {
    orb(k, MAIN, [0, 1, 0], [0.96, 0.92, 0.9], [0, 0, 0], 7);
    for (const s of [-1, 1]) { orb(k, SECOND, [s * 1.12, 0.98, -0.1], [0.34, 0.24, 0.07], [0, 0, s * 0.55]); orb(k, SECOND, [s * 1.06, 0.72, -0.1], [0.26, 0.16, 0.06], [0, 0, -s * 0.3]); }
    orb(k, SECOND, [0, 2.0, -0.05], [0.12, 0.3, 0.3]);
    const dir = new Vector3();
    for (let i = 0; i < 26; i++) { // Stekels volgens een gulden spiraal, maar nooit voor het gezicht
      const y = 1 - (i + 0.5) / 13, a = i * 2.39996, r = Math.sqrt(1 - y * y); dir.set(Math.cos(a) * r, y, Math.sin(a) * r);
      if ((dir.z > 0.55 && Math.abs(dir.y) < 0.62) || y < -0.85) continue;
      const g = new ConeGeometry(0.085, 0.24, 6); g.rotateX(Math.PI / 2); g.lookAt(dir); k.add(g, SECOND, [dir.x * 1.03, 1 + dir.y * 0.99, dir.z * 0.97]);
    }
  } },
};
const geometries = (): Record<Kind, BufferGeometry> => Object.fromEntries(Object.entries(SHAPES).map(([id, s]) => {
  const k = new Kit(); s.build(k);
  k.add(new LatheGeometry([[0.02, 0.26], [0.13, 0.24], [0.1, 0.06], [0.19, -0.05]].map(([x, y]) => new Vector2(x, y)), 20), MAIN).add(new TorusGeometry(0.17, 0.045, 8, 20), MAIN, [0, -0.04, 0], [Math.PI / 2, 0, 0]);
  return [id, k.build()];
})) as Record<Kind, BufferGeometry>;

/** Gezichten naast elkaar: stoer, onzeker, paniek, opgelucht. */
export const FACE = { cool: 0, uneasy: 1, panic: 2, relief: 3 } as const;
function faces() {
  return drawn(1024, 256, (g) => {
    g.lineJoin = g.lineCap = 'round'; g.strokeStyle = '#120d1c';
    const eye = (x: number, y: number, rx: number, ry: number, px: number, py: number, pr: number) => { g.lineWidth = 9; g.fillStyle = '#fff'; g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = '#120d1c'; g.beginPath(); g.arc(x + px, y + py, pr, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + px - pr * 0.3, y + py - pr * 0.35, pr * 0.34, 0, TAU); g.fill(); };
    const line = (w: number, ...p: number[]) => { g.lineWidth = w; g.beginPath(); g.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i], p[i + 1]); g.stroke(); };
    // Stoer: schuine wenkbrauwen en een brede grijns
    eye(80, 104, 27, 34, 6, 5, 15); eye(176, 104, 27, 34, -6, 5, 15); line(13, 44, 66, 104, 78); line(13, 212, 66, 152, 78);
    g.lineWidth = 9; g.fillStyle = '#fff'; g.beginPath(); g.moveTo(74, 164); g.quadraticCurveTo(128, 176, 182, 164); g.quadraticCurveTo(176, 222, 128, 222); g.quadraticCurveTo(80, 222, 74, 164); g.closePath(); g.fill(); g.stroke(); line(7, 128, 172, 128, 218); line(7, 82, 192, 174, 192);
    // Onzeker: grote ogen omhoog, golvende mond, zweetdruppel
    g.translate(256, 0); eye(78, 100, 33, 40, 0, -10, 15); eye(178, 100, 33, 40, 0, -10, 15); line(12, 42, 58, 88, 40); line(12, 214, 58, 168, 40);
    g.lineWidth = 12; g.beginPath(); g.moveTo(80, 190); g.bezierCurveTo(98, 164, 112, 214, 128, 190); g.bezierCurveTo(144, 164, 158, 214, 176, 190); g.stroke();
    // Paniek: wijd open ogen met speldenprikpupillen en opeengeklemde tanden
    g.translate(256, 0); eye(72, 94, 44, 52, 4, 2, 9); eye(184, 94, 44, 52, -4, 2, 9); line(12, 30, 44, 74, 22); line(12, 226, 44, 182, 22);
    g.lineWidth = 9; g.fillStyle = '#fff'; g.beginPath(); g.roundRect(58, 166, 140, 58, 24); g.fill(); g.stroke(); line(6, 62, 195, 194, 195); for (const x of [92, 128, 164]) line(6, x, 168, x, 222);
    // Opgelucht: ogen dicht, tevreden lach en blosjes
    g.translate(256, 0); g.fillStyle = '#ff7f9d'; for (const x of [44, 212]) { g.beginPath(); g.ellipse(x, 152, 26, 17, 0, 0, TAU); g.fill(); }
    g.lineWidth = 13; for (const x of [80, 176]) { g.beginPath(); g.arc(x, 118, 27, Math.PI * 1.1, Math.PI * 1.9); g.stroke(); } g.beginPath(); g.arc(128, 150, 40, Math.PI * 0.12, Math.PI * 0.88); g.stroke();
  });
}

const HEAD = /* glsl */ `uniform float uJelly, uSway, uDanger, uFill, uFace, uPattern; uniform vec3 uMain, uSecond, uFaceAt; uniform sampler2D uFaces;`;
const MOVE = /* glsl */ `{ float up = smoothstep(0., .5, p.y);
  p.xz *= 1. + uJelly * sin(p.y*3.4 - uTime*13.) * .09 * up; p.y *= 1. + uJelly * .05 * sin(uTime*13.);
  p += normalize(n) * uDanger * uDanger * .03 * sin(uTime*64. + p.y*8. + p.x*6.) * up; p.x += uSway * p.y * p.y * .22; }`;
const LOOK = /* glsl */ `if (min(c.r, min(c.g, c.b)) > .98) {
    c = uMain; vec2 q = vP.xy - uFaceAt.xy; float e = 1.;
    if (uPattern < .5) { float z = abs(fract(vP.x*1.5 + .25*sign(vP.z)) - .5) * 2.; e = vP.y - .42 - .42*z; }
    else if (uPattern < 1.5) { e = abs(fract(vP.y*1.9 + .1*sin(vP.x*8.)) - .5) - .19; e *= .5; }
    else if (uPattern < 2.5) { e = (abs(fract(vP.y*1.75 + .12) - .5) - .2) * .55; }
    else { vec2 g = vP.xy * 2.6; g.x += .5 * mod(floor(g.y), 2.); vec2 i = floor(g); e = (length(fract(g) - .5) - .2 - .16*fract(sin(dot(i, vec2(12.9, 78.2)))*43758.5)) * .4; }
    e = max(e, uFaceAt.z - length(q * vec2(1., 1.12))); float w = fwidth(e) + .004;
    c = mix(uSecond, c, smoothstep(-w, w, e)); c = mix(vec3(.006,.004,.012), c, smoothstep(.012, .012 + w*1.5, abs(e)));
    c = mix(c, min(vec3(1.), c * 1.2 + .1), uFill * .45);
    // Rek: bleke scheuren die vanaf de tuit omhoog kruipen
    float a = atan(vP.x, vP.y - .2) * 5.5 + .5 * sin(vP.y*9.) + .22 * sin(vP.y*23. + vP.x*9.), crack = abs(fract(a) - .5), reach = uDanger * 2.6 - vP.y - .35 * fract(sin(floor(a)*7.13)*91.7);
    c = mix(c, vec3(1.), (1. - smoothstep(.05, .085, crack / max(.15, reach))) * smoothstep(.0, .12, reach) * smoothstep(.5, .62, uDanger));
    c = mix(c, vec3(1.), .42 * smoothstep(.5, .6, uDanger) * smoothstep(.35, .8, .5 + .5 * sin(uTime * 15.)));
  } else if (max(c.r, max(c.g, c.b)) < .02) c = uSecond;
  if (vP.z > 0.) { vec2 f = (vP.xy - uFaceAt.xy) / (uFaceAt.z * 1.7) + .5; if (f.x > 0. && f.x < 1. && f.y > 0. && f.y < 1.) { vec4 t = texture2D(uFaces, vec2((f.x*.97 + .015 + uFace) * .25, f.y)); c = mix(c, t.rgb / max(t.a, .001), t.a * step(.05, n.z)); } }`;

/** Gedeelde geometrie en gezichten voor alle ballonnen in één potje. */
export class BalloonFactory {
  private shapes = geometries(); private faceMap: CanvasTexture = faces().map;
  make(rubber: Rubber) { return new BalloonMesh(this.shapes, this.faceMap, rubber); }
  dispose() { for (const g of Object.values(this.shapes)) g.dispose(); this.faceMap.dispose(); }
}

/** Straal bij een aantal punten: eerst snel groter, later trager, zoals een echte ballon. */
export const radius = (points: number) => 0.3 + 1.42 * (Math.max(0, points) / 330) ** 0.62;

export class BalloonMesh extends Group {
  readonly u: { uJelly: { value: number }; uSway: { value: number }; uDanger: { value: number }; uFill: { value: number }; uFace: { value: number }; uPattern: { value: number }; uMain: { value: Color }; uSecond: { value: Color }; uFaceAt: { value: Vector3 }; uFaces: { value: CanvasTexture } };
  readonly skin: Mesh; private line: Mesh;
  constructor(private shapes: Record<Kind, BufferGeometry>, faceMap: CanvasTexture, rubber: Rubber) {
    super();
    this.u = { uJelly: { value: 0 }, uSway: { value: 0 }, uDanger: { value: 0 }, uFill: { value: 0 }, uFace: { value: 0 }, uPattern: { value: rubber.pattern }, uMain: { value: new Color(rubber.main) }, uSecond: { value: new Color(rubber.second) }, uFaceAt: { value: new Vector3() }, uFaces: { value: faceMap } };
    const o = { uniforms: this.u, head: HEAD, move: MOVE };
    this.skin = new Mesh(shapes.round, ink({ ...o, look: LOOK, shine: 0.955 })); this.line = new Mesh(shapes.round, hull(o, 1.1));
    this.add(this.skin, this.line);
  }
  shape(kind: Kind) { this.skin.geometry = this.line.geometry = this.shapes[kind]; this.u.uFaceAt.value.set(...SHAPES[kind].face); }
}
