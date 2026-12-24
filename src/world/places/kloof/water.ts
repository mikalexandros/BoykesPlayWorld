import { BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Matrix4, Mesh, ShaderMaterial, type Vector3 } from 'three';
import { clamp } from '../../../core/noise';
import { day } from '../../daylight';
import { clay, GLSL_NOISE, shared } from '../../materials';
import { Sculpt, V } from '../../sculpt';

/** Eén stroom: de middellijn van het water, zijn breedte, hoe bol hij in het midden staat, en welke kant hij breed is als hij recht omlaag begint. */
export interface Run { path: readonly Vector3[]; wide: number; round?: number; side?: Vector3 }

/** Stromend water in de kleuren van de grote waterval: een blauwe baan met stevige witte strepen die meelopen. Alle stromen samen zijn één model. */
export function streams(runs: readonly Run[]): Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [], W = 6;
  runs.forEach(({ path, wide, round = 0.08, side = V(1, 0, 0) }, n) => {
    let along = 0; const flat = side.clone();
    path.forEach((p, i) => {
      const dir = path[Math.min(path.length - 1, i + 1)].clone().sub(path[Math.max(0, i - 1)]).normalize();
      // In vrije val houdt de baan de breedterichting van de goot erboven.
      if (Math.hypot(dir.x, dir.z) > 0.3) flat.set(dir.z, 0, -dir.x).normalize();
      const out = dir.clone().cross(flat); if (i) along += p.distanceTo(path[i - 1]);
      for (let k = 0; k <= W; k++) { const u = k / W - 0.5, q = p.clone().addScaledVector(flat, u * wide).addScaledVector(out, Math.cos(u * Math.PI) * round); pos.push(q.x, q.y, q.z); uv.push(u * wide + n * 7, along); }
      if (i) for (let k = 0; k < W; k++) { const c = pos.length / 3 - W - 1 + k, e = c - W - 1; idx.push(e, c, e + 1, e + 1, c, c + 1); }
    });
  });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new Float32BufferAttribute(uv, 2)); g.setIndex(idx);
  return new Mesh(g, STREAM);
}

const STREAM = new ShaderMaterial({
  side: DoubleSide, uniforms: { ...day, uTime: shared.uTime },
  vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime; uniform vec3 foam, lagoon, open; ${GLSL_NOISE}
    float dash(float n, float pace, float len, float often, float wide){ float c = vUv.x*n, i = floor(c), h = h21(vec2(i,n)), v = vUv.y/len-uTime*pace*(.85+.3*h)+h*9., j = floor(v), k = h21(vec2(i+n,j)), f = fract(v)-.5; if (k > often) return 0.;
      float r = wide*(1.-4.*f*f), a = fwidth(c); return smoothstep(-a,a,.5*r-abs(fract(c)-.5)); }
    void main(){ vec3 c = mix(open, lagoon, .75); c = mix(c, mix(lagoon,foam,.45), dash(3.1, 1.1, 2.6, .7, .9)); c = mix(c, foam, dash(4.7, 1.5, 1.9, .55, .75)); gl_FragColor = vec4(c,1.);
      #include <colorspace_fragment>
    }`,
});

const FROTH = clay({ glow: 0.22, rim: 0.4, attributesGLSL: { vertex: '', fragment: '', assign: 'float fb = sin(uTime*2.6+float(gl_InstanceID)*2.4); transformed *= 1.+.15*fb; transformed.y += .1*fb;' } });
/** Witte schuimkoppen op vaste plekken (x, y, z, straal), elk met een eigen ademhaling. */
export function froth(spots: readonly (readonly [number, number, number, number])[]): InstancedMesh {
  const g = new Sculpt(), low = new Color(0x9fd6f4), high = new Color(0xffffff), m = new Matrix4();
  g.blob(V(0, 0, 0), 1, (t) => low.clone().lerp(high, clamp(t * 2.4)), { n: 7, m: 10 });
  const mesh = new InstancedMesh(g.build(), FROTH, spots.length);
  spots.forEach(([x, y, z, r], i) => mesh.setMatrixAt(i, m.makeScale(r, r, r).setPosition(x, y, z))); mesh.computeBoundingSphere();
  return mesh;
}
