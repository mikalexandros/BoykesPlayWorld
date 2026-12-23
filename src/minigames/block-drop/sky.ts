import { Color, DirectionalLight, Group, HemisphereLight, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Vector3 } from 'three';
import type { Quality } from '../../core/settings';
import { ball, join } from './shapes';

/** Lucht, wolken en licht. De dag schuift van gouden uur (0) via schemering (1) naar sterrennacht (2) terwijl de torens groeien. */
interface Hour { top: string; mid: string; low: string; lit: string; shade: string; sun: string; power: number; above: string; under: string; fill: number }
const HOURS: Hour[] = [
  { top: '#2f86e8', mid: '#bfe2f4', low: '#ffd596', lit: '#fffbf0', shade: '#f5c9a6', sun: '#ffdca6', power: 3.3, above: '#e4ecff', under: '#eab488', fill: 1.9 },
  { top: '#33307f', mid: '#a8549f', low: '#ff9d72', lit: '#ffc3a6', shade: '#8a5aa8', sun: '#ffb48f', power: 2.35, above: '#b9a4f0', under: '#a86a86', fill: 1.6 },
  { top: '#070b2c', mid: '#142364', low: '#3b56a8', lit: '#8ea8ea', shade: '#2c3f86', sun: '#c3d2ff', power: 2.35, above: '#8ea4f4', under: '#5a5a9a', fill: 2.1 },
];
const blend = (key: 'top' | 'mid' | 'low' | 'lit' | 'shade' | 'sun' | 'above' | 'under', out: Color, day: number) => { const i = Math.min(1, Math.floor(day)); return out.set(HOURS[i][key]).lerp(NEXT.set(HOURS[i + 1][key]), day - i); };
const NEXT = new Color();

export interface SkyUniforms {
  uNight: { value: number }; uTime: { value: number }; uDay: { value: number }; uAspect: { value: number }; uRise: { value: number };
  uTop: { value: Color }; uMid: { value: Color }; uLow: { value: Color }; uLit: { value: Color }; uShade: { value: Color };
}
export const skyUniforms = (): SkyUniforms => ({ uNight: { value: 0 }, uTime: { value: 0 }, uDay: { value: 0 }, uAspect: { value: 1.7 }, uRise: { value: 0 }, uTop: { value: new Color() }, uMid: { value: new Color() }, uLow: { value: new Color() }, uLit: { value: new Color() }, uShade: { value: new Color() } });

/** Achtergrond over het hele beeld: kleurverloop met zon, sterren, maan en noorderlicht. */
function backdrop(u: SkyUniforms) {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    uniforms: { ...u }, depthWrite: false, depthTest: false,
    vertexShader: 'varying vec2 vP; void main(){ vP = uv; gl_Position = vec4(position.xy, 1., 1.); }',
    fragmentShader: /* glsl */ `varying vec2 vP; uniform float uNight, uTime, uDay, uAspect, uRise; uniform vec3 uTop, uMid, uLow;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float stars(vec2 p, float n, float keep){ p *= n; vec2 c = floor(p), f = fract(p) - .5; float h = hash(c); if (h > keep) return 0.;
        vec2 o = vec2(hash(c + 3.1), hash(c + 7.7)) - .5; float r = length(f - o * .7), tw = .65 + .35 * sin(uTime * (1.5 + h * 30.) + h * 90.);
        return smoothstep(.05 + .075 * hash(c + 1.7), .0, r) * tw; }
      float curtain(vec2 p, float s){ float x = p.x * 2.1 + s, y = .5 + .13 * sin(x * 1.3 + uTime * .11) + .05 * sin(x * 3.9 - uTime * .17), d = p.y - y;
        float rays = .62 + .38 * sin(x * 21. + 4. * sin(x * 3. + uTime * .23)) * sin(x * 9. - uTime * .3); return smoothstep(-.015, .05, d) * exp(-max(0., d) * 5.2) * rays; }
      void main(){
        float y = vP.y + uRise * .05; vec2 p = vec2((vP.x - .5) * uAspect, vP.y);
        vec3 c = mix(uLow, uMid, smoothstep(.3, .62, y)); c = mix(c, uTop, smoothstep(.52, 1.05, y));
        vec2 sun = p - vec2(.34, .66 - uDay * .5); float r = length(sun), warm = 1. - smoothstep(.5, 1.35, uDay);
        c += warm * (vec3(1., .72, .36) * .5 * exp(-r * 3.2) + vec3(1., .9, .66) * smoothstep(.078, .07, r) * .8 + vec3(1., .8, .5) * .35 * exp(-max(0., r - .08) * 16.));
        if (uNight > .01) {
          vec2 q = p + vec2(0., uRise * .035); float fade = uNight * smoothstep(.25, .6, vP.y);
          c += (stars(q, 21., .32) * .95 + stars(q + 5.3, 44., .3) * .5) * vec3(.88, .93, 1.) * fade;
          float a = curtain(p, 0.), b = curtain(p * vec2(.8, 1.) + vec2(.3, -.12), 2.4);
          c += uNight * smoothstep(1.35, 1.95, uDay) * (mix(vec3(.12, .95, .66), vec3(.42, .3, .95), smoothstep(.5, .85, vP.y)) * a * .75 + mix(vec3(.1, .7, .85), vec3(.75, .3, .8), smoothstep(.45, .8, vP.y)) * b * .5);
          vec2 m = p - vec2(.3 * min(uAspect, 1.4), 1.02 - .3 * smoothstep(1., 2., uDay)); float d = length(m), disc = smoothstep(.074, .07, d);
          float crater = smoothstep(.02, .012, length(m - vec2(-.024, .02))) + smoothstep(.014, .008, length(m - vec2(.026, -.012))) + smoothstep(.011, .006, length(m - vec2(-.006, -.034)));
          c = mix(c, vec3(1., .96, .84) - crater * .13 - .12 * smoothstep(-.02, .07, m.x - m.y), disc * uNight); c += uNight * vec3(.62, .7, 1.) * .4 * exp(-max(0., d - .07) * 9.) * (1. - disc);
        }
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  }));
  m.frustumCulled = false; m.renderOrder = -10;
  return m;
}

/** Zacht wolkenmateriaal: licht van boven, schaduw van onder, en verder weg lost het op in de lucht. */
const cloudMaterial = (u: SkyUniforms) => new ShaderMaterial({
  uniforms: { ...u },
  vertexShader: 'varying vec3 vN; varying float vFar; varying float vY; void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vN = normalize(mat3(instanceMatrix) * normal); vY = position.y; vec4 v = viewMatrix * w; vFar = -v.z; gl_Position = projectionMatrix * v; }',
  fragmentShader: /* glsl */ `varying vec3 vN; varying float vFar; varying float vY; uniform vec3 uLit, uShade, uLow, uMid;
    void main(){ vec3 n = normalize(vN); float l = smoothstep(-.35, .95, n.y * .72 + n.x * .22 + n.z * .3); vec3 c = mix(uShade, uLit, l);
      c = mix(c, uLit, .25 * pow(1. - abs(n.z), 2.)); c = mix(c, mix(uLow, uMid, .25), clamp((vFar - 42.) / 80., 0., .9));
      gl_FragColor = vec4(c, 1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
/** Drie wolkenvormen; de laatste is eenvoudig en voor in de verte. */
const puff = (list: [number, number, number, number][], d: number) => join(list.map(([x, y, z, r]) => ball(r, '#ffffff', [x, y, z], { d: r < 1.1 ? 1 : d, s: [1.15, 0.82, 1] })));
const PUFFS: [number, number, number, number][][] = [
  [[0, 0.2, 0, 1.5], [-1.6, -0.1, 0.2, 1.1], [1.7, -0.05, 0, 1.2], [2.9, -0.35, 0.2, 0.75], [-2.7, -0.35, 0, 0.7], [0.5, 0.75, -0.4, 1.05]],
  [[0, 0, 0, 1.25], [1.35, 0.3, -0.2, 1.3], [2.7, -0.1, 0.1, 0.95], [-1.4, -0.2, 0.2, 0.85], [-2.3, -0.4, 0, 0.5]],
  [[0, 0.25, 0, 1.2], [1.3, -0.1, 0.1, 0.95], [-1.2, 0, 0, 0.9], [2.3, -0.3, 0, 0.7], [-2.2, -0.35, 0.1, 0.65]],
];
interface Drift { p: Vector3; s: number; v: number; kind: number; wide: number }

export class Sky extends Group {
  readonly u = skyUniforms(); readonly sun = new DirectionalLight(0xffffff, 2); readonly fill = new HemisphereLight(0xffffff, 0xffffff, 1);
  /** 0 = gouden uur, 1 = schemering, 2 = nacht. */
  day = 0;
  private drifts: Drift[] = []; private meshes: InstancedMesh[]; private m = new Matrix4(); private q = new Quaternion(); private s = new Vector3();
  constructor(quality: Quality, random: () => number, span: number) {
    super();
    const add = (kind: number, x: number, y: number, z: number, s: number, v: number, wide = 1) => this.drifts.push({ kind, p: new Vector3(x, y, z), s, v, wide });
    const r = (lo: number, hi: number) => lo + random() * (hi - lo);
    // Wolkenzee onder de stad, in rijen naar achteren; de eerste rijen zie je alleen op een staand scherm.
    for (const [z, y, n, s] of [[3, -22, 6, 2.4], [4, -17.5, 6, 2.2], [3, -13.4, 6, 2], [4.5, -9.8, 7, 1.8], [5.5, -6.6, 7, 1.5], [-7, -6.4, 9, 1.8], [-17, -6.6, 11, 2.2], [-30, -6.8, 14, 2.6], [-46, -7, 17, 3], [-66, -7.2, 20, 3.6], [-92, -7.6, 22, 4.8]] as const) {
      const w = span * 0.55 + 12 - z * 0.62, far = z < -25;
      for (let i = 0; i < n; i++) add(far ? 2 : i % 2, ((i + r(0.1, 0.9)) / n - 0.5) * 2 * w, y + r(-0.4, 0.6) * s * 0.35, z + r(-3, 3), s * r(0.8, 1.25), 0.12, 1.3);
    }
    // Losse wolken op verschillende hoogtes: daar klim je langs.
    for (let i = 0; i < 16; i++) { const z = r(-54, -16), side = i % 2 ? 1 : -1; add(i % 2, side * r(4, 20 - z * 0.5), 5 + i * 1.5 + r(-1, 1), z, r(0.5, 0.95) * (1 - z / 60), r(0.15, 0.4)); }
    this.meshes = PUFFS.map((p, k) => { const m = new InstancedMesh(puff(p, k === 2 ? 1 : 2), cloudMaterial(this.u), this.drifts.filter((d) => d.kind === k).length); m.frustumCulled = false; return m; });
    this.sun.position.set(6, 15, 13); this.sun.castShadow = quality !== 'laag'; this.sun.shadow.mapSize.setScalar(quality === 'hoog' ? 2048 : 1024); this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.04; this.sun.shadow.radius = 3;
    this.add(backdrop(this.u), ...this.meshes, this.sun, this.sun.target, this.fill);
    this.paint();
  }

  private paint() {
    const { u, day } = this, i = Math.min(1, Math.floor(day)), k = day - i, mix = (key: 'power' | 'fill') => HOURS[i][key] + (HOURS[i + 1][key] - HOURS[i][key]) * k;
    blend('top', u.uTop.value, day); blend('mid', u.uMid.value, day); blend('low', u.uLow.value, day); blend('lit', u.uLit.value, day); blend('shade', u.uShade.value, day);
    blend('sun', this.sun.color, day); blend('above', this.fill.color, day); blend('under', this.fill.groundColor, day);
    this.sun.intensity = mix('power'); this.fill.intensity = mix('fill');
    u.uDay.value = day; u.uNight.value = Math.min(1, Math.max(0, (day - 0.7) / 1.05));
  }

  /** `x`, `y`, `w` en `h` zijn het midden en de maat van het beeld, `yaw` de draai ervan; de schaduwcamera volgt dat vlak. */
  update(dt: number, time: number, day: number, aspect: number, x: number, y: number, w: number, h: number, yaw: number) {
    this.day = day; this.paint(); this.u.uTime.value = time; this.u.uAspect.value = aspect; this.u.uRise.value = y / 10;
    const at = this.meshes.map(() => 0);
    for (const d of this.drifts) {
      d.p.x += d.v * dt; const edge = 34 - d.p.z * 0.9; if (d.p.x > edge) d.p.x = -edge;
      // Wat buiten beeld hangt, hoeft niet getekend te worden; verder weg past er meer in beeld.
      const deep = 1 - d.p.z / (h * 2);
      if (Math.abs(d.p.y - y + d.p.z * 0.12) > h / 2 * deep + d.s * 3 || Math.abs(d.p.x - x - d.p.z * Math.tan(yaw)) > w / 2 * deep + d.s * 5) continue;
      this.meshes[d.kind].setMatrixAt(at[d.kind]++, this.m.compose(d.p, this.q, this.s.set(d.s * d.wide, d.s, d.s)));
    }
    this.meshes.forEach((m, k) => { m.count = at[k]; m.visible = m.count > 0; m.instanceMatrix.needsUpdate = true; });
    this.sun.target.position.set(x, y, 0); this.sun.position.set(x + 8, y + 13, 17);
    const c = this.sun.shadow.camera, half = Math.ceil(Math.max(w, h) / 2) + 2;
    if (c.right !== half) { c.left = c.bottom = -half; c.right = c.top = half; c.near = 1; c.far = 70; c.updateProjectionMatrix(); }
  }
}
