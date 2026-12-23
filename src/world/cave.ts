import { AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, LatheGeometry, Mesh, Object3D, PointLight, Points, ShaderMaterial, Vector2, Vector3, type Material } from 'three';
import { clamp, noise2, noise3, smoothstep } from '../core/noise';
import { makeRandom } from '../core/rng';
import { merge, part, placed } from './geo';
import type { Kit } from './kit';
import { MAT, shared, sized } from './materials';
import { skin, TAU } from './models/craft';
import { PAL } from './palette';
import * as F from './flora';
import { landMaterial } from './terrain';

const WHITE = new Color(0xffffff);
const { sin, cos, abs, sign, sqrt, min, max, PI } = Math;
const pill = (x: number) => 1 - (1 - clamp(x)) ** 2;

/**
 * Bloesemheuvel over het pad met een indigo grot erin; hij lost op rond de actieve speler (zie uCut in materials).
 * Van buiten: drie mollige rotslagen met een mosrand, ronde schouders naar twee poorten van keien, ranken, kristallen en bomen.
 */
export function buildCave(kit: Kit) {
  const { positions: pos } = kit.map, from = 32.6, to = 39.3, rows = 132, cols = 92, inner = 32;
  const line = new CatmullRomCurve3(pos.slice(30, 43)), at = (t: number) => line.getPoint((t - 30) / 12);
  const heading = (t: number) => at(min(to, t + 0.5)).sub(at(max(from, t - 0.5))).setY(0).normalize();
  const arch = (p: Vector3, u: number, wide = 0) => { const a = u * PI, r = 1 + noise3(p.x * 0.3, sin(a) * 1.4, u * 3) * 0.07; return [cos(a) * (5.7 + wide) * r, sin(a) ** 0.8 * (6.1 + wide) * r - 0.9]; };
  // Elke doorsnede loopt van de noordvoet over de heuvel naar de zuidvoet, en binnendoor weer terug.
  const out: number[] = [], hull: number[] = [], outIdx: number[] = [], hullIdx: number[] = [];
  const grid = (idx: number[], c: number, flip: boolean) => {
    for (let i = 0; i < rows; i++) for (let j = 0; j < c; j++) { const v = i * (c + 1) + j, w = v + c + 1; idx.push(...(flip ? [v, v + 1, w, v + 1, w + 1, w] : [v, w, v + 1, v + 1, w, w + 1])); }
  };
  for (let i = 0; i <= rows; i++) {
    const t = from + (to - from) * i / rows, p = at(t), d = heading(t);
    // Naar de monden toe zakt de heuvel met ronde schouders tot op de poort.
    const e = min(i, rows - i) / rows * (to - from) * 4.4, lip = sqrt(1 - (1 - min(1, e / 6.5)) ** 2), mouth = smoothstep(2, 0, e) * 0.5;
    const wander = noise2(p.x * 0.24 + 1, 4.2) * 1.5 + noise2(p.x * 0.55, 9.1) * 0.4;
    for (let j = 0; j <= cols; j++) {
      const [aw, ah] = arch(p, j / cols, mouth), s = cos(j / cols * PI), south = s < 0, w = sign(s) * abs(s) ** 0.8 * (south ? 10 + max(-0.8, wander) : 9.2), q = abs(s) ** 0.8;
      const x0 = p.x - d.z * w, z0 = p.z + d.x * w, base = max(kit.terrain.height(x0, z0), -2.6) - 0.35;
      const hill = p.y + 7.6 + 1.1 * sin(i / rows * PI) + noise2(p.x * 0.17 + 3, p.z * 0.16 + w * 0.12) * 1.5;
      // Drie lagen: voet, terras en koepel. De terrassen slingeren in en uit, dus nergens een rechte richel.
      const k = q + noise2(x0 * 0.24 + 7, w > 0 ? 3 : 8) * 0.075 * smoothstep(1, 0.9, q), bell = 0.42 * pill((1.03 - k) / 0.12) + 0.33 * pill((0.80 - k) / 0.15) + 0.25 * pill((0.60 - k) / 0.5);
      const top = base > hill ? base : base + (hill - base) * bell, w2 = aw + (w - aw) * lip;
      out.push(p.x - d.z * w2, p.y + ah + 0.02 + (top - p.y - ah) * lip, p.z + d.x * w2);
    }
    for (let j = 0; j <= inner; j++) { const [w, h] = arch(p, j / inner, mouth); hull.push(p.x - d.z * w, p.y + h, p.z + d.x * w); }
  }
  grid(outIdx, cols, false); grid(hullIdx, inner, true);
  const roof = new BufferGeometry();
  roof.setAttribute('position', new Float32BufferAttribute(out, 3)); roof.setIndex(outIdx); roof.computeVertexNormals();
  const n = roof.attributes.normal, high = (i: number, j: number) => out[(i * (cols + 1) + clamp(j, 0, cols)) * 3 + 1];
  kit.terrain.paint(roof, (v) => {
    // Bolling langs de doorsnede: mos hangt over de randen, aan de voet van elke laag ligt luwte.
    const i = Math.floor(v / (cols + 1)), j = v % (cols + 1), up = max(0.12, abs(n.getY(v))), hollow = (high(i, j - 3) + high(i, j + 3)) / 2 - high(i, j);
    return [sqrt(1 - min(1, up * up)) / up, clamp(0.12 - hollow * 0.6, 0, 0.4), clamp(hollow * 0.9 + 0.05, -0.35, 0.9)];
  }, false);
  const land = landMaterial(true), cover = new Mesh(roof, land); cover.receiveShadow = true;
  const vault = new BufferGeometry(), white = new Float32Array(hull.length).fill(1);
  vault.setAttribute('position', new Float32BufferAttribute(hull, 3)); vault.setAttribute('color', new Float32BufferAttribute(white, 3)); vault.setIndex(hullIdx); vault.computeVertexNormals();
  kit.scene.add(cover, new Mesh(vault, MAT.roof));
  const on = (i: number, j: number) => new Vector3().fromArray(out, (Math.round(i * rows) * (cols + 1) + j) * 3);
  /** Buitenste punt van een mosrand: waar de doorsnede het bolst is. */
  const edge = (u: number, lo: number, hi: number) => {
    const i = Math.round(u * rows); let best = 0, at = 0;
    for (let j = Math.round(lo * cols); j <= hi * cols; j++) { const k = high(i, j) - (high(i, j - 3) + high(i, j + 3)) / 2; if (k > best) { best = k; at = j; } }
    return on(u, at + 1);
  };
  dress(kit, at, heading, arch, from, to, (u, v) => on(u, Math.round(v * cols)), edge, land);

  // Trossen zeeglas: één grote druppel met kleinere eromheen, plus een paar lichtgevende paddenstoelen
  const glass: BufferGeometry[] = [], glow: BufferGeometry[] = [], motes: number[] = [], tint: number[] = [], r = makeRandom(77);
  const looks = [cluster(PAL.lagoon, PAL.mint, 1), cluster(PAL.lilac, PAL.orchid, 2), cluster(PAL.peri, PAL.lagoon, 3), cluster(PAL.mint, PAL.sky, 4)], shroom = F.mushroom(PAL.lilac[0], PAL.lagoon[2]);
  for (let i = 0; i < 22; i++) {
    const t = from + 0.5 + (to - from - 1) * (i / 21), p = at(t), side = i % 2 ? 1 : -1, // +1 = noordwand; aan de camerakant blijft alles laag
      d = at(Math.min(to, t + 0.1)).sub(p).setY(0).normalize();
    const grand = side > 0 && i % 6 === 1, s = grand ? 1.6 : (side > 0 ? 0.6 : 0.4) + r() * 0.35;
    // Blijf op de vloer: schuif naar het pad toe zolang de wand daar te steil oploopt.
    let off = (grand ? 4.3 : 3.2 + r() * 1.4) * side;
    while (Math.abs(off) > 2.9 && kit.terrain.height(p.x - d.z * off, p.z + d.x * off) > p.y + 1) off *= 0.93;
    const x = p.x - d.z * off, z = p.z + d.x * off, y = kit.terrain.height(x, z) - 0.08;
    if (i % 4 === 3) glow.push(placed(shroom, [x, y, z], r() * 6, 0.8 + r() * 0.6));
    else glass.push(placed(looks[i % 4 === 0 ? 0 : 1 + Math.floor(r() * 3)], [x, y, z], r() * 6, s));
    const c = new Color([PAL.lagoon[2], PAL.lilac[1], PAL.mint[1]][i % 3]);
    motes.push(x, y + s * 0.9, z, 3.4 + s * 2); tint.push(c.r * 0.35, c.g * 0.35, c.b * 0.35);
    for (let k = 0; k < 3; k++) { const o = (r() - 0.5) * 8; motes.push(p.x - d.z * o, p.y + 0.8 + r() * 3.4, p.z + d.x * o, 0.22 + r() * 0.25); tint.push(c.r, c.g, c.b); }
  }
  kit.scene.add(new Mesh(merge(glass), MAT.jewel), new Mesh(merge(glow), MAT.glow));
  const dust = new BufferGeometry();
  dust.setAttribute('position', new Float32BufferAttribute(motes.filter((_, i) => i % 4 < 3), 3)); dust.setAttribute('size', new Float32BufferAttribute(motes.filter((_, i) => i % 4 === 3), 1)); dust.setAttribute('color', new Float32BufferAttribute(tint, 3));
  const halo = new Points(dust, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, vertexColors: true, uniforms: { uTime: shared.uTime, uHalf: shared.uHalf },
    vertexShader: `attribute float size; uniform float uTime, uHalf; varying vec3 vC; void main(){ float k=position.x*3.+position.z*5.; vec3 p=position; float small=step(size,1.);
      p+=small*vec3(sin(uTime*.31+k),sin(uTime*.43+k*1.7),cos(uTime*.27+k))*.6; vC=color*(.75+.25*sin(uTime*.9+k));
      vec4 v=modelViewMatrix*vec4(p,1.); gl_Position=projectionMatrix*v; gl_PointSize=uHalf*min(.7,size*projectionMatrix[1][1]*1.17/-v.z); }`,
    fragmentShader: `varying vec3 vC; void main(){ float d=length(gl_PointCoord-.5)*2.; float a=pow(max(0.,1.-d),2.2); gl_FragColor=vec4(vC*a,1.); }`,
  }));
  kit.scene.add(sized(halo, 3));
  kit.scene.add(shafts([33.6, 35.1, 36.6, 38.2].map((t) => at(t))));
  for (const [t, col2] of [[34.2, PAL.lagoon[2]], [36.8, PAL.lilac[1]]] as const) { const p = at(t), l = new PointLight(col2, 30, 11, 1.6); l.position.set(p.x, p.y + 2.8, p.z - 1.5); kit.scene.add(l); }
}

/** Aankleding van de buitenkant. Alles gebruikt een oplossend materiaal, zodat er niets blijft zweven als het dak opengaat. */
function dress(kit: Kit, at: (t: number) => Vector3, heading: (t: number) => Vector3, arch: (p: Vector3, u: number, wide?: number) => number[], from: number, to: number, on: (u: number, v: number) => Vector3, edge: (u: number, lo: number, hi: number) => Vector3, land: Material) {
  const r = makeRandom(19), vines: BufferGeometry[] = [], gems: BufferGeometry[] = [];
  const looks = [cluster(PAL.lagoon, PAL.mint, 5), cluster(PAL.lilac, PAL.orchid, 6), cluster(PAL.peri, PAL.lagoon, 7)];
  // Poorten: een dikke, bultige rotsboog in dezelfde lagen als het land, met ranken en een kristal op de sluitsteen
  for (const [k, t] of [from, to].entries()) {
    const p = at(t), d = heading(t), out = k ? 1 : -1, yaw = Math.atan2(d.x * out, d.z * out);
    const spot = (u: number, wide: number, fwd: number) => { const [w, h] = arch(p, u, wide); return new Vector3(p.x - d.z * w + d.x * out * fwd, p.y + h, p.z + d.x * w + d.z * out * fwd); };
    const rim = skin(18, 60, (a, u) => {
      const v = -0.09 + u * 1.18, lump = 1 + noise3(cos(a * TAU) * 0.9 + k * 9, sin(a * TAU) * 0.9, u * 11) * 0.3, q = (1.12 + 0.35 * (2 * u - 1) ** 2) * lump;
      const c = spot(clamp(v), 0.8 + cos(a * TAU) * q, sin(a * TAU) * q * 1.15 - 0.25 - smoothstep(0.62, 1.05, u) * 1.3); return [c.x, c.y + Math.min(0, 0.5 - abs(v - 0.5)) * 62, c.z];
    }, () => WHITE), nr = rim.attributes.normal;
    kit.terrain.paint(rim, (i) => { const up = max(0.1, nr.getY(i)); return [sqrt(1 - min(1, up * up)) / up * 0.8, 0.28, clamp(-nr.getY(i) * 0.7, 0, 0.7)]; }, false);
    kit.scene.add(new Mesh(rim, land));
    for (const [i, u] of [0.3, 0.41, 0.6, 0.72].entries()) vines.push(placed(F.vine(0.8 + r() * 0.8, i + k * 20, i % 2 ? PAL.rose : PAL.gold), spot(u, 0.35, 0.95).toArray(), yaw));
    gems.push(placed(looks[k], spot(0.5, 1.75, 0).toArray(), yaw, 1.1), placed(looks[2 - k], spot(0.36, 1.7, 0.3).toArray(), yaw + 2, 0.55), placed(looks[1], spot(0.62, 1.7, 0.2).toArray(), yaw + 1, 0.6));
  }
  // Zuidwand: ranken over de mosranden, kristallen en struikjes op de terrassen
  for (let i = 0; i < 18; i++) {
    const u = 0.13 + (i + r() * 1.6) / 18 * 0.72, p = edge(u, i % 3 ? 0.62 : 0.76, i % 3 ? 0.76 : 0.9);
    vines.push(placed(F.vine(1.3 + r() * 2.2, 40 + i, [PAL.rose, PAL.apricot, PAL.lilac][i % 3]), [p.x, p.y + 0.12, p.z + 0.12], (r() - 0.5) * 0.5));
  }
  for (const [i, [u, v, s]] of [[0.2, 0.71, 1.0], [0.42, 0.83, 1.25], [0.47, 0.72, 0.75], [0.7, 0.72, 1.15], [0.85, 0.82, 0.8]].entries()) { const p = on(u, v); gems.push(placed(looks[i % 3], [p.x, p.y - 0.12, p.z], i * 1.3, s)); }
  kit.scene.add(new Mesh(merge(vines), F.FLORA_HILL), new Mesh(merge(gems), MAT.hillJewel));

  // Struiken en keien verzachten het rotstrapje naast de westpoort
  const bush = F.hibiscus(0xffc45e, 0xf07a4e, 21), nook = new InstancedMesh(bush, F.FLORA, 4), o = new Object3D();
  [[-3.1, -10.1, 1], [-1.0, -10.5, 1.3], [0.9, -10.3, 1.05], [2.4, -9.9, 0.8]].forEach(([x, z, s], i) => { o.position.set(x, kit.terrain.height(x, z) - 0.1, z); o.rotation.y = i * 2.1; o.scale.setScalar(s); o.updateMatrix(); nook.setMatrixAt(i, o.matrix); });
  nook.castShadow = nook.receiveShadow = true; nook.computeBoundingSphere(); kit.scene.add(nook);

  // Weitje bovenop: vier bomen, struiken en bloementapijten
  const garden: [BufferGeometry, [number, number, number][]][] = [
    [F.blossomTree({ bloom: [0x6a5bd0, 0xb79bf7, 0xf0dcff], accent: PAL.orchid, heart: PAL.rose }, 44), [[0.24, 0.52, 0.86], [0.66, 0.6, 1.0]]],
    [F.blossomTree({ bloom: [0xb9559f, 0xff9fbd, 0xffe4e4], accent: PAL.rose, heart: PAL.gold }, 45, 1), [[0.43, 0.55, 0.92], [0.82, 0.5, 0.74]]],
    [F.hibiscus(0xd89bff, 0x9a4fc4, 18), [[0.32, 0.6, 1.1], [0.55, 0.5, 1.2], [0.74, 0.44, 0.9], [0.6, 0.72, 0.9], [0.3, 0.73, 0.85]]],
    [F.carpet(PAL.peri, PAL.apricot, 15), Array.from({ length: 16 }, () => [0.14 + r() * 0.72, 0.36 + r() * 0.3, 0.9 + r() * 0.5])],
  ];
  for (const [geo, spots] of garden) {
    const m = new InstancedMesh(geo, F.FLORA_HILL, spots.length);
    spots.forEach(([u, v, s], i) => { o.position.copy(on(u, v)); o.position.y -= 0.1; o.rotation.y = i * 2.4; o.scale.setScalar(s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.computeBoundingSphere(); kit.scene.add(m);
  }
}

/** Zonnestralen die door spleten in het dak op het pad vallen; alleen te zien als het dak open is. */
function shafts(spots: Vector3[]): Mesh {
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  spots.forEach((p, i) => {
    for (const ry of [-0.5, 0.5]) {
      const b = pos.length / 3, w = 1.3 + (i % 2) * 0.5, x = cos(ry), z = sin(ry), lean = -2.6, y0 = p.y - 0.05, y1 = p.y + 7.5;
      for (const [s, y, k, v] of [[-1, y0, 1.7, 0], [1, y0, 1.7, 0], [-1, y1, 0.7, 1], [1, y1, 0.7, 1]]) { pos.push(p.x + s * w * k * x + v * lean, y, p.z - 2.4 + s * w * k * z - v * 0.8); uv.push((s + 1) / 2, v, i); }
      idx.push(b, b + 1, b + 2, b + 2, b + 1, b + 3);
    }
  });
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('look', new Float32BufferAttribute(uv, 3)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uCutRadius: shared.uCutRadius },
    vertexShader: 'attribute vec3 look; varying vec3 vL; void main(){ vL=look; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 vL; uniform float uTime, uCutRadius; void main(){ float x=vL.x*2.-1., t=uTime*.25+vL.z*2.1;
      float side=pow(max(0.,1.-x*x),2.), streak=.72+.28*sin(x*9.+t)*sin(x*5.-t*1.3), a=side*streak*smoothstep(1.,.45,vL.y)*smoothstep(0.,.10,vL.y)*(.8+.2*sin(t*1.7));
      gl_FragColor=vec4(mix(vec3(1.,.82,.62),vec3(.78,.74,1.),.5+.5*sin(vL.z*2.))*a*.08*smoothstep(4.,24.,uCutRadius),1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  }));
  m.renderOrder = 4;
  return m;
}

type Family = readonly [number, number, number];
/** Tros van gladde, door de zee geslepen glasdruppels die waaiervormig uit de grond groeien. */
function cluster(a: Family, b: Family, seed: number): BufferGeometry {
  const r = makeRandom(seed * 31), g: BufferGeometry[] = [];
  const drop = new LatheGeometry([[0, 0], [0.3, 0.02], [0.42, 0.3], [0.45, 0.7], [0.38, 1.15], [0.25, 1.5], [0.1, 1.68], [0, 1.71]].map(([x, y]) => new Vector2(x, y)), 18);
  g.push(part(drop, a[0], a[1], { s: [0.95, 1.25, 0.95], r: [0.06, 0, 0.08], wob: 0.05, seed }));
  for (let i = 0; i < 5; i++) {
    const k = i / 5 * 6.28 + r() * 0.6, s = 0.38 + r() * 0.34, f = i % 2 ? a : b;
    g.push(part(drop, f[0], f[1], { p: [Math.cos(k) * 0.46, -0.04, Math.sin(k) * 0.46], r: [Math.sin(k) * 0.5, 0, -Math.cos(k) * 0.5], s: [s, s * 1.15, s], wob: 0.04, seed: i }));
  }
  return merge(g);
}
