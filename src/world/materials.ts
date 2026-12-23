import { Color, DataTexture, DoubleSide, LinearFilter, MeshToonMaterial, RedFormat, Vector3, type WebGLProgramParametersWithUniforms } from 'three';

/** Gedeelde uniforms: één keer per frame bijwerken voor de hele wereld. */
export const shared = {
  uTime: { value: 0 },
  /** Middelpunt en straal van het kijkgat waarmee grotdaken openvallen rond de actieve speler. */
  uCut: { value: new Vector3() },
  uCutRadius: { value: 0 },
};

export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+7.)*.3 + vn(p*4.3+3.)*.15; }
`;

/** Gelaagde rots met brede, zacht golvende kleurbanden. Gedeeld door terrein en grotdak. */
export const GLSL_ROCK = /* glsl */ `
vec3 rockColor(vec3 p, float fine){
  float bend = vn(p.xz*.13)*2.2 + vn(p.xz*.5+p.y*.2)*.28;
  float s = fract((p.y + bend)*.21);
  vec3 a = vec3(.76,.45,.31), b = vec3(.90,.60,.38), d = vec3(.55,.30,.32);
  vec3 c = mix(a, b, smoothstep(.30,.36,s)); c = mix(c, d, smoothstep(.70,.75,s)*(1.-smoothstep(.93,.98,s)));
  vec3 v = mix(vec3(.36,.24,.38), vec3(.52,.33,.44), smoothstep(.30,.36,s)); v = mix(v, vec3(.27,.17,.33), smoothstep(.70,.75,s)*(1.-smoothstep(.93,.98,s)));
  c = mix(c, v, smoothstep(-60.,-64.,p.z)*smoothstep(13.,19.,p.y+bend));
  return c * (.86 + .24*fine) * (.80 + .20*smoothstep(-1.,5.,p.y));
}`;

/** Licht-ramp met een zachte knik: leest als geschilderde klei in plaats van harde cel-shading. */
const ramp = (() => {
  const data = new Uint8Array(128);
  for (let i = 0; i < 128; i++) {
    const s = (a: number, b: number) => { const t = Math.min(1, Math.max(0, (i / 127 - a) / (b - a))); return t * t * (3 - 2 * t); };
    data[i] = 255 * (0.1 + 0.42 * s(0.42, 0.58) + 0.34 * s(0.62, 0.78) + 0.14 * s(0.85, 1));
  }
  const tex = new DataTexture(data, 128, 1, RedFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
})();

interface ClayOptions { sway?: boolean; cutaway?: boolean; rim?: number; glow?: number; textured?: boolean; colorGLSL?: string; attributesGLSL?: { vertex: string; assign: string; fragment: string } }

/** Basismateriaal van de hele wereld: vertexkleuren + toon-ramp + warme randgloed + optionele wind. */
export function clay(o: ClayOptions = {}): MeshToonMaterial {
  const m = new MeshToonMaterial({ vertexColors: !o.textured, gradientMap: ramp, side: DoubleSide });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared);
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform float uTime; ${o.sway ? 'attribute float sway;' : ''} ${o.attributesGLSL?.vertex ?? ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 wm = modelMatrix;
        #ifdef USE_INSTANCING
          wm = modelMatrix * instanceMatrix;
        #endif
        ${o.sway ? `vec3 o0 = wm[3].xyz; float ph = uTime*1.5 + o0.x*.35 + o0.z*.22;
        transformed.x += (sin(ph)*.6 + sin(ph*2.3+position.z)*.25) * sway;
        transformed.z += cos(ph*.8+position.x*.6) * .45 * sway;
        transformed.y += sin(ph*1.7+position.x*1.3+position.z) * .22 * sway;` : ''}
        vWP = (wm * vec4(transformed,1.)).xyz; vWN = normalize(mat3(wm) * normal); ${o.attributesGLSL?.assign ?? ''}`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform float uTime; uniform vec3 uCut; uniform float uCutRadius; ${GLSL_NOISE} ${GLSL_ROCK} ${o.attributesGLSL?.fragment ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.cutaway ? `{ vec2 cd = (vWP.xz - uCut.xz - vec2(0., 1.5)) * vec2(.72, 1.);
          if (length(cd) + fbm(vWP.xy*.9)*1.6 < uCutRadius) discard; }` : ''}
        ${o.colorGLSL ?? `diffuseColor.rgb *= .94 + .12*fbm(vWP.xz*1.7 + vWP.y*1.3);`}`)
      .replace('#include <opaque_fragment>', `
        float rimF = pow(1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 2.6);
        outgoingLight += (diffuseColor.rgb*.75 + vec3(.16,.13,.07)) * rimF * ${(o.rim ?? 0.45).toFixed(2)} * smoothstep(-.4,.7,vWN.y);
        outgoingLight += diffuseColor.rgb * ${(o.glow ?? 0).toFixed(2)};
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => JSON.stringify(o);
  return m;
}

export const MAT = {
  prop: clay({ sway: true }),
  solid: clay(),
  dice: clay({ rim: 0.7 }),
  glow: clay({ glow: 0.75 }),
  roof: clay({
    cutaway: true,
    colorGLSL: /* glsl */ `float fine = fbm(vWP.xz*2.3 + vWP.y);
      diffuseColor.rgb = gl_FrontFacing ? mix(rockColor(vWP, fine), mix(vec3(.24,.55,.30),vec3(.42,.72,.32),fine), smoothstep(.60,.68, normalize(vWN).y + (fine-.5)*.35)) : vec3(.36,.26,.52)*(.7+.5*fine);`,
  }),
};

export const color = (hex: number) => new Color(hex);
