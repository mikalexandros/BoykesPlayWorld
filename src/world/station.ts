import { Color, Group, Mesh, MeshStandardMaterial, SphereGeometry, type Vector3 } from 'three';
import { audio } from '../core/audio';
import { ease, type Timeline } from '../core/tween';
import { STAGE, type Kit } from './kit';
import { clay } from './materials';
import { V } from './sculpt';
import { disc, Joiner, Print, rounded, spot, type Fit, type Label } from './stationKit';

/** Bovenkant van het perron. Alles hieronder telt vanaf STAGE op deze hoogte: x naar rechts, z naar de kijker, het spoor ligt aan -z. */
export const DECK = 1.74;
export const onDeck = (x: number, z: number): Vector3 => V(STAGE.x + x, DECK, STAGE.z + z);

/** Voorkant van het loket, waar de rij begint. */
export const OFFICE = onDeck(4.6, -4.15);

const PLANKS = [0xf9dcae, 0xf4d09c, 0xfce6c2, 0xf6d6a5], BEAM = 0xd39a62, PILE = 0xa06f4b;
const WHITE = 0xfffaf0, CREAM = 0xfff1d4, IRON = 0x35509a, RED = 0xef4a3c, YELLOW = 0xffc61a, BLUE = 0x1789e6, GREEN = 0x35b45a, TEAL = 0x17b8b0, WOOD = 0xe0a868;

const ROPE = new Color(CREAM), BUOY = new Color(RED), HANDLE = new Color(0x5a3a4a);

const PAINT = clay({ sway: true, rim: 0.28, colorGLSL: '' });
const INK = '#1d2b53', display = (px: number) => `${px}px "Cherry Bomb One", "Arial Rounded MT Bold", sans-serif`;

/** Emaille bord: vlakke kleur met een dunne witte bies. */
const enamel = (color: string) => (g: CanvasRenderingContext2D, w: number, h: number) => {
  g.fillStyle = color; g.fillRect(-w / 2, -h / 2, w, h);
  g.strokeStyle = '#fffaf0'; g.lineWidth = h * 0.035; g.beginPath(); g.roundRect(-w / 2 + h * 0.07, -h / 2 + h * 0.07, w - h * 0.14, h - h * 0.14, h * 0.13); g.stroke();
  g.fillStyle = '#fffaf0';
};
const SHEET = {
  name: { x: 0, y: 0, w: 1024, h: 256, draw: (g, w, h) => { enamel('#1789e6')(g, w, h); g.font = display(196); g.fillText('Boykes', 0, 8); } },
  clock: { x: 0, y: 256, w: 384, h: 384, draw: (g, w) => {
    g.fillStyle = '#fffaf0'; g.fillRect(-w / 2, -w / 2, w, w); g.fillStyle = INK;
    for (let i = 0; i < 12; i++) { g.save(); g.rotate(i * Math.PI / 6); const big = i % 3 === 0; g.beginPath(); g.roundRect(big ? -11 : -6, -w * 0.45, big ? 22 : 12, big ? 58 : 34, 6); g.fill(); g.restore(); }
  } },
  track: { x: 384, y: 256, w: 256, h: 256, draw: (g, w, h) => { enamel('#1789e6')(g, w, h); g.font = display(196); g.fillText('1', 0, 8); } },
  poster: { x: 640, y: 256, w: 256, h: 384, draw: (g, w, h) => {
    g.fillStyle = '#ffc61a'; g.fillRect(-w / 2, -h / 2, w, h); g.fillStyle = '#ef3e36'; g.fillRect(-w / 2, h / 2 - 92, w, 92);
    // De gouden kokosnoot, om wie het vanavond draait
    g.fillStyle = '#a8602f'; g.beginPath(); g.arc(0, -18, 78, 0, 7); g.fill(); g.fillStyle = '#4a2418'; for (const [x, y, r] of [[-26, -34, 12], [26, -34, 12], [0, 6, 16]]) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }
    g.fillStyle = '#2fb457'; for (const a of [-0.9, 0, 0.9]) { g.save(); g.translate(0, -88); g.rotate(a); g.beginPath(); g.ellipse(0, -26, 15, 38, 0, 0, 7); g.fill(); g.restore(); }
    g.fillStyle = '#fffaf0'; g.font = display(50); g.fillText('vanavond', 0, h / 2 - 44);
  } },
  tickets: { x: 0, y: 640, w: 640, h: 160, draw: (g, w, h) => { enamel('#1789e6')(g, w, h); g.font = display(112); g.fillText('Kaartjes', 0, 4); } },
  next: { x: 0, y: 800, w: 640, h: 224, draw: (g, w, h) => {
    enamel(INK)(g, w, h); g.textAlign = 'left'; g.fillStyle = '#ffc61a'; g.font = display(92); g.fillText('9:00', -w / 2 + 44, -32); g.fillStyle = '#fffaf0'; g.fillText('spoor 1', -w / 2 + 268, -32); g.font = display(76); g.fillText('naar het feest', -w / 2 + 44, 54);
  } },
} satisfies Record<string, Label>;

const HANDS = { x: -4.75, y: 4.6, z: -6.9 };
/**
 * De stationsklok staat op één minuut voor negen en wacht: de secondewijzer loopt zijn rondje, maar de grote wijzer springt
 * pas naar twaalf als er echt iemand vertrekt.
 */
export const clock = {
  minute: new Group(), second: new Group(),
  wait() { this.minute.rotation.z = Math.PI / 30; },
  async strike(tl: Timeline) { audio.play('tick', 1); await tl.tween(0.24, (t) => { this.minute.rotation.z = Math.PI / 30 * (1 - t); }, ease.back); },
};

/** Perron op palen boven het water, met een voorplein tot op het eiland. */
function deck(j: Joiner) {
  for (let i = 0; i < 16; i++) {
    const x = i - 8, front = Math.abs(x) <= 4, cut = front ? -2.9 - (i % 3) * 0.55 : -3.05 - (i * 7 % 3) * 0.04, tone = PLANKS[(i * 5 + (i >> 2)) % 4];
    j.block(0.95, 0.16, cut + 9, tone, { x, y: -0.08, z: (cut - 9) / 2 }, 0.035);
    if (front) { const end = 3.32 + (i * 5 % 3) * 0.05; j.block(0.95, 0.16, end - cut - 0.05, PLANKS[(i * 3 + 1) % 4], { x, y: -0.08, z: (end + cut + 0.05) / 2 }, 0.035); }
    // Twee spijkers per plankeind
    for (const z of front ? [cut - 0.2, cut + 0.26, 3.05, -7.6] : [cut - 0.2, -7.6]) for (const s of [-0.26, 0.26]) j.slab(disc(0.035, 7), 0.02, 0xa9713f, { x: x + s, y: 0.002, z, rx: -Math.PI / 2 }, 0.006);
  }
  j.block(15.8, 0.1, 5.7, 0x8a5733, { x: -0.5, y: -0.2, z: -6.05 }); j.block(8.8, 0.1, 6.3, 0x8a5733, { y: -0.2 });
  j.block(9.24, 0.36, 0.26, BEAM, { y: -0.36, z: 3.12 }); for (const s of [-4.5, 4.5]) j.block(0.24, 0.36, 6.3, BEAM, { x: s, y: -0.36 });
  for (const z of [-3.2, -8.8]) j.block(16.3, 0.36, 0.26, BEAM, { x: -0.5, y: -0.36, z }); for (const x of [-8.5, 7.5]) j.block(0.26, 0.36, 5.6, BEAM, { x, y: -0.36, z: -6 });
  for (const x of [-8.1, -4.9, -1.7, 1.5, 4.7, 7.1]) for (const z of [-8.5, -3.6]) if (z < -5 || Math.abs(x) > 4.6) j.turned([[0.32, -6], [0.32, -1.7], [0.29, -1.5], [0.27, -0.4]], [0x6e4a3c, PILE], { x, z });
  // Stoeprand met gele veiligheidslijn langs het spoor
  j.block(16.2, 0.14, 0.44, WHITE, { x: -0.5, y: 0.05, z: -8.82 }); j.block(16, 0.03, 0.26, YELLOW, { x: -0.5, y: 0.012, z: -8.2 }, 0.01);
}

const rope = (j: Joiner, a: Vector3, b: Vector3, sag: number) => { const at = (t: number) => a.clone().lerp(b, t).add(V(0, -sag * 4 * t * (1 - t), 0)); j.tube(at, () => 0.028, () => ROPE, 10, 5, (_, t) => 0.1 * 4 * t * (1 - t)); return at; };
/** Slinger met dikke vlaggetjes. */
function bunting(j: Joiner, a: Vector3, b: Vector3, sag: number, n: number, first = 0) {
  const at = rope(j, a, b, sag), yaw = -Math.atan2(b.z - a.z, b.x - a.x);
  for (let i = 0; i < n; i++) { const t = (i + 0.5) / n, p = at(t), q = at(t + 0.01), tilt = Math.atan2(q.y - p.y, Math.hypot(q.x - p.x, q.z - p.z)); j.slab([[0.23, 0], [-0.23, 0], [0, -0.52]], 0.05, [RED, WHITE, YELLOW, BLUE, GREEN][(i + first) % 5], { x: p.x, y: p.y, z: p.z, ry: yaw, rz: tilt, rx: 0.08 }, 0.012, 0.1 * 4 * t * (1 - t) + 0.03); }
}

const post = (j: Joiner, h: number, f: Fit, r = 0.12) => j.turned([[r * 2.1, 0], [r * 2.1, 0.12], [r * 1.5, 0.2], [r * 1.25, 0.5], [r * 1.02, 0.56], [r * 0.9, h - 0.14], [r * 1.2, h - 0.1], [r * 1.2, h], [0, h + 0.02]], IRON, f);

/** Loket: roomwitte hut met rood dak, gestreepte luifel en een balie op kinderhoogte. */
function office(j: Joiner, p: Print) {
  const at: Fit = { x: 5.2, z: -5.5, ry: -0.42 };
  j.at(at, () => {
    j.block(3.5, 0.34, 2.7, IRON, { y: 0.17 }); j.block(3.2, 2.5, 2.4, CREAM, { y: 1.5 }, 0.08);
    for (const x of [-1.56, 1.56]) for (const z of [-1.16, 1.16]) j.block(0.26, 2.5, 0.26, WHITE, { x, y: 1.5, z });
    // Loketraam met donkere binnenkant, kozijn en toonbank
    j.block(2.1, 1.16, 0.1, 0x2a4a86, { x: 0, y: 1.72, z: 1.2 }); for (const x of [-0.56, 0.1, 0.62]) j.block(0.42, 0.26 + Math.abs(x) * 0.3, 0.06, x < 0 ? YELLOW : x > 0.5 ? TEAL : RED, { x, y: 1.3 + Math.abs(x) * 0.15, z: 1.26 });
    for (const x of [-1.1, 1.1]) j.block(0.16, 1.3, 0.2, WHITE, { x, y: 1.72, z: 1.26 }); j.block(2.36, 0.16, 0.2, WHITE, { y: 2.34, z: 1.26 });
    j.block(2.6, 0.16, 0.62, WOOD, { y: 1.12, z: 1.42 }, 0.05); for (const x of [-0.95, 0.95]) j.block(0.14, 0.34, 0.34, WHITE, { x, y: 0.9, z: 1.36 });
    // Bel op de toonbank
    j.turned([[0.17, 0], [0.16, 0.05], [0.13, 0.13], [0.05, 0.18], [0.03, 0.23], [0, 0.24]], [0xe8a21a, YELLOW], { x: 0.72, y: 1.2, z: 1.52 });
    // Luifel: zeven dikke banen
    for (let i = 0; i < 7; i++) { const c = i % 2 ? WHITE : YELLOW, x = (i - 3) * 0.43; j.block(0.425, 0.1, 1.1, c, { x, y: 2.52, z: 1.66, rx: 0.42 }, 0.03); j.block(0.425, 0.3, 0.09, c, { x, y: 2.2, z: 2.17 }, 0.03); }
    // Zadeldak met drie rijen dikke pannen per kant
    for (const s of [-1, 1]) for (let r = 0; r < 3; r++) for (let i = 0; i < 5; i++) {
      const k = r * 0.5 + 0.3; j.block(0.82, 0.16, 0.66, (i + r) % 3 ? RED : 0xe2412f, { x: (i - 2) * 0.8 + (r % 2 ? 0.06 : -0.06), y: 3.78 - k * 0.62 + (i % 2) * 0.02, z: s * (k * 1.02), rx: s * 0.6 }, 0.06);
    }
    j.block(4.2, 0.24, 0.3, WHITE, { y: 3.82 }, 0.07);
    for (const x of [-1.62, 1.62]) j.slab([[1.24, 2.66], [0, 3.66], [-1.24, 2.66]], 0.16, CREAM, { x, ry: Math.PI / 2 }, 0.03);
    j.block(0.5, 1.1, 0.5, CREAM, { x: 1, y: 3.7, z: -0.7 }); j.block(0.64, 0.18, 0.64, RED, { x: 1, y: 4.3, z: -0.7 });
    // Reddingsboei aan de zijwand
    j.at({ x: -1.66, y: 1.72, z: -0.1, ry: -Math.PI / 2 }, () => j.tube((t) => V(Math.cos(t * 6.2832) * 0.44, Math.sin(t * 6.2832) * 0.44, 0), () => 0.13, (t) => (Math.floor(t * 8 + 0.5) % 2 ? BUOY : ROPE), 32, 9));
    j.slab(rounded(2.5, 0.72, 0.14), 0.12, WHITE, { y: 3.02, z: 1.9, rx: -0.1 }, 0.03);
  });
  p.put(SHEET.tickets, rounded(2.36, 0.6, 0.1), spot(at, { y: 3.02, z: 1.9, rx: -0.1 }, { z: 0.068 }));
  p.put(SHEET.poster, rounded(0.72, 1.06, 0.03), spot(at, { x: -1.61, y: 1.7, z: 0.86, ry: -Math.PI / 2 }, { z: 0.02 }));
}

/** Klok met twee gezichten op een zware voet, en daaronder wat er vandaag vertrekt. */
function clockPost(j: Joiner, p: Print) {
  const { x, y, z } = HANDS;
  post(j, y - 0.86, { x, z }, 0.17);
  j.at({ x, y, z }, () => {
    j.slab(disc(1, 36), 0.5, RED, {}, 0.09); j.slab(disc(0.86, 36), 0.54, WHITE, {}, 0.02);
    j.turned([[0.2, -0.04], [0.16, 0.08], [0.17, 0.16], [0.13, 0.27], [0, 0.32]], [RED, YELLOW], { y: 0.98 });
    j.slab([[0.075, -0.13], [0.075, 0.4], [-0.075, 0.4], [-0.075, -0.13]], 0.03, 0x24345f, { z: 0.292, rz: Math.PI / 2 + 0.01 }, 0.01);
    j.slab(rounded(1.98, 0.72, 0.12), 0.14, WHITE, { y: -1.62, z: 0.2 }, 0.03);
  });
  p.put(SHEET.clock, disc(0.84, 36), spot(HANDS, { z: 0.274 })); p.put(SHEET.clock, disc(0.84, 36), spot(HANDS, { ry: Math.PI }, { z: 0.274 }));
  for (const [dz, ry] of [[0.274, 0], [0.126, Math.PI]]) p.put(SHEET.next, rounded(1.86, 0.6, 0.08), spot(HANDS, { y: -1.62, z: dz, ry }));
}

function nameSign(j: Joiner, p: Print) {
  const at: Fit = { x: 0.75, z: -7.7 };
  for (const x of [-2.05, 2.05]) post(j, 4.05, { ...at, x: at.x! + x });
  j.slab(rounded(4.7, 1.24, 0.24), 0.16, WHITE, { ...at, y: 3.2 }, 0.04);
  for (const [z, ry] of [[0.085, 0], [-0.085, Math.PI]]) p.put(SHEET.name, rounded(4.5, 1.06, 0.18), spot({ ...at, y: 3.2, z: at.z! + z, ry }));
}

function bench(j: Joiner, f: Fit) {
  j.at(f, () => {
    for (const x of [-1.05, 1.05]) { j.block(0.16, 0.5, 0.66, IRON, { x, y: 0.25 }); j.block(0.16, 0.76, 0.16, IRON, { x, y: 0.84, z: -0.32, rx: -0.16 }); }
    for (const z of [-0.2, 0.03, 0.26]) j.block(2.6, 0.1, 0.2, GREEN, { y: 0.54, z }, 0.035);
    for (const y of [0.86, 1.12]) j.block(2.6, 0.2, 0.09, GREEN, { y, z: -0.28 - (y - 0.86) * 0.18, rx: -0.16 }, 0.035);
  });
}

/** Koffer met riemen, slot en een handvat. */
function suitcase(j: Joiner, w: number, h: number, d: number, hex: number, f: Fit, belt = CREAM) {
  j.at(f, () => {
    j.block(w, h, d, hex, { y: h / 2 }, 0.09); for (const s of [-0.3, 0.3]) j.block(w * 0.1, h + 0.05, d + 0.05, belt, { x: w * s, y: h / 2 }, 0.05);
    j.block(w * 0.16, h * 0.17, 0.06, YELLOW, { y: h * 0.62, z: d / 2 + 0.02 }, 0.02);
    j.tube((t) => V(Math.cos(t * Math.PI) * w * 0.14, h + Math.sin(t * Math.PI) * 0.15, 0), () => 0.045, () => HANDLE, 8, 7);
  });
}

/** Bagagekar voor de reis: een hutkoffer, een koffer erbovenop en een hoedendoos ernaast. */
function luggage(j: Joiner, f: Fit) {
  j.at(f, () => {
    j.block(2.1, 0.14, 1.15, WOOD, { y: 0.4 }); for (const x of [-0.72, 0.72]) for (const z of [-0.56, 0.56]) j.slab(disc(0.3, 18), 0.16, IRON, { x, y: 0.3, z }, 0.04);
    for (const x of [-0.72, 0.72]) for (const s of [-1, 1]) j.slab(disc(0.12, 12), 0.05, YELLOW, { x, y: 0.3, z: s * 0.66 }, 0.02);
    j.tube((t) => V(1.02 + Math.sin(t * 1.4) * 0.3, 0.42 + t * 1.05, 0), () => 0.06, () => HANDLE, 8, 7); j.block(0.14, 0.14, 0.74, RED, { x: 1.31, y: 1.48 }, 0.05);
    suitcase(j, 1.62, 0.86, 0.86, RED, { x: 0.08, y: 0.47, ry: 0.05 }); suitcase(j, 1.12, 0.62, 0.52, TEAL, { x: -0.1, y: 1.36, ry: -0.24 });
  });
  j.at({ ...f, x: f.x! - 1.62, z: f.z! + 0.5, ry: 0.3 }, () => { j.turned([[0.42, 0], [0.42, 0.5]], YELLOW, {}, 18); j.turned([[0.46, 0], [0.46, 0.14], [0.42, 0.18], [0, 0.2]], WHITE, { y: 0.48 }, 18); j.block(0.14, 0.7, 0.93, RED, { y: 0.35 }, 0.02); j.block(0.5, 0.14, 0.2, RED, { y: 0.74, rz: 0.3 }, 0.06); });
}

/** Dikke lantaarnpaal met een melkglazen bol; geeft de plek van de bol terug. */
function lamp(j: Joiner, x: number, z: number, h = 3.7) {
  post(j, h, { x, z }); j.turned([[0.12, 0], [0.26, 0.05], [0.3, 0.12], [0.16, 0.16]], IRON, { x, y: h, z }); j.turned([[0.24, 0], [0.2, 0.07], [0.06, 0.12], [0.05, 0.2], [0, 0.24]], RED, { x, y: h + 0.72, z });
  return V(x, h + 0.46, z);
}

/** Bouwt station Boykes in drie modellen: het houtwerk, de opschriften en het glas. */
export function buildStation(kit: Kit) {
  const j = new Joiner(), p = new Print(1024, Object.values(SHEET)), top = V(HANDS.x + 0.2, HANDS.y - 0.95, HANDS.z);
  deck(j); office(j, p); clockPost(j, p); nameSign(j, p); bench(j, { x: -6.85, z: -5.9, ry: 0.2 }); luggage(j, { x: 2, z: -5.3, ry: -0.12 });
  const globes = [lamp(j, -7.9, -8.1), lamp(j, 7, -8.1)];
  bunting(j, V(-7.9, 3.62, -8.1), top, 0.4, 4); bunting(j, top, V(-1.3, 4, -7.7), 0.42, 4, 1); bunting(j, V(2.8, 4, -7.7), V(4.1, 3.94, -6.5), 0.2, 2, 3);
  j.at({ x: -8.35, y: 0, z: -5.6 }, () => { for (const z of [-2.2, -0.9, 0.4, 1.7]) j.block(0.2, 1.1, 0.24, WHITE, { y: 0.55, z }, 0.06); for (const y of [0.45, 0.86]) j.block(0.1, 0.17, 4.5, WHITE, { y, z: -0.25 }, 0.04); });
  const { x, z } = STAGE, base = { y: DECK };
  kit.add(j.build(), PAINT, x, z, base);
  const print = clay({ textured: true, rim: 0.2, colorGLSL: '' }); print.map = p.texture;
  kit.add(p.build(), print, x, z, base).castShadow = false;

  const glass = new MeshStandardMaterial({ color: WHITE, roughness: 0.5, emissive: 0xffc861 }), ball = new SphereGeometry(0.33, 20, 14);
  for (const g of globes) kit.add(ball, glass, x + g.x, z + g.z, { y: DECK + g.y });
  const hand = (group: Group, w: number, up: number, down: number, hex: number, z0: number) => { const s = new Joiner(); s.slab([[w, -down], [w, up], [-w, up], [-w, -down]], 0.03, hex, {}, 0.01); s.slab(disc(w * 1.9, 14), 0.05, hex, {}, 0.01); group.add(new Mesh(s.build(), PAINT)); group.position.set(x + HANDS.x, DECK + HANDS.y, z + HANDS.z + z0); kit.scene.add(group); };
  hand(clock.minute, 0.055, 0.66, 0.16, 0x24345f, 0.325); hand(clock.second, 0.024, 0.6, 0.2, RED, 0.36);
  clock.wait();
  kit.animate((_, time) => {
    // Rondje in achtenvijftig tellen en dan even wachten, zoals een echte stationsklok
    clock.second.rotation.z = -Math.min(1, (time % 60) / 58) * Math.PI * 2;
    glass.emissiveIntensity = kit.light.dusk * 1.1;
  });
}
