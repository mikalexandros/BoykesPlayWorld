import { Bone, Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Vector3 } from 'three';
import { audio } from '../core/audio';
import { reducedMotion } from '../core/settings';
import { merge } from './geo';
import { STAGE, type Kit } from './kit';
import { clay } from './materials';
import { assemble, frame, Plates } from './motion/works';
import { lifebuoy, mooring, surfboard } from './places/zee/steiger';
import { barrel, BEAM, BLUE, crate, CREAM, enamel, IRON, PILE, post, RED, rope as line, shade, TEAL, WHITE, WOOD, YELLOW } from './props';
import { TAU, V } from './sculpt';
import { disc, Joiner, rounded, spot, type Fit, type Label } from './joiner';

/** Bovenkant van de steiger. Alles hieronder telt vanaf STAGE op deze hoogte: x naar rechts, z naar de kijker, het open water ligt aan -z. */
export const DECK = 1.74;
export const onDeck = (x: number, z: number): Vector3 => V(STAGE.x + x, DECK, STAGE.z + z);

/** Voorkant van de strandbar, waar de rij begint. */
export const BAR = onDeck(4.6, -4.15);

const PLANKS = [0xf3e9dd, 0xebd3b5, 0xf8f3eb, 0xeed8bd], GOLD = 0xe8b13c;
const PAINT = clay({ sway: true, rim: 0.28, colorGLSL: '' });
const INK = '#22334e', FACE = '"Cherry Bomb One", "Arial Rounded MT Bold", sans-serif', SLICES = 10, SLICE = TAU / SLICES;

const SHEET = {
  name: { x: 0, y: 0, w: 1024, h: 256, draw: (g, w, h) => {
    enamel('', '#2a87d3')(g, w, h); g.fillStyle = '#fffaf0'; g.font = `196px ${FACE}`; g.fillText('Boykes', 0, 8);
  } },
  // Het schijfblad: blauw en wit om en om, met één rood vak en één gouden
  wheel: { x: 0, y: 256, w: 640, h: 640, draw: (g, w) => {
    const r = w / 2;
    for (let i = 0; i < SLICES; i++) {
      const a = i * SLICE - Math.PI / 2, [fill, ink] = i === 4 ? ['#e65545', '#fffaf0'] : i === 9 ? ['#e8b13c', INK] : i % 2 ? ['#fffaf0', '#2a87d3'] : ['#2a87d3', '#fffaf0'];
      g.fillStyle = fill; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, r, a - SLICE / 2, a + SLICE / 2); g.fill(); g.strokeStyle = '#fffaf0'; g.lineWidth = 7; g.stroke();
      g.save(); g.rotate(i * SLICE); g.fillStyle = ink; g.font = `${i === 9 ? 104 : 122}px ${FACE}`; g.fillText(`${i + 1}`, 0, -r * 0.7); g.restore();
    }
  } },
  bar: { x: 640, y: 256, w: 384, h: 112, draw: enamel('Strandbar', '#2a87d3') },
  poster: { x: 640, y: 368, w: 256, h: 384, draw: (g, w, h) => {
    g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#e65545'; g.fillRect(-w / 2, h / 2 - 92, w, 92);
    // Een waterijsje met een hap eruit
    g.fillStyle = '#d3af82'; g.beginPath(); g.roundRect(-13, 44, 26, 62, 12); g.fill();
    for (const [y, hex] of [[-160, '#e65545'], [-92, '#fbd6cf'], [-24, '#2a87d3']] as const) { g.save(); g.beginPath(); g.roundRect(-64, -160, 128, 212, [64, 64, 18, 18]); g.clip(); g.fillStyle = hex; g.fillRect(-64, y, 128, 80); g.restore(); }
    g.fillStyle = '#fffaf0'; for (const [x, y] of [[62, -138], [34, -160], [70, -106]]) { g.beginPath(); g.arc(x, y, 25, 0, 7); g.fill(); }
    g.font = `64px ${FACE}`; g.fillText('IJs!', 0, h / 2 - 42);
  } },
} satisfies Record<string, Label>;

const HUB = { x: -4.75, y: 4.35, z: -6.9 }, RIM = 1.62, HOOP = 1.95, CALM = 0.22;
/** Het grote rad van de haven. Het draait altijd een beetje, en krijgt een zwieper als er iemand vertrekt of erop tikt. */
export const rad = {
  bone: new Bone(), clapper: new Group(), speed: CALM, center: onDeck(HUB.x, HUB.z).setY(DECK + HUB.y),
  spin() { if (!reducedMotion()) this.speed = 13; },
  /** Laat het in een paar tellen uitdraaien. Elke pin tikt de wijzer even opzij. */
  turn(dt: number) {
    const before = this.bone.rotation.z; this.speed = reducedMotion() ? 0 : CALM + (this.speed - CALM) * Math.exp(-dt * 0.75); this.bone.rotation.z -= this.speed * dt;
    const hit = Math.floor(before / SLICE + 0.5) !== Math.floor(this.bone.rotation.z / SLICE + 0.5);
    this.clapper.rotation.z = hit ? -Math.min(0.5, 0.12 + this.speed * 0.05) : this.clapper.rotation.z * Math.exp(-dt * 14);
    if (hit && this.speed > 1.2) audio.play('tick', this.speed / 13);
  },
};

const CORD = new Color(CREAM), LEAF = new Color(0x4a9957), GILT = new Color(GOLD);

/** Steiger op palen boven het water, met een voorplein tot op het eiland. */
function deck(j: Joiner) {
  for (let i = 0; i < 16; i++) {
    const x = i - 8, front = Math.abs(x) <= 4, cut = front ? -2.9 - (i % 3) * 0.55 : -3.05 - (i * 7 % 3) * 0.04, tone = PLANKS[(i * 5 + (i >> 2)) % 4];
    j.block(0.95, 0.16, cut + 9, tone, { x, y: -0.08, z: (cut - 9) / 2 }, 0.035);
    if (front) { const end = 3.32 + (i * 5 % 3) * 0.05; j.block(0.95, 0.16, end - cut - 0.05, PLANKS[(i * 3 + 1) % 4], { x, y: -0.08, z: (end + cut + 0.05) / 2 }, 0.035); }
    // Twee spijkers per plankeind
    for (const z of front ? [cut - 0.2, cut + 0.26, 3.05, -7.6] : [cut - 0.2, -7.6]) for (const s of [-0.26, 0.26]) j.slab(disc(0.035, 7), 0.02, 0xa07d51, { x: x + s, y: 0.002, z, rx: -Math.PI / 2 }, 0.006);
  }
  j.block(15.8, 0.1, 5.7, 0x836642, { x: -0.5, y: -0.2, z: -6.05 }); j.block(8.8, 0.1, 6.3, 0x836642, { y: -0.2 });
  j.block(9.24, 0.36, 0.26, BEAM, { y: -0.36, z: 3.12 }); for (const s of [-4.5, 4.5]) j.block(0.24, 0.36, 6.3, BEAM, { x: s, y: -0.36 });
  for (const z of [-3.2, -8.8]) j.block(16.3, 0.36, 0.26, BEAM, { x: -0.5, y: -0.36, z }); for (const x of [-8.5, 7.5]) j.block(0.26, 0.36, 5.6, BEAM, { x, y: -0.36, z: -6 });
  for (const x of [-8.1, -4.9, -1.7, 1.5, 4.7, 7.1]) for (const z of [-8.5, -3.6]) if (z < -5 || Math.abs(x) > 4.6) j.turned([[0.32, -6], [0.32, -1.7], [0.29, -1.5], [0.27, -0.4]], [0x6c433f, PILE], { x, z });
}

const rope = (j: Joiner, a: Vector3, b: Vector3, sag: number) => { const at = (t: number) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)); j.tube(at, () => 0.028, () => CORD, 10, 5, (_, t) => 0.1 * 4 * t * (1 - t)); return at; };
/** Slinger met dikke vlaggetjes. */
function bunting(j: Joiner, a: Vector3, b: Vector3, sag: number, n: number, first = 0) {
  const at = rope(j, a, b, sag), yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = at(t), q = at(t + 0.01), tilt = Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)); j.slab([[0.23, 0], [-0.23, 0], [0, -0.52]], 0.05, [RED, WHITE, BLUE, WHITE, TEAL][(i + first) % 5], { x: p.x, y: p.y, z: p.z, ry: yaw, rz: tilt, rx: 0.08 }, 0.012, 0.1 * 4 * t * (1 - t) + 0.03); }
}

/** Reuzenijsje op het dak: een wafel met twee bollen en een kers. */
function cone(j: Joiner, f: Fit) {
  const waffle = 0xdda75f, blob = (x: number, y: number, z: number, r: number, hex: number) => j.turned(Array.from({ length: 9 }, (_, i) => { const a = -Math.PI / 2 + i / 8 * Math.PI; return [Math.cos(a) * r, Math.sin(a) * r] as [number, number]; }), [shade(hex, 0.9), hex, hex, shade(hex, 1.06)], { x, y, z }, 18);
  j.at(f, () => {
    j.turned([[0.06, -0.2], [0.28, 0.45], [0.46, 1.05], [0.52, 1.06], [0.52, 1.22], [0.42, 1.24], [0, 1.2]], [shade(waffle, 0.82), waffle, shade(waffle, 1.08), waffle], {}, 16);
    for (const y of [0.3, 0.62, 0.92]) j.turned([[0.09 + y * 0.36, y - 0.035], [0.13 + y * 0.36, y], [0.09 + y * 0.375, y + 0.035]], shade(waffle, 0.78), {}, 16);
    blob(0, 1.52, 0, 0.55, WHITE); for (let i = 0; i < 6; i++) blob(Math.cos(i * TAU / 6) * 0.42, 1.27, Math.sin(i * TAU / 6) * 0.42, 0.17, WHITE);
    blob(0.05, 2.12, 0, 0.44, 0xf0887b); blob(0.1, 2.62, 0, 0.16, RED); j.tube((t) => V(0.1 + t * 0.12, 2.75 + t * 0.24, 0), () => 0.025, () => LEAF, 6, 6);
  });
}

/** Strandbar: roomwitte hut met rood dak, gestreepte luifel en een toonbank op kinderhoogte. */
function bar(j: Joiner, p: Plates) {
  const at: Fit = { x: 5.2, z: -5.5, ry: -0.42 };
  j.at(at, () => {
    j.block(3.5, 0.34, 2.7, IRON, { y: 0.17 }); j.block(3.2, 2.5, 2.4, CREAM, { y: 1.5 }, 0.08);
    for (const x of [-1.56, 1.56]) for (const z of [-1.16, 1.16]) j.block(0.26, 2.5, 0.26, WHITE, { x, y: 1.5, z });
    // Raam met donkere binnenkant, kozijn en toonbank
    j.block(2.1, 1.16, 0.1, 0x325c7e, { x: 0, y: 1.72, z: 1.2 }); for (const x of [-0.56, 0.1, 0.62]) j.block(0.42, 0.26 + Math.abs(x) * 0.3, 0.06, x < 0 ? YELLOW : x > 0.5 ? TEAL : RED, { x, y: 1.3 + Math.abs(x) * 0.15, z: 1.26 });
    for (const x of [-1.1, 1.1]) j.block(0.16, 1.3, 0.2, WHITE, { x, y: 1.72, z: 1.26 }); j.block(2.36, 0.16, 0.2, WHITE, { y: 2.34, z: 1.26 });
    j.block(2.6, 0.16, 0.62, WOOD, { y: 1.12, z: 1.42 }, 0.05); for (const x of [-0.95, 0.95]) j.block(0.14, 0.34, 0.34, WHITE, { x, y: 0.9, z: 1.36 });
    // Twee glazen sap met een rietje
    for (const [x, hex] of [[0.45, 0xf0a33a], [0.8, RED]] as const) { j.turned([[0.09, 0], [0.12, 0.24], [0.12, 0.24], [0.14, 0.34], [0.1, 0.32], [0, 0.3]], [hex, hex, WHITE], { x, y: 1.2, z: 1.5 }); j.block(0.03, 0.3, 0.03, WHITE, { x: x + 0.05, y: 1.6, z: 1.5, rz: -0.3 }, 0.01); }
    // Luifel: zeven dikke banen
    for (let i = 0; i < 7; i++) { const c = i % 2 ? WHITE : BLUE, x = (i - 3) * 0.43; j.block(0.425, 0.1, 1.1, c, { x, y: 2.52, z: 1.66, rx: 0.42 }, 0.03); j.block(0.425, 0.3, 0.09, c, { x, y: 2.2, z: 2.17 }, 0.03); }
    // Zadeldak met drie rijen dikke pannen per kant
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
      const k = r * 0.5 + 0.3; j.block(0.82, 0.16, 0.66, (i + r) % 3 ? RED : 0xd94838, { x: (i - 2) * 0.8 + (r % 2 ? 0.06 : -0.06), y: 3.78 - k * 0.62 + (i % 2) * 0.02, z: s * (k * 1.02), rx: s * 0.6 }, 0.06);
    }
    j.block(4.2, 0.24, 0.3, WHITE, { y: 3.82 }, 0.07);
    for (const x of [-1.62, 1.62]) j.slab([[1.24, 2.66], [0, 3.66], [-1.24, 2.66]], 0.16, CREAM, { x, ry: Math.PI / 2 }, 0.03);
    cone(j, { x: 1.05, y: 3.72, z: 0.5, rz: -0.16, rx: 0.1 });
    // Reddingsboei aan de zijwand
    lifebuoy(j, { x: -1.66, y: 1.72, z: -0.1, ry: -Math.PI / 2 }, 0.44);
    j.slab(rounded(2.5, 0.72, 0.14), 0.12, WHITE, { y: 3.02, z: 1.9, rx: -0.1 }, 0.03);
  });
  p.put(SHEET.bar, rounded(2.36, 0.6, 0.1), spot(at, { y: 3.02, z: 1.9, rx: -0.1 }, { z: 0.068 }));
  p.put(SHEET.poster, rounded(0.72, 1.06, 0.03), spot(at, { x: -1.61, y: 1.7, z: 0.86, ry: -Math.PI / 2 }, { z: 0.02 }));
}

/** Bekertje met twee oren, `s` hoog. */
function cup(j: Joiner, f: Fit, s: number) {
  j.at(f, () => {
    j.turned([[0.34, 0], [0.34, 0.12], [0.16, 0.2], [0.09, 0.36], [0.24, 0.5], [0.42, 0.72], [0.46, 1], [0.5, 1.02], [0.4, 1.02], [0.34, 0.8], [0, 0.7]].map(([r, y]) => [r * s, y * s] as [number, number]), [shade(GOLD, 0.8), GOLD, shade(GOLD, 0.86), GOLD, 0xf6cb62, shade(GOLD, 0.7)], {}, 20);
    for (const x of [-1, 1]) j.tube((t) => { const a = t * Math.PI; return V(x * (0.4 + Math.sin(a) * 0.24) * s, (0.72 + Math.cos(a) * 0.2) * s, 0); }, () => 0.05 * s, () => GILT, 12, 7);
  });
}

/** Het rad: een rode hoepel met lampjes op een gestreepte paal. Wat draait, zit op het bot van `rad`. */
function wheel(kit: Kit, j: Joiner, p: Plates) {
  const { x, y, z } = HUB;
  for (const s of [-1, 1]) { j.block(0.3, 2.9, 0.3, WHITE, { x: x + s * 0.62, y: 1.4, z: z - 0.2, rz: s * 0.2 }, 0.06); j.block(0.36, 0.5, 0.36, RED, { x: x + s * 0.81, y: 0.5, z: z - 0.2, rz: s * 0.2 }, 0.06); }
  j.block(2.5, 0.26, 0.9, BLUE, { x, y: 0.13, z: z - 0.1 }, 0.07); j.block(1.1, 0.24, 0.26, BLUE, { x, y: 1.5, z: z - 0.2 }, 0.05);
  j.at({ x, y, z }, () => {
    j.slab(disc(HOOP + 0.09, 48), 0.2, 0x24334c, { z: -0.24 }, 0.05); j.slab(disc(HOOP, 48), 0.36, RED, { z: -0.04 }, 0.1); j.slab(disc(RIM + 0.06, 48), 0.38, WHITE, { z: -0.03 }, 0.03);
    j.slab(disc(RIM, 40), 0.1, BLUE, { z: -0.36 }, 0.04); j.slab(disc(0.5, 24), 0.16, WHITE, { z: -0.4 }, 0.05);
    j.block(0.7, 0.22, 0.5, WHITE, { y: HOOP + 0.12, z: -0.05 }, 0.06); cup(j, { y: HOOP + 0.22, z: -0.05 }, 0.72);
  });
  // De schijf zelf: opdruk, gouden pinnen en een dikke naaf
  rad.bone.clear(); rad.clapper.clear();
  const face = new Joiner(), pin: [number, number][] = [[0.085, 0], [0.085, 0.1], [0.05, 0.15], [0, 0.16]];
  face.slab(disc(RIM, 48), 0.1, WHITE, { z: 0.16 }, 0.03); for (let i = 0; i < SLICES; i++) { const a = (i + 0.5) * SLICE; face.turned(pin, GOLD, { x: Math.sin(a) * RIM * 0.92, y: Math.cos(a) * RIM * 0.92, z: 0.21, rx: Math.PI / 2 }, 10); }
  face.turned([[0.36, 0], [0.36, 0.1], [0.3, 0.16], [0.24, 0.16], [0.2, 0.24], [0, 0.28]], [GOLD, GOLD, RED, RED], { z: 0.21, rx: Math.PI / 2 }, 24);
  rad.bone.add(new Mesh(face.build(), PAINT)); rad.bone.position.copy(rad.center); p.on(rad.bone).put(SHEET.wheel, disc(RIM - 0.02, 48), spot({ z: 0.216 }));
  // De wijzer hangt los aan de hoepel en veert mee met elke pin
  const clap = new Joiner(); clap.slab([[0.24, 0.16], [0, 0.26], [-0.24, 0.16], [-0.06, -0.42], [0, -0.48], [0.06, -0.42]], 0.12, GOLD, {}, 0.035); clap.slab(disc(0.1, 14), 0.18, WHITE, { y: 0.08 }, 0.03);
  rad.clapper.add(new Mesh(clap.build(), PAINT)); rad.clapper.position.copy(rad.center).add(V(0, HOOP - 0.14, 0.32)); kit.scene.add(rad.clapper);
  return merge(Array.from({ length: 20 }, (_, i) => { const a = (i + 0.5) * TAU / 20, r = (RIM + HOOP) / 2 + 0.03; return new SphereGeometry(0.085, 10, 8).translate(x + Math.sin(a) * r, y + Math.cos(a) * r, z + 0.16); }));
}

function nameSign(j: Joiner, p: Plates) {
  const at: Fit = { x: 0.75, z: -7.7 };
  for (const x of [-2.05, 2.05]) post(j, 4.05, { ...at, x: at.x! + x });
  j.slab(rounded(4.7, 1.24, 0.24), 0.16, WHITE, { ...at, y: 3.2 }, 0.04);
  for (const [z, ry] of [[0.085, 0], [-0.085, Math.PI]]) p.put(SHEET.name, rounded(4.5, 1.06, 0.18), spot({ ...at, y: 3.2, z: at.z! + z, ry }));
}

function bench(j: Joiner, f: Fit) {
  j.at(f, () => {
    for (const x of [-1.05, 1.05]) { j.block(0.16, 0.5, 0.66, IRON, { x, y: 0.25 }); j.block(0.16, 0.76, 0.16, IRON, { x, y: 0.84, z: -0.32, rx: -0.16 }); }
    for (const z of [-0.2, 0.03, 0.26]) j.block(2.6, 0.1, 0.2, WHITE, { y: 0.54, z }, 0.035);
    for (const y of [0.86, 1.12]) j.block(2.6, 0.2, 0.09, WHITE, { y, z: -0.28 - (y - 0.86) * 0.18, rx: -0.16 }, 0.035);
  });
}

/** Dikke lantaarnpaal met een melkglazen bol; geeft de plek van de bol terug. */
function lamp(j: Joiner, x: number, z: number, h = 3.7) {
  post(j, h, { x, z }); j.turned([[0.12, 0], [0.26, 0.05], [0.3, 0.12], [0.16, 0.16]], IRON, { x, y: h, z }); j.turned([[0.24, 0], [0.2, 0.07], [0.06, 0.12], [0.05, 0.2], [0, 0.24]], RED, { x, y: h + 0.72, z });
  return V(x, h + 0.46, z);
}

/** Kistje met een berg fruit. */
function fruit(j: Joiner, f: Fit, hex: number) {
  crate(j, f, { w: 0.95, h: 0.5, d: 0.75 });
  j.at(f, () => { for (let i = 0; i < 8; i++) { const r = 0.17, top = i > 5; j.turned([[0, -r], [r * 0.75, -r * 0.7], [r, 0], [r * 0.75, r * 0.7], [0, r * 0.9]], [shade(hex, 0.9), hex, hex, shade(hex, 1.1)], { x: top ? (i - 6.5) * 0.36 : (i % 3 - 1) * 0.28, y: top ? 0.72 : 0.52, z: top ? 0 : (i > 2 ? 0.14 : -0.15) }, 11); } });
}

/** Bouwt de haven van het menu in één stuk houtwerk, één stel opschriften en één model voor al het licht. Het jacht ligt in `places/zee/boten.ts`. */
export function buildHaven(kit: Kit) {
  const still = new Bone(), j = new Joiner(), p = new Plates([still, rad.bone], 1024, Object.values(SHEET)), glass = new MeshStandardMaterial({ color: WHITE, roughness: 0.5, emissive: 0xf7efe0 }), top = V(HUB.x + 0.5, HUB.y + HOOP - 0.15, HUB.z - 0.2), { x, z } = STAGE;
  deck(j); bar(j, p); nameSign(j, p); bench(j, { x: -7.1, z: -5.5, ry: 0.3 }); const bulbs = wheel(kit, j, p);
  const globes = [lamp(j, -7.9, -8.1), lamp(j, 7, -8.1)];
  bunting(j, V(-7.9, 3.62, -8.1), V(HUB.x - 1.5, HUB.y + 1.2, HUB.z - 0.25), 0.3, 3); bunting(j, top, V(-1.3, 4, -7.7), 0.5, 5, 1); bunting(j, V(2.8, 4, -7.7), V(4.1, 3.94, -6.5), 0.2, 2, 3);
  // Witte reling aan de kop van de steiger, met een boei eraan
  j.at({ x: -8.35, y: 0, z: -5.6 }, () => { for (const z of [-2.2, -0.9, 0.4, 1.7]) j.block(0.2, 1.1, 0.24, WHITE, { y: 0.55, z }, 0.06); for (const y of [0.45, 0.86]) j.block(0.1, 0.17, 4.5, WHITE, { y, z: -0.25 }, 0.04); });
  // Meerpalen met een touw naar het jacht, en een loopplank aan boord
  for (const [x, to] of [[-6.4, -5.4], [-0.6, 0.6]]) { mooring(j, { x, z: -8.62 }, 0.8, 0.1, 0.2); for (const y of [0.42, 0.5]) j.tube((t) => V(x + Math.cos(t * TAU) * 0.22, y, -8.62 + Math.sin(t * TAU) * 0.22), () => 0.045, () => CORD, 14, 6); line(j, V(x, 0.46, -8.82), V(to, 0.75, -9.85), 0.14, 0.045); }
  j.block(0.95, 0.09, 1.7, WOOD, { x: -2.9, y: 0.3, z: -9.2, rx: 0.24 }, 0.03);
  // Surfplanken in een rek, en fruit voor de bar
  j.at({ x: 2.35, z: -6.9, ry: -0.12 }, () => { j.block(2.1, 0.14, 0.14, WHITE, { y: 0.95, z: -0.24 }, 0.04); for (const s of [-1, 1]) post(j, 1.05, { x: s, z: -0.24 }, 0.07, WHITE); ([[-0.62, RED, WHITE, 2.35], [0.02, WHITE, BLUE, 2.65], [0.64, TEAL, WHITE, 2.3]] as const).forEach(([x, hex, band, h]) => surfboard(j, { x, z: 0.06, rx: -0.1, rz: x * -0.05 }, hex, band, h)); });
  fruit(j, { x: 1.55, z: -5.1, ry: 0.2 }, 0xf0a33a); fruit(j, { x: 2.65, z: -5.35, ry: -0.15 }, RED); fruit(j, { x: 2.1, y: 0.5, z: -5.6, ry: 0.05 }, 0x7dbb4e); barrel(j, { x: 0.55, z: -5.7 }, { hoop: BLUE });

  const base = { y: DECK }; kit.add(j.build(), PAINT, x, z, base);
  still.position.set(x, DECK, z); kit.scene.add(still, rad.bone);
  const print = clay({ textured: true, rim: 0.2, colorGLSL: '' }); print.map = p.texture; kit.scene.add(assemble(p.build(), print, frame([still, rad.bone])));
  kit.add(merge([bulbs, ...globes.map((g) => new SphereGeometry(0.33, 20, 14).translate(g.x, g.y, g.z))]), glass, x, z, base);
  kit.animate((dt) => { rad.turn(dt); glass.emissiveIntensity = Math.max(kit.light.dusk * 1.1, Math.min(0.7, (rad.speed - CALM) * 0.1)); });
}
