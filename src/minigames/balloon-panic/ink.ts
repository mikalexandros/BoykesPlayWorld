import { BackSide, BufferAttribute, Color, Euler, Matrix4, Mesh, MeshToonMaterial, Quaternion, ShaderMaterial, SkinnedMesh, Vector3, type BufferGeometry, type IUniform, type WebGLProgramParametersWithUniforms } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { Actor } from '../../characters/Actor';

/** De tekenstijl: vlakke kleuren, een schaduwkant van rasterpunten en dikke inktlijnen. Alles rekent met eigen shaders, dus zonder schaduwkaarten. */
export const INK = 0x120d1c;
export const POP = { yellow: 0xffd91a, red: 0xf4213b, cyan: 0x18c1f2, blue: 0x2438e0, white: 0xffffff, orange: 0xff8a14, pink: 0xff4fa0, green: 0x35c94a } as const;

/** Gedeeld door alle materialen; de view werkt dit elk beeld bij. */
export const pen = {
  /** Breedte van een rastercel in echte pixels. */
  uCell: { value: 7 },
  /** Dikte van de inktlijn in wereldmaat. */
  uLine: { value: 0.05 },
  uTime: { value: 0 },
};

export const GLSL_DOTS = /* glsl */ `
uniform float uCell;
/** Afstand tot de rand van een ster met vijf rechte punten: buitenstraal R, binnenstraal r. */
float star5(vec2 q, float R, float r){
  float a = abs(mod(atan(q.x, q.y) + .62832, 1.25664) - .62832); vec2 p = length(q) * vec2(sin(a), cos(a)), e = r * vec2(.58779, .80902) - vec2(0., R);
  return dot(p - vec2(0., R), normalize(vec2(-e.y, e.x)));
}
/** Rasterpunten in een hoek van 45 graden; k = hoeveel van het vlak bedekt is. */
float dots(vec2 px, float cell, float k){
  vec2 q = fract(mat2(.7071,.7071,-.7071,.7071) * px / cell) - .5; float w = .8 / cell;
  return k <= .001 ? 0. : k >= .999 ? 1. : 1. - smoothstep(-w, w, length(q) - .74 * sqrt(k));
}`;

const GLSL_INKED = /* glsl */ `
/** Kleur met licht van linksboven: vlak licht, een rand van punten, en een vlakke schaduwkant. */
vec3 inked(vec3 base, vec3 n, float soft){
  float l = dot(n, normalize(vec3(-.45, .62, .64)));
  vec3 dark = base * vec3(.60, .44, .66) + vec3(.02, .0, .05);
  float k = clamp((.40 - l) / soft, 0., 1.);
  return mix(base, dark, dots(gl_FragCoord.xy, uCell, k * .95));
}`;

/** Extra stukken shader voor vormen die zelf bewegen of versierd zijn. `move` past `p` (en `n`) aan, `look` past `c` aan. */
interface InkOptions { uniforms?: Record<string, IUniform>; head?: string; move?: string; look?: string; shine?: number }
const vary = 'varying vec3 vC; varying vec3 vN; varying vec3 vP;';
const place = /* glsl */ `
  mat4 im = mat4(1.);
  #ifdef USE_INSTANCING
    im = instanceMatrix;
  #endif
`;

export function ink({ uniforms = {}, head = '', move = '', look = '', shine = 0 }: InkOptions = {}) {
  return new ShaderMaterial({
    uniforms: { ...pen, ...uniforms }, vertexColors: true,
    vertexShader: /* glsl */ `${vary} uniform float uTime; ${head}
      void main(){ vec3 p = position, n = normal; ${place} ${move}

        #ifdef USE_INSTANCING_COLOR
          vC = color * instanceColor;
        #else
          vC = color;
        #endif
        vP = position; vN = normalize(mat3(modelMatrix) * mat3(im) * n);
        gl_Position = projectionMatrix * modelViewMatrix * im * vec4(p, 1.); }`,
    fragmentShader: /* glsl */ `${vary} uniform float uTime; ${GLSL_DOTS} ${GLSL_INKED} ${head}
      void main(){ vec3 n = normalize(vN), c = vC; ${look}
        c = inked(c, n, .62);
        ${shine ? `float g = dot(n, normalize(vec3(-.42, .60, .68))); c = mix(c, vec3(1.), smoothstep(${shine.toFixed(3)}, ${(shine + 0.012).toFixed(3)}, g));` : ''}
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

/** Omgekeerde schil: alleen de achterkant, iets naar buiten geduwd, helemaal in inkt. Neemt dezelfde beweging als de vorm zelf. */
export function hull({ uniforms = {}, head = '', move = '' }: InkOptions = {}, thick = 1) {
  return new ShaderMaterial({
    uniforms: { ...pen, ...uniforms }, side: BackSide, vertexColors: true,
    vertexShader: /* glsl */ `attribute vec3 soft; uniform float uLine; uniform float uTime; ${head}
      void main(){ vec3 p = position, n = soft; ${place} ${move}
        vec4 mv = modelViewMatrix * im * vec4(p, 1.);
        mv.xyz += normalize(normalMatrix * mat3(im) * n) * uLine * ${thick.toFixed(2)};
        gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `void main(){ gl_FragColor = vec4(${new Color(INK).toArray().map((v) => v.toFixed(4)).join()}, 1.);\n#include <colorspace_fragment>\n}`,
  });
}

/** Gladde normalen over harde randen heen, zodat de inktlijn op hoeken niet openbarst. */
export function soften(g: BufferGeometry) {
  const pos = g.attributes.position, nor = g.attributes.normal, sums = new Map<string, Vector3>(), v = new Vector3(), out = new Float32Array(pos.count * 3);
  const key = (i: number) => `${Math.round(pos.getX(i) * 500)},${Math.round(pos.getY(i) * 500)},${Math.round(pos.getZ(i) * 500)}`;
  for (let i = 0; i < pos.count; i++) { const k = key(i); v.fromBufferAttribute(nor, i); const s = sums.get(k); if (s) s.add(v); else sums.set(k, v.clone()); }
  for (let i = 0; i < pos.count; i++) { v.copy(sums.get(key(i))!); if (v.lengthSq() < 1e-6) v.fromBufferAttribute(nor, i); v.normalize().toArray(out, i * 3); }
  g.setAttribute('soft', new BufferAttribute(out, 3));
  return g;
}

export type V3 = [number, number, number];
/** Verzamelt gekleurde onderdelen tot één geometrie. */
export class Kit {
  private parts: BufferGeometry[] = [];
  add(source: BufferGeometry, color: number | string, p: V3 = [0, 0, 0], r: V3 = [0, 0, 0], s: V3 | number = 1) {
    const g = source.index ? source.toNonIndexed() : source.clone(), c = new Color(color), n = g.attributes.position.count, colors = new Float32Array(n * 3);
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
    for (let i = 0; i < n; i++) c.toArray(colors, i * 3);
    g.setAttribute('color', new BufferAttribute(colors, 3));
    g.applyMatrix4(new Matrix4().compose(new Vector3(...p), new Quaternion().setFromEuler(new Euler(...r)), typeof s === 'number' ? new Vector3(s, s, s) : new Vector3(...s)));
    this.parts.push(g); source.dispose();
    return this;
  }
  build() { const g = mergeGeometries(this.parts); if (!g) throw new Error('Onderdelen passen niet bij elkaar'); this.parts = []; return soften(g); }
}

/** Vorm met zijn inktlijn eromheen. */
export function drawnMesh(g: BufferGeometry, o: InkOptions = {}, thick = 1) {
  const m = new Mesh(g, ink(o)); m.add(new Mesh(g, hull(o, thick)));
  return m;
}

/** Geeft een personage dezelfde inktlijn. De schil deelt skelet en geometrie en gebruikt het eigen materiaal, zodat ook vleugels en staart meelijnen. */
export function inkActor(actor: Actor, thickness = 0.021) {
  const line = { value: thickness }, skins: SkinnedMesh[] = [], made: MeshToonMaterial[] = [];
  actor.traverse((o) => { if (o instanceof SkinnedMesh) skins.push(o); });
  for (const skin of skins) {
    const src = skin.material as MeshToonMaterial, m = new MeshToonMaterial({ side: BackSide, gradientMap: src.gradientMap, map: src.map });
    m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, gl) => {
      src.onBeforeCompile(s, gl); s.uniforms.uInk = line;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nuniform float uInk;').replace('#include <skinning_vertex>', 'transformed += normalize(normal) * uInk;\n#include <skinning_vertex>');
      s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `gl_FragColor = vec4(${new Color(INK).toArray().map((v) => v.toFixed(4)).join()}, 1.);`);
    };
    m.customProgramCacheKey = () => `inkt${src.customProgramCacheKey()}`;
    const shell = new SkinnedMesh(skin.geometry, m); shell.bind(skin.skeleton, skin.bindMatrix); shell.frustumCulled = false;
    skin.parent!.add(shell); made.push(m);
  }
  return { line, dispose: () => made.forEach((m) => m.dispose()) };
}
