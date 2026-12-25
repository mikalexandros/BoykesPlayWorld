import { BufferGeometry, CustomBlending, DstColorFactor, Float32BufferAttribute, Mesh, OneFactor, ShaderMaterial, SrcAlphaFactor, Vector3, ZeroFactor } from 'three';
import { clamp, lerp, smoothstep } from '../../../core/noise';
import { IRON, shade } from '../../props';
import type { Fit, Joiner } from '../../stationKit';

/** Wat er in het hart van een lichtplas met elke kleur gebeurt: lamplicht maakt rots warmer én minder blauw, dus sommige kanalen gaan omlaag. */
export type Beam = readonly [r: number, g: number, b: number];
export const AMBER: Beam = [1.8, 1.52, 1.18], TEAL: Beam = [0.72, 1.25, 1.7], PINK: Beam = [1.15, 1.35, 1.6], LILAC: Beam = [0.95, 1.25, 1.65];

/**
 * Lichtplassen op vloer en wand. Elke lamp krijgt een kopie van precies die driehoeken waar zijn licht op valt, dus zoveel lampen als je wilt
 * zonder dat de rest van de wereld ervoor betaalt. Het pad blijft bijna vrij: daar moeten de vakjes helder blijven.
 */
export class Glow {
  private readonly pos: number[] = []; private readonly to: number[] = []; private readonly tint: number[] = []; private readonly faces: { geo: BufferGeometry; list: number[] }[] = [];
  private readonly lamps: { at: Vector3; beam: Beam; reach: number }[] = [];
  /** `land` zijn de oppervlakken die licht vangen, in wereldmaten; `paths` de punten van elk stuk pad. */
  constructor(land: readonly BufferGeometry[], private readonly paths: readonly (readonly Vector3[])[], [x0, x1, z0, z1]: readonly [number, number, number, number]) {
    for (const geo of land) {
      const p = geo.attributes.position, idx = geo.index!, list: number[] = [];
      for (let i = 0; i < idx.count; i += 3) { const v = idx.getX(i), x = p.getX(v), z = p.getZ(v); if (x > x0 && x < x1 && z > z0 && z < z1) list.push(i); }
      if (list.length) this.faces.push({ geo, list });
    }
  }
  add(at: Vector3, beam: Beam, reach: number) { this.lamps.push({ at, beam, reach }); }
  /** Afstand tot het hart van het pad, over de grond. */
  private away(x: number, z: number) {
    let best = 99;
    for (const path of this.paths) for (let i = 1; i < path.length; i++) { const a = path[i - 1], dx = path[i].x - a.x, dz = path[i].z - a.z, t = clamp(((x - a.x) * dx + (z - a.z) * dz) / (dx * dx + dz * dz)); best = Math.min(best, Math.hypot(a.x + dx * t - x, a.z + dz * t - z)); }
    return best;
  }
  build(): Mesh {
    const p = new Vector3(), n = new Vector3(), ray = new Vector3();
    for (const { at, beam, reach } of this.lamps) for (const { geo: { attributes: { position, normal }, index }, list } of this.faces) for (const f of list) {
      const v = [0, 1, 2].map((k) => index!.getX(f + k)); if (!v.some((k) => p.fromBufferAttribute(position, k).distanceTo(at) < reach)) continue;
      for (const k of v) {
        p.fromBufferAttribute(position, k); ray.subVectors(at, p); const face = Math.max(0, n.fromBufferAttribute(normal, k).dot(ray) / ray.length()) * 0.7 + 0.3, clear = p.y < at.y ? lerp(0.12, 1, smoothstep(2.3, 3.7, this.away(p.x, p.z))) : 1;
        this.pos.push(p.x, p.y, p.z); this.to.push(ray.x / reach, ray.y / reach, ray.z / reach); this.tint.push(...beam.map((c) => (c - 1) * face * clear));
      }
    }
    const g = new BufferGeometry(); for (const [name, data] of [['position', this.pos], ['to', this.to], ['tint', this.tint]] as const) g.setAttribute(name, new Float32BufferAttribute(data, 3));
    // Het beeld wordt vermenigvuldigd met `src + alpha`: zo kan een lamp een kleur ook dempen, en wordt het lichte pad niet wit.
    const m = new Mesh(g, new ShaderMaterial({ transparent: true, depthWrite: false, blending: CustomBlending, blendSrc: DstColorFactor, blendDst: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
      vertexShader: 'attribute vec3 to, tint; varying vec3 vTo, vC; void main(){ vTo=to; vC=tint; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      // Een kern met een zachte maar duidelijke rand, geverfd en niet gespoten.
      fragmentShader: 'varying vec3 vTo, vC; void main(){ float d=1.-length(vTo); if(d<=0.) discard; float k=d*.6+.09*smoothstep(.0,.12,d)+.24*smoothstep(.40,.46,d); gl_FragColor=vec4(vC*k+.5,.5); }' }));
    m.renderOrder = 1; return m;
  }
}

/** Hout van de mijnwerkers: verzadigder dan buiten, want het blauwe licht hier haalt er warmte uit. */
export const TIMBER = 0xb88951, LOG = 0xca9b62, BOARD = 0xe15647;

/** Mijnlamp: dikke ijzeren kap en voet, vier spijlen en een bol van amber. Hangt met zijn oog op y = 0. */
export function minersLamp(j: Joiner, lit: Joiner, f: Fit, size = 1) {
  const s = size, dark = shade(IRON, 0.72);
  j.at(f, () => {
    j.turned([[0.03, 0], [0.05, -0.1], [0.05, -0.16]], dark, {}, 8); j.turned([[0, -0.12 * s], [0.12 * s, -0.16 * s], [0.3 * s, -0.32 * s], [0.31 * s, -0.38 * s], [0.12 * s, -0.4 * s], [0, -0.4 * s]], [dark, IRON, IRON, dark, dark, dark], {}, 14);
    j.turned([[0, -0.8 * s], [0.22 * s, -0.8 * s], [0.27 * s, -0.86 * s], [0.27 * s, -0.94 * s], [0, -0.96 * s]], [dark, IRON, IRON, dark, dark], {}, 14);
    for (let i = 0; i < 4; i++) { const a = (i + 0.5) / 4 * Math.PI * 2; j.block(0.05 * s, 0.46 * s, 0.05 * s, dark, { x: Math.cos(a) * 0.23 * s, y: -0.6 * s, z: Math.sin(a) * 0.23 * s }, 0.01); }
  });
  lit.at(f, () => lit.turned([[0, -0.38 * s], [0.12 * s, -0.4 * s], [0.2 * s, -0.52 * s], [0.2 * s, -0.68 * s], [0.12 * s, -0.8 * s], [0, -0.82 * s]], [0xe8d0a4, 0xe8d0a4, 0xe15647, 0xe15647, 0xe8d0a4, 0xe8d0a4], {}, 12));
}
/** Balk die uit de rots steekt met een lamp eraan, naar voren (+z). Geeft de plek van het licht. */
export function bracket(j: Joiner, lit: Joiner, at: Vector3, ry = 0, size = 1.5): Vector3 {
  j.at({ x: at.x, y: at.y, z: at.z, ry }, () => { j.block(0.3, 0.3, 2.2, TIMBER, {}, 0.07); j.block(0.38, 0.38, 0.2, LOG, { z: 1.05 }, 0.06); });
  const hang = new Vector3(Math.sin(ry) * 0.84, -0.12, Math.cos(ry) * 0.84).add(at); minersLamp(j, lit, { x: hang.x, y: hang.y, z: hang.z, ry }, size);
  return hang.clone().setY(hang.y - 0.6 * size);
}
