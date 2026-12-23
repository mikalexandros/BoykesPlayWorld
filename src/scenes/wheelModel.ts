import { BufferAttribute, Color, ConeGeometry, CylinderGeometry, Shape, TorusGeometry, type BufferGeometry, type MeshStandardMaterial } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { WHEEL, type WheelSlot } from '../game/wheel';
import { merge, part } from '../world/geo';
import { gloss } from '../world/materials';
import { blossom, lathe, petal, put, scallop } from '../world/models/craft';
import { PAL } from '../world/palette';
import fontData from '../assets/title-font.json';
import { balloon } from './balloon';
import { miniDie } from './Dice';
import { orb, paint, sweep, TAU, type V3 } from './shapes';

export const SLOT = TAU / WHEEL.length;
/** Maten in rad-eenheden: het glas loopt van HUB tot GLASS, de parelmoeren velg ligt daar omheen met de pinnen op PIN. */
const HUB = 0.235, GLASS = 0.885, PIN = 0.985;
/** Draaipunt van de wijzer. De punt hangt net over de pinnen heen. */
export const PIVOT = 1.24;
/** Midden van een vak, waaromheen het bij winst groeit. */
export const MID = 0.6;

const font = new Font(fontData as unknown as FontData);
const mix = (a: number, b: number, t: number) => new Color(a).lerp(new Color(b), t).getHex();

/** Zeeglas per vak: [diep, vol, licht]. Buren verschillen altijd duidelijk van tint en van lichtheid. */
const TONES: readonly (readonly [number, number, number])[] = [
  [0x006f86, 0x08b4bf, 0x5ff0df], [0xf5b400, 0xffe312, 0xfffa9a], [0x1a4bc4, 0x2088f2, 0x80ccff],
  [0xa3123a, 0xee3355, 0xff8a86], [0x0f7a45, 0x2fbb5c, 0xa6ee7c], [0x3d1c8c, 0x7440d0, 0xb58af5],
  [0xd84300, 0xff7a1f, 0xffbd6e], [0x9c1477, 0xe840a4, 0xff9ad6], [0x3336ae, 0x5c66ee, 0xa9b6ff],
];

/** Gedeeld door de drie materialen van de schijf: welk vak heeft gewonnen en hoe ver het is opgelicht (0-1). */
export const glow = { uWin: { value: 0 }, uLit: { value: 0 } };

/**
 * Materiaal voor de draaiende schijf. Het attribuut `slot` zegt bij welk vak een punt hoort (-1 = velg en naaf, -2 = lampje),
 * zodat het winnende vak kan opveren zonder dat elk vak een eigen mesh nodig heeft.
 * `transparent` is alleen voor de volgorde: het rad komt na alle doorzichtige delen van de wereld aan de beurt.
 */
function skin(roughness: number, metalness: number, rim: number, shine: number, color: string): MeshStandardMaterial {
  const m = gloss(roughness, metalness, {
    rim, glow: shine,
    attributesGLSL: {
      vertex: 'attribute float slot; uniform float uWin, uLit; varying float vSlot; varying float vOn; varying float vEdge; varying vec3 vOP;',
      assign: /* glsl */ `vSlot = floor(slot); vEdge = step(.1, fract(slot)); vOn = step(abs(floor(slot)-uWin), .5); vOP = position;
        { float a = floor(slot)*${SLOT.toFixed(6)}; vec2 mid = vec2(sin(a), cos(a))*${MID.toFixed(2)}; float k = vOn*uLit;
          transformed.xy = mix(mid, transformed.xy, 1. + .11*k) + normalize(mid)*.02*k; transformed.z += .13*k; }`,
      fragment: 'uniform float uLit; varying float vSlot; varying float vOn; varying float vEdge; varying vec3 vOP;',
    },
    colorGLSL: /* glsl */ `${color}
      if (vSlot > -.5) {
        float grey = dot(diffuseColor.rgb, vec3(.3,.59,.11));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(grey), diffuseColor.rgb, .6)*vec3(.50,.44,.60), uLit*(1.-vOn));
        totalEmissiveRadiance += diffuseColor.rgb*vOn*uLit*.34;
      } else if (vSlot < -1.5) {
        float w = pow(.5+.5*sin(atan(vOP.y, vOP.x)*9. + uTime*3.), 3.);
        totalEmissiveRadiance += diffuseColor.rgb*mix(.15 + .7*w, 1.1, uLit);
      }`,
  });
  m.transparent = true; m.fog = false;
  const base = m.onBeforeCompile, key = m.customProgramCacheKey();
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r); Object.assign(s.uniforms, glow);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'if (vEdge > .5) outgoingLight = diffuseColor.rgb*.8;\n#include <opaque_fragment>');
  };
  m.customProgramCacheKey = () => `rad${key}`;
  return m;
}

export const WHEEL_MAT = {
  /** Zeeglas: een waaier van zachte ribbels als in een schelp, met een glimlicht langs de bovenkant van elk vak. */
  glass: skin(0.1, 0, 0.35, 0.14, /* glsl */ `{ float r = length(vOP.xy), rib = cos(atan(vOP.x, vOP.y)*45.);
      diffuseColor.rgb *= 1. + .07*rib*smoothstep(.3,.6,r) + .06*(vn(vOP.xy*6.)-.5);
      diffuseColor.rgb = max(vec3(0.), mix(vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), diffuseColor.rgb, 1.28))*.9;
      vec3 N = normalize(vWN); float nv = dot(N, normalize(cameraPosition - vWP));
      totalEmissiveRadiance += (vec3(.5) + diffuseColor.rgb*.5)*smoothstep(.30,.75,N.y)*smoothstep(1.,.86,nv)*.30; }`),
  /** Parelmoer en glazuur: lichte tinten krijgen een weerschijn die met de kijkhoek meeschuift. */
  glaze: skin(0.18, 0, 0.3, 0.08, /* glsl */ `{ float pale = smoothstep(.55,.85, min(diffuseColor.r, min(diffuseColor.g, diffuseColor.b)));
      float veil = dot(normalize(vWN), normalize(cameraPosition-vWP))*1.3 + vn(vOP.xy*3.4)*.7;
      diffuseColor.rgb = mix(max(vec3(0.), mix(vec3(dot(diffuseColor.rgb, vec3(.3,.59,.11))), diffuseColor.rgb, 1.3))*.92, diffuseColor.rgb*(vec3(.86,.83,.87) + vec3(.16,.15,.15)*cos(6.2832*(veil + vec3(.02,.36,.68)))), pale); }`),
  /** Bladgoud: amberen schaduw en een warm hart, zodat het ook tegen parelmoer afsteekt. */
  gold: skin(0.24, 0.85, 0.4, 0.2, /* glsl */ `{ vec3 V = normalize(cameraPosition-vWP); float nv = saturate(dot(normalize(vWN), V)), up = normalize(vWN).y*.5+.5;
      diffuseColor.rgb = mix(vec3(.74,.27,.015), vec3(1.,.66,.10), smoothstep(.12,.72,up))*mix(.66, 1.08, smoothstep(.1,.8,nv)); }`),
};

type Kind = 'glass' | 'glaze' | 'gold';
type Parts = Record<Kind, BufferGeometry[]>;
const empty = (): Parts => ({ glass: [], glaze: [], gold: [] });
const GOLD = [PAL.gold[0], PAL.gold[2]] as const;

/** Hoort bij vak `slot`; een kwart erbij betekent omlijning, die de shader egaal laat. */
function tag(g: BufferGeometry, vak: number) { const slot = vak + (g.userData.edge ? 0.25 : 0); g.setAttribute('slot', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(slot), 1)); return g; }
const plate = (H: number, q: number) => (r: number): [number, number] => { const e = Math.exp(-r * q); return [H * (1 - e), H * q * e]; };
const torus = (R: number, r: number, p: V3 = [0, 0, 0], seg = 24, side = 8, flat = 1) => part(new TorusGeometry(R, r, side, seg), GOLD[0], GOLD[1], { p, s: [1, 1, flat] });

/** Omtrek van een vak, `round` naar binnen; `grow` van de ballon rondt de hoeken bij het uitdijen vanzelf af. */
function wedge(round: number): Shape {
  const inset = 0.013 + round, a = SLOT / 2, s = new Shape(), n = 14;
  const edge = (r: number) => a - Math.asin(inset / r);
  for (let i = 0; i <= n; i++) { const R = GLASS - round, q = -edge(R) + 2 * edge(R) * i / n, x = Math.sin(q) * R, y = Math.cos(q) * R; if (i) s.lineTo(x, y); else s.moveTo(x, y); }
  for (let i = 0; i <= 4; i++) { const R = HUB + round, q = edge(R) - 2 * edge(R) * i / 4; s.lineTo(Math.sin(q) * R, Math.cos(q) * R); }
  s.closePath();
  return s;
}

/** Plak zeeglas, rechtop getekend. De vorm is voor elk vak dezelfde, dus de kleur komt er pas in `slice` in. */
function blank(): BufferGeometry {
  const round = 0.045;
  return balloon([wedge(round)], { step: 0.023, grow: round, tint: new Color(), z: 0.02, depth: 0.05, profile: plate(0.095, 6),
    // Rood = afstand tot de naaf, groen = nabijheid van de rand
    color: (x, y, r, c) => { c.setRGB(Math.min(1, Math.max(0, (Math.hypot(x, y) - HUB) / (GLASS - HUB))), Math.exp(-r * 22), 0); } });
}
function slice(from: BufferGeometry, tones: readonly number[]): BufferGeometry {
  const stops = tones.map((c) => new Color(c));
  return paint(from.clone(), (_, c) => { const k = c.r * 1.5, edge = c.g, i = k < 1 ? 0 : 1; c.lerpColors(stops[i], stops[i + 1], k - i).lerp(stops[2], 0.45 * edge); });
}

/** Gouden lijst om het winnende vak, met het midden van het vak in de oorsprong. */
function frame(): BufferGeometry {
  const round = 0.045, gold = new Color(PAL.gold[1]);
  return tag(balloon([wedge(round)], { step: 0.019, grow: round + 0.03, tint: new Color(), depth: 0.05, profile: plate(0.03, 40), color: (_x, _y, _r, c) => { c.copy(gold); } }).translate(0, -MID, 0), -1);
}

/** Ballonvorm van een lettervorm of omtrek: parelmoeren voorkant op een donkere rand in de vakkleur, met een gouden bies. */
function puffed(shapes: Shape[], deep: number, face: readonly [number, number], at: { x: number; y: number }, o: Parts, h: number, soft = 0) {
  const tint = new Color(), lo = new Color(face[0]), hi = new Color(face[1]), dark = new Color(deep);
  o.glaze.push(balloon(shapes, { step: 0.015, grow: soft, tint, z: 0.125, profile: (r) => [r * 0.62, 0.62], color: (_x, y, _r, c) => { c.lerpColors(lo, hi, Math.min(1, Math.max(0, y / h))); } }).translate(-at.x, at.y, 0));
  const edge = balloon(shapes, { step: 0.018, grow: soft + 0.03, tint, z: 0.105, depth: 0.03, profile: plate(0.012, 60), color: (_x, _y, _r, c) => { c.copy(dark); } }).translate(-at.x, at.y, 0);
  edge.userData = { edge: true }; o.glaze.push(edge);
}

/** Donkere omlijning: dezelfde vorm iets uitgedijd en binnenstebuiten, zodat alleen de rand eromheen zichtbaar blijft. */
function outlined(g: BufferGeometry, deep: number, by = 0.017): BufferGeometry[] {
  const hull = g.clone(), p = hull.attributes.position, n = hull.attributes.normal, i = hull.index!, c = new Color(deep);
  for (let k = 0; k < p.count; k++) { p.setXYZ(k, p.getX(k) + n.getX(k) * by, p.getY(k) + n.getY(k) * by, p.getZ(k) + n.getZ(k) * by); c.toArray(hull.attributes.color.array, k * 3); }
  for (let k = 0; k < i.count; k += 3) { const a = i.getX(k); i.setX(k, i.getX(k + 1)); i.setX(k + 1, a); }
  // Een nieuw object: klonen van een geometrie delen hun userData.
  hull.userData = { edge: true };
  return [g, hull];
}

const PEARL = [PAL.shell, 0xffffff] as const;

/** Cijfer met de hand van de titelletters. */
function digit(n: number, deep: number, o: Parts) {
  const size = 0.54, shapes = font.generateShapes(String(n), size), pts = shapes.flatMap((s) => s.getPoints(8)), xs = pts.map((p) => p.x), ys = pts.map((p) => p.y);
  const y0 = Math.min(...ys), h = Math.max(...ys) - y0;
  puffed(shapes, deep, PEARL, { x: (Math.min(...xs) + Math.max(...xs)) / 2, y: 0.635 - y0 - h / 2 }, o, h);
}

const die = (size: number, faces: readonly number[], deep: number, p: V3, r: V3) => {
  const make = (f: readonly number[]) => part(miniDie(size, f, [PAL.shell, 0xffffff], PAL.plum), 0, 0, { keepColor: true, p, r });
  return [make(faces), outlined(make([]), deep)[1]];
};

/** Twee dobbelstenen naast elkaar: gooi er twee. */
function twoDice(deep: number, o: Parts) {
  o.glaze.push(...die(0.215, [5, 1, 4], deep, [-0.085, 0.555, 0.2], [0.42, 0.5, 0.14]), ...die(0.215, [3, 2, 6], deep, [0.095, 0.72, 0.18], [0.42, -0.5, -0.14]));
}

/** Eén dobbelsteen met een pijl die terugdraait. */
function backDie(deep: number, o: Parts) {
  o.glaze.push(...die(0.22, [3, 2, 5], deep, [0.005, 0.575, 0.2], [0.42, -0.5, -0.06]));
  const R = 0.205, from = 0.05, to = Math.PI * 0.86, pts = Array.from({ length: 9 }, (_, i) => { const a = from + (to - from) * i / 8; return [Math.cos(a) * R, 0.605 + Math.sin(a) * R * 1.02, 0.14] as V3; }), end = pts[8];
  for (const g of [sweep(pts, (t) => 0.034 * Math.min(1, 0.55 + t * 6), { colors: [PAL.gold[1], PAL.gold[2]], seg: 26, rad: 10 }), part(new ConeGeometry(0.08, 0.13, 20), PAL.gold[2], PAL.gold[1], { p: [end[0] - 0.012, end[1] - 0.04, 0.14], r: [0, 0, Math.PI - 0.42] })]) {
    const [body, edge] = outlined(g, deep); o.gold.push(body); o.glaze.push(edge);
  }
}

/** Gekruiste zwaarden: één tegen één. */
function swords(deep: number, o: Parts) {
  for (const s of [-1, 1]) {
    const one = (g: BufferGeometry) => outlined(part(g, 0, 0, { keepColor: true, p: [0, 0.6, s > 0 ? 0.2 : 0.14], r: [0, 0, s * 0.62] }), deep);
    const gold = (g: BufferGeometry) => { const [body, edge] = one(g); o.gold.push(body); o.glaze.push(edge); };
    o.glaze.push(...one(sweep([[0, -0.1, 0], [0, 0.08, 0], [0, 0.265, 0]], (t) => 0.05 * Math.min(1, (1 - t) * 4) ** 0.7, { colors: [0xe9dcf4, 0xffffff], h: 0.5, seg: 20, rad: 8 })));
    o.glaze.push(...one(part(new CylinderGeometry(0.026, 0.026, 0.1, 12), PAL.lagoon[0], PAL.lagoon[1], { p: [0, -0.165, 0] })));
    gold(sweep([[-0.095, -0.085, 0], [0, -0.112, 0], [0.095, -0.085, 0]], (t) => 0.023 + 0.012 * Math.abs(2 * t - 1), { colors: [PAL.gold[1], PAL.gold[2]], rad: 8 })); gold(orb([0, -0.225, 0], 0.036, PAL.gold[1], PAL.gold[2], 2));
  }
}

/** Vier pionnen onder een ster: iedereen tegen iedereen. */
function crowd(deep: number, o: Parts) {
  const pawn = (x: number, y: number, z: number, s: number, lo: number, hi: number) => o.glaze.push(
    ...outlined(merge([lathe([[0.42, 0], [0.44, 0.12], [0.3, 0.5], [0.17, 0.85], [0, 0.95]], [lo, hi], { seg: 18, rows: 8, p: [x, y, z], s }), orb([x, y + 1.08 * s, z], 0.32 * s, lo, hi, 3)]), deep));
  pawn(-0.158, 0.59, 0.1, 0.17, 0x0f86d0, 0x63d4ff); pawn(0.158, 0.59, 0.1, 0.17, 0x159048, 0x8fe86a);
  pawn(-0.074, 0.46, 0.2, 0.2, 0xf08a00, 0xffe04a); pawn(0.074, 0.46, 0.2, 0.2, 0x5a2cc4, 0xb48cff);
  const star = new Shape();
  for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, R = i % 2 ? 0.04 : 0.09; if (i) star.lineTo(Math.sin(a) * R, Math.cos(a) * R); else star.moveTo(0, R); }
  puffed([star], deep, [PAL.gold[1], 0xfff3a0], { x: 0, y: 0.782 }, o, 0.09, 0.012);
}

const icon = (s: WheelSlot, deep: number, o: Parts) => (s.kind === 'steps' ? digit(s.steps, deep, o) : { double: twoDice, back: backDie, duel: swords, party: crowd }[s.kind](deep, o));

function disc(): Record<Kind, BufferGeometry> {
  const all = empty(), glass = blank();
  WHEEL.forEach((s, i) => {
    const own = empty(); own.glass.push(slice(glass, TONES[i])); icon(s, mix(TONES[i][0], 0x2c0f45, 0.5), own);
    for (const k of ['glass', 'glaze', 'gold'] as const) for (const g of own[k]) all[k].push(tag(g.rotateZ(-i * SLOT), i));
  });
  const { glaze, gold } = all, base = (g: BufferGeometry, slot = -1) => tag(g, slot);
  // Gouden bodem en biezen tussen de vakken
  gold.push(base(part(new CylinderGeometry(0.93, 0.93, 0.05, 72), PAL.gold[0], PAL.gold[1], { r: [Math.PI / 2, 0, 0], p: [0, 0, -0.02], sharp: true })));
  // Velg van parelmoer tussen twee gouden randen
  glaze.push(base(part(new TorusGeometry(PIN, 0.094, 18, 108), PAL.rose[2], 0xffffff, { s: [1, 1, 0.82], p: [0, 0, 0.012] })));
  gold.push(base(torus(GLASS + 0.008, 0.019, [0, 0, 0.055], 96, 10)), base(torus(PIN + 0.093, 0.021, [0, 0, 0.012], 108, 10)));
  for (let i = 0; i < WHEEL.length; i++) {
    const turn = (g: BufferGeometry) => g.rotateZ(-i * SLOT);
    const bar = part(new CylinderGeometry(0.012, 0.012, GLASS - HUB, 10), GOLD[1], GOLD[1], { p: [0, (GLASS + HUB) / 2, 0.052] }).rotateZ(SLOT / 2);
    gold.push(base(turn(bar)));
    // Pin met parel op elke grens
    const px = -Math.sin(SLOT / 2) * PIN, py = Math.cos(SLOT / 2) * PIN;
    gold.push(base(turn(torus(0.047, 0.015, [px, py, 0.09]))));
    glaze.push(base(turn(orb([px, py, 0.105], 0.046, PAL.shell, 0xffffff, 3))));
    // Lampjes ertussen
    for (const q of [-0.25, 0, 0.25]) {
      const x = Math.sin(q * SLOT) * PIN, y = Math.cos(q * SLOT) * PIN;
      gold.push(base(turn(torus(0.024, 0.008, [x, y, 0.086], 16, 6))));
      glaze.push(base(turn(orb([x, y, 0.088], [0.023, 0.023, 0.017], (q ? PAL.coral : PAL.lagoon)[0], (q ? PAL.coral : PAL.lagoon)[1], 1)), -2));
    }
  }
  // Schulprand achter de velg
  for (let i = 0; i < 27; i++) {
    const a = i / 27 * TAU, tone = i % 3 === 0 ? PAL.coral : i % 3 === 1 ? PAL.rose : PAL.apricot;
    glaze.push(base(orb([0, 1.09, -0.05], [0.112, 0.085, 0.05], tone[1], tone[2], 2).rotateZ(-a - SLOT / 6)));
  }
  // Naaf: schelpenroos met een parel in goud
  gold.push(base(torus(HUB - 0.004, 0.024, [0, 0, 0.055], 60, 10)));
  glaze.push(base(put(lathe([[0.225, 0], [0.21, 0.06], [0.13, 0.115], [0.05, 0.11], [0, 0.11]], [PAL.coral[1], PAL.coral[2], PAL.shell, 0xffffff], { seg: 108, rows: 14, lobes: 9, depth: 0.12, ribs: (v) => 1 - v }), { r: [Math.PI / 2, 0, 0], p: [0, 0, 0.03] })));
  gold.push(base(torus(0.092, 0.017, [0, 0, 0.142], 36)));
  glaze.push(base(orb([0, 0, 0.145], [0.086, 0.086, 0.07], PAL.rose[2], 0xffffff, 6)));
  return { glass: merge(all.glass), glaze: merge(glaze), gold: merge(gold) };
}

/** Wijzer van koraal: een druppel met een parel, het draaipunt in de oorsprong. */
function pointer(): { glaze: BufferGeometry; gold: BufferGeometry } {
  const s = new Shape(), r = 0.115, tip = -0.34; s.moveTo(0, tip);
  s.bezierCurveTo(0.03, tip + 0.1, r, -0.13, r, 0); s.bezierCurveTo(r, r * 0.56, r * 0.56, r, 0, r); s.bezierCurveTo(-r * 0.56, r, -r, r * 0.56, -r, 0); s.bezierCurveTo(-r, -0.13, -0.03, tip + 0.1, 0, tip);
  const tint = new Color(), lo = new Color(0xc41a42), hi = new Color(0xff5a5f), g0 = new Color(GOLD[0]), g1 = new Color(GOLD[1]), up = (y: number) => (y - tip) / (r - tip);
  const face = balloon([s], { step: 0.012, tint, z: 0.03, profile: (q) => [q * 0.8, 0.8], color: (_x, y, _r, c) => { c.lerpColors(lo, hi, up(y)); } });
  const rim = balloon([s], { step: 0.014, grow: 0.024, tint, z: 0.01, depth: 0.03, profile: plate(0.016, 50), color: (_x, y, _r, c) => { c.lerpColors(g0, g1, up(y)); } });
  return { glaze: tag(merge([face, orb([0, 0, 0.09], [0.056, 0.056, 0.045], PAL.shell, 0xffffff, 5)]), -1), gold: tag(merge([rim, torus(0.06, 0.014, [0, 0, 0.088], 30)]), -1) };
}

/** Vast ornament boven de velg: jakobsschelp met aan weerszijden bloesem en blad. */
function crest(): { glaze: BufferGeometry; gold: BufferGeometry } {
  const glaze = [scallop(0.3, [PAL.pearl, PAL.mint[2], PAL.mint[1], PAL.lagoon[1]], [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[1]], { ribs: 9, seg: 72, rows: 8, bowl: 0.3, p: [0, 1.12, 0.03], r: [0.1, 0, 0] })];
  for (const s of [-1, 1]) {
    for (const [a, l] of [[0.1, 0.25], [-0.42, 0.2]]) glaze.push(put(put(petal(l, 0.06, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 8, thick: 0.02, droop: 0.02, rib: 0.008 }), { r: [Math.PI / 2, 0, 0] }).rotateZ(a), { s: [s, 1, 1], p: [s * 0.17, 1.13, 0.07] }));
    glaze.push(blossom(0.115, PAL.rose, [PAL.gold[1], PAL.gold[2]], { n: 7, p: [s * 0.2, 1.155, 0.09], r: [Math.PI / 2, 0, 0] }), blossom(0.07, [PAL.lilac[1], PAL.lilac[2], PAL.pearl], [PAL.gold[1], PAL.gold[2]], { n: 6, p: [s * 0.31, 1.095, 0.1], r: [Math.PI / 2, s * 0.2, 0] }));
  }
  return { glaze: tag(merge(glaze), -1), gold: tag(merge([torus(0.03, 0.012, [0, 1.44, 0.05]), orb([0, 1.435, 0.06], 0.034, PAL.gold[1], PAL.gold[2], 3)]), -1) };
}

let built: { disc: ReturnType<typeof disc>; pointer: ReturnType<typeof pointer>; crest: ReturnType<typeof crest>; frame: BufferGeometry } | undefined;
/** Eén keer gebouwd en daarna door elke wedstrijd hergebruikt. */
export const wheelModel = () => (built ??= { disc: disc(), pointer: pointer(), crest: crest(), frame: frame() });
