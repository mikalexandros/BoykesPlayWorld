import { AdditiveBlending, BufferGeometry, Color, CustomBlending, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Object3D, OneFactor, OneMinusSrcAlphaFactor, Points, ShaderMaterial, type Material } from 'three';
import { smoothstep } from '../core/noise';
import { makeRandom } from '../core/rng';
import type { Kit } from './kit';
import { clay, shared } from './materials';
import { PAL } from './palette';
import { Sculpt, V, tone, type Family } from './sculpt';

const Y = V(0, 1, 0), INK = new Color(0x3a2352), WHITE = new Color(0xffffff);
/** Vleugels klappen in de shader: `sway` is de afstand tot het lijf, elke instantie heeft een eigen ritme. */
const flapping = (speed: number, power: number, glide: number) => clay({
  glow: 0.14, rim: 0.6,
  attributesGLSL: { vertex: 'attribute float sway;', fragment: '', assign: `float fp = uTime*${speed.toFixed(1)} + float(gl_InstanceID)*2.4;
    float fl = sin(fp) * mix(1., smoothstep(-.2,.7,sin(uTime*.7+float(gl_InstanceID)*1.9)), ${glide.toFixed(2)}) * ${power.toFixed(2)} + .22;
    transformed.y += fl*sway; transformed.x *= 1. - .34*abs(fl)*step(.001,sway);` },
});

/** Bolle zangvogel met een lichte buik, kuifje en waaierstaart. Kijkt langs +z. */
function bird(look: Family, belly: Family): BufferGeometry {
  const g = new Sculpt(), c = V(0, 0, 0);
  g.blob(c, [0.3, 0.29, 0.36], (t, p) => (p.z > 0.02 && p.y < 0.02 ? tone(belly, 0.5 + t * 0.7) : tone(look, t * 0.9 + 0.12)), { n: 14, m: 20 });
  g.blade(V(0, 0.05, 0.31), V(0, -0.1, 1), Y, 0.24, 0.085, (t) => tone(PAL.gold, 0.35 + t * 0.5), { n: 4, cup: -0.6 });
  for (const s of [-1, 1]) {
    g.blob(V(s * 0.17, 0.09, 0.27), 0.05, () => INK, { n: 6, m: 8 }); g.blob(V(s * 0.175, 0.112, 0.313), 0.016, () => WHITE, { n: 3, m: 5 }); g.blob(V(s * 0.22, 0.0, 0.235), [0.05, 0.034, 0.03], () => new Color(PAL.coral[2]), { n: 4, m: 6 });
    // Drie ronde slagpennen per vleugel
    for (let i = 0; i < 3; i++) g.blade(V(s * 0.24, 0.07, 0.1 - i * 0.07), V(s, 0.05, 0.12 - i * 0.42), Y, 0.72 - i * 0.13, 0.17, (t) => tone(look, 0.95 - t * 0.85), { n: 5, bend: -0.35, cup: 0.12, sway: (p) => Math.max(0, Math.abs(p.x) - 0.24) });
  }
  for (let i = -1; i <= 1; i++) g.blade(V(0, 0.04, -0.3), V(i * 0.36, 0.22, -1), Y, 0.42, 0.09, (t) => tone(i ? look : belly, t * 0.9), { n: 4, bend: 0.4 });
  for (let i = 0; i < 3; i++) g.blade(V(0, 0.27, 0.1 - i * 0.05), V((i - 1) * 0.3, 1, -0.5), V(0, 0.3, 1), 0.2 - i * 0.02, 0.045, (t) => tone(belly, 0.3 + t), { n: 3, bend: -0.8 });
  return g.build();
}

function butterfly(): BufferGeometry {
  const g = new Sculpt();
  g.blob(V(0, 0, 0), [0.02, 0.022, 0.15], () => INK, { n: 5, m: 6 });
  for (const s of [-1, 1]) {
    g.blade(V(s * 0.02, 0.01, 0.05), V(s, 0, 0.75), Y, 0.42, 0.2, (t) => new Color(0xffffff).multiplyScalar(0.55 + 0.45 * t), { n: 8, taper: 0.5, sway: (p) => Math.abs(p.x) });
    g.blade(V(s * 0.02, 0, -0.02), V(s, 0, -0.7), Y, 0.31, 0.16, (t) => new Color(0xfff0d8).multiplyScalar(0.62 + 0.38 * t), { n: 8, taper: 0.5, sway: (p) => Math.abs(p.x) });
    g.blob(V(s * 0.2, 0.022, 0.19), [0.045, 0.008, 0.045], () => WHITE, { n: 3, m: 8, sway: 0.2 });
    g.tube((t) => V(s * (0.015 + t * 0.07), t * 0.06, 0.15 + t * 0.1), () => 0.006, () => INK, 3, 4);
  }
  return g.build();
}

/** Ronde sluierstaartvis met drie lichte banden. */
function fish(): BufferGeometry {
  const g = new Sculpt(), fin: Family = [PAL.coral[1], PAL.apricot[1], PAL.gold[2]];
  g.blob(V(0, 0, 0), [0.24, 0.34, 0.46], (t, p) => tone(PAL.coral, 0.15 + t * 0.95).lerp(tone(PAL.gold, 0.75 + t * 0.4), smoothstep(0.1, 0.8, Math.sin(p.z * 14 + 1))), { n: 14, m: 24 });
  for (const s of [-1, 1]) {
    g.blob(V(s * 0.17, 0.08, 0.3), 0.07, () => WHITE, { n: 6, m: 9 }); g.blob(V(s * 0.215, 0.09, 0.325), 0.04, () => INK, { n: 5, m: 7 });
    g.blade(V(s * 0.2, -0.08, 0.08), V(s, -0.3, -0.7), V(0, 1, 0), 0.3, 0.12, (t) => tone(fin, t), { n: 5, bend: 0.5 });
    g.blade(V(0, 0, -0.42), V(0, s * 0.75, -1), V(s, 0, 0), 0.5, 0.18, (t) => tone(fin, t), { n: 6, bend: 0.4 });
  }
  g.blade(V(0, 0.28, 0.12), V(0, 0.7, -1), V(1, 0, 0), 0.42, 0.16, (t) => tone(fin, t), { n: 5 });
  return g.build();
}

const FADE = /* glsl */ `#include <tonemapping_fragment>
  #include <colorspace_fragment>`;

/** Halve hoogte van het tekenvlak in pixels, zodat lichtpuntjes op elk scherm even groot zijn. */
const uHalf = { value: 360 };
const sized = (p: Points) => { p.frustumCulled = false; p.renderOrder = 5; p.onBeforeRender = (gl) => { uHalf.value = gl.domElement.height / 2; }; return p; };

/** Lichtstofjes en bloesemblaadjes die in een meereizend vak rond de camera zweven; alles gebeurt in de shader. */
function motes(): Points {
  const n = 190, r = makeRandom(41), seed: number[] = [], look: number[] = [];
  for (let i = 0; i < n; i++) { seed.push(r(), r(), r()); look.push(i % 5 < 2 ? 1 : 0, r(), r()); }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(seed, 3)); g.setAttribute('look', new Float32BufferAttribute(look, 3));
  const p = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { uTime: shared.uTime, uHalf },
    vertexShader: /* glsl */ `attribute vec3 look; uniform float uTime, uHalf; varying float vKind, vSpin, vA; varying vec3 vC;
      void main(){
        vec3 box = vec3(46., 17., 40.), fwd = -vec3(viewMatrix[0][2], viewMatrix[1][2], viewMatrix[2][2]), mid = cameraPosition + fwd*21.;
        float k = look.x, t = uTime*(.6+look.y*.6);
        vec3 w = position*box + mix(vec3(t*.12, t*.22, t*.08), vec3(t*.62, -t*.5, t*.22), k);
        w += vec3(sin(t*.7+look.z*40.), sin(t*.5+look.y*30.)*.5, cos(t*.6+look.z*23.)) * mix(.5, .9, k);
        vec3 q = mod(w - mid, box) - box*.5; w = q + mid;
        vec3 e = 1. - smoothstep(vec3(.36), vec3(.5), abs(q)/box);
        vec4 mv = viewMatrix * vec4(w, 1.);
        gl_Position = projectionMatrix * mv;
        float d = -mv.z;
        vA = e.x*e.y*e.z * smoothstep(6., 12., d) * smoothstep(70., 45., cameraPosition.y) * mix(.45+.55*sin(t*1.6+look.z*50.), 1., k);
        vKind = k; vSpin = t*(look.z-.5)*3. + look.y*6.28;
        vC = k > .5 ? mix(vec3(1.,.42,.58), vec3(1.,.80,.78), look.y) : mix(vec3(1.,.80,.42), vec3(1.,.70,.86), step(.6,look.y));
        gl_PointSize = mix(.20+.16*look.z, .27+.12*look.z, k) * projectionMatrix[1][1] * uHalf / max(d, 1.);
      }`,
    fragmentShader: /* glsl */ `varying float vKind, vSpin, vA; varying vec3 vC;
      void main(){
        vec2 p = gl_PointCoord*2. - 1.; float a, body;
        if (vKind > .5) {
          // Bloemblaadje: druppelvorm die al tuimelend smaller wordt
          float c = cos(vSpin), s = sin(vSpin); p = mat2(c,-s,s,c)*p; p.x /= .42 + .3*abs(sin(vSpin*1.7));
          float w = .82*sqrt(max(0., 1.-p.y*p.y))*(.72+.28*p.y); a = smoothstep(0., .22, w - abs(p.x)) * vA * .92; body = 1.;
          gl_FragColor = vec4(mix(vC*.82, vec3(1.,.93,.9), smoothstep(-.9,.9,p.y)*.6), 1.);
        } else { float d = length(p); a = (exp(-d*d*5.)*.55 + smoothstep(.3,.08,d)*.75) * smoothstep(1.,.7,d) * max(vA, 0.); body = 0.; gl_FragColor = vec4(vC, 1.); }
        if (a < .004) discard;
        ${FADE}
        gl_FragColor = vec4(gl_FragColor.rgb*a, a*body);
      }`,
  }));
  return sized(p);
}

/** Vuurvliegjes op vaste plekken: goud en cyaan langs de grot, warm goud en roze rond de slotklim. */
function fireflies(kit: Kit): Points {
  const r = makeRandom(63), pos: number[] = [], look: number[] = [];
  for (const s of kit.map.samples) {
    if ((s.region !== 'grot' && s.region !== 'top') || r() > 0.62) continue;
    const off = (r() > 0.5 ? 1 : -1) * (1.4 + r() * 4.5), x = s.x - s.dz * off, z = s.z + s.dx * off;
    pos.push(x, Math.max(kit.terrain.height(x, z), s.y - 1) + 0.6 + r() * r() * 3, z); look.push(s.region === 'grot' ? r() * 0.5 : 0.5 + r() * 0.5, r());
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('look', new Float32BufferAttribute(look, 2));
  const p = new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uHalf },
    vertexShader: /* glsl */ `attribute vec2 look; uniform float uTime, uHalf; varying float vA; varying vec3 vC;
      void main(){ float t = uTime*(.5+look.y*.5) + look.y*60.;
        vec3 w = position + vec3(sin(t)*.7+sin(t*.43)*.6, sin(t*1.3)*.4, cos(t*.8)*.8);
        vec4 mv = viewMatrix*vec4(w,1.); gl_Position = projectionMatrix*mv;
        vA = smoothstep(-.5,.8,sin(t*1.9)) * smoothstep(80.,45.,-mv.z);
        vC = look.x < .25 ? vec3(.45,.95,1.) : look.x < .8 ? vec3(1.,.80,.34) : vec3(1.,.55,.78);
        gl_PointSize = .62 * projectionMatrix[1][1] * uHalf / max(-mv.z, 1.); }`,
    fragmentShader: /* glsl */ `varying float vA; varying vec3 vC;
      void main(){ float d = length(gl_PointCoord*2.-1.), a = (exp(-d*d*7.)*.6 + smoothstep(.2,.06,d)) * smoothstep(1.,.6,d) * vA; if (a < .004) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.), smoothstep(.2,.02,d)*.7), a);
        ${FADE} }`,
  }));
  return sized(p);
}

/** Leven in de wereld: zangvogels, vlinders boven de bloemen, springende vissen en licht in de lucht. */
export function buildAmbience(kit: Kit) {
  const o = new Object3D(), flock = (geo: BufferGeometry, mat: Material, n: number) => {
    const m = new InstancedMesh(geo, mat, n); m.instanceMatrix.setUsage(DynamicDrawUsage); m.frustumCulled = false; kit.scene.add(m); return m;
  };
  kit.scene.add(motes(), fireflies(kit));

  // Vogels: twee zwermpjes met een eigen kleur, in ruime glijbochten
  const wings = flapping(9, 0.85, 0.85), looks: [Family, Family][] = [[PAL.sky, PAL.gold], [PAL.coral, PAL.gold], [PAL.mint, PAL.rose]];
  const homes: [number, number][] = [[-30, 48], [-10, 30], [15, 30], [40, 10], [-35, -8], [0, -35], [20, -45], [-20, 58], [30, 34]];
  looks.forEach(([a, b], k) => {
    const m = flock(bird(a, b), wings, 3);
    kit.animate((_, t) => {
      for (let j = 0; j < 3; j++) {
        const i = j * 3 + k, [cx, cz] = homes[i], rad = 8 + i * 1.7, w = t * (0.2 + i * 0.01) + i * 2;
        o.position.set(cx + Math.cos(w) * rad, 11 + (i % 3) * 2.6 + Math.sin(t * 0.7 + i) * 1.1 + (cz < -20 ? 9 : 0), cz + Math.sin(w) * rad * 0.7);
        o.rotation.set(Math.sin(t * 0.7 + i) * 0.12, Math.atan2(-Math.sin(w), Math.cos(w) * 0.7), 0.24, 'YXZ'); o.scale.setScalar(1.5); o.updateMatrix(); m.setMatrixAt(j, o.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
    });
  });

  // Vlinders fladderen laag langs de bloemranden
  const r = makeRandom(88), land = kit.map.samples.filter((s) => s.style === 'ground'), n = 34, flies = flock(butterfly(), flapping(13, 1.25, 0.25), n), base = Array.from({ length: n }, (_, i) => {
    const s = land[Math.floor((i + r()) / n * land.length)], off = (r() > 0.5 ? 1 : -1) * (2.8 + r() * 2), x = s.x - s.dz * off, z = s.z + s.dx * off;
    flies.setColorAt(i, new Color([PAL.rose[1], PAL.sky[1], PAL.gold[1], PAL.lilac[1], PAL.coral[1], PAL.pearl][i % 6]));
    return { x, y: Math.max(s.y, kit.terrain.height(x, z)) + 1 + r() * 0.8, z, p: r() * 60 };
  });
  kit.animate((_, t) => {
    base.forEach((b, i) => {
      const q = t * 0.55 + b.p, dx = Math.cos(q) + Math.cos(q * 2.3) * 0.6, dz = -Math.sin(q * 0.8) * 0.9;
      o.position.set(b.x + Math.sin(q) * 1.4 + Math.sin(q * 2.3) * 0.4, b.y + Math.sin(q * 3.1) * 0.35, b.z + Math.cos(q * 0.8) * 1.2);
      o.rotation.set(-0.35, Math.atan2(dx, dz), 0, 'YXZ'); o.scale.setScalar(1.05 + (i % 3) * 0.2); o.updateMatrix(); flies.setMatrixAt(i, o.matrix);
    });
    flies.instanceMatrix.needsUpdate = true;
  });

  // Vissen springen om de beurt in een boog uit het water
  const pools: [number, number][] = [[-18, 62], [-41, 57], [-28, 3], [46, 9], [-8, 50], [-58, -8]], school = flock(fish(), clay({ glow: 0.12, rim: 0.7 }), pools.length);
  kit.animate((_, t) => {
    pools.forEach(([x, z], i) => {
      const k = (t * 0.55 + i * 1.7) % 4;
      o.position.set(x + k * 3.4, Math.sin(Math.min(k, 1) * Math.PI) * 2.4 - 0.5, z); o.rotation.set(Math.cos(k * Math.PI) * -1.1, Math.PI / 2, 0, 'YXZ'); o.scale.setScalar(k < 1 ? 1.15 : 0); o.updateMatrix(); school.setMatrixAt(i, o.matrix);
    });
    school.instanceMatrix.needsUpdate = true;
  });
}
