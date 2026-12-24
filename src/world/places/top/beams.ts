import { AdditiveBlending, Color, CylinderGeometry, InstancedMesh, Matrix4, Mesh, Quaternion, ShaderMaterial, Vector3 } from 'three';
import { merge } from '../../geo';
import { shared } from '../../materials';
import { V } from '../../sculpt';

const UP = V(0, 1, 0);
/** Lichtbundel: een egale, heldere kegel die naar het eind toe oplost. Alleen te zien als het schemert. */
const light = (hex: number, power: number) => new ShaderMaterial({
  transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uDusk: shared.uDusk, uColor: { value: new Color(hex) }, uPower: { value: power } },
  vertexShader: `varying float vFar; varying vec3 vN, vV; void main(){ vFar = uv.y; vec4 p = vec4(position,1.); vec3 n = normal;
    #ifdef USE_INSTANCING
      p = instanceMatrix*p; n = mat3(instanceMatrix)*n;
    #endif
    p = modelViewMatrix*p; vN = normalMatrix*n; vV = p.xyz; gl_Position = projectionMatrix*p; }`,
  fragmentShader: `varying float vFar; varying vec3 vN, vV; uniform float uDusk, uPower; uniform vec3 uColor; void main(){ float edge = smoothstep(.0, .55, abs(dot(normalize(vN), normalize(vV)))); gl_FragColor = vec4(uColor*uDusk*uPower*edge*pow(1.-vFar, 1.3), 1.);
    #include <colorspace_fragment>
  }`,
});
const cone = (from: number, to: number, long: number) => new CylinderGeometry(to, from, long, 26, 1, true).translate(0, long / 2, 0);

/** Vaste schijnwerpers, van lens naar doel. Samen één tekenopdracht. */
export function spots(list: readonly (readonly [from: Vector3, to: Vector3])[]) {
  const m = new Mesh(merge(list.map(([a, b]) => { const d = b.clone().sub(a), long = d.length(); return cone(0.3, 0.95, long * 1.15).applyQuaternion(new Quaternion().setFromUnitVectors(UP, d.normalize())).translate(a.x, a.y, a.z); })), light(0xffcf73, 0.34));
  m.renderOrder = 3; return m;
}

/** Zoeklichten die tijdens het feest langs de hemel zwaaien. */
export class Search extends InstancedMesh {
  private readonly m = new Matrix4(); private readonly q = new Quaternion(); private readonly d = new Vector3(); private readonly one = V(1, 1, 1);
  constructor(private readonly feet: readonly Vector3[]) { super(cone(0.45, 4.2, 60), light(0x9fc4ff, 0.5), feet.length); this.frustumCulled = false; this.visible = false; this.renderOrder = 3; }
  sweep(t: number) {
    this.feet.forEach((p, i) => { const s = i % 2 ? 1 : -1, a = s * (0.28 + 0.34 * Math.sin(t * 0.7 + (i >> 1) * 1.9)); this.setMatrixAt(i, this.m.compose(p, this.q.setFromUnitVectors(UP, this.d.set(Math.sin(a), Math.cos(a), -0.3).normalize()), this.one)); });
    this.instanceMatrix.needsUpdate = true;
  }
}
