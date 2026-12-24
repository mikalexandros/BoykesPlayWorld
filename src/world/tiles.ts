import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, Vector2, Vector3, type BufferAttribute } from 'three';
import { makeRandom } from '../core/rng';
import type { Region, Tile } from '../game/board';
import type { Kit } from './kit';
import { fork, MOTIFS, motifAtlas } from './tileMotifs';
import { buttonMaterial, buttonShape, DECK, EDGE, GROW, RIM } from './tiles/button';
import { buildPavers } from './tiles/pavers';

/** Eén kleur per gebied, als de lijnen op een metrokaart: buren verschillen altijd in koel en warm. */
export const LINE: Record<Region, number> = { strand: 0x1c9bf0, jungle: 0xff8a1f, kloof: 0x17b8b0, grot: 0xd050d8, eilanden: 0x2b62e0, top: 0xf2527f };

/** Hoe een vakje eruitziet. `sides`, `edge` en `turn` maken er een veelhoek van, `fit` houdt die even groot als een rond vakje; `grow` is hoeveel het op de kaart groeit. */
interface Look { tone: number; motif: string; rim?: number; size?: number; sides?: number; edge?: number; turn?: number; fit?: number; grow?: number }
const FORWARD = -Math.PI / 2;
const SPECIAL: Record<Exclude<Tile['kind'], 'normal'>, Look> = {
  start: { tone: 0x2fb457, motif: 'start', size: 1.5 },
  finish: { tone: 0xffc61a, motif: 'finish', rim: RIM.flag, size: 1.5 },
  split: { tone: 0x6a4bd8, motif: 'split', size: 1.12, sides: 4, edge: 4.2, turn: Math.PI / 4, fit: 0.9, grow: 0.3 },
  shop: { tone: 0xffc61a, motif: 'shop', rim: RIM.awning, sides: 4, edge: 7, turn: 0, fit: 0.94, grow: 0.22 },
  boost: { tone: 0x2fb457, motif: 'boost3', size: 1.08, sides: 3, edge: 2.1, turn: FORWARD + Math.PI / 3, fit: 0.75, grow: 0.36 },
  slip: { tone: 0xef3e36, motif: 'slip3', size: 1.08, sides: 3, edge: 2.1, turn: FORWARD, fit: 0.75, grow: 0.36 },
};
const ARCADE: Look = { tone: 0x1d2b53, motif: 'mini', rim: RIM.arcade, grow: 0.36 };

const lookOf = (t: Tile): Look => {
  if (t.kind === 'normal') return t.gems ? { tone: LINE[t.region], motif: 'gem', sides: 6, edge: 9, turn: 0, fit: 0.97, grow: 0.12 } : { tone: LINE[t.region], motif: t.region, grow: 0.12 };
  const look = SPECIAL[t.kind];
  return t.kind === 'split' ? { ...look, motif: `split${t.id}` } : t.amount ? { ...look, motif: t.kind + Math.abs(t.amount) } : look;
};

/** Een vakje als veer: `sink` hoe diep de knop nu ligt, `load` waar hij onder het gewicht tot rust komt. */
interface Button { tile: Tile; at: Vector3; reach: number; mesh: InstancedMesh; i: number; sink: number; speed: number; load: number; lit: number; on: boolean }
let buttons: Button[] = [], paint: (b: Button, look: Look) => void = () => {};
const awake = new Set<Button>();
/** Zo diep ligt een knop waar iemand op staat. */
const REST = 0.045;

/** Drukt vakje `id` in, van een zacht stapje (0.3) tot een harde landing (1), en houdt het ingedrukt; 0 laat het weer opspringen. */
export function press(id: number, strength: number) {
  const b = buttons[id]; if (!b) return;
  b.load = strength > 0 ? REST : 0; b.speed += strength > 0 ? strength * 3.6 : -0.75; awake.add(b);
}
/** Zet het licht van vakje `id` aan of uit: de rand kleurt geel en de knop komt uitnodigend omhoog. Voor een keuze van de speler. */
export function glow(id: number, on: boolean) { const b = buttons[id]; if (b && b.on !== on) { b.on = on; awake.add(b); } }
/** Hoeveel vakje `id` op dit moment is ingezakt; trek dit van de hoogte van een held af en hij blijft er met zijn voeten op. */
export const sink = (id: number) => buttons[id]?.sink ?? 0;
/** Trekt vakjes het pak van een minigame aan, of (`on` uit) hun eigen kleren weer. */
export function dress(ids: readonly number[], on: boolean) { for (const id of ids) { const b = buttons[id]; if (b) paint(b, on ? ARCADE : lookOf(b.tile)); } }

const under: number[] = [], height: number[] = [];
/** Laat vakjes vanzelf indrukken onder de voeten van de helden. Roep elk beeld aan met waar ze staan; een lege lijst laat alles los. */
export function tread(feet: readonly Vector3[], dt: number) {
  for (let k = 0; k < Math.max(feet.length, under.length); k++) {
    const p = feet[k], was = under[k] ?? -1; let id = -1;
    if (p) for (const b of buttons) { const x = p.x - b.at.x, z = p.z - b.at.z, y = p.y - b.at.y; if (y > -0.3 && y < 0.42 && x * x + z * z < b.reach) { id = b.tile.id; break; } }
    const fall = p ? ((height[k] ?? p.y) - p.y) / Math.max(dt, 1e-3) : 0;
    under[k] = id; height[k] = p?.y ?? 0;
    if (id === was) continue;
    if (was >= 0 && !under.includes(was)) press(was, 0);
    if (id >= 0) press(id, Math.min(1, 0.35 + Math.max(0, fall) * 0.09));
  }
  under.length = height.length = feet.length;
}

/** Alle vakjes van het bord, per gebied gebundeld zodat wat buiten beeld ligt niets kost. */
export function buildTiles(kit: Kit) {
  const { board, positions } = kit.map, r = makeRandom(9), o = new Object3D(), c = new Color(), up = new Vector3(0, 1, 0), slope = new Vector3(), motifs = new Map(Object.entries(MOTIFS));
  const forward = (t: Tile) => { const p = positions[t.id], to = new Vector2(); for (const n of t.next) to.add(new Vector2(positions[n].x - p.x, positions[n].z - p.z).normalize()); return Math.atan2(-to.x, -to.y); };
  for (const t of board.tiles) if (t.kind === 'split') { const p = positions[t.id], yaw = forward(t); motifs.set(`split${t.id}`, fork(t.next.map((n) => yaw - Math.atan2(p.x - positions[n].x, p.z - positions[n].z)))); }
  const atlas = motifAtlas(motifs), mat = buttonMaterial(atlas), shape = buttonShape();
  awake.clear(); under.length = height.length = 0;

  const groups = new Map<Region, Tile[]>();
  for (const t of board.tiles) groups.get(t.region)?.push(t) ?? groups.set(t.region, [t]);
  const made: Button[] = [];
  for (const tiles of groups.values()) {
    const n = tiles.length, g = shape.clone(), mesh = new InstancedMesh(g, mat, n);
    for (const [name, size] of [['aTone', 3], ['aLook', 4], ['aShape', 4], ['aFeel', 2]] as const) g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(n * size), size));
    (g.attributes.aFeel as InstancedBufferAttribute).setUsage(DynamicDrawUsage);
    tiles.forEach((tile, i) => {
      const at = positions[tile.id], look = lookOf(tile), size = look.size ?? 1, a = positions[tile.prev[0] ?? tile.id], b = positions[tile.next[0] ?? tile.id];
      // Op een helling leunt het vakje mee, zodat de rand nergens loskomt.
      const run = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = 0.65 * (b.y - a.y) / run / run;
      o.position.copy(at); o.quaternion.setFromUnitVectors(up, slope.set(-(b.x - a.x) * k, 1, -(b.z - a.z) * k).normalize());
      // Wijst een vakje ergens heen, dan ligt het in de richting van de route; anders staat het rechtop voor de camera.
      o.rotateY(tile.amount || tile.kind === 'split' || tile.kind === 'start' ? forward(tile) : (r() - 0.5) * 0.14); o.scale.set(size, 1, size); o.updateMatrix();
      mesh.setMatrixAt(i, o.matrix);
      made.push({ tile, at, reach: (size * 1.3) ** 2, mesh, i, sink: 0, speed: 0, load: 0, lit: 0, on: false });
    });
    mesh.receiveShadow = true; kit.scene.add(mesh);
  }
  const deck = (t: Tile) => kit.terrain.nearest(positions[t.id].x, positions[t.id].z)?.s.style !== 'ground';
  paint = (b, look) => {
    const { aTone, aLook, aShape } = b.mesh.geometry.attributes as Record<string, BufferAttribute>;
    // Om en om iets lichter: zo tel je de vakjes op het pad met één oogopslag.
    c.setHex(look.tone).offsetHSL(0, 0, b.tile.kind === 'normal' && b.tile.id % 2 ? 0.045 : -0.015).toArray(aTone.array, b.i * 3);
    aLook.setXYZW(b.i, ...atlas.offset(look.motif), look.rim ?? RIM.plain, (look.fit ?? 1) * (deck(b.tile) ? -1 : 1)); aShape.setXYZW(b.i, look.sides ?? 0, look.edge ?? 1, look.turn ?? 0, look.grow ?? 0);
    aTone.needsUpdate = aLook.needsUpdate = aShape.needsUpdate = true;
  };
  buttons = made.sort((a, b) => a.tile.id - b.tile.id);
  for (const b of buttons) paint(b, lookOf(b.tile));
  kit.scene.add(shadows(kit, deck));
  buildPavers(kit, buttons.map((b) => Math.sqrt(b.reach) / 1.3 * EDGE));

  kit.animate((dt) => {
    for (const b of awake) {
      const goal = b.load - b.lit * 0.05;
      for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { const s = Math.min(left, 1 / 120); b.speed += ((goal - b.sink) * 760 - b.speed * 19) * s; b.sink += b.speed * s; }
      b.lit += (+b.on - b.lit) * Math.min(1, dt * 9);
      if (Math.abs(b.speed) < 0.002 && Math.abs(b.sink - goal) < 0.0005 && Math.abs(+b.on - b.lit) < 0.004) { b.sink = goal; b.speed = 0; b.lit = +b.on; awake.delete(b); }
      const feel = b.mesh.geometry.attributes.aFeel as BufferAttribute; feel.setXY(b.i, b.sink, b.lit); feel.needsUpdate = true;
    }
  });
}

/** Zachte schaduw rond de voet van elk vakje, die met de grond mee golft. */
function shadows(kit: Kit, deck: (t: Tile) => boolean) {
  const pos: number[] = [], col: number[] = [], mid: number[] = [], idx: number[] = [], n = 28, tone = new Color(0x2a2468);
  for (const t of kit.map.board.tiles) {
    const p = kit.map.positions[t.id], { size = 1, grow = 0 } = lookOf(t), flat = deck(t), first = pos.length / 3;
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
