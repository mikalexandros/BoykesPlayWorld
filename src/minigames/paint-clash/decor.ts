import { BackSide, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DirectionalLight, DoubleSide, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, MeshLambertMaterial, PlaneGeometry, RepeatWrapping, SphereGeometry } from 'three';
import type { Quality } from '../../core/settings';
import { drawn } from '../kit';
import { BOXES, HALF, RAMPS } from './arena';
import { merge, slab, tint } from './shapes';

/** Kleuren van de plek: krijtwit hout en beton, en daaromheen zand. Alle andere kleur komt van de spelers. */
const WOOD = '#fffdf8', CAP = '#e9d2a8', DECK = '#f3e2c2', SAND = '#ecd5ab', AIR = '#f7ead2', SKY = '#bfdce0';

/** Planken van 40 cm; de kleur komt uit de geometrie, dit zijn alleen de naden en een vleugje nerf. */
const planks = () => {
  const { map } = drawn(512, 512, (g, w, h) => {
    const shades = ['#ffffff', '#faf9f6', '#fdfcfa', '#f7f5f1'], row = h / 4;
    for (let i = 0; i < 4; i++) {
      g.fillStyle = shades[i]; g.fillRect(0, i * row, w, row);
      g.fillStyle = '#cbbda4'; g.globalAlpha = 0.6; g.fillRect(0, i * row, w, 3); if (i % 2) g.fillRect(i * 130, i * row, 3, row); g.globalAlpha = 1;
    }
  });
  map.wrapS = map.wrapT = RepeatWrapping; return map;
};
/** Betonvloer met voegen, en een zachte schaduwrand waar iets op de vloer staat. */
const floorMap = () => drawn(1536, 1536, (g, w) => {
  const k = w / (HALF * 2), at = (v: number) => (v + HALF) * k;
  g.fillStyle = '#f6f1e7'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#f2ecdf'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i * 5 + j * 3) % 7 < 2) g.fillRect(i * 3 * k, j * 3 * k, 3 * k, 3 * k);
  g.fillStyle = '#e2d8c5'; for (let i = 1; i < 8; i++) { g.fillRect(i * 3 * k - 2, 0, 4, w); g.fillRect(0, i * 3 * k - 2, w, 4); }
  // Alleen de schaduw telt: de vorm zelf ligt buiten beeld.
  g.shadowColor = 'rgb(112 90 60 / .42)'; g.shadowBlur = 30; g.shadowOffsetX = w * 2; g.fillStyle = '#000';
  for (const b of BOXES) { const grow = b.kind === 'rand' ? 0.1 : 0; g.fillRect(at(b.x0 - grow) - w * 2, at(-b.y1 - grow), (b.x1 - b.x0 + grow * 2) * k, (b.y1 - b.y0 + grow * 2) * k); }
}).map;

/** Textuur over de wereldmaten leggen, zodat planken overal even breed zijn. */
function boards(g: BufferGeometry) {
  const { position: p, normal: n } = g.attributes, uv = new Float32Array(p.count * 2);
  for (let i = 0; i < p.count; i++) { const side = Math.abs(n.getY(i)) > 0.7, x = Math.abs(n.getX(i)) > 0.7; uv.set([(x ? p.getZ(i) : p.getX(i)) / 6.4, (side ? p.getZ(i) : p.getY(i)) / 1.9], i * 2); }
  g.setAttribute('uv', new BufferAttribute(uv, 2)); return g;
}
/** Wig: van de grond bij `low` tot `top` bij `high`. */
function wedge(low: number, high: number, z0: number, z1: number, top: number) {
  const g = new BufferGeometry(), f = low > high, quad = (a: number[], b: number[], c: number[], d: number[]) => (f ? [a, c, b, a, d, c] : [a, b, c, a, c, d]).flat();
  const A = [low, 0, z0], B = [low, 0, z1], C = [high, top, z1], D = [high, top, z0], E = [high, 0, z0], F = [high, 0, z1];
  g.setAttribute('position', new BufferAttribute(new Float32Array([...quad(A, B, C, D), ...(f ? [...A, ...E, ...D, ...B, ...C, ...F] : [...A, ...D, ...E, ...B, ...F, ...C])]), 3));
  g.computeVertexNormals(); g.setAttribute('uv', new BufferAttribute(new Float32Array(g.attributes.position.count * 2), 2)); return g;
}
/** Zonnedoek tussen drie punten, dat in het midden een beetje doorhangt. */
function sail(a: number[], b: number[], c: number[]) {
  const g = new BufferGeometry(), N = 10, pts: number[] = [], mid = [0, 1, 2].map((k) => (a[k] + b[k] + c[k]) / 3);
  // De randen lopen naar binnen, zoals bij gespannen doek.
  const at = (i: number, j: number) => { const u = i / N, v = j / N, w = 1 - u - v, pull = (u * v + v * w + w * u) * 0.6; return [0, 1, 2].map((k) => { const flat = a[k] * w + b[k] * u + c[k] * v; return flat + (mid[k] - flat) * pull - (k === 1 ? u * v * w * 12 : 0); }); };
  for (let i = 0; i < N; i++) for (let j = 0; j < N - i; j++) { pts.push(...at(i, j), ...at(i + 1, j), ...at(i, j + 1)); if (i + j < N - 1) pts.push(...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j + 1)); }
  g.setAttribute('position', new BufferAttribute(new Float32Array(pts), 3)); g.computeVertexNormals(); return g;
}

/** De arena en alles eromheen. Staat stil, dus de schaduw hoeft maar zelden opnieuw. */
export class Decor extends Group {
  readonly fog = new Fog(AIR, 45, 170); private sun = new DirectionalLight('#fff4e0', 2.1); private wait = 0; private sails = new Group();
  constructor(quality: Quality) {
    super();
    const solids = BOXES.flatMap((b) => {
      const w = b.x1 - b.x0, d = b.y1 - b.y0, x = (b.x0 + b.x1) / 2, z = -(b.y0 + b.y1) / 2, cap = b.kind === 'podium' ? 0 : 0.09, parts = [tint(slab(w, b.top - cap + 0.1, d), b.kind === 'podium' ? DECK : WOOD, [x, (b.top - cap - 0.1) / 2, z])];
      // Een houten deklat: zo zie je meteen waar een muur ophoudt.
      if (cap) parts.push(tint(slab(w + 0.06, cap, d + 0.06, 0.03), CAP, [x, b.top - cap / 2, z])); return parts;
    });
    for (const r of RAMPS) solids.push(tint(wedge(r.low, r.high, -r.y1, -r.y0, r.top), DECK));
    const map = planks(), arena = new Mesh(boards(merge(solids)), new MeshLambertMaterial({ vertexColors: true, map })); arena.castShadow = arena.receiveShadow = true;
    const floor = new Mesh(new PlaneGeometry(HALF * 2, HALF * 2), new MeshLambertMaterial({ map: floorMap() })); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;

    // Buiten: zand tot aan de horizon met een paar brede duinen.
    const dunes = [[-46, -52, 40, 9], [30, -66, 52, 12], [70, -18, 34, 8], [58, 46, 44, 10], [-14, 70, 50, 11], [-68, 22, 38, 10], [-84, -26, 40, 13]].map(([x, z, r, high]) => tint(new SphereGeometry(1, 28, 14), high > 10 ? '#ecd8b2' : '#e2c899', [x, -1.5, z], [0, x, 0], [r, high, r * 0.6]));
    const land = new Mesh(merge([tint(new CylinderGeometry(200, 200, 0.2, 40), SAND, [0, -0.16, 0]), ...dunes]), new MeshLambertMaterial({ vertexColors: true, emissive: '#8a6a38', emissiveIntensity: 0.55 }));
    // Twee doeken boven de hoeken, elk aan een paal op een blok en aan de muur.
    const cloth = [1, -1].map((s) => sail([7.1 * s, 5, -7.1 * s], [13.2 * s, 5.6, -0.5 * s], [0.5 * s, 5.6, -13.2 * s])), sails = new Mesh(merge(cloth.map((g) => tint(g, '#fff9ec'))), new MeshLambertMaterial({ vertexColors: true, side: DoubleSide })); sails.castShadow = true;
    const poles = new Mesh(merge([1, -1].flatMap((s) => ([[7.1, 7.1, 2.5, 5.1], [13.2, 0.5, 0, 5.7], [0.5, 13.2, 0, 5.7]] as const).map(([x, z, lo, hi]) => tint(new CylinderGeometry(0.07, 0.07, hi - lo, 10), CAP, [x * s, (lo + hi) / 2, -z * s])))), new MeshLambertMaterial({ vertexColors: true })); poles.castShadow = true;

    const dome = new Mesh(new SphereGeometry(260, 24, 16), new MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false, depthWrite: false })), pos = dome.geometry.attributes.position, tones = new Float32Array(pos.count * 3), low = new Color(AIR), high = new Color(SKY), c = new Color();
    for (let i = 0; i < pos.count; i++) { c.lerpColors(low, high, Math.min(1, Math.max(0, pos.getY(i) / 150))); tones.set([c.r, c.g, c.b], i * 3); } dome.geometry.setAttribute('color', new BufferAttribute(tones, 3)); dome.renderOrder = -10;

    const { sun } = this, S = 19; sun.position.set(-16, 26, 13); sun.castShadow = quality !== 'laag'; sun.shadow.mapSize.setScalar(quality === 'hoog' ? 2048 : 1024);
    Object.assign(sun.shadow.camera, { left: -S, right: S, top: S, bottom: -S, near: 4, far: 62 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3; sun.shadow.autoUpdate = false; sun.shadow.needsUpdate = true;
    this.sails.add(sails, poles); this.add(dome, land, floor, arena, this.sails, sun, new HemisphereLight('#fbf7f1', '#eddfc6', 2.2));
  }
  /** De doeken hangen er alleen voor wie eronder loopt; van bovenaf zitten ze in de weg. */
  shade(on: boolean) { if (this.sails.visible !== on) { this.sails.visible = on; this.sun.shadow.needsUpdate = true; } }
  /** Alleen dingen die stilstaan werpen een schaduw; een enkele keer opnieuw is genoeg, voor als de kwaliteit wisselt. */
  update(dt: number) { if ((this.wait -= dt) < 0) { this.wait = 2; this.sun.shadow.needsUpdate = true; } }
}
