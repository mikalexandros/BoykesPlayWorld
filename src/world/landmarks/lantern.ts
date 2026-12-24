import { BufferGeometry, Color, CustomBlending, Float32BufferAttribute, Mesh, OneFactor, OneMinusDstColorFactor, OneMinusSrcAlphaFactor, ShaderMaterial, ZeroFactor, type Vector3 } from 'three';
import type { Region } from '../../game/board';
import type { Kit } from '../kit';
import { shared } from '../materials';
import { IRON, lampion, post, RED, shade, WHITE, YELLOW } from '../props';
import { V } from '../sculpt';
import { spot, type Fit, type Joiner } from '../stationKit';

/** Melkglazen bol met een kapje, zoals op station Boykes. Staat met zijn onderkant op y = 0. */
export function globe(j: Joiner, lit: Joiner, f: Fit, size = 1, cap = RED) {
  const k = (line: [number, number][]) => line.map(([r, y]): [number, number] => [r * size, y * size]);
  j.at(f, () => { j.turned(k([[0.1, 0], [0.24, 0.05], [0.27, 0.12], [0.18, 0.16]]), IRON, {}, 14); j.turned(k([[0.26, 0.66], [0.22, 0.76], [0.08, 0.83], [0.06, 0.9], [0, 0.94]]), cap, {}, 14); });
  lit.at(f, () => lit.turned(k([[0.17, 0.12], [0.29, 0.22], [0.33, 0.4], [0.29, 0.58], [0.2, 0.69]]), 0xffecb8, {}, 14));
}
/** Mijnlamp: een glazen buik tussen twee ijzeren deksels. Hangt aan (0, 0, 0). */
function miner(j: Joiner, lit: Joiner, f: Fit) {
  j.at(f, () => {
    const iron = new Color(IRON); j.tube((t) => V(Math.cos(Math.PI * t) * 0.17, -0.2 + Math.sin(Math.PI * t) * 0.2, 0), () => 0.035, () => iron, 8, 5);
    j.turned([[0.27, -0.36], [0.24, -0.27], [0.1, -0.19], [0, -0.17]], IRON, {}, 12); j.turned([[0, -0.9], [0.24, -0.9], [0.29, -0.86], [0.29, -0.76], [0.2, -0.74]], IRON, {}, 12);
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; j.block(0.055, 0.44, 0.055, IRON, { x: Math.cos(a) * 0.24, y: -0.55, z: Math.sin(a) * 0.24 }, 0.015); }
  });
  lit.at(f, () => lit.turned([[0.17, -0.76], [0.215, -0.64], [0.215, -0.48], [0.17, -0.34]], 0xffd76a, {}, 12));
}

/** Lantaarn van een streek: een bol op een paal, of iets aan een haak. */
interface Make { pole: number; band: number; hang?: 'lampion' | 'mijnlamp' }
const MAKES: Record<Region, Make> = {
  strand: { pole: IRON, band: RED }, kloof: { pole: IRON, band: RED }, eilanden: { pole: WHITE, band: 0x2b62e0 },
  jungle: { pole: 0x8f6644, band: YELLOW, hang: 'lampion' }, grot: { pole: 0x5a4db0, band: 0x8f7cf0, hang: 'mijnlamp' }, top: { pole: 0x5b4b86, band: RED, hang: 'lampion' },
};

/** Zet een lantaarn neer; een haak wijst naar +x van `f`. Geeft terug waar het licht hangt. */
export function lantern(j: Joiner, lit: Joiner, f: Fit, region: Region): Vector3 {
  const { pole, band, hang } = MAKES[region], light = V(0.72, 2.62, 0);
  if (!hang) { post(j, 2.3, f, 0.11, pole); j.at(f, () => j.turned([[0.12, 1.5], [0.17, 1.54], [0.17, 1.66], [0.12, 1.7]], band, {}, 12)); globe(j, lit, { ...f, y: f.y! + 2.3 }, 1, band); return V(0, 2.7, 0).applyMatrix4(spot(f)); }
  const up = 1.95, turn = 0.5, wood = [new Color(shade(pole, 0.88)), new Color(pole)];
  j.at(f, () => {
    j.turned([[0.27, 0], [0.27, 0.13], [0.19, 0.22], [0.15, 0.5], [0.14, 0.52]], shade(pole, 0.86), {}, 12);
    // Rechte paal die bovenaan omkrult tot een haak
    j.tube((t) => { const d = t * (up + 1.05), a = Math.max(0, d - up) / turn; return V(turn - Math.cos(a) * turn, 0.3 + Math.min(d, up) + Math.sin(a) * turn, 0); }, (t) => 0.125 - t * 0.05, (t) => wood[+(t > 0.3)], 16, 8);
    j.turned([[0.12, 1.36], [0.18, 1.4], [0.18, 1.52], [0.12, 1.56]], band, {}, 12); j.blob(light, 0.11, () => new Color(band), { n: 5, m: 8 });
  });
  if (hang === 'mijnlamp') miner(j, lit, { ...f, ...at(f, light) }); else lampion(j, lit, { ...f, ...at(f, light) }, region === 'top' ? RED : YELLOW, 1.45);
  return light.setY(light.y - 0.5).applyMatrix4(spot(f));
}
const at = (f: Fit, p: Vector3) => { const { x, y, z } = p.clone().applyMatrix4(spot(f)); return { x, y, z }; };

/** Warme plas licht onder elke lamp, die met de grond mee golft en alleen in de schemer te zien is. Telt op tot hooguit wit, net als het licht van bewoners met een lantaarn. */
export function pools(kit: Kit, lamps: readonly Vector3[]) {
  const pos: number[] = [], idx: number[] = [], rings = 4, n = 18;
  for (const { x, y, z } of lamps) {
    const first = pos.length / 4, wide = 1.6 + (y - kit.terrain.height(x, z)) * 0.5;
    for (let i = 0; i <= rings; i++) for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2, r = i / rings, px = x + Math.cos(a) * r * wide, pz = z + Math.sin(a) * r * wide; pos.push(px, kit.terrain.height(px, pz) + 0.05, pz, r); }
    for (let i = 0; i < rings; i++) for (let k = 0; k < n; k++) { const a = first + i * n + k, b = first + i * n + (k + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  }
  const g = new BufferGeometry(); g.setIndex(idx); g.setAttribute('position', new Float32BufferAttribute(pos.filter((_, i) => i % 4 < 3), 3)); g.setAttribute('rim', new Float32BufferAttribute(pos.filter((_, i) => i % 4 === 3), 1));
  const mesh = new Mesh(g, new ShaderMaterial({
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -6, toneMapped: false, uniforms: { uDusk: shared.uDusk },
    blending: CustomBlending, blendSrc: OneMinusDstColorFactor, blendDst: OneMinusSrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: 'attribute float rim; varying float vR; void main(){ vR = rim; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
    fragmentShader: 'varying float vR; uniform float uDusk; void main(){ gl_FragColor = vec4(1., .74, .32, .2)*pow(max(0., 1. - vR*vR), 1.5)*.7*uDusk; }',
  }));
  mesh.renderOrder = 1; mesh.visible = false; kit.scene.add(mesh); kit.animate(() => { mesh.visible = shared.uDusk.value > 0.01; });
}
