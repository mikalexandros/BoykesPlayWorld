import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, Vector2, Vector3, type BufferAttribute } from 'three';
import { makeRandom } from '../core/rng';
import type { Tile } from '../game/board';
import type { Region } from './islandMap';
import type { Kit } from './kit';
import { fork, LINE, MOTIFS, motifAtlas } from './tileMotifs';
import { buttonMaterial, buttonShape, DECK, EDGE, GROW, RIM } from './tiles/button';
import { lean, settle, wire, type Button, type Suit } from './tiles/feel';
import { buildPavers } from './tiles/pavers';

export { dress, glow, press, sink, tread, type Suit } from './tiles/feel';

/** Hoe een vakje eruitziet. `sides`, `edge` en `turn` maken er een veelhoek van, `fit` houdt die even groot als een rond vakje; `grow` is hoeveel het op de kaart groeit. */
interface Look { tone: number; motif: string; rim?: number; size?: number; sides?: number; edge?: number; turn?: number; fit?: number; grow?: number }
const FORWARD = -Math.PI / 2;
const SPECIAL: Record<Exclude<Tile['kind'], 'normal'>, Look> = {
  start: { tone: 0x4a9957, motif: 'start', size: 1.5 },
  finish: { tone: 0xf7efe0, motif: 'finish', rim: RIM.flag, size: 1.5 },
  split: { tone: 0x7ea0bd, motif: 'split', size: 1.12, sides: 4, edge: 4.2, turn: Math.PI / 4, fit: 0.9, grow: 0.3 },
  shop: { tone: 0xf7efe0, motif: 'shop', rim: RIM.awning, sides: 4, edge: 7, turn: 0, fit: 0.94, grow: 0.22 },
  boost: { tone: 0x4a9fe0, motif: 'boost3', size: 1.08, sides: 3, edge: 2.1, turn: FORWARD + Math.PI / 3, fit: 0.75, grow: 0.36 },
  slip: { tone: 0xe55140, motif: 'slip3', size: 1.08, sides: 3, edge: 2.1, turn: FORWARD, fit: 0.75, grow: 0.36 },
};
const SUITS: Record<Suit, Look> = {
  mini: { tone: 0x22334e, motif: 'mini', rim: RIM.arcade, grow: 0.36 },
  goud: { tone: 0xd99a22, motif: 'goud', rim: RIM.gold, grow: 0.36 },
  rood: { tone: 0xca4a3c, motif: 'rood', rim: RIM.red, grow: 0.36 },
};

const look = (t: Tile, region: Region): Look => {
  if (t.kind === 'normal') return t.gems ? { tone: LINE[region], motif: 'gem', sides: 6, edge: 9, turn: 0, fit: 0.97, grow: 0.12 } : { tone: LINE[region], motif: region, grow: 0.12 };
  const own = SPECIAL[t.kind];
  return t.kind === 'split' ? { ...own, motif: `split${t.id}` } : t.amount ? { ...own, motif: t.kind + Math.abs(t.amount) } : own;
};

/** Alle vakjes van het bord, per gebied gebundeld zodat wat buiten beeld ligt niets kost. */
export function buildTiles(kit: Kit) {
  const { board, positions, regions } = kit.map, lookOf = (t: Tile) => look(t, regions[t.id]), r = makeRandom(9), o = new Object3D(), c = new Color(), up = new Vector3(0, 1, 0), motifs = new Map(Object.entries(MOTIFS));
  const forward = (t: Tile) => { const p = positions[t.id], to = new Vector2(); for (const n of t.next) to.add(new Vector2(positions[n].x - p.x, positions[n].z - p.z).normalize()); return Math.atan2(-to.x, -to.y); };
  for (const t of board.tiles) if (t.kind === 'split') { const p = positions[t.id], yaw = forward(t); motifs.set(`split${t.id}`, fork(t.next.map((n) => yaw - Math.atan2(p.x - positions[n].x, p.z - positions[n].z)))); }
  const atlas = motifAtlas(motifs), mat = buttonMaterial(atlas), shape = buttonShape();

  const groups = new Map<Region, Tile[]>();
  for (const t of board.tiles) { const region = regions[t.id], own = groups.get(region); if (own) own.push(t); else groups.set(region, [t]); }
  const buttons: Button[] = [], shapes = new Map<number, BufferGeometry>();
  for (const tiles of groups.values()) {
    const n = tiles.length, g = shape.clone(), mesh = new InstancedMesh(g, mat, n);
    for (const [name, size] of [['aTone', 3], ['aLook', 4], ['aShape', 4], ['aFeel', 2]] as const) g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(n * size), size));
    const feel = (g.attributes.aFeel as InstancedBufferAttribute).setUsage(DynamicDrawUsage);
    tiles.forEach((tile, i) => {
      const at = positions[tile.id], size = lookOf(tile).size ?? 1;
      o.position.copy(at); o.quaternion.setFromUnitVectors(up, lean(positions[tile.prev[0] ?? tile.id], positions[tile.next[0] ?? tile.id]));
      // Wijst een vakje ergens heen, dan ligt het in de richting van de route; anders staat het rechtop voor de camera.
      o.rotateY(tile.amount || tile.kind === 'split' || tile.kind === 'start' ? forward(tile) : (r() - 0.5) * 0.14); o.scale.set(size, 1, size); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      buttons.push({ tile, at, reach: size * 1.3, feel, i, sink: 0, speed: 0, load: 0, lit: 0, on: false }); shapes.set(tile.id, g);
    });
    mesh.receiveShadow = true; kit.scene.add(mesh);
  }
  const deck = (t: Tile) => kit.terrain.nearest(positions[t.id].x, positions[t.id].z)?.s.style !== 'ground';
  const paint = ({ tile, i }: Button, look: Look) => {
    const { aTone, aLook, aShape } = shapes.get(tile.id)!.attributes as Record<string, BufferAttribute>;
    // Om en om iets lichter: zo tel je de vakjes op het pad met één oogopslag.
    c.setHex(look.tone).offsetHSL(0, 0, tile.kind === 'normal' && tile.id % 2 ? 0.045 : -0.015).toArray(aTone.array, i * 3);
    aLook.setXYZW(i, ...atlas.offset(look.motif), look.rim ?? RIM.plain, (look.fit ?? 1) * (deck(tile) ? -1 : 1)); aShape.setXYZW(i, look.sides ?? 0, look.edge ?? 1, look.turn ?? 0, look.grow ?? 0);
    aTone.needsUpdate = aLook.needsUpdate = aShape.needsUpdate = true;
  };
  buttons.sort((a, b) => a.tile.id - b.tile.id).forEach((b) => paint(b, lookOf(b.tile)));
  wire(buttons, (b, suit) => paint(b, suit === 'kaal' ? look({ ...b.tile, kind: 'normal' }, regions[b.tile.id]) : suit ? SUITS[suit] : lookOf(b.tile)));
  kit.scene.add(shadows(kit, deck));
  buildPavers(kit, buttons.map((b) => b.reach / 1.3 * EDGE));
  kit.animate(settle);
}

/** Zachte schaduw rond de voet van elk vakje, die met de grond mee golft. */
function shadows(kit: Kit, deck: (t: Tile) => boolean) {
  const pos: number[] = [], col: number[] = [], mid: number[] = [], idx: number[] = [], n = 28, tone = new Color(0x2a3f62);
  for (const t of kit.map.board.tiles) {
    const p = kit.map.positions[t.id], { size = 1, grow = 0 } = look(t, kit.map.regions[t.id]), flat = deck(t), first = pos.length / 3;
    for (let j = 0; j < n; j++) for (const [r, a] of flat ? [[1.3, 0.4], [1.5, 0.36], [1.64, 0]] : [[1.3, 0.44], [1.58, 0.3], [1.95, 0]]) {
      const w = j / n * Math.PI * 2, x = p.x + Math.cos(w) * r * size, z = p.z + Math.sin(w) * r * size;
      pos.push(x, flat ? p.y + DECK + 0.005 : kit.terrain.height(x, z) + 0.02, z); col.push(tone.r, tone.g, tone.b, a); mid.push(p.x, p.z, grow);
    }
    for (let j = 0; j < n; j++) for (const k of [0, 1]) { const v = first + j * 3 + k, w = first + (j + 1) % n * 3 + k; idx.push(v, w, v + 1, w, w + 1, v + 1); }
  }
  const g = new BufferGeometry(); g.setIndex(idx);
  for (const [name, data, size] of [['position', pos, 3], ['color', col, 4], ['aMid', mid, 3]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
  const m = new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4 });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec3 aMid; ${GROW}`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.xz = aMid.xy + (transformed.xz - aMid.xy)*spread(vec3(aMid.x, transformed.y, aMid.y), aMid.z);');
  };
  const mesh = new Mesh(g, m); mesh.renderOrder = 1;
  return mesh;
}
