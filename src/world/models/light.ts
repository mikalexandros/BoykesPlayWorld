import { AdditiveBlending, CircleGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, type Scene, type Vector3 } from 'three';
import { GLSL_NOISE, shared } from '../materials';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Verzamelt lichtstippen en schuimwolkjes, en tekent ze per soort als één instanced sprite-laag. */
export class Glow {
  private halo: number[][] = []; private mote: number[][] = []; private puff: number[][] = [];
  private c = new Color();
  /** Zachte stilstaande gloed die traag ademt. */
  halo_(x: number, y: number, z: number, size: number, hex: number, power = 0.5) { this.c.setHex(hex); this.halo.push([x, y, z, size, this.c.r * power, this.c.g * power, this.c.b * power, this.halo.length * 0.37]); }
  /** Zwevend lichtpuntje dat langzaam stijgt en dwarrelt. `rise` = hoogte van zijn reis. */
  mote_(x: number, y: number, z: number, size: number, hex: number, rise: number) { this.c.setHex(hex); this.mote.push([x, y, z, size, this.c.r, this.c.g, this.c.b, rise]); }
  /** Rond schuimwolkje dat opbolt en wegdrijft in richting (dx, dz). */
  puff_(x: number, y: number, z: number, size: number, dx: number, dz: number) { this.puff.push([x, y, z, size, dx, dz, 0, this.puff.length * 0.618 % 1]); }

  addTo(scene: Scene) {
    if (this.halo.length) scene.add(layer(this.halo, true, `vec3 q=iPos.xyz; float s=iPos.w*(1.+.07*sin(uTime*1.1+iData.w*17.)); vC=iData.rgb; vA=1.;`,
      `float g=max(0.,1.-r); float a=g*g*.5+pow(g,6.)*.35;`));
    if (this.mote.length) scene.add(layer(this.mote, true, `float h=fract(iPos.x*.731+iPos.z*1.37+iPos.y*.21); float k=fract(uTime*(.045+.04*h)+h*7.3);
        vec3 q=iPos.xyz+vec3(sin(uTime*.5+h*40.)*.35, k*iData.w, cos(uTime*.43+h*23.)*.3); float s=iPos.w*(.75+.25*sin(uTime*1.7+h*50.)); vC=iData.rgb; vA=smoothstep(0.,.18,k)*(1.-smoothstep(.6,1.,k));`,
      `float g=max(0.,1.-r); float a=pow(g,3.)*.6+smoothstep(.42,.12,r)*.9;`));
    if (this.puff.length) scene.add(layer(this.puff, false, `float k=fract(uTime*.34+iData.w); vec3 q=iPos.xyz+vec3(iData.x,0.,iData.y)*k*1.5+vec3(0.,sin(k*3.14)*.42,0.);
        float s=iPos.w*(.5+.8*sin(min(1.,k*1.15)*3.14159*.75)); vC=vec3(1.); vA=smoothstep(0.,.15,k)*(1.-smoothstep(.55,1.,k));`,
      `float a=smoothstep(1.,.76,r)*.9; c=mix(vec3(.66,.90,.96),vec3(1.),smoothstep(-.75,.35,vQ.y-vQ.x*.35));`));
  }
}

function layer(rows: number[][], add: boolean, place: string, shape: string) {
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(0, 4))), 4));
  g.setAttribute('iData', new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(4))), 4));
  g.instanceCount = rows.length;
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? AdditiveBlending : NormalBlending, uniforms: { uTime: shared.uTime },
    vertexShader: `attribute vec4 iPos, iData; varying vec2 vQ; varying vec3 vC; varying float vA; uniform float uTime;
      void main(){ vQ=position.xy; ${place} vec4 v=viewMatrix*vec4(q,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA; void main(){ float r=length(vQ); vec3 c=vC; ${shape} if(a*vA<.004) discard; gl_FragColor=vec4(c,a*vA); ${OUT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = add ? 6 : 3;
  return m;
}

/** Ademende gloed in de vulkaankrater: roze-goud dat traag rondwervelt. */
export function craterGlow(R: number): Mesh {
  const m = new Mesh(new CircleGeometry(R, 48).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xz/${R.toFixed(1)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime; ${GLSL_NOISE}
      void main(){ float r=length(vP); float s=fbm(vP*2.4+vec2(sin(r*4.-uTime*.2),uTime*.08)*.8);
        vec3 c=mix(vec3(1.,.50,.50),vec3(1.,.86,.55),smoothstep(.3,.65,s+.25*(1.-r))); gl_FragColor=vec4(c*1.05,1.); ${OUT} }`,
  }));
  return m;
}

/** Vormen aan de hemel: een bloem van stralen, een palmboom, en de gouden beker met een ster. */
export type Sky = 'bloem' | 'palm' | 'beker';
const SHAPES: readonly Sky[] = ['bloem', 'palm', 'beker'], SHOTS = 12, STARS = 176, STAY = 2.6;
/** Zoveel seconden klimt een pijl voordat hij openbreekt. */
export const RISE = 0.95;

/** Elke ster krijgt voor elke vorm een richting of plek, en een getal: het stuk van zijn straal (heel) en zijn kleur (achter de komma). */
function stars() {
  const flower: number[] = [], palm: number[] = [], cup: number[] = [], corner: number[] = [], idx: number[] = [], put = (to: number[], v: readonly number[]) => { for (let k = 0; k < 4; k++) to.push(...v); };
  const ball = (i: number, n: number) => { const y = 1 - (i + 0.5) / n * 2, r = Math.sqrt(1 - y * y), a = i * 2.39996; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
  // De beker in rijen van boven naar onder (hoogte, halve breedte), dan twee oren, en bovenop de ster in de tweede kleur
  const body = [[0.86, 0.68], [0.7, 0.62], [0.54, 0.6], [0.38, 0.57], [0.22, 0.5], [0.06, 0.38], [-0.1, 0.2], [-0.26, 0.05], [-0.42, 0.05], [-0.58, 0.3], [-0.72, 0.44]].flatMap(([y, w]) => { const n = Math.round(w * 2 / 0.155); return Array.from({ length: n + 1 }, (_, i) => [(i / n * 2 - 1) * w, y, 2.1, 0]); });
  for (const s of [-1, 1]) for (let i = 0; i < 15; i++) { const a = 1.5 - i / 14 * 3.5; body.push([s * (0.68 + Math.cos(a) * 0.42), 0.4 + Math.sin(a) * 0.38, 1.35, 0]); }
  body.push([0, 0.46, 2.3, 0.5]); for (let i = 0; i < 10; i++) { const a = (i >> 1) * Math.PI * 0.4, r = i % 2 ? 0.29 : 0.18; body.push([Math.sin(a) * r, 0.46 + Math.cos(a) * r, i % 2 ? 0.8 : 1.45, 0.5]); }
  for (let i = 0; i < STARS; i++) {
    const c = i * 4; for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) corner.push(x, y, i); idx.push(c, c + 1, c + 2, c, c + 2, c + 3);
    if (i < 126) put(flower, [...ball(Math.floor(i / 3), 42), i % 3]); else put(flower, [...ball(Math.floor((i - 126) / 2), 25).map((v) => v * 0.52), i % 2 + 0.5]);
    const f = Math.floor(i / 16), a = f / 9 * Math.PI * 2 + 0.3, e = 0.5 + (f % 3) * 0.2; put(palm, f < 9 ? [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e), i % 16] : [0, 0, (i - 144) / 31, -1]);
    put(cup, body[i] ?? [0, 0, 0, 0]);
  }
  const g = new InstancedBufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(corner, 3));
  for (const [name, list] of [['flower', flower], ['palm', palm], ['cup', cup]] as const) g.setAttribute(name, new Float32BufferAttribute(list, 4));
  return g;
}

/** Vuurwerk van dikke, platte strepen: elke pijl klimt, knalt open, blijft even hangen en krimpt weg. Alle pijlen samen zijn één tekenopdracht. */
export class Fireworks extends Mesh<InstancedBufferGeometry, ShaderMaterial> {
  private next = 0; private last = -99;
  private readonly data = Object.fromEntries((['iFrom', 'iAt', 'iLook', 'iMain', 'iSide'] as const).map((k) => [k, new InstancedBufferAttribute(new Float32Array(SHOTS * 4).fill(-99), 4)])) as Record<'iFrom' | 'iAt' | 'iLook' | 'iMain' | 'iSide', InstancedBufferAttribute>;
  constructor() {
    super(stars(), new ShaderMaterial({
      transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
      vertexShader: /* glsl */ `
        attribute vec4 flower, palm, cup, iFrom, iAt, iLook, iMain, iSide; varying vec2 vQ; varying vec3 vC; varying float vL, vCore; uniform float uTime;
        float ease(float t){ t = clamp(t, 0., 1.); return 1.-(1.-t)*(1.-t)*(1.-t); }
        void main(){
          float i = position.z, age = uTime - iAt.w, t = age - ${RISE}, r = 0., kind = iLook.x, R = iLook.y; vec3 a = iAt.xyz, b = a; vC = iMain.rgb; vCore = kind > 1.5 && cup.w < .3 ? 0. : .3;
          // Een straal groeit van binnen naar buiten en dooft daarna ook van binnen naar buiten uit
          float late = .3*fract(i*.618), head = ease(t*1.5), tail = smoothstep(.25, ${(STAY - 0.5).toFixed(1)}, t + late*.6), fade = 1.-smoothstep(${(STAY - 0.75).toFixed(2)}, ${STAY.toFixed(2)}, t + late);
          if (age > 0. && t < 0.) { // Klimt steeds langzamer, met een staart van zeven stippen
            float q = (age - i*.045)/${RISE}, p = max((age - (i+1.)*.045)/${RISE}, 0.); if (i < 7. && q > 0.) { a = mix(iFrom.xyz, iAt.xyz, 1.-(1.-q)*(1.-q)); b = mix(iFrom.xyz, iAt.xyz, 1.-(1.-p)*(1.-p)); r = .46 - .055*i; vC = mix(vec3(1.,.93,.62), vec3(1.,.45,.1), i/6.); }
          } else if (t >= 0. && t < ${STAY.toFixed(1)}) {
            if (kind < .5) { float n = fract(flower.w) > .2 ? 2. : 3., k = floor(flower.w), q = head*mix(1., tail, k/n), p = head*mix(1., tail, (k+1.)/n);
              vec3 fall = vec3(0., .05*R*t*t, 0.); a += flower.xyz*R*q - fall*q; b += flower.xyz*R*p - fall*p; r = (.062 - .015*k)*R*fade; if (n < 2.5) vC = iSide.rgb; }
            else if (kind < 1.5) {
              if (palm.w < 0.) { float q = palm.z; a += vec3(.24*q*q, -1.7*q, 0.)*R; b = a + vec3(.02, -.075, 0.)*R; r = (.055 + .035*q)*R*fade; vC = iSide.rgb; }
              else { float k = palm.w/16., q = head*mix(1., tail, k), p = head*mix(1., tail, k + 1./16.), sag = .12 + .5*min(t, 1.7); a += palm.xyz*R*1.25*q - vec3(0., sag*R*q*q, 0.); b += palm.xyz*R*1.25*p - vec3(0., sag*R*p*p, 0.); r = .1*R*(.35 + .65*sin(3.1416*min(1., .16 + .8*(1.-k))))*fade; } }
            else { float g = ease(t*2.4)*(1. + .2*sin(min(1., t*1.5)*3.1416)); vec3 x = vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]), y = vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);
              a += (x*cup.x + y*cup.y)*R*g - vec3(0., .025*R*t*t, 0.); b = a; r = .056*R*cup.z*fade*min(1., t*8.); vC = cup.w < .1 ? iMain.rgb*mix(.78, 1.12, smoothstep(-.9, .7, cup.y - cup.x*.4)) : iSide.rgb; }
          }
          if (r <= 0.) { gl_Position = vec4(2., 2., 2., 1.); return; }
          vec3 p = (viewMatrix*vec4(a,1.)).xyz, q = (viewMatrix*vec4(b,1.)).xyz; vec2 d = p.xy-q.xy; float l = length(d); d = l > 1e-3 ? d/l : vec2(1.,0.); vL = l*.5/r; vQ = vec2(position.x*(vL+1.), position.y);
          vec3 v = (p+q)*.5; v.xy += (d*vQ.x + vec2(-d.y,d.x)*vQ.y)*r; gl_Position = projectionMatrix*vec4(v,1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vQ; varying vec3 vC; varying float vL, vCore;
        void main(){ float d = length(vec2(max(abs(vQ.x)-vL,0.), vQ.y)), w = fwidth(d); if (d > 1.) discard; gl_FragColor = vec4(vC*1.12 + vCore*(1.-smoothstep(.34-w,.34+w,d)), 1.-smoothstep(1.-w*1.5,1.,d)); ${OUT} }`,
    }));
    for (const [k, a] of Object.entries(this.data)) this.geometry.setAttribute(k, a);
    this.geometry.instanceCount = SHOTS; this.frustumCulled = false; this.renderOrder = 4; this.visible = false;
  }
  /** Schiet een pijl af die `RISE` seconden later op `to` openbreekt. */
  launch(from: Vector3, to: Vector3, shape: Sky, size: number, main: number, side: number) {
    const i = this.next++ % SHOTS, { iFrom, iAt, iLook, iMain, iSide } = this.data, now = shared.uTime.value;
    iFrom.setXYZW(i, from.x, from.y, from.z, 0); iAt.setXYZW(i, to.x, to.y, to.z, now); iLook.setXYZW(i, SHAPES.indexOf(shape), size, 0, 0);
    for (const [a, hex] of [[iMain, main], [iSide, side]] as const) { const c = new Color(hex); a.setXYZW(i, c.r, c.g, c.b, 1); }
    for (const a of Object.values(this.data)) a.needsUpdate = true;
    this.last = now; this.visible = true;
  }
  /** Alleen zolang er iets in de lucht is, wordt er getekend. */
  update() { if (this.visible && shared.uTime.value - this.last > RISE + STAY) this.visible = false; }
}
