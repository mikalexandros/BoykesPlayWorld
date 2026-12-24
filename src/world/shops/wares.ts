import { BufferGeometry, CanvasTexture, Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, SRGBColorSpace, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { ITEMS, itemInfo, type ItemId } from '../../game/items';
import { goods } from '../goods';
import { bounds } from '../goods/toy';
import { clay } from '../materials';
import { DISH, PLACES, STEP } from './front';

/** Maat van de waar op de toonbank, en per voorwerp hoe hij staat: draaiing om y, om x, en hoe hoog hij boven zijn schoteltje zweeft. */
const SIZE = 0.88, STAND: Partial<Record<ItemId, readonly [turn: number, lean: number, lift?: number]>> = { duel: [0.1, -0.2], karamel: [0.35, -0.12], krab: [0.15, -0.1], meeuw: [0.1, -0.15], wolk: [0.1, -0.1, 0.12], wissel: [0, -0.05], raket: [0.1, 0] };
/** Tijd tussen twee voorwerpen, hoelang een vlucht duurt, en om de hoeveel seconden er een zich laat zien. */
const BEAT = 0.17, FLIGHT = 0.36, SHOW = 2.3;
/** Van onder het werkblad vandaan: daar komt alles tevoorschijn, en daar gaat het weer heen. */
const UNDER = new Vector3(0, 0.5, 0.1);

interface Ware { id: ItemId; i: number; model: Group; at: number; /** Ligt er, wordt opgeruimd, of is verkocht. */ state: 'er' | 'terug' | 'weg' }

/** Kofferlabels onder de schoteltjes: vooraan de prijs, achterop "op". Vier stuks in één tekenopdracht. */
const CELLS = ITEMS.length + 1, TAG = { w: 0.36, h: 0.46 };
let look: { shape: BufferGeometry; paint: ReturnType<typeof clay> } | undefined;
function labels() {
  if (look) return look;
  const cv = document.createElement('canvas'), g = cv.getContext('2d')!, W = 96, H = 124; cv.width = W * CELLS; cv.height = H; const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const draw = () => {
    for (let i = 0; i < CELLS; i++) {
      g.save(); g.translate(i * W, 0); g.fillStyle = '#fff6e0'; g.fillRect(0, 0, W, H);
      // De afgeknipte hoeken zijn vrij: links de kleur van het touwtje, rechts blijft papier voor de zijkant.
      g.fillStyle = '#c9985c'; g.fillRect(0, 0, 14, 14); g.strokeStyle = '#e2b877'; g.lineWidth = 4; g.beginPath(); g.moveTo(7, H - 7); g.lineTo(W - 7, H - 7); g.lineTo(W - 7, 34); g.lineTo(W - 28, 8); g.lineTo(28, 8); g.lineTo(7, 34); g.closePath(); g.stroke();
      g.fillStyle = '#ef3e36'; g.beginPath(); g.arc(W / 2, 22, 11, 0, 7); g.fill(); g.fillStyle = '#4a3a5c'; g.beginPath(); g.arc(W / 2, 22, 5, 0, 7); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; const face = '"Cherry Bomb One", "Arial Rounded MT Bold", sans-serif';
      if (i === ITEMS.length) { g.fillStyle = '#ef3e36'; g.font = `56px ${face}`; g.fillText('op', W / 2, 78); } else {
        g.fillStyle = '#1d2b53'; g.font = `50px ${face}`; g.fillText(String(ITEMS[i].price), W / 2, 62);
        g.fillStyle = '#e8285f'; g.beginPath(); g.moveTo(34, 94); g.lineTo(40, 86); g.lineTo(56, 86); g.lineTo(62, 94); g.lineTo(48, 112); g.closePath(); g.fill(); g.fillStyle = '#ff9db8'; g.fillRect(40, 89, 9, 4);
      }
      g.restore();
    }
    map.needsUpdate = true;
  };
  draw(); if (!document.fonts.check('40px "Cherry Bomb One"')) void document.fonts.load('40px "Cherry Bomb One"').then(draw, () => {});
  // Label met een dikke rand, aan een touwtje; het nulpunt is de spijker.
  const { w, h } = TAG, top = -0.1, rim = [[-w / 2, -h], [w / 2, -h], [w / 2, -0.12], [w * 0.24, 0], [-w * 0.24, 0], [-w / 2, -0.12]], pos: number[] = [], nor: number[] = [], uv: number[] = [], idx: number[] = [];
  const add = (x: number, y: number, z: number, n: readonly [number, number, number], u: number, v: number) => { pos.push(x, y + top, z); nor.push(...n); uv.push(u, v); return pos.length / 3 - 1; };
  for (const s of [1, -1]) { const ids = rim.map(([x, y]) => add(x, y, s * 0.018, [0, 0, s], s * x / w + 0.5, 1 + y / h)); for (let i = 1; i < 5; i++) idx.push(ids[0], ids[s > 0 ? i : i + 1], ids[s > 0 ? i + 1 : i]); }
  rim.forEach(([x, y], i) => { const [p, q] = rim[(i + 1) % 6], l = Math.hypot(p - x, q - y), n = [(q - y) / l, (x - p) / l, 0] as const, [a, b, c, d] = [add(x, y, 0.018, n, 0.96, 0.96), add(x, y, -0.018, n, 0.96, 0.96), add(p, q, 0.018, n, 0.96, 0.96), add(p, q, -0.018, n, 0.96, 0.96)]; idx.push(a, b, c, c, b, d); });
  const [a, b, c, d] = [[-0.016, -0.07], [0.016, -0.07], [0.016, 0.11], [-0.016, 0.11]].map(([x, y]) => add(x, y, 0.024, [0, 0, 1], 0.05, 0.96)); idx.push(a, b, c, a, c, d);
  const shape = new BufferGeometry(); shape.setAttribute('position', new Float32BufferAttribute(pos, 3)); shape.setAttribute('normal', new Float32BufferAttribute(nor, 3)); shape.setAttribute('uv', new Float32BufferAttribute(uv, 2)); shape.setIndex(idx);
  const paint = clay({ textured: true, rim: 0.2, attributesGLSL: { vertex: 'attribute float cell;', assign: `vMapUv.x = (vMapUv.x + (normal.z < -.5 ? ${CELLS - 1}. : cell)) / ${CELLS}.;`, fragment: '' } }); paint.map = map;
  return (look = { shape, paint });
}

/** Wat er deze keer op de toonbank ligt. Alles blijft rechtop staan, ook als de winkel deint. */
export class Wares {
  readonly group = new Group();
  private list: Ware[] = []; private time = 0; private since = 0; private readonly tags: InstancedMesh; private readonly cell: InstancedBufferAttribute; private readonly flip = [0, 0, 0, 0];
  constructor(private readonly root: Object3D) {
    const { shape, paint } = labels(), own = shape.clone(); own.setAttribute('cell', this.cell = new InstancedBufferAttribute(new Float32Array(PLACES.length), 1));
    this.tags = new InstancedMesh(own, paint, PLACES.length); this.tags.frustumCulled = false; this.tags.visible = false; this.group.add(this.tags);
  }

  /** Midden van schoteltje `i` in de wereld. */
  spot(i: number, to = new Vector3()): Vector3 { return this.root.localToWorld(to.set(PLACES[i], DISH.y, DISH.z)); }

  show(stock: readonly ItemId[]) {
    this.empty(); this.since = this.time; this.tags.visible = true; this.flip.fill(0); this.tags.count = stock.length;
    this.list = stock.map((id, i) => {
      const inner = goods(id), model = new Group(), [turn, lean, lift = 0] = STAND[id] ?? [0, 0]; inner.rotation.set(lean, turn, 0, 'YXZ'); inner.scale.setScalar(SIZE);
      // De waar rust met zijn echte onderkant op het schoteltje, hoe hij ook gedraaid staat.
      inner.position.y = lift - bounds(inner).min.y; inner.traverse((o) => { o.castShadow = false; }); model.add(inner); model.visible = false; this.group.add(model); this.cell.setX(i, ITEMS.indexOf(itemInfo(id)));
      return { id, i, model, at: i * BEAT, state: 'er' as const };
    });
    this.cell.needsUpdate = true; if (reducedMotion()) this.since -= 9;
  }
  /** Pakt één stuk van de toonbank, op zijn plek in de wereld; op het schoteltje blijft een leeg kussentje achter. */
  take(id: ItemId): Object3D | null {
    const ware = this.list.find((w) => w.id === id && w.state === 'er'); if (!ware) return null;
    ware.state = 'weg'; ware.at = this.time - this.since; this.spot(ware.i, ware.model.position); ware.model.scale.setScalar(1); ware.model.rotation.set(0, 0, 0); ware.model.visible = true; ware.model.removeFromParent();
    return ware.model;
  }
  /** Ruimt op wat er nog ligt. */
  clear() { const now = this.time - this.since; for (const w of this.list) if (w.state === 'er') { w.state = 'terug'; w.at = now + (3 - w.i) * 0.05; } if (reducedMotion()) this.empty(); }
  private empty() { for (const w of this.list) if (w.state !== 'weg') w.model.removeFromParent(); this.list = []; this.tags.visible = false; }

  update(time: number) {
    this.time = time; if (!this.list.length) return;
    const now = time - this.since, calm = reducedMotion(), turn = Math.floor(now / SHOW), open = this.list.some((w) => w.state !== 'terug'); let busy = false;
    for (const w of this.list) {
      const t = now - w.at, { model } = w; this.spot(w.i, A); let swing = 0;
      if (w.state === 'er') {
        model.visible = t > 0; const k = clamp(t / FLIGHT), land = t - FLIGHT; if (k < 1) this.fly(model, k); else {
          if (land < 0.02 && !calm) audio.play('pop', w.i / 3);
          // Neerkomen veert na; daarna laat om de beurt één stuk zich even zien.
          const wave = calm ? 0 : Math.exp(-land * 7) * Math.cos(land * 21) * 0.26, h = calm || turn % 4 !== w.i || turn < 1 ? 0 : hop((now % SHOW) / 0.62); swing = Math.exp(-land * 2.4) * Math.sin(land * 9) * 0.5;
          model.position.copy(A); model.position.y += Math.max(0, h) * 0.2; model.scale.set(1 + wave * 0.5 - h * 0.04, 1 - wave + h * 0.08, 1 + wave * 0.5 - h * 0.04); model.rotation.set(0, h * 0.35, 0);
        }
      } else if (w.state === 'terug') { const k = clamp(t / 0.26); if (k < 1) { busy = true; this.fly(model, 1 - k); } else model.visible = false; }
      // Verkocht: het label klapt om naar "op".
      const f = this.flip[w.i] += ((w.state === 'weg' ? 1 : 0) - this.flip[w.i]) * 0.16;
      const show = w.state === 'terug' ? 1 - clamp(t / 0.2) : clamp((now - w.i * BEAT) / 0.2);
      T.position.set(A.x, A.y - DISH.y + STEP - 0.05, A.z + 0.46 + Math.sin(f * Math.PI) * 0.2); T.rotation.set(0, f * Math.PI, swing); T.scale.setScalar(Math.max(1e-3, show)); T.updateMatrix(); this.tags.setMatrixAt(w.i, T.matrix);
    }
    this.tags.instanceMatrix.needsUpdate = true; if (!open && !busy) this.empty();
  }
  /** Boog van onder het werkblad naar het schoteltje, met een halve draai. `A` is waar hij heen gaat. */
  private fly(model: Group, k: number) {
    B.set(A.x, 0, A.z); this.root.localToWorld(C.copy(UNDER)); B.set(A.x + (C.x - A.x) * 0.35, C.y, C.z);
    model.position.lerpVectors(B, A, k); model.position.y += Math.sin(k * Math.PI) * 0.85; model.scale.setScalar(0.35 + 0.65 * Math.min(1, k * 1.5)); model.rotation.set(0, (1 - k) * -3, 0); model.visible = true;
  }
}
/** Hupje: inzakken, omhoog, neerkomen. Onder nul is door de knieën. */
const hop = (k: number) => (k >= 1 ? 0 : k < 0.22 ? -Math.sin(k / 0.22 * Math.PI) * 0.5 : k < 0.78 ? Math.sin((k - 0.22) / 0.56 * Math.PI) : -Math.sin((k - 0.78) / 0.22 * Math.PI) * 0.35);
const A = new Vector3(), B = new Vector3(), C = new Vector3(), T = new Mesh();
