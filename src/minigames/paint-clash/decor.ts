import { BufferGeometry, Color, Mesh, PlaneGeometry, type Scene } from 'three';
import type { Quality } from '../../core/settings';
import { clay } from '../../world/materials';
import { BLUE, bunting, PLANK, RED, WHITE } from '../../world/props';
import { V } from '../../world/sculpt';
import { Joiner } from '../../world/stationKit';
import { canopy, parasol, pier, Shore, striped } from '../fp/shore';
import { drawn } from '../kit';
import { BOXES, HALF, RAMPS, WALL, type Box } from './arena';

/** Hoogte van de zee onder het strand. */
const SEA = -0.7, COLORS = [RED, WHITE, BLUE, WHITE] as const;
/** Witte vloer met een lichtblauwe lijn eromheen, en een zachte schaduwrand waar iets op de vloer staat. */
const floorMap = () => drawn(1536, 1536, (g, w) => {
  const k = w / (HALF * 2), at = (v: number) => (v + HALF) * k;
  g.fillStyle = '#fbf6ec'; g.fillRect(0, 0, w, w);
  g.fillStyle = '#f6efe0'; for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) if ((i * 5 + j * 3) % 7 < 2) g.fillRect(i * 3 * k, j * 3 * k, 3 * k, 3 * k);
  g.fillStyle = '#e8dcc4'; for (let i = 1; i < 8; i++) { g.fillRect(i * 3 * k - 2, 0, 4, w); g.fillRect(0, i * 3 * k - 2, w, 4); }
  g.strokeStyle = '#a9cbe6'; g.lineWidth = 0.16 * k; g.beginPath(); g.roundRect(at(-9.4), at(-9.4), 18.8 * k, 18.8 * k, 1.6 * k); g.moveTo(at(4.9), at(0)); g.arc(at(0), at(0), 4.9 * k, 0, 7); g.stroke();
  // Alleen de schaduw telt: de vorm zelf ligt buiten beeld.
  g.shadowColor = 'rgb(60 84 118 / .4)'; g.shadowBlur = 30; g.shadowOffsetX = w * 2; g.fillStyle = '#000';
  for (const b of BOXES) { const grow = b.kind === 'rand' ? 0.1 : 0; g.fillRect(at(b.x0 - grow) - w * 2, at(-b.y1 - grow), (b.x1 - b.x0 + grow * 2) * k, (b.y1 - b.y0 + grow * 2) * k); }
}).map;

/** Klei met planken: liggende naden op wat rechtop staat, dwarse naden op wat plat ligt. De witte vlakken blijven leeg, zodat verf erop knalt. */
const boards = () => clay({ rim: 0.2, glow: 0.32, colorGLSL: /* glsl */ `{ vec3 up = abs(vWN); float flatK = step(.6, up.y), row = mix(vWP.y/.47, vWP.x/.55, flatK), i = floor(row), along = mix(up.x > up.z ? vWP.z : vWP.x, vWP.z, flatK)/6.4+fract(i*.41);
  float w = max(fwidth(row), .001), seam = (1.-smoothstep(.02, .02+w, min(fract(row), 1.-fract(row))))*(1.-smoothstep(.2,.7,w)), v = max(fwidth(along), .001), butt = (1.-smoothstep(.0016, .0016+v, min(fract(along), 1.-fract(along))))*(1.-smoothstep(.05,.2,v));
  diffuseColor.rgb *= (1.-.22*max(seam, butt))*(.975+.025*fract(i*.37+floor(along)*.61)*1.6); }` });

/** Wig: van de grond bij `low` tot `top` bij `high`. */
function wedge(j: Joiner, low: number, high: number, z0: number, z1: number, top: number, hex: number) {
  const c = new Color(hex), side = new Color(WHITE), dir = Math.sign(high - low), n = V(-top * dir, Math.abs(high - low), 0).normalize(), at = (x: number, y: number, z: number, m = n, k = c) => j.vertex(V(x, y, z), m, k);
  const a = at(low, 0, z0), b = at(low, 0, z1), d = at(high, top, z0), e = at(high, top, z1); j.triangle(a, b, d); j.triangle(d, b, e);
  for (const [z, s] of [[z0, -1], [z1, 1]]) { const m = V(0, 0, s); j.triangle(at(low, 0, z, m, side), at(high, 0, z, m, side), at(high, top, z, m, side)); }
}
/** Welke kleur de bovenrand van een schot krijgt: de grote blokken en de buitenmuur om en om. */
const accent = (b: Box) => (b.kind === 'rand' ? BLUE : b.x1 - b.x0 > b.y1 - b.y0 === (b.kind === 'laag') ? RED : BLUE);

/** De arena op het strand: witte schotten met blauwe en rode randen, tribunes achter de muur en het eiland eromheen. Staat stil, dus de schaduw hoeft maar zelden opnieuw. */
export class Decor extends Shore {
  private wait = 0;
  constructor(scene: Scene, quality: Quality) {
    super(scene, {
      quality, sea: SEA, shade: 19, lands: [{ x: 0, z: 0, r: 29, top: 0.58 }, { x: 25, z: -21, r: 11, top: 0.7 }],
      sign: { text: 'Verfclash', at: { y: 9, z: -17.1 }, w: 7, h: 1.8 },
      build({ j, palm }) {
        const y = -SEA;
        // Tribunes achter de noord- en de westmuur, hoog genoeg om eroverheen te kijken.
        for (const [ry, w, hex] of [[0, 13, RED], [Math.PI / 2, 10, BLUE]] as const) j.at({ ry }, () => {
          pier(j, { y: y + 3.3, z: -14.4 }, w, 1.7, 3.9, 1.1); pier(j, { y: y + 4.2, z: -16.1 }, w, 1.7, 4.8, 1.1);
          for (const x of [-1, 1]) striped(j, { x: x * (w / 2 - 0.3), y: y - 0.2, z: -16.9 }, 7.4, 0.2, hex, WHITE, 7);
          canopy(j, { y: y + 7.3, z: -17.2, rx: 0.2 }, w, 3.9, hex);
        });
        // Vlaggenpalen op de hoeken met slingers langs de twee andere muren.
        const O = HALF + 0.75, pole = [V(O, y + 5.4, -O), V(O, y + 5.4, O), V(-O, y + 5.4, O)]; for (const p of pole) striped(j, { x: p.x, y: y - 0.2, z: p.z }, 5.7, 0.17, RED, WHITE, 6);
        for (let k = 0; k < 2; k++) { const mid = pole[k].clone().add(pole[k + 1]).multiplyScalar(0.5); striped(j, { x: mid.x, y: y - 0.2, z: mid.z }, 5.4, 0.15, BLUE, WHITE, 6); bunting(j, pole[k], mid, { sag: 0.7, n: 9, size: 1.3, colors: COLORS }); bunting(j, mid, pole[k + 1], { sag: 0.7, n: 9, size: 1.3, colors: COLORS }); }
        palm(18.5, y - 0.2, 5, 1.35); palm(20.5, y - 0.2, -6, 1.5); palm(5, y - 0.2, 19, 1.35); palm(-8, y - 0.2, 20.5, 1.5); palm(-18, y - 0.2, 17, 1.35); palm(18, y - 0.2, 18.5, 1.45); palm(22, y - 0.2, -21, 1.5); palm(-17, y - 0.2, -17.5, 1.4);
        parasol(j, { x: 22, y, z: 1 }, RED, 1.2); parasol(j, { x: 22.5, y, z: 11 }, BLUE, 1.2); parasol(j, { x: -2, y, z: 22.5 }, RED, 1.2); parasol(j, { x: 11, y, z: 23 }, BLUE, 1.2); parasol(j, { x: -21, y, z: 10 }, RED, 1.2);
        for (const [x, z, ry, hex] of [[21, 3.4, 0.4, BLUE], [-0.4, 23.4, 1.2, WHITE], [10, 24.4, 1.4, RED]] as const) j.block(1, 0.16, 2.4, hex, { x, y: y - 0.02, z, ry }, 0.05);
      },
      guests: [...[-5, -2.6, 0, 2.6, 5].map((x, i) => ({ species: i % 2 ? 'pinguin' as const : 'kokko' as const, x, y: 4 + (i % 2) * 0.9, z: -14.3 - (i % 2) * 1.7, hat: (['strohoed', 'geen', 'feestmuts', 'geen', 'bloem'] as const)[i], hold: (['geen', 'vlag', 'geen', 'geen', 'vlag'] as const)[i], act: (['idle', 'wave', 'clap', 'idle', 'idle'] as const)[i] })),
        ...[-3, 0, 3].map((z, i) => ({ species: i % 2 ? 'pinguin' as const : 'kokko' as const, x: -14.3 - (i % 2) * 1.7, y: 4 + (i % 2) * 0.9, z, hat: (['geen', 'geen', 'conducteur'] as const)[i], act: (['wave', 'idle', 'idle'] as const)[i] }))],
    });
    const j = new Joiner();
    for (const b of BOXES) {
      const w = b.x1 - b.x0, d = b.y1 - b.y0, x = (b.x0 + b.x1) / 2, z = -(b.y0 + b.y1) / 2, cap = b.kind === 'podium' ? 0 : b.kind === 'laag' ? 0.14 : 0.24, hex = accent(b);
      j.block(w, b.top - cap + 0.1, d, b.kind === 'podium' ? PLANK : WHITE, { x, y: (b.top - cap - 0.1) / 2, z }, 0.04, 0.97);
      // Een gekleurde deklat: zo zie je meteen waar een schot ophoudt.
      if (cap) j.block(w + 0.08, cap, d + 0.08, hex, { x, y: b.top - cap / 2, z }, 0.04);
      if (b.kind === 'hoog') j.block(w + 0.06, 0.2, d + 0.06, hex, { x, y: 0.1, z }, 0.03);
    }
    for (const r of RAMPS) wedge(j, r.low, r.high, -r.y1, -r.y0, r.top, PLANK);
    for (const x of [-1, 1]) for (const z of [-1, 1]) j.block(0.9, WALL + 0.2, 0.9, WHITE, { x: x * (HALF + 0.3), y: WALL / 2, z: z * (HALF + 0.3) }, 0.06);
    const arena = new Mesh<BufferGeometry>(j.build(), boards()); arena.castShadow = arena.receiveShadow = true;
    const paint = clay({ textured: true, rim: 0 }); paint.map = floorMap(); const floor = new Mesh(new PlaneGeometry(HALF * 2, HALF * 2), paint); floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true;
    this.add(arena, floor); this.sun.shadow.autoUpdate = false; this.sun.shadow.needsUpdate = true;
  }
  /** Alleen dingen die stilstaan werpen een schaduw; een enkele keer opnieuw is genoeg, voor als de kwaliteit wisselt. */
  override update(dt: number, time: number) { super.update(dt, time); if ((this.wait -= dt) < 0) { this.wait = 2; this.sun.shadow.needsUpdate = true; } }
}
