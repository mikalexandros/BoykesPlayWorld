import { BackSide, BufferGeometry, Float32BufferAttribute, Group, IcosahedronGeometry, InstancedMesh, MathUtils, Mesh, Object3D, ShaderMaterial, SphereGeometry, Vector3, type PerspectiveCamera } from 'three';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp } from '../core/noise';
import { makeRandom } from '../core/rng';
import { reducedMotion } from '../core/settings';
import { day } from './daylight';
import { GLSL_NOISE, shared } from './materials';

/** Eén wolk in de kring om de wereld: richting (graden), afstand, hoogte van de platte onderkant (graden), maat en spiegeling. */
type Spot = readonly [az: number, dist: number, el: number, size: number, flip?: 1 | -1];

/** Heldere lucht met een scherpe horizon, zon, maan en sterren, en gestapelde wolken met een platte onderkant. */
export class Sky extends Group {
  private rings: { mesh: InstancedMesh; speed: number }[] = [];
  private clouds = new Group();
  private look = new Vector3();

  constructor() {
    super();
    const dome = new Mesh(new SphereGeometry(1, 48, 32), new ShaderMaterial({
      side: BackSide, depthWrite: false,
      uniforms: { ...day, uTime: shared.uTime, uDeep: shared.uDeep },
      // Altijd op de verste diepte en rond de camera: de lucht beweegt niet mee en tekent alleen waar niets anders staat.
      vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = (projectionMatrix*vec4(mat3(viewMatrix)*position*400., 1.)).xyww; }',
      fragmentShader: /* glsl */ `varying vec3 vD; uniform float uTime, uStars, uDeep; uniform vec3 zenith, high, low, horizon, disc, glare, far, uSun, uMoon; ${GLSL_NOISE}
        float cut(float e){ float w = max(fwidth(e), 1e-5); return smoothstep(-w, w, e); }
        void main(){ vec3 d = normalize(vD); float y = d.y;
          vec3 c = mix(horizon, low, smoothstep(.0,.15,y)); c = mix(c, high, smoothstep(.07,.44,y)); c = mix(c, zenith, smoothstep(.36,.95,y));
          float a = acos(clamp(dot(d,uSun),-1.,1.));
          c = mix(c, glare, .55*exp(-a*4.6) + .30*exp(-a*a*30.));
          c = mix(c, mix(glare,disc,.6), .5*cut(.092-a)); c = mix(c, disc, cut(.060-a));
          if (uStars > .01 && y > .0) {
            // Sterren staan in groepjes langs een schuine band, met rust ertussen.
            vec2 p = d.xz/(1.+y)*30., i = floor(p), f = fract(p)-.5; float h = h21(i), h2 = fract(h*57.3), h3 = fract(h*413.7);
            float band = exp(-pow(dot(d, normalize(vec3(.52,.62,.40)))*2.6,2.)), thick = .10 + .34*band + .22*smoothstep(.55,.8,vn(p*.23+4.));
            float size = mix(.030,.085,h3*h3*h3), s = length(f-(vec2(h2,h3)-.5)*.7), blink = h2 > .8 ? .55+.45*sin(uTime*(.6+h3)+h*40.) : 1.;
            float px = fwidth(p.x)+fwidth(p.y); c = mix(c, vec3(1.,.97,.86), step(1.-thick,h)*smoothstep(px*.8,-px*.4,s-size)*blink*uStars*smoothstep(.03,.16,y));
          }
          if (uMoon.y > -.12) {
            vec3 r = normalize(cross(vec3(0.,1.,0.),uMoon)), u = cross(uMoon,r); vec2 q = vec2(dot(d,r),dot(d,u))/.085; float m = length(q), on = step(0.,dot(d,uMoon));
            c = mix(c, vec3(.68,.80,1.), on*.22*exp(-max(m-1.,0.)*2.2));
            float pit = max(max(cut(.26-length(q-vec2(.30,.34))), cut(.17-length(q-vec2(-.42,.10)))), max(cut(.30-length(q-vec2(.02,-.44))), cut(.10-length(q-vec2(.58,-.18)))));
            vec3 face = mix(vec3(1.,.97,.86), vec3(.93,.86,.74), pit*.75); face = mix(face, face*vec3(.80,.79,.95), .75*cut(length(q-vec2(-.20,.22))-.96));
            c = mix(c, face, on*cut(1.-m));
          }
          if (uDeep > .0) { float az = atan(d.x,-d.z), ray = sin(az*17.+2.*sin(az*7.+uTime*.21)+uTime*.16)*.5+.5; c = mix(c, disc, uDeep*pow(ray,3.)*smoothstep(-.15,.75,y)*.32); }
          c = mix(far, c, cut(y));
          gl_FragColor = vec4(c + (h21(gl_FragCoord.xy)-.5)/280., 1.);
          #include <colorspace_fragment>
        }`,
    }));
    // Als laatste van de dichte delen: dan hoeft er geen lucht getekend te worden achter het land.
    dome.renderOrder = 10; dome.frustumCulled = false;
    this.add(dome, this.clouds);

    const skin = new ShaderMaterial({
      uniforms: day,
      vertexShader: `attribute vec2 fold; varying vec3 vN; varying vec2 vF; varying float vY; void main(){ mat4 m = modelMatrix*instanceMatrix; vec4 w = m*vec4(position,1.);
        vN = normalize(mat3(m)*normal); vF = fold; vY = normalize(w.xyz-cameraPosition).y; gl_Position = projectionMatrix*viewMatrix*w; }`,
      fragmentShader: /* glsl */ `varying vec3 vN; varying vec2 vF; varying float vY; uniform vec3 cloudLit, cloudMid, cloudShade, low, horizon, uBeam; uniform float uStars, uTrail;
        void main(){ vec3 n = normalize(vN); float k = dot(n,uBeam)*.5+.5 + vF.y*.16 - (1.-vF.x)*.20;
          vec3 c = mix(cloudShade, cloudMid, smoothstep(.44,.52,k)); c = mix(c, cloudLit, smoothstep(.66,.74,k));
          // De avondzon schijnt nog net tegen de onderkant.
          c = mix(c, horizon, max(uStars,uTrail*.5)*smoothstep(.15,-.75,n.y)*.75);
          c = mix(c, mix(low,horizon,.4), .10+.50*smoothstep(.16,.0,vY));
          gl_FragColor = vec4(c,1.);
          #include <colorspace_fragment>
        }`,
    });
    const ring = (g: BufferGeometry, speed: number, spots: readonly Spot[]) => {
      const mesh = new InstancedMesh(g, skin, spots.length), o = new Object3D();
      spots.forEach(([az, dist, el, size, flip = 1], i) => {
        const a = az * MathUtils.DEG2RAD; o.position.set(Math.sin(a) * dist, Math.tan(el * MathUtils.DEG2RAD) * dist, -Math.cos(a) * dist);
        o.rotation.y = -a + (flip < 0 ? Math.PI : 0); o.scale.setScalar(size); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix);
      });
      mesh.frustumCulled = false; this.rings.push({ mesh, speed }); this.clouds.add(mesh);
    };
    // Grote stapelwolken met ruimte ertussen, kleine plukjes ernaast en een lage bank ver weg.
    ring(cumulus(3, 5, 1.25), 0.0011, [[-27, 300, 6.5, 15], [62, 290, 9, 13, -1], [148, 310, 7, 15], [-118, 300, 8, 14, -1]]);
    ring(cumulus(11, 4, 0.95), 0.0016, [[17, 320, 9.5, 11], [-66, 300, 11, 9, -1], [104, 300, 6, 11], [-166, 310, 10, 10]]);
    ring(cumulus(23, 3, 0.62), 0.0022, [[-6, 280, 14, 5], [39, 290, 16, 5.5, -1], [-46, 285, 17, 4.5], [84, 300, 15, 5], [-95, 290, 16, 5, -1], [126, 290, 14, 5.5], [-142, 285, 17, 5], [172, 290, 15, 5, -1]]);
    ring(cumulus(41, 6, 0.6), 0.0006, [[-14, 400, 1.2, 14], [36, 400, 1.0, 16, -1], [-52, 400, 1.3, 15], [88, 400, 1.1, 14], [-96, 400, 1.2, 16, -1], [134, 400, 1.0, 15], [-146, 400, 1.2, 14], [180, 400, 1.1, 16]]);
  }

  update(time: number, camera: PerspectiveCamera) {
    // Kijkt de camera omlaag, dan is er geen lucht in beeld en kosten de wolken niets.
    this.clouds.visible = Math.asin(camera.getWorldDirection(this.look).y) * MathUtils.RAD2DEG + camera.fov / 2 > -3 && shared.uDeep.value < 0.5;
    // Net als de horizon blijven ze op gelijke hoogte in beeld, hoe hoog de camera ook hangt.
    this.clouds.position.set(camera.position.x * 0.5, camera.position.y, camera.position.z * 0.5);
    if (!reducedMotion()) for (const { mesh, speed } of this.rings) mesh.rotation.y = time * speed;
  }
}

interface Ball { x: number; y: number; z: number; r: number }
/** Hoe breed twee bollen van een wolk in elkaar overvloeien. */
const SOFT = 0.085;

/**
 * Stapelwolk: een rij grote bollen met kleinere op hun schouders, als klei in elkaar gewreven, met een platte onderkant.
 * `fold` = [luwte in de plooien, hoogte]; de normaal is deels die van de hele wolk, zodat licht en schaduw grote vlakken vormen.
 */
function cumulus(seed: number, heaps: number, tall: number): BufferGeometry {
  const r = makeRandom(seed), balls: Ball[] = [], top = 0.3 + r() * 0.35, span = heaps * 1.32;
  for (let i = 0; i < heaps; i++) {
    const u = heaps > 1 ? i / (heaps - 1) : 0.5, s = 0.6 + 0.78 * Math.exp(-(((u - top) / 0.3) ** 2)) + r() * 0.12;
    balls.push({ x: (u - 0.5) * span, y: s * 0.42 * tall, z: (r() - 0.5) * 0.4, r: s });
    if (s > 1.05) balls.push({ x: (u - 0.5) * span + (r() - 0.5) * 0.5, y: s * (0.42 + 0.66 * tall), z: (r() - 0.5) * 0.3, r: s * 0.74 });
  }
  const heads = balls.slice();
  for (const [n, size, low] of [[5, 0.56, 0.05], [3, 0.3, 0.45]]) for (const b of heads) for (let i = 0; i < n; i++) {
    const a = (i + r() * 0.8) / n * Math.PI * 2, e = low + r() * 1.05, s = b.r * size * (0.78 + r() * 0.5), d = b.r * 0.84;
    balls.push({ x: b.x + Math.cos(a) * Math.cos(e) * d, y: Math.max(s * 0.35, b.y + Math.sin(e) * d), z: b.z + Math.sin(a) * Math.cos(e) * d, r: s });
  }
  const lo = Math.min(...balls.map((b) => b.x - b.r)), hi = Math.max(...balls.map((b) => b.x + b.r)), peak = Math.max(...balls.map((b) => b.y + b.r)), mid = (lo + hi) / 2, wide = (hi - lo) / 2;
  const pos: number[] = [], nor: number[] = [], fold: number[] = [], idx: number[] = [], p = new Vector3(), n = new Vector3();
  const shapes = [1, 2, 3].map((k) => mergeVertices(new IcosahedronGeometry(1, k).deleteAttribute('uv').deleteAttribute('normal'), 1e-3));
  for (const b of balls) {
    const s = shapes[b.r > 0.75 ? 2 : b.r > 0.36 ? 1 : 0], at = s.attributes.position, face = s.index!, near = balls.filter((q) => Math.hypot(q.x - b.x, q.y - b.y, q.z - b.z) < q.r + b.r + SOFT * 4), to = new Int32Array(at.count).fill(-1), shut: boolean[] = [];
    // Gladde vereniging van de bollen: `gap` is de harde afstand, `n` wijst naar buiten.
    let gap = 0;
    const field = () => {
      let sum = 0, x = 0, y = 0, z = 0; gap = 9;
      for (const q of near) { const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d = Math.hypot(dx, dy, dz), w = Math.exp((q.r - d) / SOFT); sum += w; x += dx / d * w; y += dy / d * w; z += dz / d * w; gap = Math.min(gap, d - q.r); }
      n.set(x, y, z).multiplyScalar(1 / sum); return -SOFT * Math.log(sum);
    };
    for (let i = 0; i < at.count; i++) { p.fromBufferAttribute(at, i).multiplyScalar(b.r); p.set(p.x + b.x, p.y + b.y, p.z + b.z); field(); shut.push(gap < -0.12 || p.y < -b.r * 0.5); }
    for (let t = 0; t < face.count; t += 3) {
      const tri = [face.getX(t), face.getX(t + 1), face.getX(t + 2)];
      if (tri.every((i) => shut[i])) continue; // helemaal binnenin een andere bol
      for (const i of tri) {
        if (to[i] < 0) {
          to[i] = pos.length / 3; p.fromBufferAttribute(at, i).multiplyScalar(b.r); p.set(p.x + b.x, p.y + b.y, p.z + b.z);
          for (let k = 0; k < 3; k++) { const f = field(); p.addScaledVector(n, -f / Math.max(0.25, n.lengthSq())); }
          field(); const { x, y, z } = p, under = y < 0;
          n.normalize().lerp(p.set((x - mid) / wide, (y / peak - 0.32) * 1.5, z / 1.5).normalize(), 0.42); if (under) n.lerp(p.set(0, -1, 0), 0.8);
          n.normalize(); pos.push(x, under ? y * 0.16 : y, z); nor.push(n.x, n.y, n.z); fold.push(1 - clamp(gap / (SOFT * 0.9)), Math.max(0, y) / peak);
        }
        idx.push(to[i]);
      }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new Float32BufferAttribute(nor, 3)); g.setAttribute('fold', new Float32BufferAttribute(fold, 2)); g.setIndex(idx);
  return g;
}
