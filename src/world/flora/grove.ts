import { BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, Frustum, InstancedMesh, LOD, Matrix4, Mesh, Sphere, Vector3, type Camera, type Material } from 'three';
import { settings } from '../../core/settings';
import { FLORA, FLORA_SHADE } from './leaf';

/** Eén soort in het landschap. */
export interface Species {
  near: BufferGeometry;
  /** Grove uitvoering voor in de verte; zonder valt de plant daar weg. */
  far?: BufferGeometry;
  mat?: Material;
  shadow?: boolean;
  /** Dichte vormen laten hun grove uitvoering de slagschaduw werpen: zelfde vlek, een tiende van de driehoeken. */
  hull?: boolean;
  /** Klein spul waarvan op lage beeldkwaliteit de helft wegblijft. */
  thin?: boolean;
}
export interface Plant { kind: Species; at: Matrix4; tint: Color }

/** Vanaf hier volstaat de grove uitvoering; de speelcamera kijkt niet verder dan 42. */
const NEAR = 48, SLACK = 5, CELL = 60;
/** Zoveel keer zijn eigen hoogte valt de schaduw bij lage zon: zover buiten beeld telt een plant nog mee. */
const SHADOW = 1.75;
/** Boven deze hoogte kijkt de camera op de kaart neer: dan volstaat overal de grove uitvoering. */
const MAP = 70;

interface Item { id: number; at: Matrix4; tint: Color; ball: Sphere; /** Bol om de plant en zijn slagschaduw. */ shade: Sphere; low: boolean }
interface Cell { center: Vector3; r: number; far: Mesh | null; near: boolean; items: Item[][] }

/** Voegt alle grove planten van een vak samen tot één vast model, met de tint ingebakken. */
function bake(plants: Plant[]): BufferGeometry {
  let v = 0, n = 0; for (const { kind } of plants) { v += kind.far!.attributes.position.count; n += kind.far!.index!.count; }
  const pos = new Float32Array(v * 3), nor = new Float32Array(v * 3), col = new Float32Array(v * 3), sway = new Float32Array(v), index = new Uint32Array(n), p = new Vector3(); let o = 0, i = 0;
  for (const { kind: { far }, at, tint } of plants) {
    const { position, normal, color, sway: s } = far!.attributes, idx = far!.index!;
    for (let k = 0; k < idx.count; k++) index[i++] = idx.getX(k) + o;
    for (let k = 0; k < position.count; k++, o++) {
      p.fromBufferAttribute(position, k).applyMatrix4(at).toArray(pos, o * 3); p.fromBufferAttribute(normal, k).transformDirection(at).toArray(nor, o * 3);
      col[o * 3] = color.getX(k) * tint.r; col[o * 3 + 1] = color.getY(k) * tint.g; col[o * 3 + 2] = color.getZ(k) * tint.b; sway[o] = s.getX(k);
    }
  }
  const g = new BufferGeometry();
  for (const [name, data, size] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['sway', sway, 1]] as const) g.setAttribute(name, new Float32BufferAttribute(data, size));
  g.setIndex(Array.from(index)); g.computeBoundingSphere();
  return g;
}

/** Zet de grove vorm achter de fijne in dezelfde buffers; de tekenaar kiest per beurt welk stuk van de index hij pakt. */
function join(near: BufferGeometry, hull: BufferGeometry): [BufferGeometry, number] {
  const g = new BufferGeometry(), a = near.attributes.position.count, cut = near.index!.count;
  for (const name of ['position', 'normal', 'color', 'sway']) { const u = near.attributes[name], w = hull.attributes[name]; g.setAttribute(name, new Float32BufferAttribute([...u.array, ...w.array], u.itemSize)); }
  g.setIndex([...near.index!.array, ...Array.from(hull.index!.array, (i) => i + a)]); g.setDrawRange(0, cut);
  return [g, cut];
}

/**
 * Tekent alle begroeiing. Dichtbij één InstancedMesh per soort met alleen wat echt in beeld is (en daarachter wat er nog schaduw in werpt);
 * verderop één samengevoegd model per vak. three roept `update` aan vlak voor het tekenen, omdat dit een LOD is: zo klopt het ook bij een camerasprong.
 */
export class Grove extends LOD {
  private cells: Cell[] = []; private kinds: { mesh: InstancedMesh; seen: number; all: number; key: number }[] = [];
  private picks: [seen: Item[], dim: Item[]][] = [];
  private frustum = new Frustum(); private view = new Matrix4(); private eye = new Vector3(); private ball = new Sphere();

  constructor(plants: Plant[]) {
    super();
    this.name = 'groen';
    const species = [...new Set(plants.map((p) => p.kind))], cells = new Map<string, Plant[]>(), p = new Vector3();
    for (const plant of plants) { p.setFromMatrixPosition(plant.at); const key = `${Math.floor((p.x + 100) / CELL)}|${Math.floor((p.z + 130) / CELL)}`; (cells.get(key) ?? cells.set(key, []).get(key)!).push(plant); }
    for (const kind of species) {
      const total = plants.reduce((n, q) => n + Number(q.kind === kind), 0), [geo, cut] = kind.hull && kind.far ? join(kind.near, kind.far) : [kind.near, 0], mesh = new InstancedMesh(geo, kind.mat ?? FLORA, total);
      mesh.setColorAt(0, new Color(1, 1, 1)); mesh.instanceMatrix.setUsage(DynamicDrawUsage); mesh.instanceColor!.setUsage(DynamicDrawUsage);
      mesh.frustumCulled = mesh.visible = false; mesh.castShadow = !!kind.shadow; mesh.receiveShadow = true; mesh.customDepthMaterial = FLORA_SHADE;
      const row = { mesh, seen: 0, all: 0, key: -1 }, rest = geo.index!.count - cut;
      mesh.onBeforeShadow = () => { mesh.count = row.all; if (cut) geo.setDrawRange(cut, rest); };
      mesh.onAfterShadow = () => { mesh.count = row.seen; if (cut) geo.setDrawRange(0, cut); };
      this.kinds.push(row); this.picks.push([[], []]); this.add(mesh);
      kind.near.computeBoundingSphere(); kind.near.computeBoundingBox();
    }
    let id = 0;
    for (const list of cells.values()) {
      const items: Item[][] = species.map(() => []), distant = list.filter((q) => q.kind.far), box = new Sphere();
      for (const { kind, at, tint } of list) {
        const row = items[species.indexOf(kind)], ball = kind.near.boundingSphere!.clone().applyMatrix4(at), reach = kind.near.boundingBox!.max.y * at.getMaxScaleOnAxis() * SHADOW, shade = kind.shadow ? new Sphere(ball.center, ball.radius + reach) : ball;
        row.push({ id: id++, at, tint, ball, shade, low: !!kind.thin && row.length % 2 === 1 }); box.union(shade);
      }
      const far = distant.length ? new Mesh(bake(distant), FLORA) : null;
      if (far) { far.receiveShadow = true; far.customDepthMaterial = FLORA_SHADE; this.add(far); }
      this.cells.push({ center: box.center, r: box.radius, far, near: false, items });
    }
  }

  override update(camera: Camera) {
    const { eye, ball, frustum, picks, cells, kinds } = this, poor = settings.quality === 'laag', reach = poor ? NEAR * 0.6 : NEAR;
    eye.setFromMatrixPosition(camera.matrixWorld); const high = eye.y > MAP;
    frustum.setFromProjectionMatrix(this.view.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem);
    for (let i = 0; i < picks.length; i++) picks[i][0].length = picks[i][1].length = 0;
    for (let c = 0; c < cells.length; c++) {
      const cell = cells[c], { far, items } = cell;
      cell.near = !high && cell.center.distanceTo(eye) - cell.r < reach + (cell.near ? SLACK : 0);
      if (far) { far.visible = !cell.near; far.castShadow = high || !poor; }
      if (!cell.near || !frustum.intersectsSphere(ball.set(cell.center, cell.r))) continue;
      for (let i = 0; i < items.length; i++) for (let j = 0; j < items[i].length; j++) {
        const it = items[i][j];
        if (!(poor && it.low) && frustum.intersectsSphere(poor ? it.ball : it.shade)) picks[i][frustum.intersectsSphere(it.ball) ? 0 : 1].push(it);
      }
    }
    for (let i = 0; i < kinds.length; i++) {
      const k = kinds[i], { mesh } = k, [seen, dim] = picks[i];
      if (!mesh.castShadow) dim.length = 0;
      const n = seen.length; let key = n;
      for (let j = 0; j < dim.length; j++) seen.push(dim[j]);
      for (let j = 0; j < seen.length; j++) key = (Math.imul(key, 31) + seen[j].id) | 0;
      k.seen = mesh.count = n; k.all = seen.length; mesh.visible = seen.length > 0;
      if (key === k.key) continue;
      k.key = key;
      for (let j = 0; j < seen.length; j++) { mesh.setMatrixAt(j, seen[j].at); mesh.setColorAt(j, seen[j].tint); }
      mesh.instanceMatrix.needsUpdate = mesh.instanceColor!.needsUpdate = true;
    }
  }
}
