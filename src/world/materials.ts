import { BackSide, Color, DataTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, MeshStandardMaterial, MeshToonMaterial, PMREMGenerator, RedFormat, Scene, ShaderMaterial, SphereGeometry, Vector3, type Points, type Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';

/** Gedeelde uniforms: één keer per frame bijwerken voor de hele wereld. */
export const shared = {
  uTime: { value: 0 },
  /** Middelpunt en straal van het kijkgat waarmee grotdaken openvallen rond de actieve speler. */
  uCut: { value: new Vector3() },
  uCutRadius: { value: 0 },
  /** Halve hoogte van het tekenvlak in pixels, zodat lichtpuntjes op elk scherm even groot zijn. */
  uHalf: { value: 360 },
  /** 0 = overdag, 1 = donker genoeg voor lampen: avond of in de grot. */
  uDusk: { value: 0 },
  /** Tint van alles wat niet in de zon staat. */
  uShade: { value: new Color(1, 1, 1) },
  /** 1 = onder water: dan speelt er golvend licht over alles heen. */
  uDeep: { value: 0 },
  /** Kleur waar de hele wereld 's avonds en in de grot een beetje naartoe trekt, zodat geel in blauw licht niet grijs wordt. */
  uVeil: { value: new Vector3(1, 1, 1) }, uVeiled: { value: 0 },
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

/**
 * Rots in schone, dikke lagen. Elke laag heeft bovenaan een lichte schuine kant en onderaan een donkere voeg; de lagen golven
 * traag mee met het land. `strata` krijgt de drie rotstonen van het gebied, `rockColor` is de violette grotrots.
 */
export const GLSL_ROCK = /* glsl */ `
float crisp(float e){ float w = max(fwidth(e)*.75, 1e-4); return smoothstep(-w, w, e); }
vec3 strata(vec3 p, vec3 light, vec3 full, vec3 dark){
  float s = p.y*.62 + sin(p.x*.21 + 1.3*sin(p.z*.13))*.42 + sin(p.z*.27 + p.x*.09)*.36; s += .13*sin(s*4.1);
  float i = floor(s), f = s - i, h = fract(sin(i*12.9898)*437.5453), w = max(fwidth(s), 1e-4), near = 1. - smoothstep(.12, .45, w);
  vec3 c = h < .30 ? mix(full, light, .55) : h < .62 ? full : h < .84 ? mix(full, dark, .45) : light;
  c = mix(c, mix(c, light, .6), smoothstep(.72-w, .72+w, f)*near);
  return mix(c, mix(full, dark, .8), smoothstep(.445-w, .445+w, abs(f-.5))*near);
}
vec3 rockColor(vec3 p, float fine){ return strata(p, vec3(.205,.158,.672), vec3(.102,.070,.479), vec3(.042,.028,.238))*(.94+.12*fine); }`;

/** Licht-ramp: egale schaduw, één duidelijke zachte grens en daarna een rustig oplopende lichte kant. */
const ramp = (() => {
  const data = new Uint8Array(256), s = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < 256; i++) { const v = i / 255; data[i] = 255 * (0.7 * s(0.53, 0.64, v) + 0.3 * s(0.55, 0.94, v)); }
  const tex = new DataTexture(data, 256, 1, RedFormat);
  tex.magFilter = tex.minFilter = LinearFilter;
  tex.needsUpdate = true;
  return tex;
})();

interface ClayOptions {
  sway?: boolean; cutaway?: boolean; rim?: number; glow?: number; textured?: boolean;
  /** Ramen, lampen en lantaarns: overdag gewoon hun eigen kleur, in het donker warm licht. */
  lamp?: boolean;
  colorGLSL?: string; attributesGLSL?: { vertex: string; assign: string; fragment: string };
}

/** Basismateriaal van de hele wereld: matte klei in vertexkleuren, met warm licht, koele schaduw en optioneel wind. */
export function clay(o: ClayOptions = {}): MeshToonMaterial {
  return enrich(new MeshToonMaterial({ vertexColors: !o.textured, gradientMap: ramp, side: DoubleSide }), o);
}

/** Glanzend materiaal (glazuur, goud, juweel): spiegelt de heldere lucht uit `makeEnvironment`. */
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
        varying vec3 vWP; varying vec3 vWN; uniform float uTime, uCutRadius, uDusk, uDeep, uVeiled; uniform vec3 uCut, uShade, uVeil; ${GLSL_NOISE} ${GLSL_ROCK} ${o.attributesGLSL?.fragment ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.cutaway ? `{ vec2 cd = (vWP.xz - uCut.xz - vec2(0., 1.5)) * vec2(.72, 1.);
          float cr = length(cd) + vn(vWP.xy*.5)*1.4 - uCutRadius; if (cr < 0.) discard;
          totalEmissiveRadiance += vec3(.30,.44,.80) * exp(-cr*7.) * smoothstep(0.,1.,uCutRadius); }` : ''}
        ${o.colorGLSL ?? ''}`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          // Schaduw wordt nooit grijs: hij kleurt koel en houdt de verzadiging van het voorwerp zelf.
          float sunK = dot(reflectedLight.directDiffuse, vec3(PI)) / max(dot(diffuseColor.rgb*directionalLights[0].color, vec3(1.)), .01);
          outgoingLight *= mix(vec3(1.), uShade*(.78+.44*diffuseColor.rgb), 1.-smoothstep(.08,.62,sunK));
        #endif
        ${o.textured ? '' : '{ vec3 lit = outgoingLight-totalEmissiveRadiance; outgoingLight += (dot(lit, vec3(.3,.6,.1))*uVeil-lit)*uVeiled; }'}
        if (uDeep > .0) { vec2 cq = vWP.xz*.85 + vWP.y*.3; float ca = sin(cq.x*1.3+uTime*.9+1.7*sin(cq.y*.9-uTime*.5)), cb = sin(cq.y*1.5-uTime*.7+1.6*sin(cq.x*.8+uTime*.6));
          outgoingLight += diffuseColor.rgb*vec3(.55,.95,.85)*pow(1.-.5*abs(ca+cb),7.)*max(vWN.y,0.)*uDeep; }
        float rimF = 1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))); rimF *= rimF*rimF;
        outgoingLight += (diffuseColor.rgb*.8 + vec3(.05,.06,.08)) * rimF * ${((o.rim ?? 0.45) * 0.55).toFixed(3)} * smoothstep(-.3,.7,vWN.y);
        outgoingLight += diffuseColor.rgb * ${(o.glow ?? 0).toFixed(3)} * (.45+.55*uDusk);
        ${o.lamp ? 'outgoingLight = mix(outgoingLight, diffuseColor.rgb*.95 + dot(diffuseColor.rgb,vec3(.3,.6,.1))*vec3(.95,.52,.12), uDusk);' : ''}
        ${m instanceof MeshToonMaterial ? `// De toonmapping trekt bij elke kleur het beetje wit van een glansvlak af. Matte klei heeft geen glans: geef dat terug, dan klopt de geschilderde kleur.
        { float lo = max(min(outgoingLight.r,min(outgoingLight.g,outgoingLight.b)),0.)*1.08; outgoingLight += (lo < .04 ? sqrt(lo*.16)-lo : .04)/1.08; }` : ''}
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => m.type + JSON.stringify(o);
  return m;
}

export const MAT = {
  prop: clay({ sway: true }),
  solid: clay(),
  glow: clay({ glow: 0.75 }),
  /** Ramen, lampen en lantaarns: gaan vanzelf aan als het donker wordt. */
  lamp: clay({ lamp: true }),
  /** Geglazuurd keramiek: vakjesranden, bogen, potten. */
  glaze: gloss(0.24, 0, { rim: 0.35 }),
  /** Gepolijst goud, voor accenten en de trofee. */
  gold: gloss(0.24, 0.9, { rim: 0.3, glow: 0.18 }),
  /** Edelsteen / zeeglas: diepe kleur die van binnenuit licht geeft. */
  jewel: gloss(0.1, 0.05, { rim: 1.1, glow: 0.28 }),
  /** Kristallen op de grotheuvel: verdwijnen samen met het dak zodra er iemand binnen loopt. */
  hillJewel: gloss(0.1, 0.05, { rim: 1.1, glow: 0.28, cutaway: true }),
  /** Binnenkant van de grot: violette rotslagen. */
  roof: clay({ cutaway: true, rim: 0.3, colorGLSL: 'diffuseColor.rgb = rockColor(vWP, .5);' }),
};

/** Omgevingsreflectie voor de glansmaterialen: blauwe lucht, lichte horizon, koele grond en een paar heldere lichtvlakken. */
export function makeEnvironment(renderer: WebGLRenderer): Texture {
  const scene = new Scene();
  scene.add(new Mesh(new SphereGeometry(50, 32, 16), new ShaderMaterial({
    side: BackSide,
    vertexShader: 'varying vec3 vD; void main(){ vD=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vD; void main(){ float y=normalize(vD).y;
      vec3 c=mix(vec3(.16,.20,.36),vec3(.80,.90,1.),smoothstep(-.5,.02,y)); c=mix(c,vec3(.16,.46,.92),smoothstep(.0,.8,y)); gl_FragColor=vec4(c,1.); }`,
  })));
  for (const [x, y, z, r, k] of [[-22, 30, 18, 7, 9], [20, 24, 14, 4, 4], [4, 14, -34, 6, 2.5]]) {
    const lamp = new Mesh(new SphereGeometry(r, 16, 12), new MeshBasicMaterial({ color: new Color(1, 0.98, 0.94).multiplyScalar(k) }));
    lamp.position.set(x, y, z); scene.add(lamp);
  }
  const pmrem = new PMREMGenerator(renderer), tex = pmrem.fromScene(scene, 0.03).texture;
  pmrem.dispose();
  return tex;
}
