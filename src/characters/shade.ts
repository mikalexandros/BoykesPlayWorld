import { BufferAttribute, BufferGeometry, Mesh, MultiplyBlending, ShaderMaterial, Vector3 } from 'three';

/** Halve breedte van het vlak waar alle vlekken op passen. */
const REACH = 1.3;
const quad = (() => { const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1].map((n) => n * REACH)), 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();

/** Zachte schaduw op de grond: een brede vlek onder het lijf en een donkere onder elke voet. Zo staat een held ook buiten de zon stevig op zijn plek. */
export class Shade extends Mesh<BufferGeometry, ShaderMaterial> {
  /** Plek op de grond (x, z) in de ruimte van het personage, en hoe sterk de vlek is. */
  readonly spots = [new Vector3(), new Vector3(), new Vector3()];

  constructor() {
    super(quad);
    this.material = new ShaderMaterial({
      transparent: true, depthWrite: false, premultipliedAlpha: true, blending: MultiplyBlending, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2,
      uniforms: { uSpots: { value: this.spots } },
      vertexShader: 'varying vec2 vP; void main() { vP = position.xz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uSpots[3];
        float spot(vec3 s, vec2 size) { float d = 1. - min(1., length((vP - s.xy) / size)); return d * d * (3. - 2. * d) * s.z; }
        void main() { float a = 1. - (1. - .4 * spot(uSpots[0], vec2(.78, .62))) * (1. - .5 * spot(uSpots[1], vec2(.3, .36))) * (1. - .5 * spot(uSpots[2], vec2(.3, .36)));
          gl_FragColor = vec4(mix(vec3(1.), vec3(.36, .3, .62), a), 1.); }`,
    });
    this.renderOrder = 1; this.frustumCulled = false;
  }
}
