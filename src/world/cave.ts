import { AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, LatheGeometry, Mesh, PointLight, Points, ShaderMaterial, Vector2 } from 'three';
import { noise2, noise3, smoothstep } from '../core/noise';
import { makeRandom } from '../core/rng';
import { merge, part, placed } from './geo';
import type { Kit } from './kit';
import { MAT, shared, sized } from './materials';
import { PAL } from './palette';
import * as F from './flora';
import { landMaterial } from './terrain';

/** Bloesemheuvel over het pad met een indigo grot erin; hij lost op rond de actieve speler (zie uCut in materials). */
export function buildCave(kit: Kit) {
  const { positions: pos } = kit.map, from = 32.7, to = 39.3, rows = 120, cols = 72, inner = 32;
  const line = new CatmullRomCurve3(pos.slice(30, 43)), at = (t: number) => line.getPoint((t - 30) / 12);
  // Elke doorsnede loopt van de zuidvoet over de heuvel naar de noordvoet, en binnendoor weer terug.
  const out: number[] = [], hull: number[] = [], outIdx: number[] = [], hullIdx: number[] = [];
  const grid = (idx: number[], c: number, flip: boolean) => {
    for (let i = 0; i < rows; i++) for (let j = 0; j < c; j++) { const v = i * (c + 1) + j, w = v + c + 1; idx.push(...(flip ? [v, v + 1, w, v + 1, w + 1, w] : [v, w, v + 1, v + 1, w, w + 1])); }
  };
  for (let i = 0; i <= rows; i++) {
    const t = from + (to - from) * i / rows, p = at(t), d = at(Math.min(to, t + 0.5)).sub(at(Math.max(from, t - 0.5))).setY(0).normalize();
    // Naar de monden toe krimpt de heuvel met een ronde lip tot op de boog.
    const e = Math.min(i, rows - i) / rows * (to - from), lip = Math.sqrt(1 - (1 - Math.min(1, e / 2.3)) ** 2), mouth = smoothstep(0.5, 0, e) * 0.5;
    const arch = (u: number) => { const a = u * Math.PI, r = 1 + noise3(p.x * 0.3, Math.sin(a) * 1.4, u * 3) * 0.07; return [Math.cos(a) * (5.7 + mouth) * r, Math.sin(a) ** 0.8 * (6.1 + mouth) * r - 0.9]; };
    for (let j = 0; j <= cols; j++) {
      const [aw, ah] = arch(j / cols), s = Math.cos(j / cols * Math.PI), w = Math.sign(s) * Math.abs(s) ** 0.85 * 9.2;
      const x0 = p.x - d.z * w, z0 = p.z + d.x * w, base = kit.terrain.height(x0, z0) - 0.35;
      const hill = p.y + 7.2 + 1.5 * Math.sin(i / rows * Math.PI) + noise2(p.x * 0.16 + 3, p.z * 0.16 + w * 0.12) * 1.1, bell = (1 - Math.abs(w / 9.2) ** 2.7) ** 0.62;
      const top = base > hill ? base : base + (hill - base) * bell, w2 = aw + (w - aw) * lip, y2 = p.y + ah + 0.02 + (top - p.y - ah) * lip;
      out.push(p.x - d.z * w2, y2, p.z + d.x * w2);
    }
    for (let j = 0; j <= inner; j++) { const [w, h] = arch(j / inner); hull.push(p.x - d.z * w, p.y + h, p.z + d.x * w); }
  }
  grid(outIdx, cols, false); grid(hullIdx, inner, true);
  const roof = new BufferGeometry();
  roof.setAttribute('position', new Float32BufferAttribute(out, 3)); roof.setIndex(outIdx); roof.computeVertexNormals();
  const n = roof.attributes.normal;
  kit.terrain.paint(roof, (i) => { const up = Math.max(0.12, Math.abs(n.getY(i))); return [Math.sqrt(1 - Math.min(1, up * up)) / up, 0.3, 0]; }, false);
  const cover = new Mesh(roof, landMaterial(true)); cover.receiveShadow = true;
  const vault = new BufferGeometry(), white = new Float32Array(hull.length).fill(1);
  vault.setAttribute('position', new Float32BufferAttribute(hull, 3)); vault.setAttribute('color', new Float32BufferAttribute(white, 3)); vault.setIndex(hullIdx); vault.computeVertexNormals();
  kit.scene.add(cover, new Mesh(vault, MAT.roof));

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
  for (const [t, col2] of [[34.2, PAL.lagoon[2]], [36.8, PAL.lilac[1]]] as const) { const p = at(t), l = new PointLight(col2, 30, 11, 1.6); l.position.set(p.x, p.y + 2.8, p.z - 1.5); kit.scene.add(l); }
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
