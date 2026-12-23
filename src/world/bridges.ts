import { BufferGeometry, CatmullRomCurve3, Color, Float32BufferAttribute, Group, InstancedMesh, LatheGeometry, Matrix4, Mesh, Object3D, SphereGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { makeRandom } from '../core/rng';
import { merge, part } from './geo';
import type { PathSample, SpanStyle, WorldMap } from './islandMap';
import { clay, MAT } from './materials';
import { PAL } from './palette';
import { lights } from './tiles';

interface Look { boards: number[]; beam: [number, number]; post: [number, number]; cord: number; caps: number[]; bloom: number[] }
/** Drie sferen: rozig drijfhout met parels, abrikozen touwbrug met glazen lampjes, mintgroen boompad met bloesemranken. */
const LOOKS: Record<SpanStyle, Look> = {
  pier: { boards: [0xf3b7a6, 0xffd9c4, 0xe59d98, 0xfde8dc, 0xd9b3d6], beam: [0x7c4a78, 0xc98698], post: [PAL.wood[0], 0xffc9b4], cord: PAL.shell, caps: [PAL.pearl], bloom: [PAL.rose[1], PAL.pearl, PAL.coral[2]] },
  rope: { boards: [0xf59b74, 0xffc08d, 0xe07c70, 0xffdcae, 0xf2a9a0], beam: [0x7a3f6e, 0xc96f6c], post: [0x8f4470, PAL.coral[1]], cord: PAL.apricot[2], caps: [PAL.gold[1], PAL.lagoon[1], PAL.orchid[1]], bloom: [PAL.gold[2]] },
  canopy: { boards: [0x9fd6a8, 0xcdeeb8, 0x7fc3a2, 0xe6f6cf, 0xf5bccb], beam: [0x3c5f7c, 0x6fae94], post: [0x5a4a86, 0x86d0a4], cord: PAL.leaf[1], caps: [PAL.gold[1], PAL.orchid[1]], bloom: [PAL.orchid[2], PAL.rose[1], PAL.pearl] },
};

/** Koord met gedraaide strengen. De windgevoeligheid is hier de fase van de streng (0 = effen). */
const cordMaterial = clay({
  attributesGLSL: { vertex: 'attribute float sway; varying float vStrand;', assign: 'vStrand = sway;', fragment: 'varying float vStrand;' },
  colorGLSL: 'float strand = .5 + .5*cos(vStrand); diffuseColor.rgb *= mix(vec3(.62,.46,.60), vec3(1.04), smoothstep(.02,.5,strand));',
});

/** Mollige plank: een bolle, afgeronde vorm in plaats van een balk. */
function board() {
  const g = new SphereGeometry(1, 20, 6), p = g.attributes.position, soft = (v: number, e: number) => Math.sign(v) * Math.abs(v) ** e;
  for (let i = 0; i < p.count; i++) {
    const x = soft(p.getX(i), 0.7), y = soft(p.getY(i), 0.62), z = soft(p.getZ(i), 0.36);
    p.setXYZ(i, x * 0.3, y * 0.095 - z * z * 0.035, z * 1.62);
  }
  return part(g, 0xc9aed6, 0xffffff);
}

/** Rond blaadje langs +x, licht gekomd; `cup` tilt de randen op. */
function petal(at: Vector3, yaw: number, length: number, width: number, rise: number, cup: number, base: number, tip: number) {
  const pos: number[] = [], col: number[] = [], a = new Color(base), b = new Color(tip), c = new Color(), cos = Math.cos(yaw), sin = Math.sin(yaw);
  for (const [t, w] of [[0, 0.12], [0.42, 0.82], [0.8, 0.94], [1, 0.34]]) for (const s of [-1, 0, 1]) {
    const x = t * length, y = rise * Math.sin(t * 2.2) + (s ? cup * w : 0), z = s * w * width;
    pos.push(at.x + x * cos + z * sin, at.y + y, at.z - x * sin + z * cos); c.lerpColors(a, b, t).toArray(col, col.length);
  }
  const g = new BufferGeometry(), idx: number[] = [];
  for (let i = 0; i < 3; i++) for (const k of [i * 3, i * 3 + 1]) idx.push(k, k + 1, k + 3, k + 1, k + 4, k + 3);
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('color', new Float32BufferAttribute(col, 3));
  g.setAttribute('sway', new Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}
/** Bloempje van vijf ronde blaadjes. */
const blossom = () => merge([
  ...[0, 1, 2, 3, 4].map((i) => petal(new Vector3(), i / 5 * Math.PI * 2, 1, 0.5, 0.3, 0.12, 0xe6a9c4, 0xffffff)),
  part(new SphereGeometry(0.26, 6, 4), 0xf09a28, 0xffe07a, { p: [0, 0.14, 0] }),
]);

const TURNED: Record<SpanStyle, [number, number][]> = {
  pier: [[0.19, -0.3], [0.2, 0.15], [0.13, 0.24], [0.12, 0.34], [0.18, 0.5], [0.19, 0.6], [0.13, 0.74], [0.11, 0.8], [0.17, 0.86], [0.16, 0.92], [0.06, 0.97]],
  rope: [[0.16, -0.3], [0.15, 0.3], [0.2, 0.38], [0.15, 0.46], [0.12, 0.72], [0.12, 0.86], [0.2, 0.96], [0.17, 1.04], [0.06, 1.07]],
  canopy: [[0.17, -0.3], [0.13, 0.2], [0.11, 0.7], [0.15, 0.8], [0.08, 0.92]],
};

/** Paalvoet die onderaan uitwaaiert als een boomwortel, met een zachte knoop halverwege. */
const leg = (h: number) => new LatheGeometry([[0.34, 1], [0.21, 0.86], [0.145, 0.6], [0.165, 0.5], [0.135, 0.38], [0.17, 0]].map(([x, t]) => new Vector2(h < 1 ? 0.15 - t * 0.06 : x, -0.2 - h * t)), 9);

/** Legt planken, paaltjes en slingers op elk padstuk dat niet over land loopt. */
export function buildBridges(world: WorldMap, heightAt: (x: number, z: number) => number): Group {
  const runs: PathSample[][] = [];
  let run: PathSample[] = [], prev: PathSample | null = null;
  for (const s of world.samples) {
    if (prev && (s.style !== prev.style || s.route !== prev.route)) { if (run.length > 1) runs.push(run); run = []; }
    if (s.style !== 'ground') run.push(s);
    prev = s;
  }
  if (run.length > 1) runs.push(run);

  const r = makeRandom(31), o = new Object3D(), pick = (list: number[]) => list[Math.floor(r() * list.length)];
  type Spot = { m: Matrix4; c: number };
  const boards: Spot[] = [], blooms: Spot[] = [], glass: Spot[] = [], posts: BufferGeometry[] = [], cords: BufferGeometry[] = [];
  const spot = (list: Spot[], p: Vector3, s: number | [number, number, number], c: number) => { o.position.copy(p); typeof s === 'number' ? o.scale.setScalar(s) : o.scale.set(...s); o.updateMatrix(); list.push({ m: o.matrix.clone(), c }); };
  const bloom = (p: Vector3, s: number, c: number) => { o.rotation.set((r() - 0.3) * 1.1, r() * 6, (r() - 0.5) * 1.1); spot(blooms, p, s, c); };
  const flat = new TubeGeometry(new CatmullRomCurve3([new Vector3(), new Vector3(0, 0.24, 0), new Vector3(0.12, 0.42, 0), new Vector3(0.34, 0.46, 0), new Vector3(0.47, 0.32, 0), new Vector3(0.4, 0.18, 0), new Vector3(0.29, 0.22, 0)]), 18, 0.075, 7);
  // Krul loopt taps toe
  for (let i = 0, p = flat.attributes.position, path = flat.parameters.path; i <= 18; i++) { const c = path.getPointAt(i / 18), k = 1 - 0.55 * i / 18; for (let j = 0; j <= 7; j++) { const v = i * 8 + j; p.setXYZ(v, c.x + (p.getX(v) - c.x) * k, c.y + (p.getY(v) - c.y) * k, p.getZ(v) * k); } }

  for (const samples of runs) {
    const style = samples[0].style as SpanStyle, look = LOOKS[style], curve = new CatmullRomCurve3(samples.map((s) => new Vector3(s.x, s.y, s.z)));
    const len = curve.getLength(), n = Math.round(len / 0.62), beams: Vector3[][] = [[], []];
    let last = -1;
    for (let i = 0; i <= n; i++) {
      const p = curve.getPointAt(i / n), d = curve.getTangentAt(i / n);
      o.rotation.set(0, -Math.atan2(d.z, d.x) + (r() - 0.5) * 0.06, Math.atan(d.y), 'YXZ');
      let k = Math.floor(r() * 5); if (k === last) k = (k + 1) % 5; last = k;
      spot(boards, p.clone().setY(p.y - 0.15 + (r() - 0.5) * 0.03), [1, 1, 0.97 + 0.05 * Math.sin(i * 1.1) + r() * 0.03], look.boards[k]);
      if (i % 3 === 0 || i === n) [-1, 1].forEach((side, b) => beams[b].push(new Vector3(p.x - d.z * side * 1.2, p.y - 0.33, p.z + d.x * side * 1.2)));
    }
    o.rotation.order = 'XYZ';
    for (const b of beams) if (b.length > 1) cords.push(part(new TubeGeometry(new CatmullRomCurve3(b), b.length * 2, 0.12, 7), ...look.beam));

    const spans = Math.max(1, Math.round(len / 3.6));
    for (const side of [-1, 1]) {
      let from: Vector3 | null = null;
      for (let i = 0; i <= spans; i++) {
        const p = curve.getPointAt(i / spans), d = curve.getTangentAt(i / spans).setY(0).normalize(), out = new Vector3(-d.z * side, 0, d.x * side);
        const base = p.clone().addScaledVector(out, 1.64), tie = base.clone().setY(p.y + 0.8), yaw = Math.atan2(-out.z, out.x);
        const legs = style !== 'rope' || i === 0 || i === spans, drop = legs ? Math.min(15, base.y - Math.max(-4, heightAt(base.x, base.z)) + 0.6) : 0.55;
        const at: [number, number, number] = [base.x, base.y, base.z];
        posts.push(part(new LatheGeometry(TURNED[style].map(([x, y]) => new Vector2(x, y)), 11), look.post[0], look.post[1], { p: at }));
        posts.push(part(leg(drop), 0x4d3a78, look.post[0], { p: at }));
        o.rotation.set(0, 0, 0);
        if (style === 'canopy') { // krulstaf met een druppel van glas, naar buiten gebogen zodat hij het pad vrijlaat
          posts.push(part(flat, look.post[1], PAL.leaf[2], { p: [base.x, base.y + 0.86, base.z], r: [0, yaw, 0] }));
          spot(glass, base.clone().addScaledVector(out, 0.29).setY(p.y + 0.93), [0.1, 0.14, 0.1], look.caps[(i + (side > 0 ? 1 : 0)) % 2]);
        } else spot(glass, base.clone().setY(p.y + (style === 'pier' ? 1.1 : 1.19)), style === 'pier' ? 0.185 : 0.155, look.caps[(i + (side > 0 ? 1 : 0)) % look.caps.length]);
        for (let k = 0, m = style === 'rope' ? 0 : 2; k < m; k++) { const a = r() * 6.28; bloom(tie.clone().add(new Vector3(Math.cos(a) * 0.17, k * 0.09 - 0.08, Math.sin(a) * 0.17)), 0.13 + r() * 0.08, pick(look.bloom)); }
        if (from) {
          const sag = style === 'pier' ? 0.36 : style === 'rope' ? 0.26 : 0.3, thick = style === 'pier' ? 0.095 : 0.07;
          const swag = cord(from, tie, sag, thick, look.cord); cords.push(swag.geo);
          if (style === 'rope') {
            const low = new Vector3(0, -0.42, 0); cords.push(cord(from.clone().add(low), tie.clone().add(low), 0.2, 0.05, look.cord).geo);
            o.rotation.set(0, 0, 0);
            for (const t of [0.27, 0.5, 0.73]) { const q = swag.at(t); spot(glass, q.setY(q.y - 0.17), [0.085, 0.12, 0.085], pick(look.caps)); }
          }
          if (style === 'pier') for (const t of [0.42, 0.52, 0.6]) bloom(swag.at(t + (r() - 0.5) * 0.05).add(new Vector3(0, 0.07, 0)), t === 0.52 ? 0.2 : 0.13, pick(look.bloom));
          if (style === 'canopy') for (let k = 0; k < 15; k++) {
            const q = swag.at((k + 0.5) / 15);
            if (k % 4 === 1) bloom(q.add(new Vector3(0, 0.06, 0)), 0.12 + r() * 0.09, pick(look.bloom));
            else cords.push(petal(q, r() * 6.28, 0.24 + r() * 0.12, 0.09, 0.02 - r() * 0.12, -0.03, PAL.leaf[0], k % 3 ? PAL.leaf[1] : PAL.leaf[2]));
          }
        }
        from = tie;
      }
    }
  }
  const group = new Group(), c = new Color();
  const many = (geo: BufferGeometry, mat: typeof MAT.solid | typeof MAT.jewel, list: Spot[]) => {
    const m = new InstancedMesh(geo, mat, list.length);
    list.forEach((k, i) => { m.setMatrixAt(i, k.m); m.setColorAt(i, c.setHex(k.c)); });
    group.add(m); m.receiveShadow = true; return m;
  };
  const deck = many(board(), MAT.solid, boards), rails = new Mesh(merge(cords), cordMaterial), poles = new Mesh(merge(posts), MAT.glaze);
  group.add(rails, poles);
  for (const m of [deck, rails, poles]) m.castShadow = m.receiveShadow = true;
  many(blossom(), MAT.solid, blooms); many(part(new SphereGeometry(1, 11, 8), 0xc8b0dc, 0xffffff), MAT.jewel, glass);
  // Warme gloed rond alles wat gekleurd glas is; parels blijven parels
  const lit = glass.filter((k) => k.c !== PAL.pearl), at = new Vector3();
  group.add(lights(lit.flatMap((k) => at.setFromMatrixPosition(k.m).toArray()), lit.flatMap((k) => c.setHex(k.c).toArray()), false));
  return group;
}

/** Zachte, dikke slinger tussen twee punten met gedraaide strengen. */
function cord(a: Vector3, b: Vector3, sag: number, radius: number, hex: number) {
  const mid = a.clone().lerp(b, 0.5); mid.y -= sag;
  const q1 = a.clone().lerp(b, 0.22), q2 = a.clone().lerp(b, 0.78); q1.y -= sag * 0.68; q2.y -= sag * 0.68;
  const curve = new CatmullRomCurve3([a, q1, mid, q2, b]), n = 10, sides = 6, len = curve.getLength(), geo = new TubeGeometry(curve, n, radius, sides);
  const count = geo.attributes.position.count, phase: number[] = [], col: number[] = [], c = new Color(hex).toArray();
  for (let i = 0; i <= n; i++) for (let j = 0; j <= sides; j++) { phase.push((i / n) * len / (radius * 3.2) * Math.PI * 2 + (j / sides) * Math.PI * 4); col.push(...c); }
  geo.deleteAttribute('uv');
  geo.setAttribute('color', new Float32BufferAttribute(col, 3)); geo.setAttribute('sway', new Float32BufferAttribute(phase.slice(0, count), 1));
  return { geo: geo as BufferGeometry, at: (t: number) => curve.getPointAt(t) };
}
