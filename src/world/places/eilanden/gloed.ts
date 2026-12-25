import type { IUniform, MeshToonMaterial, Vector3 } from 'three';
import { clay } from '../../materials';

/** Zo ver reikt een lantaarn van gewone maat. */
const REACH = 1.7;

/** Shaderregels voor lampen op vaste plekken: 's avonds valt er warm licht op alles eromheen. `vAt` is de plek in hetzelfde stelsel als de lampen. */
export const pools = (lamps: readonly Vector3[], reach = REACH) => ({
  vertex: 'varying vec3 vAt;', assign: 'vAt = transformed;', fragment: `varying vec3 vAt; uniform vec3 uLamp[${lamps.length}];`, uniforms: { uLamp: { value: lamps } } as Record<string, IUniform>,
  color: `if (uDusk > 0.) { float warm = 0.; for (int i = 0; i < ${lamps.length}; i++) { vec3 d = (uLamp[i]-vAt)/${reach.toFixed(2)}; warm += exp(-dot(d,d)); }
    totalEmissiveRadiance += (diffuseColor.rgb*.9+.04)*vec3(1.,.58,.22)*min(warm, 1.1)*uDusk; }`,
});

/** Gewone klei, met wind, waar het lamplicht op valt. Bij spullen die meerijden, staan de lampen op hun plek binnen het voorwerp zelf. */
export function lamplit(lamps: readonly Vector3[], reach?: number): MeshToonMaterial {
  const { uniforms, color, ...glsl } = pools(lamps, reach), m = clay({ sway: true, colorGLSL: color, attributesGLSL: glsl }), knead = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { knead.call(m, s, r); Object.assign(s.uniforms, uniforms); };
  return m;
}
