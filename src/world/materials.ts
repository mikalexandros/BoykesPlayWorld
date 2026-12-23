import { BackSide, Color, DataTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshToonMaterial, PMREMGenerator, RedFormat, Scene, ShaderMaterial, SphereGeometry, Vector3, type Points, type Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';

/** Gedeelde uniforms: één keer per frame bijwerken voor de hele wereld. */
export const shared = {
  uTime: { value: 0 },
  /** Middelpunt en straal van het kijkgat waarmee grotdaken openvallen rond de actieve speler. */
  uCut: { value: new Vector3() },
  uCutRadius: { value: 0 },
  /** Halve hoogte van het tekenvlak in pixels, zodat lichtpuntjes op elk scherm even groot zijn. */
  uHalf: { value: 360 },
};

/** Lichtpuntjes die altijd in beeld horen en met de schermhoogte meeschalen. */
export function sized(p: Points, order = 5): Points {
  p.frustumCulled = false; p.renderOrder = order;
  p.onBeforeRender = (gl) => { shared.uHalf.value = gl.domElement.height / 2; };
  return p;
}

export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){ p = mod(p, 289.); p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+7.)*.3 + vn(p*4.3+3.)*.15; }
`;

/** Rots als aquarel: ronde, in elkaar vloeiende lagen van room, roze, abrikoos en lila met een parelrand. Gedeeld door terrein en grot. */
export const GLSL_ROCK = /* glsl */ `
vec3 rockColor(vec3 p, float fine){
  float bend = vn(p.xz*.11)*2.6 + vn(p.xz*.34+p.y*.12)*.7;
  float s = p.y*.42 + bend, i = floor(s), f = s - i, h = h21(vec2(i,4.)), h2 = h21(vec2(i-1.,4.));
  vec3 a = h<.34 ? vec3(1.,.77,.67) : h<.67 ? vec3(.80,.71,.90) : vec3(1.,.80,.60);
  vec3 b = h2<.34 ? vec3(1.,.77,.67) : h2<.67 ? vec3(.80,.71,.90) : vec3(1.,.80,.60);
  vec3 c = mix(b, a, smoothstep(.0,.42,f));
  c = mix(c, vec3(1.,.93,.88), smoothstep(.52,.86,f)*(1.-smoothstep(.90,1.,f))*.62);
  c *= 1. - vec3(.10,.17,.06)*(1.-smoothstep(.0,.26,f));
  return c * (.93 + .14*fine) * mix(vec3(.80,.70,.90), vec3(1.), smoothstep(-1.,4.5,p.y));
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

interface ClayOptions { sway?: boolean; cutaway?: boolean; rim?: number; glow?: number; textured?: boolean; /** Schaduw kleurt naar mauve in plaats van grijs. */ mauve?: boolean; colorGLSL?: string; attributesGLSL?: { vertex: string; assign: string; fragment: string } }

/** Basismateriaal van de hele wereld: vertexkleuren + toon-ramp + warme randgloed + optionele wind. */
export function clay(o: ClayOptions = {}): MeshToonMaterial {
  return enrich(new MeshToonMaterial({ vertexColors: !o.textured, gradientMap: ramp, side: DoubleSide }), o);
}

/** Glanzend materiaal (glazuur, goud, juweel): spiegelt de zachte studiohemel uit `makeEnvironment`. */
export function gloss(roughness: number, metalness: number, o: ClayOptions = {}): MeshStandardMaterial {
  return enrich(new MeshStandardMaterial({ vertexColors: true, roughness, metalness }), o);
}

function enrich<M extends MeshToonMaterial | MeshStandardMaterial>(m: M, o: ClayOptions): M {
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
          float cr = length(cd) + fbm(vWP.xy*.5)*1.2 - uCutRadius; if (cr < 0.) discard;
          totalEmissiveRadiance += vec3(.55,.42,.62) * exp(-cr*5.) * smoothstep(0.,1.,uCutRadius); }` : ''}
        ${o.colorGLSL ?? `diffuseColor.rgb *= .94 + .12*fbm(vWP.xz*1.7 + vWP.y*1.3);`}`)
      .replace('#include <opaque_fragment>', `
        ${o.mauve ? `float sunK = dot(reflectedLight.directDiffuse,vec3(1.)) / max(dot(diffuseColor.rgb,vec3(1.)),.02);
        outgoingLight *= mix(vec3(1.), vec3(1.13,.90,1.24), 1.-smoothstep(.10,.50,sunK));` : ''}
        float rimF = pow(1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))), 2.6);
        outgoingLight += (diffuseColor.rgb*.75 + vec3(.16,.13,.07)) * rimF * ${(o.rim ?? 0.45).toFixed(2)} * smoothstep(-.4,.7,vWN.y);
        outgoingLight += diffuseColor.rgb * ${(o.glow ?? 0).toFixed(2)};
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => m.type + JSON.stringify(o);
  return m;
}

export const MAT = {
  prop: clay({ sway: true }),
  solid: clay(),
  glow: clay({ glow: 0.75 }),
  /** Geglazuurd keramiek: vakjesranden, bogen, potten. */
  glaze: gloss(0.24, 0, { rim: 0.35 }),
  /** Gepolijst goud, voor accenten en de trofee. */
  gold: gloss(0.24, 0.9, { rim: 0.3, glow: 0.18 }),
  /** Edelsteen / zeeglas: diepe kleur die van binnenuit licht geeft. */
  jewel: gloss(0.1, 0.05, { rim: 1.1, glow: 0.28 }),
  /** Kristallen op de grotheuvel: verdwijnen samen met het dak zodra er iemand binnen loopt. */
  hillJewel: gloss(0.1, 0.05, { rim: 1.1, glow: 0.28, cutaway: true }),
  /** Binnenkant van de grot: indigo met zachte lichtaders. */
  roof: clay({
    cutaway: true, rim: 0.3,
    colorGLSL: /* glsl */ `float fine = fbm(vWP.xz*1.1 + vWP.y*.8), vein = 1.-smoothstep(.0,.06,abs(vn(vWP.xz*.7+vWP.y*.5)-.5));
      diffuseColor.rgb = mix(vec3(.20,.14,.46), vec3(.44,.30,.74), fine);
      totalEmissiveRadiance += vein*vec3(.05,.34,.48)*(.7+.3*sin(uTime*.7+vWP.x*.4));`,
  }),
};

/** Omgevingsreflectie voor de glansmaterialen: pastelhemel met een warme zon en een paar zachte lichtvlakken. */
export function makeEnvironment(renderer: WebGLRenderer): Texture {
  const scene = new Scene();
  scene.add(new Mesh(new SphereGeometry(50, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; void main(){ float y=normalize(vD).y;
      vec3 c=mix(vec3(.55,.36,.50),vec3(1.,.80,.72),smoothstep(-.7,.02,y)); c=mix(c,vec3(.52,.78,1.),smoothstep(.0,.75,y)); gl_FragColor=vec4(c,1.); }`,
  })));
  for (const [x, y, z, r, k] of [[-22, 30, 18, 7, 9], [20, 24, 14, 4, 4], [4, 14, -34, 6, 2.5]]) {
    const lamp = new Mesh(new SphereGeometry(r, 16, 12), new MeshBasicMaterial({ color: new Color(1, 0.94, 0.84).multiplyScalar(k) }));
    lamp.position.set(x, y, z); scene.add(lamp);
  }
  const pmrem = new PMREMGenerator(renderer), tex = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return tex;
}
