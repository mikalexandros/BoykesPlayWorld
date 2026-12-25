import { Color, Group, Mesh, MeshLambertMaterial, Quaternion, SphereGeometry, Vector3, type Bone } from 'three';
import { Player } from '../kit';
import type { Cast } from '../types';
import { gunShape, merge, solid } from './shapes';

const from = new Vector3(), to = new Vector3(), goal = new Vector3(), parent = new Quaternion(), world = new Quaternion(), turn = new Quaternion();
/** Waar verf op het lijf komt te zitten, gezien vanuit het personage. */
const MARKS = [[0.2, 1.02, 0.4], [-0.42, 0.78, 0.2], [0.05, 0.68, 0.44]];

/** Een speler zoals de anderen hem zien: personage met verfpistool, verfvlekken en een schild als hij net terug is. */
export class Fighter extends Player {
  readonly gun: Mesh; private rig = new Group(); private spots: Mesh<SphereGeometry, MeshLambertMaterial>[]; readonly shield: Mesh<SphereGeometry, MeshLambertMaterial>;
  private arm: Bone; private hand: Bone; private kick = 0;
  constructor(cast: Cast) {
    super(cast, { tagY: 2.72 });
    this.gun = solid(merge(gunShape(cast.teamColor))); this.gun.scale.setScalar(1.15);
    const blob = new SphereGeometry(0.17, 14, 10);
    this.spots = MARKS.map(([x, y, z]) => { const m = new Mesh(blob, new MeshLambertMaterial()); m.position.set(x, y, z); m.scale.set(1, 1, 0.35); m.lookAt(x * 2, y, z * 2); m.visible = false; return m; });
    this.shield = new Mesh(new SphereGeometry(1.15, 24, 16), new MeshLambertMaterial({ color: '#ffffff', transparent: true, opacity: 0.32, depthWrite: false })); this.shield.position.y = 1.05; this.shield.visible = false;
    this.rig.add(this.gun, ...this.spots); this.add(this.rig, this.shield);
    // Namen zitten niet door de muur heen: dan weet je waar iedereen staat.
    this.tag.material.depthTest = true; this.tag.scale.set(1.5, 0.6, 1);
    const bone = (n: string) => this.actor.getObjectByName(`mixamorig${n}`) as Bone; this.arm = bone('RightArm'); this.hand = bone('RightHand');
    this.actor.traverse((o) => { o.castShadow = false; });
  }
  fire() { this.kick = 1; }
  /** Kleuren van de verf op zijn lijf. */
  mark(colors: string[]) { this.spots.forEach((s, i) => { s.visible = i < colors.length; if (s.visible) (s.material.color as Color).set(colors[i]); }); }
  /** `yaw` in de wereld van three, `pitch` omhoog positief; `armed` = het pistool in de aanslag. */
  pose(dt: number, time: number, yaw: number, pitch: number, armed: boolean) {
    this.actor.rotation.y = yaw; this.rig.rotation.y = yaw; this.actor.update(dt, time);
    this.kick *= Math.exp(-dt * 16); this.gun.visible = armed; if (!armed) return;
    // Rechts is -x: het personage kijkt naar +z, het pistool wijst naar -z en draait dus om.
    this.gun.position.set(-0.4, 0.86 + pitch * 0.12, 0.62 - this.kick * 0.12); this.gun.rotation.set(pitch + this.kick * 0.18, Math.PI, 0, 'YXZ');
    this.updateMatrixWorld(true);
    // De arm wijst naar de greep.
    this.arm.getWorldPosition(from); this.hand.getWorldPosition(to); this.gun.getWorldPosition(goal);
    turn.setFromUnitVectors(to.sub(from).normalize(), goal.sub(from).normalize()); this.arm.getWorldQuaternion(world); this.arm.parent!.getWorldQuaternion(parent);
    this.arm.quaternion.copy(parent.invert()).multiply(turn).multiply(world);
  }
  override dispose() { super.dispose(); this.gun.geometry.dispose(); (this.gun.material as MeshLambertMaterial).dispose(); this.spots[0].geometry.dispose(); this.spots.forEach((s) => s.material.dispose()); this.shield.geometry.dispose(); this.shield.material.dispose(); }
}
