import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Object3D, SRGBColorSpace, Vector3, type Mesh } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { ITEMS, itemInfo, type ItemId } from '../../game/items';
import { goods } from '../goods';
import { bounds } from '../goods/toy';
import { clay } from '../materials';
import { DISH, packed, PLACES, STEP } from './front';

/** Maat van de waar op de toonbank, en per voorwerp hoe hij staat: draaiing om y, om x, en hoe hoog hij boven zijn schoteltje zweeft. */
const SIZE = 0.96, STAND: Partial<Record<ItemId, readonly [turn: number, lean: number, lift?: number]>> = { duel: [0.1, -0.2], karamel: [0.35, -0.12], krab: [0.15, -0.1], meeuw: [0.1, -0.15], wolk: [0.1, -0.1, 0.12], wissel: [0, -0.05], raket: [0.1, 0] };
/** Tijd tussen twee voorwerpen, hoelang een vlucht duurt, en om de hoeveel seconden er een zich laat zien. */
const BEAT = 0.17, FLIGHT = 0.36, SHOW = 2.3;
/** Van onder het werkblad vandaan: daar komt alles tevoorschijn, en daar gaat het weer heen. */
const UNDER = new Vector3(0, 0.5, 0.1);

/** Vakjes op het vel met kofferlabels: de prijs van elk voorwerp, "op", en een gem voor als de winkel dicht is. */
const SOLD = ITEMS.length, SHUT = SOLD + 1, CELLS = SHUT + 1, TAG = { w: 0.38, h: 0.5 };
let look: { shape: BufferGeometry; paint: ReturnType<typeof clay> } | undefined;
function labels() {
  if (look) return look;
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, W = 90, H = 120, face = '"Cherry Bomb One", "Arial Rounded MT Bold", sans-serif'; cv.width = W * CELLS; cv.height = H;
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const gem = (x: number, y: number, r: number) => { g.fillStyle = '#e8285f'; g.beginPath(); for (const [a, b] of [[-1, -0.25], [-0.58, -0.75], [0.58, -0.75], [1, -0.25], [0, 0.9]]) g.lineTo(x + a * r, y + b * r); g.fill(); g.fillStyle = '#ff9db8'; g.beginPath(); for (const [a, b] of [[-0.75, -0.28], [-0.45, -0.6], [-0.05, -0.6], [-0.3, -0.28]]) g.lineTo(x + a * r, y + b * r); g.fill(); };
  const draw = () => {
    g.textAlign = 'center'; g.textBaseline = 'middle';
    for (let i = 0; i < CELLS; i++) {
      g.save(); g.translate(i * W, 0); g.fillStyle = '#fff6e0'; g.fillRect(0, 0, W, H);
      // De afgeknipte hoek is vrij en geeft het touwtje zijn kleur.
      g.fillStyle = '#c9985c'; g.fillRect(0, 0, 12, 12); g.strokeStyle = '#e2b877'; g.lineWidth = 4; g.beginPath(); for (const [x, y] of [[7, H - 7], [W - 7, H - 7], [W - 7, 34], [W - 27, 8], [27, 8], [7, 34]]) g.lineTo(x, y); g.closePath(); g.stroke();
      g.fillStyle = '#ef3e36'; g.beginPath(); g.arc(W / 2, 21, 11, 0, 7); g.fill(); g.fillStyle = '#4a3a5c'; g.beginPath(); g.arc(W / 2, 21, 5, 0, 7); g.fill();
      if (i === SHUT) gem(W / 2, 74, 27); else if (i === SOLD) { g.fillStyle = '#ef3e36'; g.font = `54px ${face}`; g.fillText('op', W / 2, 72); }
      else { g.fillStyle = '#1d2b53'; g.font = `50px ${face}`; g.fillText(String(ITEMS[i].price), W / 2, 60); gem(W / 2, 98, 12); }
      g.restore();
    }
    map.needsUpdate = true;
  };
  draw(); if (!document.fonts.check('40px "Cherry Bomb One"')) void document.fonts.load('40px "Cherry Bomb One"').then(draw, () => {});
  // Label met een dikke rand aan een touwtje; het nulpunt is de spijker.
  const { w, h } = TAG, top = -0.09, rim = [[-w / 2, -h], [w / 2, -h], [w / 2, -0.13], [w * 0.24, 0], [-w * 0.24, 0], [-w / 2, -0.13]], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const add = (x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number) => { pos.push(x, y + top, z); nor.push(...n); uv.push(u, v); return pos.length / 3 - 1; };
  for (const s of [1, -1]) { const ids = rim.map(([x, y]) => add(x, y, s * 0.02, [0, 0, s], s * x / w + 0.5, 1 + y / h)); for (let i = 1; i < 5; i++) idx.push(ids[0], ids[s > 0 ? i : i + 1], ids[s > 0 ? i + 1 : i]); }
  rim.forEach(([x, y], i) => { const [p, q] = rim[(i + 1) % 6], l = Math.hypot(p - x, q - y), n = [(q - y) / l, (x - p) / l, 0] as const, [a, b, c, d] = [add(x, y, 0.02, n, 0.96, 0.96), add(x, y, -0.02, n, 0.96, 0.96), add(p, q, 0.02, n, 0.96, 0.96), add(p, q, -0.02, n, 0.96, 0.96)]; idx.push(a, b, c, c, b, d); });
  const [a, b, c, d] = [[-0.016, -0.07], [0.016, -0.07], [0.016, 0.1], [-0.016, 0.1]].map(([x, y]) => add(x, y, 0, [0, 0, 1], 0.05, 0.96)); idx.push(a, b, c, a, c, d);
  const shape = new BufferGeometry(); shape.setAttribute('position', new Float32BufferAttribute(pos, 3)); shape.setAttribute('normal', new Float32BufferAttribute(nor, 3)); shape.setAttribute('uv', new Float32BufferAttribute(uv, 2)); shape.setIndex(idx);
  const paint = clay({ textured: true, rim: 0.2, attributesGLSL: { vertex: 'attribute vec2 cell;', assign: `vMapUv.x = (vMapUv.x + (normal.z < -.5 ? cell.y : cell.x)) / ${CELLS}.;`, fragment: '' } }); paint.map = map;
  return (look = { shape, paint });
}

/** Vier kofferlabels aan de rand van de trede. Elk nieuw opschrift komt op de kant die je niet ziet, en dan klapt het label om. */
class Tags {
  readonly mesh: InstancedMesh; private readonly cell: InstancedBufferAttribute; private readonly turns = PLACES.map(() => 0); private readonly angle = PLACES.map(() => 0); private readonly push = PLACES.map(() => -9);
  constructor() {
    const { shape, paint } = labels(), own = shape.clone(), n = PLACES.length; own.setAttribute('cell', this.cell = new InstancedBufferAttribute(new Float32Array(n * 2).fill(SHUT), 2));
    this.mesh = new InstancedMesh(own, paint, n); this.mesh.frustumCulled = false; this.mesh.receiveShadow = true;
  }
  put(i: number, cell: number, time: number) {
    const side = this.turns[i] % 2; if (this.cell.getComponent(i, side) === cell) return;
    this.cell.setComponent(i, 1 - side, cell); this.cell.needsUpdate = true; this.turns[i]++; this.push[i] = time;
  }
  update(time: number, dt: number) {
    const k = reducedMotion() ? 1 : 1 - Math.exp(-dt * 11);
    PLACES.forEach((x, i) => {
      const goal = this.turns[i] * Math.PI, left = goal - (this.angle[i] += (goal - this.angle[i]) * k), t = time - this.push[i];
      T.position.set(x, STEP - 0.06, DISH.z + 0.46 + Math.abs(Math.sin(left)) * 0.2); T.rotation.set(0, this.angle[i], reducedMotion() ? 0 : Math.exp(-t * 2.2) * Math.sin(t * 9) * 0.45 + Math.sin(time * 1.1 + i * 2) * 0.025); T.updateMatrix(); this.mesh.setMatrixAt(i, T.matrix);
    });
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Elk voorwerp wordt één keer samengevoegd: op de toonbank beweegt het als geheel. */
const STOCK = new Map<ItemId, readonly Mesh[]>();
const stocked = (id: ItemId) => { let kept = STOCK.get(id); if (!kept) STOCK.set(id, kept = packed(goods(id))); return new Group().add(...kept.map((m) => m.clone())); };

interface Ware { id: ItemId; i: number; model: Group; at: number; /** Ligt er, wordt opgeruimd, of is verkocht. */ state: 'er' | 'terug' | 'weg'; landed: boolean }

/** Wat er deze keer op de toonbank ligt. De waar blijft rechtop staan, ook als de winkel deint. */
export class Wares {
  readonly group = new Group();
  private readonly tags = new Tags(); private list: Ware[] = []; private time = 0; private since = 0;
  /** Het voorwerp dat nu de aandacht vraagt, op de hoogte waar een blik heen gaat. */
  star: Vector3 | null = null;
  constructor(private readonly root: Object3D) {}
  get labels(): InstancedMesh { return this.tags.mesh; }

  /** Midden van schoteltje `i` in de wereld. */
  spot(i: number, to = new Vector3()): Vector3 { return this.root.localToWorld(to.set(PLACES[i], DISH.y, DISH.z)); }

  show(stock: readonly ItemId[]) {
    this.empty(); this.since = NaN;
    this.list = stock.map((id, i) => {
      const inner = stocked(id), model = new Group(), [turn, lean, lift = 0] = STAND[id] ?? [0, 0]; inner.rotation.set(lean, turn, 0, 'YXZ'); inner.scale.setScalar(SIZE);
      // De waar rust met zijn echte onderkant op het schoteltje, hoe hij ook gedraaid staat.
      inner.position.y = lift - bounds(inner).min.y; model.add(inner); model.visible = false; this.group.add(model); return { id, i, model, at: i * BEAT, state: 'er' as const, landed: false };
    });
  }
  /** Pakt één stuk van de toonbank, op zijn plek in de wereld; op het schoteltje blijft een leeg kussentje achter. */
  take(id: ItemId): Object3D | null {
    const ware = this.list.find((w) => w.id === id && w.state === 'er'); if (!ware) return null;
    const { model, i } = ware; ware.state = 'weg'; this.tags.put(i, SOLD, this.time); this.spot(i, model.position); model.scale.setScalar(1); model.rotation.set(0, 0, 0); model.visible = true; model.removeFromParent();
    return model;
  }
  /** Ruimt op wat er nog ligt. */
  clear() {
    const now = this.time - this.since; PLACES.forEach((_, i) => this.tags.put(i, SHUT, this.time));
    for (const w of this.list) if (w.state === 'er') { w.state = 'terug'; w.at = now + (3 - w.i) * 0.05; } if (reducedMotion()) this.empty();
  }
  private empty() { for (const w of this.list) if (w.state !== 'weg') w.model.removeFromParent(); this.list = []; }

  update(dt: number, time: number) {
    // De klok van deze uitstalling begint pas als hij in beeld is.
    const calm = reducedMotion(); this.time = time; if (Number.isNaN(this.since)) this.since = time - (calm ? 9 : 0); const now = time - this.since, turn = Math.floor(now / SHOW); let busy = false; this.star = null;
    for (const w of this.list) {
      if (w.state === 'weg') continue; const t = now - w.at, { model } = w; this.spot(w.i, A);
      if (w.state === 'terug') { const k = clamp(t / 0.26); if (k < 1) busy = true; this.fly(model, 1 - k); model.visible = k < 1; continue; }
      busy = true; model.visible = t > 0; if (t < FLIGHT) { this.fly(model, clamp(t / FLIGHT)); if (t > 0) this.star = LOOK.copy(A).setY(A.y - 0.8); continue; }
      if (!w.landed) { w.landed = true; this.tags.put(w.i, ITEMS.indexOf(itemInfo(w.id)), time); if (!calm) audio.play('pop', w.i / 3); }
      // Neerkomen veert na; daarna laat om de beurt één stuk zich even zien.
      const land = t - FLIGHT, wave = calm ? 0 : Math.exp(-land * 7) * Math.cos(land * 21) * 0.26, mine = !calm && turn > 0 && turn % 4 === w.i, h = mine ? hop((now % SHOW) / 0.62) : 0; if (mine && now % SHOW < 1.3) this.star = LOOK.copy(A).setY(A.y - 0.8);
      model.position.copy(A); model.position.y += Math.max(0, h) * 0.2; model.scale.set(1 + wave * 0.5 - h * 0.04, 1 - wave + h * 0.08, 1 + wave * 0.5 - h * 0.04); model.rotation.set(0, h * 0.35, 0);
    }
    if (!busy && this.list.length) this.empty(); this.tags.update(time, dt);
  }
  /** Boog van onder het werkblad naar het schoteltje, met een halve draai. `A` is waar hij heen gaat. */
  private fly(model: Group, k: number) {
    this.root.localToWorld(B.copy(UNDER)); B.x += (A.x - B.x) * 0.65;
    model.position.lerpVectors(B, A, k); model.position.y += Math.sin(k * Math.PI) * 0.85; model.scale.setScalar(0.35 + 0.65 * Math.min(1, k * 1.5)); model.rotation.set(0, (1 - k) * -3, 0);
  }
}
/** Hupje: inzakken, omhoog, neerkomen. Onder nul is door de knieën. */
const hop = (k: number) => (k >= 1 ? 0 : k < 0.22 ? -Math.sin(k / 0.22 * Math.PI) * 0.5 : k < 0.78 ? Math.sin((k - 0.22) / 0.56 * Math.PI) : -Math.sin((k - 0.78) / 0.22 * Math.PI) * 0.35);
const A = new Vector3(), B = new Vector3(), LOOK = new Vector3(), T = new Object3D();
