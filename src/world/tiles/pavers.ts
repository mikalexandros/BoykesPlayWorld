import { BufferGeometry, Color, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Matrix4, Vector3 } from 'three';
import { reducedMotion } from '../../core/settings';
import type { Kit } from '../kit';
import { clay } from '../materials';
import { LINE } from '../tileMotifs';
import { DECK, GROW } from './button';

/** Pijlpunt met ronde hoeken, plat op de grond en wijzend naar -z. */
function arrowhead(): BufferGeometry {
  // De kerf is het eerste punt: van daaruit is de hele omtrek te zien, dus een waaier vult hem precies.
  const corners = [[0, 0.12], [0.5, 0.4], [0.5, 0.06], [0, -0.42], [-0.5, 0.06], [-0.5, 0.4]], line: [number, number][] = [];
  corners.forEach(([x, z], i) => {
    if (!i) return void line.push([x, z]);
    const [ax, az] = corners[i - 1], [bx, bz] = corners[(i + 1) % 6], a = Math.hypot(ax - x, az - z), b = Math.hypot(bx - x, bz - z), d = 0.13;
    const from = [x + (ax - x) / a * d, z + (az - z) / a * d], to = [x + (bx - x) / b * d, z + (bz - z) / b * d];
    for (const t of [0, 0.5, 1]) line.push([(1 - t) ** 2 * from[0] + 2 * t * (1 - t) * x + t * t * to[0], (1 - t) ** 2 * from[1] + 2 * t * (1 - t) * z + t * t * to[1]]);
  });
  const n = line.length, pos: number[] = [], nor: number[] = [], idx: number[] = [];
  const ring = (grow: number, y: number, ny: number) => line.forEach(([x, z], i) => {
    const [ax, az] = line[(i + n - 1) % n], [bx, bz] = line[(i + 1) % n], l = Math.hypot(bx - ax, bz - az), nx = (az - bz) / l, nz = (bx - ax) / l;
    pos.push(x + nx * grow, y, z + nz * grow); nor.push(nx * (1 - ny), ny, nz * (1 - ny));
  });
  ring(-0.05, 0.075, 1); ring(0, 0.035, 0.35); ring(0.01, -0.2, 0);
  for (let i = 1; i < n - 1; i++) idx.push(0, i, i + 1);
  for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = k * n; idx.push(a + i, a + n + i, a + j, a + j, a + n + i, a + n + j); }
  const g = new BufferGeometry(); g.setIndex(idx);
  for (const [name, data] of [['position', pos], ['normal', nor], ['color', pos.map(() => 1)]] as const) g.setAttribute(name, new Float32BufferAttribute(data, 3));
  return g;
}

/** Richting van het pad: tussen elke twee vakjes een pijlpunt, en af en toe loopt er een lichtje van START naar de finish. `edge` is de straal per vakje. */
export function buildPavers(kit: Kit, edge: readonly number[]) {
  const { board, positions } = kit.map, step = new Map<number, number>([[board.start, 0]]), rows: { m: Matrix4; tone: Color; at: number }[] = [], queue = [board.start];
  for (let id = queue.shift(); id !== undefined; id = queue.shift()) for (const n of board.tiles[id].next) if (!step.has(n)) { step.set(n, step.get(id)! + 1); queue.push(n); }
  for (const t of board.tiles) for (const n of t.next) {
    const a = positions[t.id], b = positions[n], dir = b.clone().sub(a), far = dir.length(), room = far - edge[t.id] - edge[n]; if (room < 0.45) continue;
    dir.divideScalar(far);
    const p = a.clone().addScaledVector(dir, edge[t.id] + room / 2), { s } = kit.terrain.nearest(p.x, p.z)!, side = new Vector3(0, 1, 0).cross(dir).normalize(), size = Math.min(1, room / 0.85);
    p.y = s.style === 'ground' ? kit.terrain.height(p.x, p.z) : s.y + DECK;
    rows.push({ m: new Matrix4().makeBasis(side.clone().multiplyScalar(-size), dir.clone().cross(side).multiplyScalar(size), dir.clone().multiplyScalar(-size)).setPosition(p), tone: new Color(LINE[board.tiles[n].region]), at: step.get(t.id)! });
  }
  const g = arrowhead(), still = { value: 0 };
  g.setAttribute('aStep', new InstancedBufferAttribute(new Float32Array(rows.map((q) => q.at)), 1));
  const mat = clay({
    rim: 0.2,
    attributesGLSL: {
      vertex: `attribute float aStep; varying float vStep; ${GROW}`, fragment: 'varying float vStep; uniform float uStill;',
      assign: 'vStep = aStep; transformed.xz *= spread(wm[3].xyz, .45); vWP = (wm*vec4(transformed, 1.)).xyz;',
    },
    colorGLSL: 'float wave = fract((uTime*11. - vStep)/62.)*62., lit = smoothstep(0., .5, wave)*smoothstep(3.4, .8, wave)*(1. - uStill); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1., .82, .3), lit*.9); totalEmissiveRadiance += diffuseColor.rgb*lit*.4;',
  });
  const base = mat.onBeforeCompile; mat.onBeforeCompile = (s, renderer) => { base.call(mat, s, renderer); s.uniforms.uStill = still; }; mat.customProgramCacheKey = () => 'pijlpunt';
  const mesh = new InstancedMesh(g, mat, rows.length); rows.forEach((q, i) => { mesh.setMatrixAt(i, q.m); mesh.setColorAt(i, q.tone); });
  mesh.receiveShadow = true; kit.scene.add(mesh); kit.animate(() => { still.value = +reducedMotion(); });
}
