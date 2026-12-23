import { AdditiveBlending, BufferAttribute, BufferGeometry, CircleGeometry, Color, DoubleSide, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, Points, Quaternion, RepeatWrapping, ShaderMaterial, SphereGeometry, Vector2, Vector3, Vector4 } from 'three';
import { FONT, giantArt, INK, panelArt, plateArt } from './paint';
import { R, THROW, type Ball, type Vec } from './sim';

const TAU = Math.PI * 2, UP = new Vector3(0, 1, 0);
/** Straal van de reuzenbal en de hoogte van zijn middelpunt. */
const GIANT = 5.1, GIANT_Y = -6.05;

export const brass = (roughness = 0.3) => new MeshStandardMaterial({ color: 0xe0a53c, metalness: 0.92, roughness });
export const lathe = (points: [number, number][], seg = 96) => new LatheGeometry(points.map(([x, y]) => new Vector2(x, y)), seg);

/** Lichtpuntjes met een halo in één tekenopdracht. `size` in meters. */
export class Halo extends Points<BufferGeometry, ShaderMaterial> {
  readonly tint: BufferAttribute;
  constructor(spots: Vector3[], size: number, color: number | string, strength = 1) {
    const g = new BufferGeometry().setFromPoints(spots), c = new Color(color), tint = new BufferAttribute(new Float32Array(spots.flatMap(() => [c.r, c.g, c.b])), 3);
    g.setAttribute('tint', tint);
    super(g, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uHalf: { value: 360 }, uSize: { value: size }, uK: { value: strength } },
      vertexShader: 'attribute vec3 tint; varying vec3 vT; uniform float uHalf; uniform float uSize; void main(){ vT = tint; vec4 p = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * p; gl_PointSize = uSize * uHalf * projectionMatrix[1][1] / gl_Position.w; }',
      fragmentShader: `varying vec3 vT; uniform float uK; void main(){ float r = length(gl_PointCoord * 2. - 1.); float a = pow(max(0., 1. - r), 2.4) * .55 + (1. - smoothstep(.0, .3, r)) * .8; if (a < .01) discard; gl_FragColor = vec4(vT * uK, a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }));
    this.tint = tint; this.frustumCulled = false; this.renderOrder = 4;
    this.onBeforeRender = (gl) => { this.material.uniforms.uHalf.value = gl.domElement.height / 2; };
  }
}

/** Geschulpte stoffen rand: om en om rood en room, met goud afgebiesd. */
export function valance(r: number, y: number, drop: number, n: number, flare = 0.12) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [], tones = [new Color(INK.red), new Color(INK.cream)], gold = new Color(INK.gold), K = 8;
  for (let i = 0; i < n; i++) for (let k = 0; k <= K; k++) {
    const u = k / K, a = (i + u) / n * TAU, deep = drop * (0.45 + 0.55 * Math.sin(Math.PI * u) ** 0.7), fold = 1 + 0.012 * Math.sin(u * Math.PI * 3), at = pos.length / 3;
    for (const [d, c] of [[0, tones[i % 2]], [deep * 0.84, tones[i % 2]], [deep * 0.85, gold], [deep, gold]] as const) { const q = (r + flare * d / drop) * fold; pos.push(Math.cos(a) * q, y - d, Math.sin(a) * q); const s = d ? 1 : 0.55; col.push(c.r * s, c.g * s, c.b * s); }
    if (k < K) for (let m = 0; m < 3; m++) idx.push(at + m, at + m + 1, at + m + 4, at + m + 1, at + m + 5, at + m + 4);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(col), 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

const N = 52, WARM = new Color('#ffc45e'), DIM = new Color('#7a4a1c'), HOT = new Color('#ff2a14'), WHITE = new Color('#fff6d8');

/** De plaat met koperen rand, lampjes en waarschuwingen, op een reuzenbal in een versierde voet. */
export class Plate extends Group {
  /** Draait mee met de helling; spelers staan hierin. */
  readonly top = new Group();
  private giant: Mesh; private halo: Halo; private bulbs: InstancedMesh; private signs: ShaderMaterial;
  private spin = new Quaternion(); private axis = new Vector3(); private normal = new Vector3(); private c = new Color();

  constructor(px: number) {
    super();
    const art = plateArt(px); void document.fonts.load(`64px ${FONT}`).then(() => art.redraw());
    const face = new Mesh(new CircleGeometry(R + 0.05, 96), new MeshStandardMaterial({ map: art.map, roughness: 0.6, envMapIntensity: 0.22 })); face.rotation.x = -Math.PI / 2; face.receiveShadow = true;
    const rim = new Mesh(lathe([[R + 0.02, 0.0], [R + 0.03, 0.07], [R + 0.09, 0.115], [R + 0.2, 0.115], [R + 0.27, 0.06], [R + 0.27, -0.04], [R + 0.2, -0.09], [R + 0.17, -0.1]], 128), brass());
    const band = new Mesh(lathe([[R + 0.17, -0.09], [R + 0.17, -0.42]], 128), new MeshStandardMaterial({ map: this.panels(26), roughness: 0.4 }));
    const bead = new Mesh(lathe([[R + 0.17, -0.41], [R + 0.25, -0.44], [R + 0.25, -0.52], [R + 0.12, -0.56]], 96), brass());
    const belly = new Mesh(lathe([[R + 0.12, -0.55], [4.2, -0.78], [1.6, -0.96], [0, -0.96]], 48), new MeshStandardMaterial({ color: 0x6d1420, roughness: 0.6, side: DoubleSide }));
    const skirt = new Mesh(valance(R + 0.2, -0.5, 0.62, 44), new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: DoubleSide }));
    for (const m of [rim, band, bead, belly, skirt]) m.castShadow = true;
    const spots = Array.from({ length: N }, (_, i) => { const a = i / N * TAU; return new Vector3(Math.cos(a) * (R + 0.145), 0.19, -Math.sin(a) * (R + 0.145)); });
    this.bulbs = new InstancedMesh(new SphereGeometry(0.1, 10, 8), new MeshBasicMaterial(), N);
    spots.forEach((p, i) => { this.bulbs.setMatrixAt(i, new Matrix4().makeTranslation(p)); this.bulbs.setColorAt(i, WARM); });
    this.halo = new Halo(spots, 0.95, WARM.getHex());
    this.signs = new ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3,
      uniforms: { uTime: { value: 0 }, uWarn: { value: new Vector4() }, uBalls: { value: Array.from({ length: 4 }, () => new Vector4()) } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      // uWarn: richting, kracht. uBalls: hoek, straal, voortgang 0..1, zichtbaar.
      fragmentShader: `varying vec2 vP; uniform float uTime; uniform vec4 uWarn; uniform vec4 uBalls[4];
        float band(float x){ float f = fract(x), w = fwidth(x) * 1.2; return smoothstep(0., w, f) * (1. - smoothstep(.5, .5 + w, f)); }
        void main(){
          vec4 o = vec4(0.); float r = length(vP) / ${R.toFixed(1)};
          float c = dot(normalize(vP + 1e-4), uWarn.xy), an = acos(clamp(c, -1., 1.)), m = (1. - smoothstep(.72, 1., an)) * smoothstep(.46, .66, r) * uWarn.z;
          float chev = band(r * 5. - an * an * 1.3 - uTime * 2.6);
          o = vec4(mix(vec3(.70, .0, .01), vec3(1., .72, .42), chev), m * (.72 + .24 * chev));
          for (int i = 0; i < 4; i++) { vec4 b = uBalls[i]; if (b.w < .01) continue;
            vec2 e = vec2(cos(b.x), sin(b.x)); float along = ${R.toFixed(1)} - dot(vP, e), side = abs(dot(vP, vec2(-e.y, e.x))), w = b.y + .12;
            float lane = (1. - smoothstep(w - .06, w, side)) * smoothstep(-.4, .1, along) * (1. - smoothstep(1.2, 3.6, along)), arrow = band(along * .85 + side * .8 - uTime * 2.6);
            float d = length(vP - e * ${(R - 0.2).toFixed(1)}), ring = 1. - smoothstep(.04, .1, abs(d - b.y * (1. + 2.2 * (1. - b.z))));
            float a = max(lane * (.3 + .6 * arrow), ring) * b.w; vec3 q = mix(vec3(.02, .015, .06), vec3(1., .58, .06), max(arrow, ring));
            o = vec4(mix(o.rgb, q, a), max(o.a, a)); }
          if (o.a < .01) discard; gl_FragColor = o;
          #include <colorspace_fragment>
        }`,
    });
    const signs = new Mesh(new CircleGeometry(R, 64), this.signs); signs.rotation.x = -Math.PI / 2; signs.position.y = 0.012; signs.renderOrder = 1;
    this.top.add(face, rim, band, bead, belly, skirt, this.bulbs, this.halo, signs);

    this.giant = new Mesh(new SphereGeometry(GIANT, 64, 40), new MeshStandardMaterial({ map: giantArt(), roughness: 0.32, envMapIntensity: 0.8 })); this.giant.position.y = GIANT_Y; this.giant.receiveShadow = true;
    const cup = new Mesh(lathe([[4.9, -7.0], [5.35, -6.75], [5.62, -6.8], [5.72, -7.0], [5.6, -7.2]], 96), brass()), base = new Mesh(lathe([[5.6, -7.15], [5.9, -8.2]], 96), new MeshStandardMaterial({ map: this.panels(16), roughness: 0.45 }));
    base.receiveShadow = true;
    this.add(this.top, this.giant, cup, base);
  }

  private panels(n: number) { const m = panelArt(); m.wrapS = RepeatWrapping; m.repeat.x = n; return m; }

  /** Zet de plaat schuin. De reuzenbal rolt mee onder de plaat. */
  tilt(t: Vec) {
    const a = Math.hypot(t.x, t.y);
    this.normal.set(a ? t.x / a * Math.sin(a) : 0, Math.cos(a), a ? -t.y / a * Math.sin(a) : 0);
    this.top.quaternion.setFromUnitVectors(UP, this.normal);
    this.axis.set(-t.y, 0, -t.x); const roll = -a * 1.2;
    this.giant.quaternion.setFromAxisAngle(a ? this.axis.normalize() : UP, a ? roll : 0).multiply(this.spin.setFromAxisAngle(UP, 0.35));
  }

  /** Lampjes en pijlen. `warn` = de kant waar de plaat zo naartoe gaat, met de kracht 0..1. */
  lights(time: number, tilt: Vec, warn: Vec | null, power: number, balls: readonly Ball[], danger: number) {
    const u = this.signs.uniforms, a = warn ? Math.atan2(warn.y, warn.x) : 0, low = Math.atan2(tilt.y, tilt.x), steep = Math.min(1, Math.hypot(tilt.x, tilt.y) / 0.3);
    u.uTime.value = time; (u.uWarn.value as Vector4).set(Math.cos(a), Math.sin(a), power * (0.8 + 0.2 * Math.sin(time * 22)), 0);
    const flying = balls.filter((b) => b.wait > 0);
    (u.uBalls.value as Vector4[]).forEach((v, i) => { const b = flying[i]; if (b) v.set(Math.atan2(b.y, b.x), b.r, 1 - b.wait / THROW, Math.min(1, (THROW - b.wait) * 5)); else v.w = Math.max(0, v.w - 0.12); });
    for (let i = 0; i < N; i++) {
      const q = i / N * TAU, chase = 0.5 + 0.5 * Math.sin(q * 6.5 - time * (3 + 7 * danger));
      this.c.lerpColors(DIM, WARM, 0.45 + 0.55 * chase);
      // De lage kant gloeit rood naarmate de plaat schuiner staat; een aankondiging knippert fel.
      this.c.lerp(HOT, 0.75 * steep * Math.max(0, Math.cos(q - low)) ** 3);
      if (power > 0) this.c.lerp(Math.sin(time * 26) > 0 ? WHITE : HOT, power * Math.min(1, Math.max(0, Math.cos(q - a) - 0.35) * 3));
      this.bulbs.setColorAt(i, this.c); this.halo.tint.setXYZ(i, this.c.r, this.c.g, this.c.b);
    }
    this.bulbs.instanceColor!.needsUpdate = this.halo.tint.needsUpdate = true;
  }
}
