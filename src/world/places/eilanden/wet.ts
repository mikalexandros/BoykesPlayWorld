import { Vector4, type IUniform, type MeshToonMaterial, type Vector3 } from 'three';
import { day } from '../../daylight';
import { clay } from '../../materials';
import { BOUNDS, type Terrain } from '../../terrain';
import { pools } from './gloed';

interface Wet {
  /** Eigen beweging in de vertexshader: verandert `transformed` en `vNormal`. `vertex` en `fragment` zijn de declaraties erbij, `color` past `diffuseColor` aan. */
  pose?: string; vertex?: string; fragment?: string; color?: string; uniforms?: Record<string, IUniform>;
  /** Zo diep kijk je het water in: daaronder is alles zee. `tint` is hoeveel zeekleur er vlak onder de waterlijn al overheen ligt. */
  sight?: number; tint?: number;
  /** Lampen in de buurt, op hun plek in de wereld: daar valt 's avonds warm licht omheen. */
  lamps?: readonly Vector3[];
}

/** Zelfde kleurverloop als de zee zelf (`makeSea`), dus wat diep genoeg zit, lost er zonder rand in op. */
const TINT = (sight: number, tint: number) => /* glsl */ `
  if (vDeep > -.4) {
    vec2 q = clamp(vWP.xz, uBounds.xy, uBounds.zw); float off = texture2D(uCoast, (q-uBounds.xy)/(uBounds.zw-uBounds.xy)).r + length(vWP.xz-q);
    float swell = sin(vWP.x*.045+uTime*.05)*sin(vWP.z*.06-uTime*.04), e = off+swell*1.6*smoothstep(3.,14.,off);
    vec3 zee = mix(shallow, lagoon, smoothstep(.1,2.6,e)); zee = mix(zee, open, smoothstep(2.6,11.,e)); zee = mix(zee, deep, smoothstep(12.,40.,e)*(.82+.18*swell));
    float under = smoothstep(-.004, .004, vDeep);
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(zee,1.)).rgb, under*mix(${tint.toFixed(2)}, 1., smoothstep(0., ${sight.toFixed(2)}, vDeep)));
    // Het schuim is overal even breed, of de vorm nu steil of vlak het water in gaat.
    float grade = length(vec2(dFdx(vDeep), dFdy(vDeep)))/max(length(vec4(dFdx(vWP.xz), dFdy(vWP.xz))), 1e-4);
    float away = vDeep > 0. ? vDeep/max(grade, .08) : -vDeep*2.6, line = .15+.05*sin(vWP.x*2.7+uTime*1.1)*sin(vWP.z*2.3-uTime*.9), w = fwidth(away)+.004;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, linearToOutputTexel(vec4(foam,1.)).rgb, 1.-smoothstep(line-w, line+w, away));
  }`;

/**
 * Klei die in zee staat, drijft of zwemt. Verder van de kant is het water dicht: wat eronder zit, zou je nooit zien. Daarom ligt alles onder de
 * waterlijn plat op het water, gekleurd naar de zee, hoe dieper hoe meer. Het leest als een vorm onder water en krijgt vanzelf een rand schuim.
 * Zet een rij punten vlak bij de waterlijn, anders komt het schuim te hoog te liggen.
 */
export function wet(terrain: Terrain, { pose, vertex = '', fragment = '', color, uniforms, sight = 2, tint = 0.4, lamps = [] }: Wet = {}): MeshToonMaterial {
  const glow = lamps.length ? pools(lamps) : null;
  const { depthMap } = terrain, hx = (BOUNDS.maxX - BOUNDS.minX) / (depthMap.image.width - 1) / 2, hz = (BOUNDS.maxZ - BOUNDS.minZ) / (depthMap.image.height - 1) / 2;
  const sea = { ...day, uCoast: { value: depthMap }, uBounds: { value: new Vector4(BOUNDS.minX - hx, BOUNDS.minZ - hz, BOUNDS.maxX + hx, BOUNDS.maxZ + hz) } };
  const m = clay({
    colorGLSL: `${color ?? ''} ${glow?.color ?? ''}`,
    attributesGLSL: {
      vertex: `varying float vDeep; ${vertex} ${glow?.vertex ?? ''}`,
      assign: `${pose ? `${pose} vWP = (wm*vec4(transformed,1.)).xyz;` : ''} ${glow ? 'vAt = vWP;' : ''} vDeep = -vWP.y;
        if (vDeep > 0.) vWP.y = (.055-.009*min(vDeep,4.))*max(1., distance(cameraPosition, vWP)*.025);`,
      fragment: `varying float vDeep; uniform sampler2D uCoast; uniform vec4 uBounds; uniform vec3 shallow, lagoon, open, deep, foam; ${fragment} ${glow?.fragment ?? ''}`,
    },
  });
  const knead = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    knead.call(m, s, r); Object.assign(s.uniforms, sea, uniforms, glow?.uniforms);
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', 'vec4 mvPosition = viewMatrix*vec4(vWP,1.); gl_Position = projectionMatrix*mvPosition;');
    s.fragmentShader = s.fragmentShader.replace('#include <fog_fragment>', `${TINT(sight, tint)}\n#include <fog_fragment>`);
  };
  const key = m.customProgramCacheKey(); m.customProgramCacheKey = () => `nat${sight}/${tint}${key}`;
  return m;
}
