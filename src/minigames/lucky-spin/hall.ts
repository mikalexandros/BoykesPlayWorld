import { AdditiveBlending, BoxGeometry, BufferGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Float32BufferAttribute, Group, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, ShaderMaterial, TorusGeometry, Vector3, type Object3D, type WebGLProgramParametersWithUniforms } from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import type { Quality } from '../../core/settings';
import { glow } from '../kit';
import { deco, GOLD, INK, LACQUER, LAMP, SATIN, Solid } from './art';

/** De zaal om de raderen heen. `half` = halve breedte van het speelveld, `floors` = verdiepingen met raderen. */
export interface HallPlan { half: number; floors: number; rise: number; height: number }
const BACK = -6.2;

/** Fluwelen gordijn: plooien als golf, met het licht al in de kleur van elk punt. */
function drape(w: number, h: number, folds: number, hem: (u: number) => number, gather = 0) {
  const nx = folds * 8, ny = 14, pos: number[] = [], col: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny, a = u * folds * Math.PI * 2 + Math.sin(u * 9 + v * 2) * 0.7, pinch = 1 - gather * Math.sin(Math.min(1, v * 1.6) * Math.PI) ** 2, z = Math.sin(a) * 0.3 + Math.sin(a * 0.5 + v * 3) * 0.12;
    pos.push((u - 0.5) * w * pinch, -v * hem(u) * h, z);
    const lit = 0.16 + 0.84 * Math.max(0, 0.5 + 0.5 * Math.sin(a + 0.5)) ** 1.6, dusk = 0.55 + 0.45 * v;
    col.push(0.006 * lit, 0.17 * lit * dusk, 0.115 * lit * dusk);
    if (i < nx && j < ny) { const q = j * (nx + 1) + i; idx.push(q, q + nx + 1, q + 1, q + 1, q + nx + 1, q + nx + 2); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Achterwand: een opgaande zon van goudbiezen op smaragd, met een warme gloed achter de raderen. */
function wall({ half, height }: HallPlan) {
  const m = new ShaderMaterial({
    uniforms: { uT: { value: 0 }, uHalf: { value: half } },
    vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `varying vec2 vP; uniform float uT, uHalf;
      float line(float d, float w){ float f = fwidth(d); return smoothstep(w+f, w, abs(d)); }
      void main(){ vec2 p = vP - vec2(0., 1.); float r = length(p), a = atan(p.x, p.y), n = 36., s = a*n/6.2832, k = abs(fract(s)-.5);
        vec3 c = mix(vec3(.0,.040,.030), vec3(.0,.010,.008), smoothstep(3., 22., r));
        float ray = mod(floor(s), 2.); c += vec3(.0,.040,.029) * ray * smoothstep(26., 5., r);
        c += vec3(.17,.085,.018) * exp(-pow(r/8., 2.)) * .6;
        float gold = line((k-.5)*r*6.2832/n, .035) * (.35 + .65*sin(uT*.5 + s*1.7)*.5 + .3);
        // Waaierbanden: bogen met schubben ertussen
        float q = r/2.6, band = fract(q), i = floor(q); vec2 sc = vec2(fract(a*(i+3.)*2.4 + .5*mod(i,2.))-.5, band);
        gold = max(gold, line(band*2.6-.05, .03)); gold = max(gold, line(length(sc*vec2(1.,.9))-.5, .012)*step(.02,band)*.38);
        c += vec3(.85,.52,.16) * gold * .34 * smoothstep(30., 6., r);
        gl_FragColor = vec4(c, 1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const w = half * 2 + 60, mesh = new Mesh(new PlaneGeometry(w, height + 24), m); mesh.position.set(0, (height + 24) / 2 - 12, BACK);
  return { mesh, uT: m.uniforms.uT as { value: number } };
}

/** Zuilen, kroonlijst, balkons en beeldjes: alles wat vast staat, in één tekenopdracht. */
function architecture({ half, floors, rise, height }: HallPlan) {
  const s = new Solid(), black = INK.lacquer, column = (x: number, z: number, top: number, w: number) => {
    // Getrapte zuil met cannelures en een lampenschaal
    ([[1, 0.94], [0.72, 0.98], [0.44, 1.02]] as const).forEach(([k, t], i) => { s.box(w * k, top * t, w * (0.8 + i * 0.22), x, 0, z, black, LACQUER).box(w * k + 0.1, 0.1, w * (0.8 + i * 0.22) + 0.1, x, top * t, z, INK.gold, GOLD); });
    const front = z + w * 0.63;
    for (const o of [-0.4, -0.2, 0.2, 0.4]) s.box(0.06, top - 0.9, 0.06, x + o * w, 0.5, front - (Math.abs(o) > 0.3 ? w * 0.11 : 0) - (Math.abs(o) > 0.21 ? 0.02 : 0), INK.gold, SATIN);
    s.box(0.13, top - 1.6, 0.05, x, 0.8, front, 0x2ad9a0, LAMP);
    s.box(w + 0.5, 0.4, w + 0.4, x, 0, z, black, LACQUER).box(w + 0.56, 0.08, w + 0.46, x, 0.4, z, INK.gold, GOLD);
    for (let i = 0; i < 4; i++) s.add(new CylinderGeometry(w * (0.5 + i * 0.14), w * (0.42 + i * 0.14), 0.22, 8), i % 2 ? INK.gold : black, i % 2 ? GOLD : LACQUER, [x, top + 0.2 + i * 0.22, z], [0, Math.PI / 8, 0]);
  };
  const edge = half + 1.7;
  for (const side of [-1, 1]) { column(side * edge, -2.6, height - 2.6, 1.5); column(side * (edge + 6.4), -3.4, height - 1.6, 1.8); column(side * (edge + 14), -4, height - 1.2, 1.8); }
  // Kroonlijst met blokjes en zigzag
  const wide = half * 2 + 44, y = height;
  s.box(wide, 0.5, 1.6, 0, y - 0.7, BACK + 1.4, black, LACQUER).box(wide, 0.12, 1.8, 0, y - 0.2, BACK + 1.4, INK.gold, GOLD).box(wide, 0.12, 1.7, 0, y - 0.84, BACK + 1.4, INK.gold, GOLD).box(wide, 5, 1.2, 0, y, BACK + 1.2, black, LACQUER);
  for (let x = -wide / 2 + 0.6; x < wide / 2; x += 1.2) s.add(new ConeGeometry(0.42, 0.62, 3), INK.gold, GOLD, [x, y + 0.42, BACK + 1.82], [0, Math.PI, 0], [1, 1, 0.2]).box(0.3, 0.26, 0.2, x, y - 0.58, BACK + 2.3, INK.gold, GOLD);
  // Plint langs de achterwand
  s.box(wide, 1, 0.5, 0, 0, BACK + 0.4, black, LACQUER).box(wide, 0.1, 0.6, 0, 1, BACK + 0.4, INK.gold, GOLD);
  // Balkon per hogere verdieping, met waaiers in de rand
  for (let f = 1; f < floors; f++) {
    const top = f * rise, front = 5.1, w = half * 2 + 2.2;
    s.box(w, 0.55, front - BACK, 0, top - 0.55, (front + BACK) / 2, black, LACQUER).box(w + 0.1, 0.09, 0.2, 0, top - 0.06, front, INK.gold, GOLD).box(w + 0.1, 0.09, 0.2, 0, top - 0.6, front, INK.gold, GOLD);
    for (let x = -w / 2 + 0.7; x < w / 2; x += 1.4) for (let i = -2; i <= 2; i++) s.add(new BoxGeometry(0.05, 0.34, 0.05).translate(0, 0.17, 0), i % 2 ? 0x2ad9a0 : INK.gold, i % 2 ? [0, 0.4, 0.9] : GOLD, [x + i * 0.05, top - 0.5, front + 0.03], [0, 0, -i * 0.45]);
  }
  const mesh = new Mesh(s.build(), deco()); mesh.receiveShadow = true;
  return mesh;
}

/** Kroonluchter: drie ringen vol geslepen druppels die langzaam fonkelen. */
function chandelier(size: number) {
  const g = new Group(), frame = new Solid(), drops: { p: Vector3; s: number }[] = [];
  const tiers: [number, number, number][] = [[2.5, 0, 34], [1.7, 0.85, 24], [0.95, 1.6, 14]];
  frame.add(new CylinderGeometry(0.05, 0.05, 9, 6), INK.gold, GOLD, [0, 6.4, 0]).turned([[0, 0.1], [0.3, 0.3], [0.16, 0.9], [0.4, 1.5], [0.12, 2.3], [0.05, 2.6]], INK.gold, GOLD, [0, 0, 0], 20);
  for (const [r, y, n] of tiers) {
    frame.add(new TorusGeometry(r, 0.07, 8, 48), INK.gold, GOLD, [0, y + 0.3, 0], [Math.PI / 2, 0, 0]);
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, x = Math.cos(a) * r, z = Math.sin(a) * r; for (let k = 0; k < 3; k++) drops.push({ p: new Vector3(x * (1 - k * 0.03), y + 0.1 - k * 0.26, z * (1 - k * 0.03)), s: 0.13 - k * 0.025 }); }
    for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2 + r; frame.add(new CylinderGeometry(0.03, 0.03, r, 5).rotateZ(Math.PI / 2).translate(r / 2, 0, 0), INK.gold, GOLD, [0, y + 0.34, 0], [0, a, 0]).add(new CylinderGeometry(0.05, 0.07, 0.34, 6), 0xffe9bd, [0, 0.5, 3.4], [Math.cos(-a) * r, y + 0.52, Math.sin(-a) * r]); }
  }
  for (let k = 0; k < 9; k++) drops.push({ p: new Vector3(0, 0.1 - k * 0.2, 0), s: 0.22 - k * 0.018 });
  const crystal = new InstancedMesh(new OctahedronGeometry(1), new MeshStandardMaterial({ color: 0xfff4dc, roughness: 0.05, metalness: 0.3, emissive: 0xffc878, emissiveIntensity: 0.55, flatShading: true }), drops.length), m = new Matrix4();
  drops.forEach(({ p, s }, i) => crystal.setMatrixAt(i, m.makeScale(s * 0.62, s * 1.25, s * 0.62).setPosition(p)));
  const halo = glow(0xffb95e, 11, 0.34); halo.position.set(0, 0.6, 0.4);
  g.add(new Mesh(frame.build(), deco()), crystal, halo); g.scale.setScalar(size);
  return g;
}

/** Marmeren vloer met ingelegde goudlijnen. Bij genoeg rekenkracht spiegelt hij de zaal echt, anders alleen de gloed. */
function floor(plan: HallPlan, quality: Quality, faint: Object3D[]) {
  const plane = new PlaneGeometry(plan.half * 2 + 90, 100), px = quality === 'hoog' ? 1024 : 640, uT = { value: 0 };
  const mirror = quality === 'laag' ? null : new Reflector(plane, { textureWidth: px, textureHeight: Math.round(px * 0.6), multisample: 0, clipBias: 0.002 });
  const old = mirror?.material as ShaderMaterial | undefined, mesh: Mesh = mirror ?? new Mesh(plane);
  const mat = new MeshStandardMaterial({ color: 0xffffff, roughness: 0.3, metalness: 0 });
  mat.onBeforeCompile = (s: WebGLProgramParametersWithUniforms) => {
    s.uniforms.uT = uT;
    if (old) { s.uniforms.tMirror = old.uniforms.tDiffuse; s.uniforms.uMirror = old.uniforms.textureMatrix; }
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vW; ${old ? 'uniform mat4 uMirror; varying vec4 vM;' : ''}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\nvW = (modelMatrix * vec4(position,1.)).xyz; ${old ? 'vM = uMirror * vec4(position,1.);' : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', /* glsl */ `#include <common>
      varying vec3 vW; uniform float uT; float gInlay; ${old ? 'uniform sampler2D tMirror; varying vec4 vM;' : ''}
      float hh(vec2 p){ p = fract(p*vec2(123.34,456.21)); p += dot(p,p+45.32); return fract(p.x*p.y); }
      float vn(vec2 p){ vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f); return mix(mix(hh(i),hh(i+vec2(1,0)),f.x), mix(hh(i+vec2(0,1)),hh(i+vec2(1,1)),f.x), f.y); }
      float inl(float d, float w){ float f = fwidth(d)*1.2; return smoothstep(w+f, w-f*.2, abs(d)); }`)
      .replace('#include <color_fragment>', /* glsl */ `
      { vec2 p = vW.xz, q = vec2(p.x+p.y, p.x-p.y)/3.4, cell = floor(q), f = fract(q)-.5; float dark = mod(cell.x+cell.y, 2.);
        float w = vn(p*.7+vn(p*1.3)*2.), vein = pow(1.-abs(vn(p*1.1 + w*2.2)*2.-1.), 9.);
        vec3 stone = mix(vec3(.010,.052,.040), vec3(.006,.009,.010), dark); stone += (dark>.5 ? vec3(.05,.055,.05) : vec3(.02,.10,.075))*vein*.8 + stone*w*.7;
        float e = min(.5-abs(f.x), .5-abs(f.y)); gInlay = inl(e*3.4, .055);
        float in2 = max(abs(f.x), abs(f.y)); gInlay = max(gInlay, inl((in2-.33)*3.4, .02)*dark);
        float an = atan(f.y,f.x), rr = length(f); gInlay = max(gInlay, inl((fract(an*8./6.2832)-.5)*rr*2.7, .018)*step(rr,.24)*step(.05,rr)*(1.-dark));
        diffuseColor.rgb = mix(stone, vec3(.95,.62,.22), gInlay); }`)
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(.22, .3, gInlay);').replace('#include <metalnessmap_fragment>', 'float metalnessFactor = gInlay;')
      .replace('#include <opaque_fragment>', /* glsl */ `
      ${old ? `{ vec2 uv = vM.xy/vM.w; float far = clamp((vW.z-3.)*.09, .15, 1.), jit = (hh(gl_FragCoord.xy)-.5);
        vec3 m = vec3(0.); for (int i=0;i<7;i++){ float k = (float(i)-3.+jit)/3.; m += min(texture2D(tMirror, uv + vec2(k*.0035*sin(float(i)*2.4), k*.016)*far).rgb, vec3(1.6)); } m /= 7.;
        float fres = .30 + .5*pow(1.-saturate(dot(normalize(vViewPosition), normal)), 3.); outgoingLight = outgoingLight*(1.-fres*.4) + m*fres*mix(vec3(.9,1.,.96), vec3(1.,.78,.42), gInlay); }` : 'outgoingLight += vec3(.10,.075,.03)*smoothstep(9.,2.,abs(vW.z-4.));'}
      outgoingLight *= smoothstep(30., 12., vW.z) * .85 + .15;
      #include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => `casino-floor${old ? 1 : 0}`;
  if (mirror) {
    // De spiegeling is wazig: kleine details en wat achter de naamplaten staat, hoeven er niet in.
    const render = mirror.onBeforeRender;
    mirror.onBeforeRender = (...args) => { const on = faint.filter((o) => o.visible); for (const o of on) o.visible = false; render.apply(mirror, args); for (const o of on) o.visible = true; };
  }
  old?.dispose(); mesh.material = mat; mesh.rotation.x = -Math.PI / 2; mesh.position.z = 40; mesh.receiveShadow = true;
  return { mesh, mirror };
}

export interface Hall { group: Group; update(time: number): void; dispose(): void }

/** `faint` = wat de vloer niet hoeft te spiegelen. */
export function buildHall(plan: HallPlan, quality: Quality, faint: Object3D[]): Hall {
  const group = new Group(), back = wall(plan), stone = floor(plan, quality, faint), { half, height } = plan, velvet = new MeshStandardMaterial({ vertexColors: true, roughness: 0.75, metalness: 0, side: DoubleSide });
  const trim = new Solid(), curtain = (g: BufferGeometry, x: number, y: number, z: number) => { const m = new Mesh(g, velvet); m.position.set(x, y, z); group.add(m); };
  // Zijgordijnen, opgebonden met een gouden koord
  for (const s of [-1, 1]) {
    curtain(drape(5.4, height - 1, 6, () => 1, 0.34), s * (half + 4.9), height - 0.8, -0.6);
    curtain(drape(6.5, height - 1, 7, () => 1, 0.1), s * (half + 11), height - 0.8, -1.8);
    trim.add(new TorusGeometry(1.78, 0.12, 8, 28), INK.gold, SATIN, [s * (half + 4.9), height * 0.655, -0.6], [Math.PI / 2, 0, 0], [1, 0.4, 1]).add(new ConeGeometry(0.24, 0.9, 10), INK.gold, SATIN, [s * (half + 3.3), height * 0.655 - 0.7, -0.1]);
  }
  // Lambrekijn met bogen en gouden franje
  const bays = Math.max(3, Math.round(half * 2 / 5.2)), bay = (half * 2 + 9) / bays;
  for (let i = 0; i < bays; i++) {
    const x = (i - (bays - 1) / 2) * bay, sag = (u: number) => 0.55 + 0.45 * Math.sin(u * Math.PI);
    curtain(drape(bay * 1.02, 2.9, 4, sag), x, height + 1.6, -2.4);
    for (let k = 0; k <= 22; k++) { const u = k / 22; trim.box(0.09, 0.34, 0.09, x + (u - 0.5) * bay * 1.02, height + 1.6 - sag(u) * 2.9 - 0.3, -2.3 + Math.sin(u * 25) * 0.25, INK.gold, SATIN); }
    trim.add(new OctahedronGeometry(0.3), INK.gold, GOLD, [x - bay / 2, height + 0.1, -2.1], [0, 0, 0], [0.7, 1.7, 0.7]);
  }
  const ornament = new Mesh(trim.build(), deco()), lamp = chandelier(height > 20 ? 1.15 : 1); lamp.position.set(0, height > 20 ? height - 5.6 : height - 1.4, -1.6);
  group.add(back.mesh, architecture(plan), ornament, lamp, stone.mesh);
  // Lichtbundels uit het plafond
  const beamMat = new ShaderMaterial({ transparent: true, depthWrite: false, blending: AdditiveBlending, side: DoubleSide, vertexShader: 'varying vec2 vU; void main(){ vU = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }', fragmentShader: 'varying vec2 vU; void main(){ float k = pow(max(0.,1.-abs(vU.x*2.-1.)),1.7)*smoothstep(0.,.75,vU.y)*.11; gl_FragColor = vec4(vec3(1.,.82,.5)*k,1.); }' });
  const beams = [-0.72, -0.24, 0.24, 0.72].map((k, i) => { const g = new PlaneGeometry(1, 1, 1, 1), p = g.attributes.position; for (let j = 0; j < 4; j++) { const up = p.getY(j) > 0; p.setXY(j, p.getX(j) * (up ? 0.7 : 5.5), up ? 0 : -height * 1.05); } const m = new Mesh(g, beamMat); m.position.set(k * (half + 2), height + 1, -4.4 + i * 0.12); group.add(m); return m; });
  return {
    group,
    update(time) { back.uT.value = time; beams.forEach((b, i) => { b.rotation.z = Math.sin(time * 0.33 + i * 1.9) * 0.3; }); lamp.rotation.y = time * 0.05; },
    dispose() { stone.mirror?.dispose(); },
  };
}

