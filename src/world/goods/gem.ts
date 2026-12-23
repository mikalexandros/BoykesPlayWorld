import { BufferAttribute, BufferGeometry, Mesh, MeshBasicMaterial, Vector3 } from 'three';
import { TAU } from './toy';

/** Ringen van boven naar onder: [straal, hoogte]. De bovenste is de tafel, de breedste de gordel. */
const RINGS: readonly (readonly [number, number])[] = [[0.6, 0.62], [1, 0.12], [0.82, -0.3], [0.26, -0.9]], SIDES = 6;
/** Breedte van de zachte lijst langs elke rand, en de breedte van de hele steen. */
const EDGE = 0.12, WIDE = 0.62;

/**
 * Geslepen steen zoals een speelgoedmaker hem giet: elk vlak blijft vlak en vangt één tint, elke rand is een ronde lijst.
 * `cut` bewaart per punt de tint van het vlak, of het de lijst is, en voor de kroon de plek binnen het vlak voor de glimstreep.
 */
export function stone(rings = RINGS, edge = EDGE): BufferGeometry {
  const n = SIDES, last = rings.length - 1, points = rings.flatMap(([r, y]) => Array.from({ length: n }, (_, i) => { const a = (i + 0.5) / n * TAU; return new Vector3(Math.sin(a) * r, y, Math.cos(a) * r); }));
  const loop = Array.from({ length: n }, (_, i) => i), faces = [loop, ...rings.slice(1).flatMap((_, k) => loop.map((i) => { const j = (i + 1) % n, a = k * n, b = a + n; return [b + i, b + j, a + j, a + i]; })), loop.map((i) => last * n + n - 1 - i)];
  const pos: number[] = [], nor: number[] = [], cut: number[] = [], idx: number[] = [], k = WIDE / 2, lift = (rings[0][1] + rings[last][1]) / 2;
  const add = (p: Vector3, q: Vector3, c: readonly number[]) => { pos.push(p.x * k, (p.y - lift) * k, p.z * k); nor.push(q.x, q.y, q.z); cut.push(...c); return pos.length / 3 - 1; };
  const fan = (ids: number[]) => { for (let i = 1; i < ids.length - 1; i++) idx.push(ids[0], ids[i], ids[i + 1]); };
  const normals = faces.map(([a, b, c]) => points[b].clone().sub(points[a]).cross(points[c].clone().sub(points[b])).normalize());
  // Elk vlak krimpt een lijstbreedte naar binnen.
  const inner = faces.map((f, w) => new Map(f.map((v, i) => {
    const p = points[v], a = p.clone().sub(points[f[(i + f.length - 1) % f.length]]).normalize(), b = points[f[(i + 1) % f.length]].clone().sub(p).normalize(), q = normals[w].clone().cross(a), r = normals[w].clone().cross(b);
    return [v, q.add(r).multiplyScalar(edge / (1 + q.dot(r))).add(p)] as const;
  })));
  faces.forEach((f, w) => {
    const crown = w > 0 && w <= n, tint = w === 0 || w === faces.length - 1 ? 0 : (w - 1) % 2 ? 1 : -1, mid = f.reduce((s, v) => s.addScaledVector(points[v], 1 / f.length), new Vector3());
    const along = points[f[1]].clone().sub(points[f[0]]).normalize(), up = normals[w].clone().cross(along);
    fan(f.map((v) => { const p = inner[w].get(v)!, q = p.clone().sub(mid); return add(p, normals[w], [tint, 0, crown ? q.dot(along) : 9, q.dot(up)]); }));
    f.forEach((a, i) => {
      const b = f[(i + 1) % f.length], o = faces.findIndex((g, x) => x > w && g.includes(a) && g.includes(b)); if (o < 0) return;
      const q = normals[w].clone().add(normals[o]).normalize();
      fan([inner[w].get(a)!, inner[o].get(a)!, inner[o].get(b)!, inner[w].get(b)!].map((p) => add(p, q, [0, 1, 9, 9])));
    });
  });
  // De hoekpunten: een klein rond kussentje tussen de lijsten.
  points.forEach((p, v) => {
    const around = faces.flatMap((f, w) => (f.includes(v) ? [w] : [])), up = around.reduce((s, w) => s.add(normals[w]), new Vector3()).normalize(), x = inner[around[0]].get(v)!.clone().sub(p).cross(up).normalize(), y = up.clone().cross(x), q = new Vector3();
    const turn = (w: number) => { q.copy(inner[w].get(v)!).sub(p); return Math.atan2(q.dot(y), q.dot(x)); };
    around.sort((a, b) => turn(a) - turn(b)); fan(around.map((w) => add(inner[w].get(v)!, up, [0, 1, 9, 9])));
  });
  const a = new Vector3(), b = new Vector3(), c = new Vector3(), m = new Vector3();
  for (let i = 0; i < idx.length; i += 3) {
    a.fromArray(pos, idx[i] * 3); b.fromArray(pos, idx[i + 1] * 3).sub(a); c.fromArray(pos, idx[i + 2] * 3).sub(a); m.fromArray(nor, idx[i] * 3);
    if (b.cross(c).dot(m) < 0) [idx[i + 1], idx[i + 2]] = [idx[i + 2], idx[i + 1]];
  }
  const g = new BufferGeometry(), set = (key: string, v: number[], size: number) => g.setAttribute(key, new BufferAttribute(new Float32Array(v), size));
  set('position', pos, 3); set('normal', nor, 3); set('cut', cut, 4); g.setIndex(idx);
  return g;
}

/** Framboosrood, van diep naar licht: de enige kleur in de wereld die op zand, gras, rots, kristal én water losspringt. */
const GLSL_GEM = /* glsl */ `
  vec3 gemColor(vec3 n, vec4 cut) {
    float lit = dot(n, vec3(-.52, .64, .565)), t = cut.y > .5 ? .66 + lit*.36 : .46 + lit*.36 + cut.x*.07;
    vec3 c = mix(vec3(.24, .002, .09), vec3(.56, .004, .13), smoothstep(.08, .34, t));
    c = mix(c, vec3(.88, .012, .16), smoothstep(.34, .54, t)); c = mix(c, vec3(.98, .062, .23), smoothstep(.56, .74, t)); c = mix(c, vec3(1., .29, .46), smoothstep(.76, 1.02, t));
    // Eén witte streep, op het vlak dat naar de lamp kijkt.
    vec2 q = cut.zw - vec2(-.10, .0); float s = clamp(dot(q, vec2(.35, .937)), -.14, .14), d = length(q - vec2(.35, .937)*s) - .085, w = fwidth(d) + 1e-4;
    return mix(c, vec3(1., .97, .98), max(smoothstep(w, -w, d)*smoothstep(.90, .95, lit), cut.y*smoothstep(.90, .93, lit)*.8));
  }`;

/** Eén materiaal voor losse gems en voor het hele pad tegelijk. Op het pad heeft elke gem een `glint` (0 tot 1): een witte baan die schuin over de steen trekt. */
export const GEM = new MeshBasicMaterial();
GEM.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 cut; attribute float glint; varying vec4 vCut; varying vec3 vWN; varying vec2 vGlint;')
    .replace('#include <begin_vertex>', `#include <begin_vertex>
      mat4 gm = modelMatrix; vGlint = vec2(0.);
      #ifdef USE_INSTANCING
        gm = modelMatrix * instanceMatrix; vec4 mid = viewMatrix * gm * vec4(0., 0., 0., 1.);
        vGlint = vec2(glint, dot((viewMatrix * gm * vec4(position, 1.)).xy - mid.xy, vec2(.86, -.5)));
        // Op de kaart, van grote hoogte, groeit hij mee zodat hij een stip blijft.
        transformed *= 1. + 2.2*smoothstep(60., 170., length(mid.xyz));
      #endif
      vCut = cut; vWN = normalize(mat3(gm) * normal);`);
  s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vCut; varying vec3 vWN; varying vec2 vGlint; ${GLSL_GEM}`)
    .replace('#include <color_fragment>', `float band = abs(vGlint.y + .62 - vGlint.x*1.24) - .075, soft = fwidth(band);
      diffuseColor.rgb = mix(gemColor(normalize(vWN), vCut), vec3(1., .97, .98), smoothstep(soft, -soft, band)*step(.001, vGlint.x)*.85);`);
};

let shape: BufferGeometry | undefined;
export const gemShape = () => (shape ??= stone());
export function gem(): Mesh { const m = new Mesh(gemShape(), GEM); m.castShadow = true; return m; }
