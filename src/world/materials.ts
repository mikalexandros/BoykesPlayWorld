import { BackSide, Color, DataTexture, DoubleSide, LinearFilter, Mesh, MeshBasicMaterial, MeshToonMaterial, PMREMGenerator, RedFormat, Scene, ShaderMaterial, SphereGeometry, type IUniform, type Texture, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';

/** Gedeelde uniforms: één keer per beeld bijwerken voor de hele wereld. */
export const shared = {
  uTime: { value: 0 },
  /** Tint van alles wat niet in de zon staat; elke kaart heeft zijn eigen. */
  uShade: { value: new Color(1, 1, 1) },
};

export const GLSL_NOISE = /* glsl */ `
float h21(vec2 p){ p = mod(p, 289.); p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(h21(i),h21(i+vec2(1,0)),f.x), mix(h21(i+vec2(0,1)),h21(i+vec2(1,1)),f.x), f.y); }
float fbm(vec2 p){ return vn(p)*.55 + vn(p*2.1+7.)*.3 + vn(p*4.3+3.)*.15; }
/** Harde grens die op elke afstand precies één beeldpunt zacht is. */
float crisp(float e){ float w = max(fwidth(e)*.75, 1e-4); return smoothstep(-w, w, e); }
`;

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
  sway?: boolean; rim?: number; glow?: number; textured?: boolean;
  /** Eigen uniforms voor `colorGLSL`; ze tellen niet mee voor het programma, dus kaarten delen de shader. */
  uniforms?: Record<string, IUniform>;
  colorGLSL?: string; attributesGLSL?: { vertex: string; assign: string; fragment: string };
}

/** Basismateriaal van de hele wereld: matte klei in vertexkleuren, met warm licht, koele schaduw en optioneel wind. */
export function clay(o: ClayOptions = {}): MeshToonMaterial {
  const m = new MeshToonMaterial({ vertexColors: !o.textured, gradientMap: ramp, side: DoubleSide });
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    Object.assign(s.uniforms, shared, o.uniforms);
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
        varying vec3 vWP; varying vec3 vWN; uniform float uTime; uniform vec3 uShade; ${GLSL_NOISE} ${o.attributesGLSL?.fragment ?? ''}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${o.colorGLSL ?? ''}`)
      .replace('#include <opaque_fragment>', `
        #if NUM_DIR_LIGHTS > 0
          // Schaduw wordt nooit grijs: hij kleurt koel en houdt de verzadiging van het voorwerp zelf.
          float sunK = dot(reflectedLight.directDiffuse, vec3(PI)) / max(dot(diffuseColor.rgb*directionalLights[0].color, vec3(1.)), .01);
          outgoingLight *= mix(vec3(1.), uShade*(.78+.44*diffuseColor.rgb), 1.-smoothstep(.08,.62,sunK));
        #endif
        float rimF = 1. - saturate(abs(dot(normalize(normal), normalize(vViewPosition)))); rimF *= rimF*rimF;
        outgoingLight += (diffuseColor.rgb*.8 + vec3(.05,.06,.08)) * rimF * ${((o.rim ?? 0.45) * 0.55).toFixed(3)} * smoothstep(-.3,.7,vWN.y);
        outgoingLight += diffuseColor.rgb * ${(o.glow ?? 0).toFixed(3)} * .45;
        // De toonmapping trekt bij elke kleur het beetje wit van een glansvlak af. Matte klei heeft geen glans: geef dat terug, dan klopt de geschilderde kleur.
        { float lo = max(min(outgoingLight.r,min(outgoingLight.g,outgoingLight.b)),0.)*1.08; outgoingLight += (lo < .04 ? sqrt(lo*.16)-lo : .04)/1.08; }
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => JSON.stringify({ ...o, uniforms: 0 });
  return m;
}

/** Gedeeld door alles wat gebouwd is of groeit, op elke kaart: de kleur zit in de vorm. */
export const MAT = { solid: clay({ rim: 0.25 }), plant: clay({ sway: true, rim: 0.25 }) };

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
