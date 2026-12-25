import { Color, Mesh, type BufferGeometry } from 'three';
import type { Kit } from '../../kit';
import { clay, MAT } from '../../materials';
import { barrel, BEAM, bowl, lampion, pole, RED, rope, shade, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { disc, Joiner, type Fit } from '../../stationKit';
import { boardwalk, COBALT, CORAL, cottage, stilt, type Cottage } from './huis';
import { along, Rhythm } from './ritme';
import { wet } from './wet';

/** Hoogte van de vlonders boven zee. */
const DECK = 1.15;

/** Huis op zijn eigen vlonder, met palen en schoren in het water. Geeft de plek van de rook en van de lantaarn terug, in de wereld. */
function onStilts(j: Joiner, lit: Joiner, [x, z, ry]: readonly [number, number, number], look: Cottage) {
  const { w = 2.2, d = 1.9 } = look, W = w + 0.7, D = d + 1.3, f: Fit = { x, y: DECK, z, ry }; let spots: Fit[] = [];
  j.at(f, () => {
    const n = Math.round(W / 0.46); for (let i = 0; i < n; i++) j.block(W / n - 0.045, 0.14, D + (i * 5 % 3) * 0.07, shade(0xebd3b5, [1, 0.95, 1.03, 0.98][i * 3 % 4]), { x: (i + 0.5) * W / n - W / 2, y: -0.07, z: 0.25 }, 0.035);
    for (const s of [-1, 1]) { j.block(W, 0.22, 0.2, shade(WOOD, 0.8), { y: -0.25, z: 0.25 + s * (D / 2 - 0.3) }, 0.04); j.block(0.14, 0.14, 1.5, BEAM, { x: s * (W / 2 - 0.18), y: -0.66, z: 0.25, rx: s * 0.62 }, 0.03); for (const t of [-1, 1]) stilt(j, { x: s * (W / 2 - 0.2), y: -DECK, z: 0.25 + t * (D / 2 - 0.3) }, DECK - 0.1); }
    lit.at(f, () => { const { smoke, lamp } = cottage(j, lit, {}, look); spots = [smoke, { ...lamp, y: lamp.y! - 0.1, z: lamp.z! + 0.15 }]; });
  });
  const c = Math.cos(ry), n = Math.sin(ry); return spots.map((p) => V(x + p.x! * c + p.z! * n, DECK + p.y!, z - p.x! * n + p.z! * c));
}

/** De enorme onderbroek: een lap die aan zijn band hangt, met koralen stippen. Boven = y 0; de shader laat hem bollen in de wind. */
function pants(): BufferGeometry {
  const j = new Joiner(), white = new Color(WHITE), W = 1.18, N = 18, M = 8, low = (u: number) => (Math.abs(u) < 0.16 ? -0.86 - 0.2 * (Math.abs(u) / 0.16) ** 2 : -1.42 + 0.1 * Math.abs(u)), x = (u: number, y: number) => u * W * (1 - y * 0.09), n = V(0, 0, 1);
  const grid = Array.from({ length: N + 1 }, (_, i) => { const u = i / N * 2 - 1; return Array.from({ length: M + 1 }, (_, k) => { const y = low(u) * k / M; return j.vertex(V(x(u, y), y, 0), n, k === M ? new Color(CORAL) : white); }); });
  for (let i = 0; i < N; i++) for (let k = 0; k < M; k++) { const [a, b, c, d] = [grid[i][k], grid[i + 1][k], grid[i][k + 1], grid[i + 1][k + 1]]; j.triangle(a, b, c); j.triangle(b, d, c); }
  j.block(W * 2.02, 0.2, 0.09, CORAL, { y: -0.06 }, 0.03);
  for (const [px, py] of [[-0.82, -0.44], [-0.28, -0.36], [0.3, -0.5], [0.86, -0.4], [-0.56, -0.86], [0.02, -0.72], [0.62, -0.92], [-0.96, -1.16], [1.0, -1.2]]) for (const s of [-1, 1]) j.slab(disc(0.12, 12), 0.02, CORAL, { x: px, y: py, z: s * 0.02 }, 0.004);
  return j.build();
}
/** Sok, hemd en washandje: het gewone wasgoed ernaast, dat daardoor piepklein lijkt. */
function smalls(j: Joiner, line: (t: number) => { x: number; y: number; z: number }, ry: number) {
  const sock = [[0.09, 0], [-0.09, 0], [-0.09, -0.34], [0.02, -0.44], [0.2, -0.44], [0.22, -0.34], [0.09, -0.26]] as const;
  for (const [t, hex] of [[0.05, YELLOW], [0.105, YELLOW], [0.9, COBALT], [0.955, RED]] as const) { const p = line(t); j.slab(sock.map(([x, y]) => [x * 1.1, y * 1.1] as const), 0.06, hex, { ...p, x: p.x, y: p.y, z: p.z, ry }, 0.02, 0.09); }
}

/** Vissersdorp op palen in de luwte van de baai, met aan de waslijn een onderbroek waarvan niemand toegeeft dat hij van hem is. */
export function buildDorp(kit: Kit) {
  const p = kit.place(-41.4, -18.4, 6.4, { y: 1.5 }), j = new Joiner(), lit = new Joiner(), cloth = new Joiner(), HOUSES = { low: [-44.5, -17.2, 0.3], tall: [-41.6, -20.9, 0.04], side: [-38.4, -19.0, -0.34] } as const;
  const homes = [
    onStilts(j, lit, HOUSES.tall, { w: 2.3, d: 2, h: 3.2, peak: 1.5, side: 1, door: YELLOW, upstairs: true }),
    onStilts(j, lit, HOUSES.low, { w: 2.1, d: 1.8, h: 1.6, door: CORAL, buoy: 1, chimney: false }),
    onStilts(j, lit, HOUSES.side, { w: 2.2, d: 1.8, h: 1.75, walls: COBALT, roof: WHITE, trim: WHITE, door: YELLOW, side: 1 }),
  ];
  boardwalk(j, [[-40.6, -14.3], [-41.3, -18.7]], DECK); boardwalk(j, [[-43.4, -18.3], [-39.6, -18.9]], DECK - 0.01, 1.2);
  // Waslijn tussen twee palen, dwars voor het hoge huis langs
  const a = V(-43.35, DECK + 2.75, -16.5), b = V(-38.9, DECK + 2.75, -16.9), line = rope(cloth, a, b, 0.34, 0.035), ry = -Math.atan2(b.z - a.z, b.x - a.x);
  for (const q of [a, b]) { stilt(j, { x: q.x, z: q.z }, 0.6, 0.18); pole(j, q.y + 0.1, { x: q.x, z: q.z }, 0.13); j.block(0.7, 0.13, 0.13, BEAM, { x: q.x, y: q.y - 0.06, z: q.z, ry: ry + Math.PI / 2 }, 0.03); }
  smalls(cloth, line, ry);
  barrel(j, { x: -40.3, y: DECK, z: -19.35 }, { r: 0.36, h: 0.8, hex: COBALT, hoop: WHITE }); bowl(j, { x: -43.0, y: DECK, z: -17.55 }, 0.5, CORAL, 0xf2fbff);
  // Lantaarns langs de loopplank naar het eiland
  const lamps = homes.map(([, lamp]) => lamp);
  for (const [x, z] of [[-39.7, -14.5], [-41.6, -14.9]]) { stilt(j, { x, z }, 0.6, 0.15); pole(j, DECK + 1.25, { x, z }, 0.11); lampion(cloth, lit, { x, y: DECK + 1.27, z: z + 0.02 }, YELLOW, 0.85); lamps.push(V(x, DECK + 0.85, z)); }

  const wood = new Mesh(j.build(), wet(kit.terrain, { lamps })); wood.castShadow = wood.receiveShadow = true;
  p.add(wood, new Mesh(lit.build(), MAT.lamp)); p.detail(new Mesh(cloth.build(), MAT.prop), 60);
  const gust = { value: 0 }, wind = clay({ attributesGLSL: { vertex: 'uniform float uGust;', fragment: '', assign: `{ float h = max(0.,-transformed.y), k = max(abs(uGust), .02)*sign(uGust+1e-4), a = k*h, r = sin(h*4.4-uTime*9.+transformed.x*1.4)*h*(.012+.075*abs(uGust));
    // De lap krult als een boog: hij wordt nooit langer of korter.
    transformed.z += (1.-cos(a))/k+r*cos(a); transformed.y = max(transformed.y, 0.)-h*(abs(a) < 1e-3 ? 1. : sin(a)/a)+r*sin(a); transformed.x *= 1.+abs(uGust)*.05*h; vNormal = normalize(normalMatrix*vec3(0.,sin(a),cos(a))); }` } });
  const bind = wind.onBeforeCompile; wind.onBeforeCompile = (s, r) => { bind.call(wind, s, r); s.uniforms.uGust = gust; };
  const trunks = p.detail(new Mesh(pants(), wind), 70), mid = line(0.5); trunks.position.set(mid.x, mid.y - 0.02, mid.z); trunks.rotation.y = ry; trunks.castShadow = trunks.receiveShadow = true;

  // Iemand boent aan de teil, iemand vist van de rand, en op het dak houdt een toekan alles in de gaten
  kit.life.add('kokko', { at: [-42.95, DECK, -18.3], yaw: 0.05, act: 'work', look: 3, hat: 'bloem' });
  kit.life.add('kokko', { at: [-45.3, DECK, -15.75], yaw: 0.3, act: 'idle', hold: 'hengel', hat: 'strohoed', look: 1 });
  kit.life.add('zaadje', { at: [-38.2, DECK, -17.35], yaw: -0.2, act: 'wave', scale: 0.9 });
  kit.life.add('toekan', { at: [-41.55, DECK + 5.1, -20.2], yaw: 0.2, act: 'sit' });

  const own = new Rhythm(8.2, 3); let puffed = 0;
  p.animate((dt, time) => {
    const t = own.tick(time); wood.castShadow = !kit.wide;
    gust.value = along([[0, 0], [3.6, 0], [4.1, -0.2], [4.7, 1.25], [5.2, 0.95], [5.8, 1.15], [6.5, -0.16], [7.0, 0.12], [7.6, 0], [8.2, 0]], t) + Math.sin(time * 1.3) * 0.07;
    const n = Math.floor(time / 0.7); if (n === puffed || !dt) return; puffed = n;
    homes.forEach(([at], i) => { if (i !== 1 && (n + i * 6) % 13 < 3) kit.puffs.burst(at, { count: 1, size: 0.4, speed: 0.15, up: 1.3, life: 1.9, ring: 0.03, drag: 0.4 }); });
  });
}
