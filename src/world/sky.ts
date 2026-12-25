import { BackSide, Color, Mesh, ShaderMaterial, SphereGeometry } from 'three';
import type { Theme } from './islandMap';

/** Effen lucht met één zacht verloop, die altijd om de camera heen staat. */
export function makeSky({ sky }: Theme): Mesh<SphereGeometry, ShaderMaterial> {
  const mesh = new Mesh(new SphereGeometry(1, 24, 12), new ShaderMaterial({
    side: BackSide, depthWrite: false, depthTest: false, uniforms: { uTop: { value: new Color(sky.top) }, uLow: { value: new Color(sky.low) } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * vec4(mat3(viewMatrix)*position*100., 1.); }',
    fragmentShader: 'varying vec3 vD; uniform vec3 uTop, uLow; void main(){ gl_FragColor = vec4(mix(uLow, uTop, smoothstep(.02, .55, normalize(vD).y)), 1.);\n#include <colorspace_fragment>\n}',
  }));
  mesh.renderOrder = -10; mesh.frustumCulled = false;
  return mesh;
}
