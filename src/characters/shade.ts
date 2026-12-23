import { BufferAttribute, BufferGeometry, Mesh, MultiplyBlending, ShaderMaterial, Vector3 } from 'three';
import { LIMBS, type Frame } from './poses';
import { SIDES, type Puppet, type Template } from './rig';

/** Halve breedte van het vlak waar alle vlekken op passen. */
const REACH = 1.3;
const quad = new BufferGeometry().setIndex([0, 1, 2, 0, 2, 3]).setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 0, -1, -1, 0, -1].map((n) => n * REACH)), 3));

/** Zachte schaduw op de grond: een brede vlek onder het lijf en een donkere onder elke voet. Zo staat een held ook buiten de zon stevig op zijn plek. */
export class Shade extends Mesh<BufferGeometry, ShaderMaterial> {
  /** Plek op de grond (x, z) in de ruimte van het personage, en hoe sterk de vlek is: het lijf, links, rechts. */
  private spots = [new Vector3(), new Vector3(), new Vector3()];
  /** Hoogte van de grond, en of er nog wel grond onder zijn voeten is. */
  private ground = 0; lost = false;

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

  /** Hij staat hier op de grond. */
  land(y: number) { this.ground = y; this.lost = false; }

  /** De grond loopt mee over een helling. Wie zonder sprong recht omhoog gaat, klimt of vliegt: dan is er geen grond meer om op te vertrouwen. */
  track(y: number, rise: number, along: number, leaping: boolean) {
    const off = Math.abs(y - this.ground);
    if (along > 0.8 && rise < along * 1.5 || rise < 0.25 && off < 0.12) this.land(y); else if (!leaping && rise > 0.6 && off > 0.5) this.lost = true;
  }

  /** Legt de vlekken onder lijf en voeten en laat ze vervagen met de hoogte: het personage staat op `y`, het lijf zweeft daar `air` boven en is `yaw` gedraaid. */
  place(f: Frame, puppet: Puppet, { joints, limbs, at }: Template, size: number, y: number, air: number, yaw: number) {
    const high = y - this.ground + air, cos = Math.cos(yaw) * size, sin = Math.sin(yaw) * size, hips = puppet.where(joints.hips), { spots } = this;
    this.visible = !this.lost && high > -0.4 && high < 1.6; if (!this.visible) return;
    this.position.y = this.ground - y + 0.035;
    spots[0].set(hips.x * cos + hips.z * sin, hips.z * cos - hips.x * sin, Math.max(0, 1 - high / 1.5));
    for (let n = 0; n < 2; n++) {
      const s = SIDES[n], { foot } = limbs[s], p = puppet.where(foot), out = f[LIMBS[s].sole + 1], x = p.x + Math.sin(out) * 0.07, z = p.z + Math.cos(out) * 0.07;
      spots[n + 1].set(x * cos + z * sin, z * cos - x * sin, Math.max(0, 1 - Math.max(0, high + (p.y - at[foot].y) * size) / 0.4));
    }
  }
}
