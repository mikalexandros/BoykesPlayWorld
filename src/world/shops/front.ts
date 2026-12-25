import { Color, Mesh, Object3D, Vector3, type BufferGeometry, type Group, type Material, type Matrix4 } from 'three';
import { merge } from '../geo';
import type { Kit, Place } from '../kit';
import { clay, MAT } from '../materials';
import { awning, board, enamel, shade, WHITE, WOOD } from '../props';
import { TAU, V } from '../sculpt';
import { Joiner, Print, rounded, spot, type Fit, type Label } from '../stationKit';
import type { Chore } from './keeper';

/*
 * De vormtaal die alle winkels delen, zodat je ze van ver aan elkaar herkent: een toonbank met vier schoteltjes op een trede,
 * zeven banen luifel, een naambord, warm licht en een draaiende gem. Al het andere is per winkel anders.
 * Maten in het stelsel van de winkel: y = 0 is de grond waar de klant staat, en +z wijst naar de klant.
 */
/** Bovenkant van de trede met de waar, van het werkblad erachter, en van de vloer waar de winkelier op loopt: hij kijkt net over zijn waar heen. */
export const STEP = 0.72, TOP = 1.06, FLOOR = 0.86;
/** Breedte van de toonbank, en waar de vier schoteltjes staan. */
export const WIDE = 4.5, PLACES = [-1.65, -0.55, 0.55, 1.65] as const, DISH = { y: STEP + 0.05, z: 1.12 } as const;

/** Wat er van een winkel gebouwd is, naast hout, licht en letters. */
export interface Works {
  /** Wat de winkelier doet als er niemand is, en hoe vlot hij daarbij loopt. */
  chores: readonly Chore[]; pace?: number;
  /** De klant staat op planken van de winkel zelf, niet op de grond. */
  deck?: boolean;
  /** Losse delen die bewegen; elk kost een tekenopdracht. */
  parts?: readonly Mesh[];
  /** Beweging, uitgerekend uit de tijd. `near`: dichtbij genoeg om te horen. */
  run?: (time: number, near: boolean) => void;
}
export type Builder = (b: Bench) => Works;

const css = (hex: number) => `#${hex.toString(16).padStart(6, '0')}`;
/** Beeldpunten per eenheid op het vel met opschriften, en de maat van dat vel. */
const FINE = 150, SHEET = 512;

/** Werkbank van één winkel: alles wat stilstaat eindigt in drie modellen. */
export class Bench {
  /** Hout, steen en doek. */
  readonly j = new Joiner();
  /** Alles waar warm licht vandaan komt: de binnenkant, ramen en lampen. */
  readonly lit = new Joiner();
  /** De gem boven het dak: zet hem op zijn plek. */
  readonly gem = new Object3D();
  /** Waar de winkel staat als hij stilstaat. Alleen een winkel die deint, wijkt daarvan af. */
  readonly home = new Vector3();
  private readonly notes: { draw: Label['draw']; w: number; h: number; at: Matrix4 }[] = [];
  constructor(readonly kit: Kit, readonly place: Place, /** Staat op de plek van de winkel; hier hangt alles aan wat meebeweegt. */ readonly root: Group) {}

  /** Tekening of opschrift van `w` bij `h`, kijkend langs +z van de laatste stap. */
  draw(draw: Label['draw'], w: number, h: number, ...steps: Fit[]) { this.notes.push({ draw, w, h, at: spot(...steps) }); }
  /** Emaille bord. `text` mag een regeleinde hebben. */
  sign(text: string, f: Fit, w: number, h: number, hex: number, fg = '#fffaf0') { board(this.j, f, w, h, hex); this.draw(enamel(text, css(hex), fg), w - 0.12, h - 0.12, f, { z: 0.083 }); }
  /** Papiertje of plankje met een grapje erop, met de hand geschreven. */
  note(text: string, f: Fit, w: number, h: number, hex = WHITE, fg = '#22334e') {
    this.j.at(f, () => this.j.slab(rounded(w, h, 0.05), 0.07, hex, {}, 0.02)); this.draw(enamel(text, css(hex), fg, css(hex)), w - 0.05, h - 0.05, f, { z: 0.04 });
  }

  /** Zet alles in elkaar. */
  build(): { body: Mesh; light: Mesh; text: Mesh } {
    this.home.copy(this.root.position);
    const body = new Mesh(this.j.build(), MAT.prop), light = new Mesh(this.lit.build(), MAT.glow); body.castShadow = body.receiveShadow = light.receiveShadow = true;
    // Opschriften in rijen op het vel, de hoogste eerst
    let x = 0, y = 0, row = 0;
    const notes = [...this.notes].sort((a, b) => b.h - a.h).map((n) => {
      const fine = Math.min(FINE, (SHEET - 2) / n.w), w = Math.round(n.w * fine), h = Math.round(n.h * fine); if (x + w > SHEET) { x = 0; y += row + 2; row = 0; }
      const label: Label = { x, y, w, h, draw: n.draw }; x += w + 2; row = Math.max(row, h); return { ...n, label };
    });
    const print = new Print(SHEET, notes.map((n) => n.label)); for (const n of notes) print.put(n.label, rounded(n.w, n.h, Math.min(n.w, n.h) * 0.14), n.at);
    const paint = clay({ textured: true, rim: 0.2 }); paint.map = print.texture;
    const text = new Mesh(print.build(), paint); text.receiveShadow = true;
    return { body, light, text };
  }
}

/** Schoteltje met een gekleurd kussentje. Ook als er niets op ligt, zie je dat er iets hoort te liggen. */
const dish = (j: Joiner, f: Fit, hex: number) => j.turned([[0.28, 0], [0.38, 0.015], [0.42, 0.06], [0.41, 0.09], [0.36, 0.09], [0.33, 0.05], [0.2, 0.06], [0, 0.065]], [WHITE, WHITE, WHITE, WHITE, WHITE, hex, hex, shade(hex, 0.92)], f, 20);

export interface CounterLook { /** Kleur van de schoteltjes en het stootbord. */ hex: number; wood?: number; /** Planken aan de voorkant; `null` laat de voorkant open voor iets eigens. */ front?: number | null }
/** De toonbank: vooraan de trede waar de waar op ligt, erachter het werkblad. In elke winkel op dezelfde hoogte. */
export function counter(j: Joiner, { hex, wood = WOOD, front = shade(wood, 0.9) }: CounterLook) {
  if (front !== null) {
    const n = 8, s = WIDE / n; for (let i = 0; i < n; i++) j.block(s - 0.035, STEP - 0.1, 0.12, shade(front, [1, 0.93, 1.05, 0.96][i % 4]), { x: (i - (n - 1) / 2) * s, y: (STEP - 0.1) / 2, z: 1.36 }, 0.035);
    for (const x of [-1, 1]) j.block(0.12, TOP - 0.1, 1.3, shade(front, 0.95), { x: x * (WIDE / 2 - 0.06), y: (TOP - 0.1) / 2, z: 0.68 }, 0.035);
  }
  j.block(WIDE + 0.12, 0.13, 0.86, shade(wood, 1.08), { y: STEP - 0.065, z: 1.1 }, 0.05);
  j.block(WIDE - 0.04, TOP - STEP, 0.1, hex, { y: (TOP + STEP) / 2 - 0.04, z: 0.66 }, 0.03);
  j.block(WIDE + 0.12, 0.13, 0.7, shade(wood, 1.08), { y: TOP - 0.065, z: 0.36 }, 0.05);
  for (const x of PLACES) dish(j, { x, y: STEP, z: DISH.z }, hex);
}

/** Achterrand van de luifel. Hij is ondiep: de waar ligt in het licht, en vanaf het pad zie je de winkelier eronder staan. */
export const EAVE = { y: 3.74, z: -0.3 } as const;
/** Zeven banen luifel boven de toonbank. De voorrand hangt overal even hoog. */
export const canopy = (j: Joiner, hex: number, w = 4.7) => awning(j, EAVE, w, 1.3, hex, WHITE, 7, 0.4);

/** Achterwand van een winkel, `w` bij `h`: het midden van de onderkant is het nulpunt, en hij kijkt langs +z. */
export type Wall = (j: Joiner, w: number, h: number, hex: number) => void;
/** Liggende planken. */
const planks: Wall = (j, w, h, hex) => { const n = 6, s = h / n; for (let i = 0; i < n; i++) j.block(w, s - 0.03, 0.12, shade(hex, [1, 0.93, 1.05][i % 3]), { y: (i + 0.5) * s }, 0.03); };
/** Stenen, tegels of lappen in `rows` lagen; elke tweede laag schuift `shift` steen op. */
export const blocks = (cols: number, rows: number, hexes: readonly number[], shift = 0, soft = 0.03): Wall => (j, w, h) => {
  const s = w / cols, t = h / rows;
  for (let r = 0; r < rows; r++) for (let c = r % 2 && shift ? -1 : 0; c < cols; c++) {
    const from = Math.max(0, (c + (r % 2) * shift) * s), to = Math.min(w, (c + 1 + (r % 2) * shift) * s); j.block(to - from - 0.03, t - 0.03, 0.12, hexes[(c * 3 + r * 5 + 3) % hexes.length], { x: (from + to - w) / 2, y: (r + 0.5) * t, z: ((c * 5 + r * 3) % 4) * 0.008 }, soft);
  }
};

/** Warme binnenkant achter de winkelier: een vloer en een achterwand. `seam` is wat er door de kieren schemert. */
export function inside({ lit }: Bench, { w = 4.3, z = -1.45, hex = 0xe15647, seam = shade(hex, 0.62), top = 3.7, wall = planks }: { w?: number; z?: number; hex?: number; seam?: number; top?: number; wall?: Wall } = {}) {
  lit.at({ y: FLOOR, z }, () => { wall(lit, w, top - FLOOR, hex); lit.block(w - 0.1, top - FLOOR - 0.1, 0.06, seam, { y: (top - FLOOR) / 2, z: -0.05 }, 0.02); });
  lit.block(w, 0.14, -z + 0.05, shade(hex, 0.86), { y: FLOOR - 0.07, z: z / 2 }, 0.03);
}

/** Plank met spullen erop, losjes op een rij. */
export function shelf(j: Joiner, f: Fit, w: number, things: readonly Thing[], wood = WOOD) {
  j.at(f, () => {
    j.block(w, 0.08, 0.44, wood, { y: -0.04 }, 0.025);
    things.forEach((make, i) => make(j, { x: ((i + 0.5) / things.length - 0.5) * (w - 0.1), z: (i * 7 % 3 - 1) * 0.03, ry: (i * 5 % 4 - 1.5) * 0.14 }));
  });
}

// Klein spul voor op de planken: samen een volle winkel, elk stuk een paar vlakken.
export type Thing = (j: Joiner, f: Fit) => void;
/** Pot met een deksel. */
export const jar = (hex: number, lid = WHITE, s = 1): Thing => (j, f) => j.turned([[0.1, 0], [0.15, 0.03], [0.165, 0.17], [0.12, 0.25], [0.13, 0.26], [0.13, 0.32], [0, 0.34]].map(([r, h]) => [r * s, h * s] as [number, number]), [shade(hex, 0.86), hex, hex, hex, lid, lid, lid], f, 12);
/** Blik met een band eromheen. */
export const tin = (hex: number, band = WHITE, s = 1): Thing => (j, f) => j.turned([[0.13, 0], [0.14, 0.02], [0.14, 0.1], [0.14, 0.1], [0.14, 0.2], [0.14, 0.2], [0.14, 0.29], [0.12, 0.31], [0, 0.31]].map(([r, h]) => [r * s, h * s] as [number, number]), [hex, hex, hex, band, band, hex, hex, shade(hex, 1.15), shade(hex, 1.15)], f, 12);
/** Pakje met een lint. */
export const parcel = (hex: number, ribbon: number, w = 0.36, h = 0.26): Thing => (j, f) => j.at(f, () => { j.block(w, h, w * 0.86, hex, { y: h / 2 }, 0.035); j.block(w + 0.02, h + 0.02, 0.07, ribbon, { y: h / 2 }, 0.02); j.block(0.07, h + 0.02, w * 0.86 + 0.02, ribbon, { y: h / 2 }, 0.02); });
/** Bol wol of touw. */
export const ball = (hex: number, r = 0.16): Thing => (j, f) => j.at(f, () => { j.turned([[0, 0], [r * 0.7, r * 0.3], [r, r], [r * 0.7, r * 1.7], [0, r * 2]], hex, {}, 12); for (const a of [0.5, -0.7]) j.turned([[r * 1.0, -0.05], [r * 1.07, 0], [r * 1.0, 0.05]], shade(hex, 0.86), { y: r, rz: a, rx: a * 0.4 }, 14); });

/** Kleur van ramen en peren: overdag bleek, in het donker warm. */
export const WARM = 0xf4eddf;
const LIGHT = new Color(WARM);
/** Lamp onder de luifel: een geëmailleerde kap met een warme peer. */
export function lamp({ j, lit }: Bench, f: Fit, hex: number) {
  j.at(f, () => { j.block(0.06, 0.34, 0.06, 0x3e6c91, { y: 0.17 }, 0.02); j.turned([[0.24, -0.2], [0.25, -0.17], [0.17, -0.05], [0.07, 0.02], [0, 0.03]], hex, {}, 14); j.turned([[0.235, -0.2], [0.15, -0.06], [0, -0.02]], WHITE, {}, 14); });
  lit.at(f, () => lit.blob(V(0, -0.17, 0), 0.12, () => LIGHT, { n: 6, m: 10 }));
}

/**
 * Vrije huid over een rooster van `nu` bij `nv` vakken: rompen, stammen, schelpen. `side` = -1 als de buitenkant de andere kant op kijkt.
 * Eén kleur per aanroep, zodat een kleurgrens scherp blijft. Buiten het rooster wordt `at` nooit gevraagd: machten van iets negatiefs bestaan niet.
 */
export function skin(j: Joiner, [u0, u1]: readonly [number, number], [v0, v1]: readonly [number, number], nu: number, nv: number, at: (u: number, v: number) => Vector3, hex: number, side = 1, sway = 0) {
  const c = new Color(hex), e = 1e-3, ids: number[] = [], out = (u: number, v: number) => at(Math.min(u1, u + e), v).sub(at(Math.max(u0, u - e), v)).cross(at(u, Math.min(v1, v + e)).sub(at(u, Math.max(v0, v - e))));
  for (let k = 0; k <= nv; k++) for (let i = 0; i <= nu; i++) {
    // Waar alles in één punt samenkomt, telt de richting van er net naast.
    const u = u0 + (u1 - u0) * i / nu, v = v0 + (v1 - v0) * k / nv; let n = out(u, v); if (n.length() < 1e-8) n = out(u, v + ((v0 + v1) / 2 - v) * 0.05);
    ids.push(j.vertex(at(u, v), n.multiplyScalar(side / (n.length() || 1)), c, sway));
  }
  for (let k = 0; k < nv; k++) for (let i = 0; i < nu; i++) { const a = k * (nu + 1) + i, b = a + nu + 1; j.triangle(ids[a], ids[a + 1], ids[b]); j.triangle(ids[a + 1], ids[b + 1], ids[b]); }
}

/** Kristal met scherpe vlakken: een zeskante staaf met een punt. */
export function crystal(j: Joiner, f: Fit, r: number, h: number, hex: number) {
  j.at(f, () => {
    const at = (i: number, k: number, y: number) => V(Math.sin(i / 6 * TAU) * r * k, y * h, Math.cos(i / 6 * TAU) * r * k);
    for (let i = 0; i < 6; i++) for (const [p, k] of [[[at(i, 0.72, 0), at(i + 1, 0.72, 0), at(i + 1, 1, 0.68), at(i, 1, 0.68)], 1], [[at(i, 1, 0.68), at(i + 1, 1, 0.68), at(i, 0, 1)], 1.12]] as const) {
      const n = p[1].clone().sub(p[0]).cross(p[2].clone().sub(p[0])).normalize(), c = new Color(shade(hex, k * [1, 0.86, 1.1][i % 3])), ids = p.map((q) => j.vertex(q, n, c)); for (let q = 2; q < ids.length; q++) j.triangle(ids[0], ids[q - 1], ids[q]);
    }
  });
}

/** Een model van de speelgoedmaker, samengevoegd tot één tekenopdracht per materiaal. Voor wat stilstaat of als geheel beweegt. */
export function packed(model: Object3D): Mesh[] {
  model.updateMatrixWorld(true); const sorts = new Map<Material, BufferGeometry[]>(); model.traverse((o) => { if (o instanceof Mesh) sorts.set(o.material, [...sorts.get(o.material) ?? [], o.geometry.clone().applyMatrix4(o.matrixWorld)]); });
  return [...sorts].map(([material, parts]) => { const mesh = new Mesh(merge(parts), material); mesh.castShadow = !material.transparent; return mesh; });
}

/** Ronde band om de y-as, voor hoepels en ringen. */
export const ring = (j: Joiner, r: number, thick: number, hex: number, f: Fit = {}) => j.at(f, () => { const c = new Color(hex); j.tube((t) => V(Math.cos(t * TAU) * r, 0, Math.sin(t * TAU) * r), () => thick, () => c, 24, 7); });
