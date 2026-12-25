import { Color, Group, Mesh, Vector3, type BufferGeometry, type Object3D } from 'three';
import type { Pose } from '../core/camera';
import { audio } from '../core/audio';
import { clamp, lerp } from '../core/noise';
import { reducedMotion } from '../core/settings';
import type { ItemId } from '../game/items';
import { goods } from './goods';
import { bounds } from './goods/toy';
import type { ShopDef, Theme } from './islandMap';
import { disc, Joiner } from './joiner';
import { emotes, type Emote } from './life/emotes';
import { MAT } from './materials';
import { CORAL, CREAM, INK, LEAF, SEA, SUN } from './palette';
import { V } from './sculpt';

/** De plank met de waar: hoogte, diepte en vier plekken op een rij. */
const SHELF = 0.98, FRONT = 1.12, PLACES = [-1.65, -0.55, 0.55, 1.65] as const, WARE = 0.94;
/** Plek van de klant naast de toonbank, en wat er in de breedte in beeld moet. */
const DOOR = [3.1, 0, 1.15] as const, LEFT = -2.35, RIGHT = 3.75;
/** Kleur van de luifel per soort voorwerp. */
const AWNING: Record<ItemId, number> = { slinger: CORAL, raket: CORAL, duel: CORAL, bel: SEA, wolk: SEA, meeuw: SEA, krab: LEAF, karamel: LEAF, wissel: SUN };

/** Het kraampje: overal hetzelfde model van hout en doek. Alleen de luifel en het voorwerp op het dak verschillen. */
export function stall(j: Joiner, { special }: ShopDef, { wood }: Theme) {
  const dark = new Color(wood).multiplyScalar(0.8).getHex(), cloth = AWNING[special];
  j.block(5, 0.16, 3.4, dark, { y: 0.06 }, 0.05);
  j.block(4.5, 0.9, 0.9, wood, { y: 0.5, z: FRONT }, 0.08); j.block(4.8, 0.14, 1.2, CREAM, { y: SHELF - 0.07, z: FRONT }, 0.05);
  for (const x of [-2.2, 2.2]) for (const [z, h] of [[-1.2, 3.75], [1.05, 3.05]]) j.block(0.2, h, 0.2, dark, { x, y: h / 2, z }, 0.05);
  j.block(4.3, 1.5, 0.12, wood, { y: 1.1, z: -1.24 }, 0.04);
  // Zes banen doek, met aan de voorkant een ronde zoom.
  for (let i = 0; i < 6; i++) {
    const x = (i - 2.5) * 0.86, hex = i % 2 ? CREAM : cloth; j.block(0.86, 0.12, 3.15, hex, { x, y: 3.5, z: 0.12, rx: 0.3 }, 0.02, 0.95);
    j.slab([[0.43, 0], ...Array.from({ length: 7 }, (_, k) => [0.43 * Math.cos(k / 6 * Math.PI), -0.16 - 0.26 * Math.sin(k / 6 * Math.PI)] as const), [-0.43, 0]].reverse() as [number, number][], 0.08, hex, { x, y: 3.06, z: 1.62 }, 0.02);
  }
  // Het bord: een ronde schijf waar het voorwerp zelf voor hangt.
  j.block(0.18, 1, 0.18, dark, { y: 4, z: 0.1 }, 0.03); j.slab(disc(1.02), 0.18, CREAM, { y: 5.05, z: 0.1 }, 0.06); j.slab(disc(0.86), 0.2, cloth, { y: 5.05, z: 0.12 }, 0.04);
}

let bird: { body: BufferGeometry; wing: BufferGeometry } | undefined;
/** De winkelier: een ronde crème vogel met een schort in zeekleur. */
function keeperShape() {
  if (bird) return bird;
  const b = new Joiner(), w = new Joiner(), plain = (hex: number) => { const c = new Color(hex); return () => c; };
  b.lathe(V(0, 0, 0), V(0, 1, 0), [[0, 0], [0.5, 0.06], [0.68, 0.45], [0.64, 0.95], [0.5, 1.4], [0.3, 1.68], [0, 1.78]], plain(CREAM), 22);
  b.lathe(V(0, 0, 0), V(0, 1, 0), [[0.52, 0.05], [0.7, 0.45], [0.67, 0.84], [0.6, 0.86]], plain(SEA), 22);
  b.lathe(V(0, 1.18, 0.5), V(0, -0.12, 1), [[0.17, 0], [0.13, 0.16], [0, 0.34]], plain(CORAL), 12);
  for (const s of [1, -1]) b.blob(V(s * 0.24, 1.36, 0.43), [0.075, 0.1, 0.05], plain(INK), { n: 6, m: 10 });
  for (const [x, h] of [[-0.1, 0.24], [0.04, 0.34]]) b.blade(V(x, 1.7, 0), V(x * 2, 1, 0), V(0, 0, 1), h, 0.08, plain(CREAM));
  w.blob(V(0, -0.36, 0), [0.13, 0.42, 0.24], plain(0xf0e2c8), { n: 8, m: 12 });
  return (bird = { body: b.build(), wing: w.build() });
}
class Keeper extends Group {
  private wings = [1, -1].map((s) => { const m = new Mesh(keeperShape().wing, MAT.solid); m.position.set(s * 0.62, 1.05, 0.02); m.castShadow = true; this.add(m); return m; });
  private age = 9;
  constructor() { super(); const body = new Mesh(keeperShape().body, MAT.solid); body.castShadow = true; this.add(body); }
  emote(kind: Emote, seconds = 1.2) { emotes.show(kind, this, 2, seconds); }
  /** Begroet, zwaait uit of is blij met een verkoop. */
  hello() { this.age = 0; }
  update(dt: number, time: number) {
    const t = this.age += dt, calm = reducedMotion(), on = calm ? 0 : clamp((1.3 - t) * 4) * clamp(t * 8), breath = calm ? 0 : Math.sin(time * 2) * 0.012;
    this.scale.set(1 - breath, 1 + breath + on * 0.05 * Math.sin(t * 11), 1 - breath);
    this.wings.forEach((w, i) => { const s = i ? -1 : 1; w.rotation.z = s * (0.16 + on * (i ? 0.2 : 2.3 + 0.35 * Math.sin(t * 13))); });
  }
}

interface Ware { id: ItemId; i: number; model: Group; at: number; gone: number }
/** Kraampje langs het pad: één verkoper en vier plekken op de toonbank. */
export class Shop {
  readonly group = new Group();
  readonly keeper = new Keeper();
  /** Waar de klant staat, en hoe hij naar de toonbank kijkt. */
  readonly door: Vector3; readonly face = -2.15;
  private readonly sign: Object3D; private wares: Ware[] = []; private time = 0;
  private readonly pose: Pose = { pos: new Vector3(), look: new Vector3(), fov: 28 };

  constructor(readonly def: ShopDef, private readonly home: Vector3) {
    this.group.position.copy(home); this.keeper.position.set(0, 0.35, -0.25);
    this.sign = goods(def.special); this.sign.position.set(0, 5.05, 0.55); this.sign.scale.setScalar(1.35);
    this.group.add(this.keeper, this.sign); this.door = new Vector3(...DOOR).add(home);
  }

  /**
   * De toonbank van dichtbij: vier voorwerpen op een rij, de verkoper erachter en de klant rechts. De plank ligt net boven de onderste
   * 45% van het beeld, want daar komen de kaartjes. Op een smal scherm gaat de camera verder weg.
   */
  view(fit: number): Pose {
    const tall = (fit - 1) / 0.75, wide = innerWidth / innerHeight, high = Math.max(4.2, (RIGHT - LEFT) / wide), half = high * wide / 2, fov = lerp(28, 40, tall), pitch = lerp(0.36, 0.45, tall), far = high / 2 / Math.tan(fov * Math.PI / 360), { pos, look } = this.pose;
    look.set(clamp(0, RIGHT - half, Math.max(RIGHT - half, LEFT + half)), SHELF + high * lerp(-0.03, 0.05, tall), FRONT).add(this.home); pos.set(0, Math.sin(pitch) * far, Math.cos(pitch) * far).add(look); this.pose.fov = fov;
    return this.pose;
  }

  /** Legt de waar één voor één op de toonbank, en begroet de klant. */
  show(stock: readonly ItemId[]) {
    this.empty(); this.keeper.hello();
    this.wares = stock.map((id, i) => {
      const inner = goods(id), model = new Group(); inner.scale.multiplyScalar(WARE); inner.position.y -= bounds(inner).min.y;
      model.add(inner); model.position.set(PLACES[i], SHELF, FRONT); model.visible = false; this.group.add(model); return { id, i, model, at: this.time + 0.15 + i * 0.14, gone: 0 };
    });
  }
  /** Pakt één stuk van de toonbank, op zijn plek in de wereld. */
  take(id: ItemId): Object3D | null {
    const ware = this.wares.find((w) => w.id === id); if (!ware) return null;
    this.wares.splice(this.wares.indexOf(ware), 1); this.keeper.hello(); this.keeper.emote('hart');
    const { model } = ware; model.position.add(this.home); model.scale.setScalar(1); model.visible = true; model.removeFromParent();
    return model;
  }
  /** Zwaait uit en ruimt op wat er nog ligt. */
  clear() { this.keeper.hello(); for (const w of this.wares) w.gone ||= this.time; }
  private empty() { for (const w of this.wares) w.model.removeFromParent(); this.wares = []; }

  update(dt: number, time: number) {
    const calm = reducedMotion(); this.time = time; this.keeper.update(dt, time); this.sign.rotation.y = calm ? 0.2 : Math.sin(time * 0.7) * 0.35;
    if (!this.wares.length) return;
    for (const { model, at, gone, i } of this.wares) {
      const t = time - at, k = gone ? 1 - clamp((time - gone) / 0.2) : clamp(t / 0.32), pop = calm || gone ? k : k * (1 + 0.6 * Math.sin(k * Math.PI));
      if (!model.visible && t > 0) { model.visible = true; if (!calm) audio.play('pop', i / 3); }
      model.scale.setScalar(Math.max(1e-3, pop)); model.position.y = SHELF + (calm ? 0 : Math.max(0, Math.sin((t - 1.2 - i * 0.7) * Math.PI / 0.5)) * 0.14 * +((t - 1.2 - i * 0.7) % 2.8 < 0.5 && t > 1.2 + i * 0.7));
    }
    if (this.wares.every((w) => w.gone && time - w.gone > 0.2)) this.empty();
  }
}
