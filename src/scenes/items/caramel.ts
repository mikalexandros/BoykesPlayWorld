import { Group, InstancedMesh, Matrix4, Mesh, Quaternion, Vector3 } from 'three';
import { audio } from '../../core/audio';
import { gemCount } from '../../game/items';
import { TOY } from '../../world/goods/toy';
import { flag, puddle, strand } from './props';
import { back, hill, inOut, out, rush, seg, type Act, type Event, type Stage } from './stage';

const AMBER = 0xf28a18, UP = new Vector3(0, 1, 0);

/** Plas karamel op een vakje, met een vlaggetje in de kleur van wie hem neerlegde. */
export class Trap extends Group {
  readonly pool = new Mesh(puddle(), TOY); private flag: Mesh;
  constructor(color: string) {
    super(); this.pool.receiveShadow = true; this.flag = flag(color);
    this.flag.position.set(-0.78, 0.06, -0.62); this.flag.rotation.set(-0.12, 0.35, 0.16); this.add(this.pool, this.flag); this.spread(1);
  }
  /** 0 = nog niets, 1 = helemaal uitgelopen. Het vlaggetje schiet er als laatste uit. */
  spread(t: number) {
    const k = Math.max(1e-3, back(seg(t, 0, 0.75))), up = Math.max(1e-3, back(seg(t, 0.6, 1)));
    this.pool.scale.set(k, 1 + (1 - k) * 2, k); this.flag.scale.setScalar(up);
  }
}

/** Slierten tussen de plas en wie zich los probeert te trekken. */
class Strings extends InstancedMesh {
  private from: Vector3[]; private to = new Vector3(); private d = new Vector3(); private q = new Quaternion(); private k = new Vector3(); private m = new Matrix4();
  /** Per sliert de plek aan het lijf, ten opzichte van wie eraan vastzit. */
  private static ON = [[-0.3, 0.14, 0], [0.3, 0.14, 0], [-0.24, 0.5, -0.1], [0.26, 0.42, -0.05], [-0.36, 0.1, 0.12], [0.36, 0.1, 0.1], [0, 0.72, -0.2]] as const;
  constructor(at: Vector3) {
    super(strand(), TOY, Strings.ON.length); this.frustumCulled = false; this.castShadow = true;
    this.from = Strings.ON.map(([x, , z], i) => new Vector3(at.x + x * 1.6 + Math.sin(i * 2.4) * 0.22, at.y + 0.1, at.z + z * 2 + Math.cos(i * 2.4) * 0.28));
  }
  pull(body: Vector3) {
    this.from.forEach((from, i) => {
      const [x, y, z] = Strings.ON[i], long = this.d.copy(this.to.set(body.x + x, body.y + y, body.z + z)).sub(from).length(), thick = 0.24 / Math.sqrt(0.6 + long);
      this.setMatrixAt(i, this.m.compose(from, this.q.setFromUnitVectors(UP, this.d.divideScalar(long || 1)), this.k.set(thick, long, thick)));
    });
    this.instanceMatrix.needsUpdate = true;
  }
}

/** Plakkaramel: hup, papiertje eraf, pats op het vakje. En dan heel onschuldig fluiten. */
export const karamel: Act = async (s, { player }) => {
  const { cast: { actors, group, name, tl, world } } = s, a = actors[player], tile = s.tile(a.position), at = world.tilePos(tile);
  void s.shoot(0.4, player, [a]);
  const candy = await s.pull(player, 'karamel', 1.35, `${name(player)} legt een Plakkaramel neer`), from = candy.position.clone(), paper = candy.getObjectByName('papier')!;
  void a.leap(tl, { height: 1.7, crouch: 0.14, air: 0.6 * s.pace });
  await s.tween(0.16, (t) => { paper.rotation.x = t * 5; candy.scale.setScalar(1.35 * (1 + 0.14 * hill(t))); });
  audio.play('pop', 1);
  await s.tween(0.26, (t) => {
    s.arc(candy.position, from, at, 0.4, rush(t)); candy.position.z += hill(t) * 1.2;
    paper.position.set(0, t * 1.4, -t * 0.6); paper.rotation.x = 5 + t * 6; paper.scale.setScalar(Math.max(1e-3, 1 - rush(t)));
  });
  const trap = new Trap(a.def.color); candy.removeFromParent(); trap.position.copy(at); group.add(trap); s.traps.set(tile, trap);
  audio.play('splash'); s.drops.splash(at, { count: 12, color: AMBER, size: 0.17, speed: 4.5, up: 5.5, ring: 0.5 }); s.cast.engine.kick(2);
  await s.tween(0.45, (t) => trap.spread(t));
  a.emote('noot', 1.3); a.mood = 'think';
  await s.wait(0.45);
  a.mood = 'idle';
};

/** Vast: rennen, rekken, en dan trekt de karamel hem terug. */
export async function stuck(s: Stage, { player, by, tile, gems, blocked }: Event<'stuck'>) {
  const { cast: { actors, name, hud, pay, world } } = s, a = actors[player], home = a.position.clone(), trap = s.traps.get(tile)!, dir = new Vector3(Math.sin(a.rotation.y), 0, Math.cos(a.rotation.y));
  s.traps.delete(tile);
  if (blocked) {
    void s.shoot(0.35, player, [a]);
    // De bel landt in de karamel, schudt zich los en knapt; de plas spat weg.
    const bubble = s.bubbles[player]; hud.say(`De zeepbel redt ${name(player)} van de karamel`, '#7db8ff', 1800); audio.play('splash'); bubble.poke(2);
    await s.wait(0.4);
    bubble.pop(s); s.drops.splash(world.tilePos(tile), { count: 14, color: AMBER, size: 0.17, speed: 7, up: 5, ring: 0.6 }); a.mood = 'cheer'; void s.tween(0.18, (t) => trap.spread(1 - t)).then(() => trap.removeFromParent());
    await s.wait(0.4); a.mood = 'idle';
    return;
  }
  hud.say(by === player ? `${name(player)} plakt vast in de eigen karamel` : gems ? `${name(player)} plakt vast! ${gemCount(gems)} voor ${name(by)}.` : `${name(player)} plakt vast!`, '#ffb070', 2600);
  const strings = new Strings(home); s.cast.group.add(strings); strings.pull(home);
  audio.play('splash'); s.drops.splash(home, { count: 8, color: AMBER, size: 0.15, speed: 3, up: 4, ring: 0.5 });
  // Het beeld blijft op de plas staan, zodat je ziet hoe ver hij komt en hoe hard hij terugkomt. Zijn gezicht wijst zo veel mogelijk naar ons.
  const body = a.position, REACH = 2.5, turn = Math.atan2(dir.x, dir.z); void s.shoot(0.35, player, [{ position: home }, { position: home.clone().addScaledVector(dir, REACH) }]); void a.face(Math.sign(turn) * Math.min(Math.abs(turn), 1.1), 0.25);
  const go = (far: number) => { body.copy(home).addScaledVector(dir, far); strings.pull(body); };
  a.gait = 'run'; audio.play('slip');
  await s.tween(0.46, (t) => go((REACH - 0.15) * out(t)));
  await s.tween(0.3, (t) => go(REACH - 0.15 * (1 - t) + Math.sin(t * 40) * 0.05));
  a.gait = 'none'; a.mood = 'slip'; audio.play('bonk');
  await s.tween(0.15, (t) => go(REACH - (REACH + 0.45) * rush(t)));
  s.hit(s.p.copy(home).addScaledVector(dir, -0.7).setY(home.y + 1), 1, 2); a.bump(6);
  if (gems) { pay(player, -gems); void s.gems(gems, s.p.copy(home).setY(home.y + 1.6), actors[by]).then(() => pay(by, gems)); }
  await s.tween(0.28, (t) => go(-0.45 * (1 - back(t))));
  strings.removeFromParent(); strings.dispose(); void s.tween(0.25, (t) => trap.spread(1 - inOut(t))).then(() => trap.removeFromParent());
  a.mood = 'sad';
  await s.wait(gems ? 0.75 : 0.5);
  body.copy(home); a.mood = 'idle';
}
