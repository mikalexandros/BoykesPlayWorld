import { BufferAttribute, DataTexture, DynamicDrawUsage, FloatType, FrontSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, MeshDepthMaterial, MultiplyBlending, NearestFilter, RGBAFormat, ShaderMaterial, type Material, type WebGLProgramParametersWithUniforms } from 'three';
import { clay } from '../materials';
import { BONES, SLOTS } from './body';

/** Eén rij in de datatextuur per zichtbare bewoner: botten, gezicht, kleuren (met in de vierde waarde van de eerste twee de helling van de grond) en de plek van de schaduwvlek. */
export const ROW = { bones: 0, lids: BONES * 12, lips: BONES * 12 + 4, tint: BONES * 12 + 8, spot: BONES * 12 + 8 + SLOTS * 4 } as const;
const TEXELS = BONES * 3 + 2 + SLOTS + 1;
export const STRIDE = TEXELS * 4;
/** Meer dan dit staat er nooit tegelijk in beeld; wie het verst weg is valt dan af. */
export const CROWD = 192;

const data = new DataTexture(new Float32Array(CROWD * STRIDE), TEXELS, CROWD, RGBAFormat, FloatType);
data.magFilter = data.minFilter = NearestFilter; data.needsUpdate = true;
export const rows = data.image.data as unknown as Float32Array;
const uLife = { value: data }, uDusk = { value: 0 };
export const upload = (dusk: number) => { data.needsUpdate = true; uDusk.value = dusk; };

const READ = /* glsl */ `uniform sampler2D uLife; vec4 lifeAt(int i, int row) { return texelFetch(uLife, ivec2(i, row), 0); }`;
/** Oogleden, glimlicht, mond en tong: vormen op een schijf van 1 bij 1, die pas daarna op hun bot komen. */
const FACE = /* glsl */ `
  int part = int(lifeE.x + .5);
  if (part > 0) {
    vec4 lids = lifeAt(${BONES * 3}, lifeRow), lips = lifeAt(${BONES * 3 + 1}, lifeRow);
    if (part < 3) {
      float open = 1. - (lifeS.x < 8.5 ? lids.x : lids.y), shut = clamp(1. - open, 0., 1.);
      if (part == 2) { float k = smoothstep(.45, .8, open); lifeP.xy = mix(vec2(-.27, .4 * open), lifeP.xy, k); lifeP.z = mix(-1., lifeP.z, step(.05, k)); }
      lifeP.y = lifeP.y * mix(.2, 1., open) + lids.z * shut * (.62 - lifeP.x * lifeP.x * 1.1);
      lifeP.x *= 1. + shut * .22 + max(0., open - 1.) * .35;
      // Het oog ligt om zijn bol heen, ook als hij klein is.
      lifeP.z -= dot(lifeP.xy * lifeP.xy, lips.zw);
    } else {
      float open = clamp(lips.x, 0., 1.4), smile = lips.y, up = max(0., smile), x = lifeP.x, y = lifeP.y;
      if (part == 4) { y = (y * .42 - .58) * step(.12, open); x *= .62 * sqrt(max(0., 1. - .3 * open)); lifeP.z = .06; if (open < .12) { x = 0.; y = 0.; lifeP.z = -1.; } }
      y *= y > 0. ? mix(.15, mix(1., .3, up), min(1., open)) * max(1., open) : mix(.15, 1.05, min(1., open)) * max(1., open);
      x *= mix(1., mix(.66, .96, up), min(1., open));
      lifeP.xy = vec2(x, y + smile * .55 * (x * x - .4) * (1. - .45 * min(1., open)));
      lifeP.z -= dot(lifeP.xy, lifeP.xy);
    }
  }`;
const MOVE = /* glsl */ `
  { int a = int(lifeS.x + .5) * 3, b = int(lifeS.y + .5) * 3; float w = lifeS.z;
    vec4 r0 = lifeAt(a, lifeRow), r1 = lifeAt(a + 1, lifeRow), r2 = lifeAt(a + 2, lifeRow);
    if (w < .999) { r0 = mix(lifeAt(b, lifeRow), r0, w); r1 = mix(lifeAt(b + 1, lifeRow), r1, w); r2 = mix(lifeAt(b + 2, lifeRow), r2, w); }
    vec4 p = vec4(lifeP, 1.); lifeP = vec3(dot(r0, p), dot(r1, p), dot(r2, p));
    #ifndef LIFE_DEPTH
      lifeN = normalize(vec3(dot(r0.xyz, lifeN), dot(r1.xyz, lifeN), dot(r2.xyz, lifeN)));
      int slot = int(lifeS.w + .5); if (slot > 0) lifeC *= lifeAt(${BONES * 3 + 1} + slot, lifeRow).rgb;
      vGlow = lifeE.y;
    #endif
  }`;
/** Lijven lezen hun punten uit de geometrie… */
const OWN = { head: 'uniform int uBase; attribute vec4 skin; attribute vec2 spec;', load: `int lifeRow = uBase + gl_InstanceID; vec3 lifeP = position, lifeN = normal; vec4 lifeS = skin; vec2 lifeE = spec;`, tint: 'vec3 lifeC = color;' };
/** …en spullen uit één gedeelde kledingkast, zodat iedereen alleen betaalt voor wat hij draagt. */
const WORN = {
  head: 'uniform sampler2D uCloset; attribute vec3 item;',
  load: `int lifeRow = int(item.x + .5), k = int(item.y + .5) + min(gl_VertexID, int(item.z + .5) - 1), wide = textureSize(uCloset, 0).x / 3;
    ivec2 cell = ivec2(k % wide * 3, k / wide); vec4 t0 = texelFetch(uCloset, cell, 0), t1 = texelFetch(uCloset, cell + ivec2(1, 0), 0), t2 = texelFetch(uCloset, cell + ivec2(2, 0), 0);
    float mark = floor(t2.w); vec3 lifeP = t0.xyz, lifeN = t1.xyz; vec4 lifeS = vec4(t0.w, mod(mark, 16.), t1.w, floor(mark / 16.)); vec2 lifeE = vec2(0., fract(t2.w) * 1.1);`,
  tint: 'vec3 lifeC = t2.rgb;',
};

/**
 * Hangt de botten voor de eigen code van een materiaal. `position`, `normal` en `color` wijzen daarna naar de bewogen waarden,
 * dus wat het materiaal er zelf mee doet blijft kloppen, ook als dat later verandert.
 */
function hook(s: WebGLProgramParametersWithUniforms, how: typeof OWN, depth: boolean, extra: object) {
  Object.assign(s.uniforms, { uLife, uDusk }, extra);
  s.vertexShader = s.vertexShader.replace('void main() {', `${depth ? '#define LIFE_DEPTH' : 'varying float vGlow;'}
    ${READ} ${how.head}
    void main() {
      ${how.load} ${depth ? '' : how.tint} ${FACE} ${MOVE}
      #define position lifeP
      ${depth ? '' : '#define normal lifeN\n#define color lifeC'}`);
  if (depth) return;
  // Een bewoner is klein en de schaduwkaart grof: van wat vlak voor hem zit, ook zijn eigen lijf, vangt hij geen schaduw. Zo krijgt hij nooit vlekken.
  s.vertexShader = s.vertexShader.replace('#include <shadowmap_vertex>', `#include <shadowmap_vertex>
    #if defined( USE_SHADOWMAP ) && NUM_DIR_LIGHT_SHADOWS > 0
      { mat4 m = directionalShadowMatrix[0]; vDirectionalShadowCoord[0].z -= .8 * length(vec3(m[0].z, m[1].z, m[2].z)); }
    #endif`);
  s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vGlow; uniform float uDusk;\nvoid main() {')
    .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += diffuseColor.rgb * vGlow * (1. + uDusk);');
}

function dress(how: typeof OWN, extra: object): [Material, MeshDepthMaterial] {
  const look = clay({ rim: 0.45 }), own = look.onBeforeCompile, key = look.customProgramCacheKey(), name = how === OWN ? 'lijf' : 'spullen';
  look.side = FrontSide;
  look.onBeforeCompile = (s, r) => { hook(s, how, false, extra); own.call(look, s, r); };
  look.customProgramCacheKey = () => `bewoner-${name}-${key}`;
  const depth = new MeshDepthMaterial();
  depth.onBeforeCompile = (s) => hook(s, how, true, extra); depth.customProgramCacheKey = () => `bewoner-${name}-schaduw`;
  return [look, depth];
}

/** Tekent `count` bewoners vanaf rij `base`; alleen de eerste `near` werpen schaduw. */
class Drawn extends Mesh<InstancedBufferGeometry> {
  near = 0; count = 0;
  constructor(g: InstancedBufferGeometry, how: typeof OWN, extra: object) {
    const [look, depth] = dress(how, extra);
    super(g, look);
    this.customDepthMaterial = depth; this.castShadow = this.receiveShadow = true;
    // Het lijf staat niet waar de geometrie staat; `Life` kiest zelf wie er in beeld is.
    this.frustumCulled = false; this.matrixAutoUpdate = false; this.visible = false;
    this.onBeforeShadow = () => { g.instanceCount = this.near; }; this.onAfterShadow = () => { g.instanceCount = this.count; };
  }
  show(count: number, near: number) { this.count = this.geometry.instanceCount = count; this.near = near; this.visible = count > 0; this.castShadow = near > 0; }
}

export class Troupe extends Drawn {
  private base: { value: number };
  constructor(g: InstancedBufferGeometry) { const base = { value: 0 }; super(g, OWN, { uBase: base }); this.base = base; }
  from(row: number) { this.base.value = row; }
}

/** Alle hoeden en spullen van iedereen samen, in één tekenopdracht. `closet` bevat elk model als losse driehoeken. */
export class Wardrobe extends Drawn {
  private item: InstancedBufferAttribute;
  constructor(closet: Float32Array, wide: number, longest: number) {
    const tex = new DataTexture(closet, wide * 3, closet.length / (wide * 12), RGBAFormat, FloatType); tex.needsUpdate = true;
    const g = new InstancedBufferGeometry(), item = new InstancedBufferAttribute(new Float32Array(CROWD * 6), 3); item.setUsage(DynamicDrawUsage);
    g.setAttribute('position', new BufferAttribute(new Float32Array(longest * 3), 3)); g.setAttribute('item', item);
    super(g, WORN, { uCloset: { value: tex } }); this.item = item;
  }
  put(i: number, row: number, start: number, size: number) { this.item.setXYZ(i, row, start, size); }
  show(count: number, near: number) { super.show(count, near); this.item.needsUpdate = true; }
}

/** Zachte vlek onder iedereen die op de grond staat, zodat niemand zweeft, ook zonder zonneschaduw. */
export function footprints(): Mesh<InstancedBufferGeometry> {
  const g = new InstancedBufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, premultipliedAlpha: true, blending: MultiplyBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, uniforms: { uLife },
    vertexShader: /* glsl */ `${READ} varying vec2 vP; varying float vK;
      void main() { vec4 s = lifeAt(${TEXELS - 1}, gl_InstanceID); vP = position.xz; vK = step(.001, s.w);
        vec2 p = position.xz * vec2(1.25, 1.) * s.w, slope = vec2(lifeAt(${BONES * 3 + 2}, gl_InstanceID).w, lifeAt(${BONES * 3 + 3}, gl_InstanceID).w);
        gl_Position = projectionMatrix * viewMatrix * vec4(s.xyz + vec3(p.x, dot(p, slope) + .035 * s.w, p.y), 1.); }`,
    fragmentShader: /* glsl */ `varying vec2 vP; varying float vK;
      void main() { float a = smoothstep(1., .15, length(vP)) * .42 * vK; gl_FragColor = vec4(mix(vec3(1.), vec3(.36, .3, .62), a), 1.); }`,
  }));
  m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = 1; m.visible = false;
  return m;
}
