import { Color, Mesh, PlaneGeometry, Vector4 } from 'three';
import type { Theme } from './islandMap';
import { clay } from './materials';
import type { Terrain } from './terrain';

/** Het water op hoogte nul: drie tonen naar diepte en één lijntje schuim langs de kant. */
export function makeWater({ depth, bounds: { x0, x1, z0, z1 } }: Terrain, { water }: Theme) {
  const hue = (hex: number) => ({ value: new Color(hex) }), mesh = new Mesh(new PlaneGeometry(900, 900).rotateX(-Math.PI / 2), clay({
    textured: true, rim: 0,
    uniforms: { uNear: hue(water.near), uMid: hue(water.mid), uDeep: hue(water.deep), uFoam: hue(water.foam), uDepth: { value: depth }, uArea: { value: new Vector4(x0, z0, x1 - x0, z1 - z0) } },
    attributesGLSL: { vertex: '', assign: '', fragment: 'uniform vec3 uNear, uMid, uDeep, uFoam; uniform vec4 uArea; uniform sampler2D uDepth;' },
    colorGLSL: /* glsl */ `
      float deep = -texture2D(uDepth, (vWP.xz - uArea.xy)/uArea.zw).r, n = vn(vWP.xz*.12 + uTime*.04);
      vec3 w = mix(uNear, uMid, smoothstep(.2, 1.6, deep + n*.5)); w = mix(w, uDeep, smoothstep(1.8, 4.5, deep + n));
      float edge = .16 + .07*sin(uTime*.9 + vWP.x*.25 + vWP.z*.2) + (vn(vWP.xz*.8)-.5)*.12; w = mix(w, uFoam, crisp(edge - deep)*.9);
      vec2 g = vec2(vWP.x*.17 + uTime*.08, vWP.z*1.1 - uTime*.05); float glint = vn(g)*.55 + vn(g*2.3+5.)*.45; w = mix(w, uFoam, .15*crisp(glint-.76)*smoothstep(1., 2.5, deep));
      diffuseColor.rgb = w;`,
  }));
  mesh.receiveShadow = true; mesh.frustumCulled = false;
  return mesh;
}
