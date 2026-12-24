import { DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Quaternion, Vector3, type Object3D } from 'three';
import { clamp } from '../../core/noise';
import { GEM, gemShape } from '../goods/gem';
import { corners, GOLD, Toy, TOY } from '../goods/toy';
import type { Kit } from '../kit';

/** Maat van de gem boven een winkel, en hoe ver hij boven zijn standaard zweeft. */
const SIZE = 2.3, HOVER = 0.62;

/** Gouden standaard: een voet met een ring en vier klauwen, zoals een steen in een ring zit. */
function stand() {
  const t = new Toy();
  t.turn(corners([[0, -0.28], [0.27, -0.28, 0.05], [0.27, -0.17, 0.05], [0.11, -0.12, 0.05], [0.1, 0.02], [0.2, 0.06, 0.05], [0.2, 0.15, 0.04], [0, 0.15]]), GOLD, 18);
  for (let i = 0; i < 4; i++) t.at({ r: [0, (i + 0.5) * Math.PI / 2, 0] }, () => t.sweep([[0.1, 0.08, 0], [0.3, 0.14, 0], [0.42, 0.3, 0], [0.4, 0.44, 0]], (u) => 0.075 - 0.03 * u, GOLD, { n: 6, sides: 8 }));
  return t.mesh().geometry;
}

/** De gems boven alle winkels samen: twee tekenopdrachten, ook op de kaart. Daar groeien ze mee, net als de gems op het pad. */
export class Signs {
  private readonly gems: InstancedMesh; private readonly stands: InstancedMesh; private readonly glint: InstancedBufferAttribute;
  constructor(kit: Kit, private readonly spots: readonly { at: Object3D; /** Omwentelingen per seconde. */ pace: number }[]) {
    const shape = gemShape().clone(), n = spots.length; shape.setAttribute('glint', this.glint = new InstancedBufferAttribute(new Float32Array(n), 1));
    this.gems = new InstancedMesh(shape, GEM, n); this.stands = new InstancedMesh(stand(), TOY, n);
    for (const m of [this.gems, this.stands]) { m.frustumCulled = false; m.instanceMatrix.setUsage(DynamicDrawUsage); } this.glint.setUsage(DynamicDrawUsage);
    kit.scene.add(this.gems, this.stands); kit.animate((_, time) => this.update(time));
  }
  private update(time: number) {
    this.spots.forEach(({ at, pace }, i) => {
      at.updateWorldMatrix(true, false); M.copy(at.matrixWorld); this.stands.setMatrixAt(i, M);
      const beat = (time + i * 1.7) % 9; Q.setFromAxisAngle(UP, time * pace * Math.PI * 2 + i);
      this.gems.setMatrixAt(i, M.multiply(TURN.compose(P.set(0, HOVER, 0), Q, S))); this.glint.setX(i, clamp(beat / 0.9) % 1);
    });
    this.gems.instanceMatrix.needsUpdate = this.stands.instanceMatrix.needsUpdate = this.glint.needsUpdate = true;
  }
}
const M = new Matrix4(), TURN = new Matrix4(), Q = new Quaternion(), P = new Vector3(), S = new Vector3(SIZE, SIZE, SIZE), UP = new Vector3(0, 1, 0);
