import { BufferGeometry, Color, Float32BufferAttribute, Mesh, ShaderMaterial, type Vector3 } from 'three';
import { day } from '../daylight';
import type { Kit } from '../kit';
import { clay, shared } from '../materials';
import { BEAM, IRON, PLANK, RED, shade, WHITE, YELLOW } from '../props';
import { V } from '../sculpt';
import { Joiner } from '../stationKit';
import { DIP, RAIL, type Line } from './line';

/** Halve spoorbreedte, en hoe ver vóór de neus het spoor al begint te zakken. */
export const GAUGE = 0.72;
const AHEAD = 4, SLEEPER = 0.98, FLOATS = 4, CHUNKS = 6;

/** Waar de trein rijdt: het spoor zakt onder hem weg, veert achter hem terug, en de drijvers trekken kringen. */
export const ride = { uNose: { value: 0 }, uSpan: { value: 27 }, uLoop: { value: 1 }, /** Vaart, 0 tot 1. */ uPace: { value: 0 } };
const RIDE = /* glsl */ `uniform float uNose, uSpan, uLoop, uPace;
  float behind(float along){ return mod(uNose + ${AHEAD.toFixed(1)} - along, uLoop); }
  float press(float q){ return smoothstep(0., 4.5, q)*(1.-smoothstep(uSpan+3.5, uSpan+8., q)); }
  float heave(float along){ float q = behind(along), k = max(q-uSpan-8., 0.);
    return .028*sin(along*.31-uTime*.8) + .018*sin(along*.17+uTime*.5) - ${DIP.toFixed(2)}*press(q) + uPace*.05*exp(-k*.16)*sin(k*.75); }`;
/** Dezelfde deining, voor wie op het spoor staat. */
export const heave = (along: number, time: number) => 0.028 * Math.sin(along * 0.31 - time * 0.8) + 0.018 * Math.sin(along * 0.17 + time * 0.5) - DIP;

/** Klei die meedeint met het spoor. De windgevoeligheid is hier de plek langs de lijn. */
export const AFLOAT = (() => {
  const m = clay({ rim: 0.25, attributesGLSL: { vertex: `attribute float sway; ${RIDE}`, assign: 'float up = heave(sway); transformed.y += up; vWP.y += up;', fragment: '' } }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, gl) => { base.call(m, s, gl); Object.assign(s.uniforms, ride); };
  return m;
})();

/** Een spoor om dwarsliggers en rails op te leggen: de hoofdlijn, of een zijspoor ernaast. */
export interface Way { spot(at: number, out?: Vector3): Vector3; yaw(at: number): number }
/** Alles onthoudt zijn plek langs de lijn, dan deint het samen. */
class Layer extends Joiner {
  along = 0;
  override vertex(p: Vector3, n: Vector3, c: Color) { return super.vertex(p, n, c, this.along); }
}
/** Dwarsliggers op de plekken `ties`, een drijver onder elke vierde, en rails van `from` tot `to`. */
export function lay(way: Way, ties: readonly number[], from: number, to: number): BufferGeometry {
  const j = new Layer(), top = new Color(0x9fb6ea), side = new Color(IRON);
  ties.forEach((s, i) => {
    const p = way.spot(s), yaw = way.yaw(s); j.along = s;
    j.block(2.6, 0.15, 0.44, shade(i % FLOATS ? PLANK : 0xffe3b4, [1, 0.95, 1.03][i % 3]), { x: p.x, y: RAIL - 0.235, z: p.z, ry: yaw + ((i * 7 % 5) - 2) * 0.012 }, 0.04, 0.8);
    if (i % FLOATS) return;
    // Een dikke tonnetjesboei aan beide kanten, met een witte band
    for (const k of [-1, 1]) j.at({ x: p.x, z: p.z, ry: yaw }, () => {
      const stripe = (i / FLOATS) % 2 ? RED : YELLOW;
      j.turned([[0.12, -0.8], [0.3, -0.7], [0.37, -0.25], [0.37, -0.25], [0.37, 0.25], [0.37, 0.25], [0.3, 0.7], [0.12, 0.8]], [stripe, stripe, stripe, WHITE, WHITE, stripe, stripe, stripe], { x: k * 1.18, y: 0.04, rx: Math.PI / 2 }, 10);
      j.block(0.2, 0.2, 0.36, BEAM, { x: k * 1.18, y: RAIL - 0.36 }, 0.03);
    });
  });
  // Rails als één doorlopende strook per kant: een licht loopvlak op een blauwe rug
  const n = Math.round((to - from) / 0.8), low = RAIL - 0.17, up = V(0, 1, 0);
  for (const k of [-1, 1]) {
    let last: number[] | null = null;
    for (let i = 0; i <= n; i++) {
      const s = from + (to - from) * i / n, p = way.spot(s), yaw = way.yaw(s), out = V(Math.cos(yaw), 0, -Math.sin(yaw)), into = out.clone().negate(), at = (a: number, y: number) => p.clone().addScaledVector(out, k * GAUGE + a).setY(y); j.along = s;
      const row = [j.vertex(at(-0.09, low), into, side), j.vertex(at(-0.075, RAIL - 0.03), into, side), j.vertex(at(-0.075, RAIL), up, top), j.vertex(at(0.075, RAIL), up, top), j.vertex(at(0.075, RAIL - 0.03), out, side), j.vertex(at(0.09, low), out, side)];
      if (last) for (const a of [0, 2, 4]) { j.triangle(last[a], row[a], last[a + 1]); j.triangle(last[a + 1], row[a], row[a + 1]); }
      last = row;
    }
  }
  return j.build();
}

/**
 * Wat het water van het spoor merkt: een koele schaduw eronder, een scherpe schuimkraag om elke drijver, en kringen die wijder worden
 * als de trein voorbij is. `edge` = plek binnen het vlak in eenheden, `mark` = (afstand langs de lijn, 0 = schaduwstrook of 1 = drijver).
 */
function waterline(line: Line, sleepers: number): Mesh {
  const pos: number[] = [], edge: number[] = [], mark: number[] = [], idx: number[] = [], each = line.length / sleepers, Y = 0.05;
  const put = (s: number, a: number, b: number, kind: number, u: number, v: number) => { const p = line.spot(s), yaw = line.yaw(s), c = Math.cos(yaw), n = Math.sin(yaw); pos.push(p.x + c * a + n * b, Y + kind * 0.01, p.z - n * a + c * b); edge.push(u, v); mark.push(s, kind); };
  const steps = Math.round(line.length / 1.6);
  for (let i = 0; i <= steps; i++) { const s = i / steps * line.length, k = pos.length / 3; put(s, -2.7, 0, 0, -2.7, 0); put(s, 2.7, 0, 0, 2.7, 0); if (i < steps) idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3); }
  for (let i = 0; i < sleepers; i += FLOATS) for (const k of [-1, 1]) {
    const s = i * each, first = pos.length / 3, W = 1.7, L = 2.1;
    for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) put(s, k * 1.18 + a * W, b * L, 1, a * W, b * L);
    idx.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('edge', new Float32BufferAttribute(edge, 2)); g.setAttribute('mark', new Float32BufferAttribute(mark, 2)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { ...ride, uTime: shared.uTime, foam: day.foam, deep: day.deep },
    vertexShader: 'attribute vec2 edge, mark; varying vec2 vE, vM; void main(){ vE = edge; vM = mark; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `varying vec2 vE, vM; uniform float uTime; uniform vec3 foam, deep; ${RIDE}
      float line(float d, float w){ float a = fwidth(d); return smoothstep(-a, a, w-abs(d)); }
      void main(){
        float q = behind(vM.x), on = press(q), gone = max(q-uSpan-4., 0.);
        if (vM.y < .5) { float w = 1.55+.55*on, a = smoothstep(w, w-.5, abs(vE.x)); gl_FragColor = vec4(deep*.62, a*(.26+.2*on)); }
        else {
          vec2 e = abs(vE)-vec2(.17,.62); float d = length(max(e,0.))+min(max(e.x,e.y),0.)-.18, ang = atan(vE.y, vE.x), wob = .05*sin(ang*3.+uTime*1.1+vM.x)+.03*sin(ang*7.-uTime*.8);
          // Rustig water: één dunne kraag die ademt. Onder de trein dikker, en daarna een kring die uitloopt.
          float white = line(d-.07+wob*.6, .055+.02*sin(uTime*.9+vM.x*2.)+.09*on);
          float k = gone*.16; if (k < 1.) white = max(white, line(d-.2-.95*k+wob, .11*(1.-k)*uPace)*step(.01, uPace));
          float fore = fract(uTime*1.1+vM.x*.37); white = max(white, line(d-.2-.8*fore+wob, .10*(1.-fore)*on*uPace)*step(.01, on*uPace));
          gl_FragColor = vec4(foam*.9, white*.94);
        }
        if (gl_FragColor.a < .01) discard;
        #include <colorspace_fragment>
      }`,
  }));
  m.renderOrder = 2; m.frustumCulled = false;
  return m;
}

/** Legt de hele lijn in stukken die buiten beeld niet meedoen. Geeft de waterlijn terug. */
export function buildTrack(kit: Kit, line: Line): Mesh {
  // Een veelvoud van de drijvers per stuk, dan sluit de laatste dwarsligger netjes op de eerste aan
  const per = Math.round(line.length / SLEEPER / CHUNKS / FLOATS) * FLOATS, sleepers = per * CHUNKS, each = line.length / sleepers;
  ride.uLoop.value = line.length;
  for (let c = 0; c < CHUNKS; c++) {
    const g = lay(line, Array.from({ length: per }, (_, i) => (c * per + i) * each), c * per * each, (c + 1) * per * each); g.computeBoundingSphere(); const { center, radius } = g.boundingSphere!;
    const m = new Mesh(g, AFLOAT); m.receiveShadow = true; m.frustumCulled = false; kit.place(center.x, center.z, radius, { y: 0, far: 340 }).add(m);
  }
  const water = waterline(line, sleepers); kit.scene.add(water);
  return water;
}
