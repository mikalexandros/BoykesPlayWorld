import { Group, Vector2, Vector3 } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
import { reducedMotion } from '../core/settings';
import { ease } from '../core/tween';
import type { Screen } from '../ui/screens';
import { STAGE, type World } from '../world/World';
import { Title } from './Title';

/** Hoofdmenu: speelt zich af in de echte spelwereld, met alle personages op een podiumeilandje. */
export class MenuScene {
  readonly title = new Title();
  private actors: Actor[];
  private group = new Group();
  private screen: Screen = 'menu';
  private picked = 0;
  /** Vaste plekken in de rij, plus de plek vooraan voor het uitgelichte personage. */
  private homes: Vector3[];
  private spot: Vector3;
  private yaws: number[];
  /** Telt op bij elke keuze, zodat een eerdere opkomst stopt. */
  private entrance = 0;

  constructor(private engine: Engine, private world: World) {
    this.actors = ROSTER.map((d, i) => {
      const a = new Actor(d), k = i - (ROSTER.length - 1) / 2;
      const x = STAGE.x + k * 2.02, z = STAGE.z + 2.4 - Math.abs(k) * 0.55;
      a.position.set(x, world.terrain.height(x, z), z); a.rotation.y = -k * 0.13;
      return a;
    });
    this.homes = this.actors.map((a) => a.position.clone()); this.yaws = this.actors.map((a) => a.rotation.y);
    this.spot = new Vector3(STAGE.x - 1, world.terrain.height(STAGE.x - 1, STAGE.z + 3), STAGE.z + 3);
    this.group.add(...this.actors);
    world.scene.add(this.group);
    engine.camera.add(this.title); world.scene.add(engine.camera);
    engine.onResize.add(() => this.title.layout(engine.camera)); this.title.layout(engine.camera);
    engine.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (!this.group.visible) return;
      if (this.title.poke(new Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), engine.camera, engine.timeline)) audio.play('letter', Math.floor(Math.random() * 5));
      else this.poke(e.clientX, e.clientY);
    });
  }

  /** Tik op een personage: het springt op. */
  private poke(x: number, y: number) {
    const v = new Vector3(), size = (a: Actor) => innerHeight * 0.9 / (a.position.distanceTo(this.engine.camera.position) * Math.tan(this.engine.camera.fov * Math.PI / 360));
    const i = this.actors.findIndex((a) => { v.copy(a.position).setY(a.position.y + 1.1).project(this.engine.camera); return a.visible && a.jump === null && a.gait === 'none' && Math.hypot((v.x + 1) / 2 * innerWidth - x, (1 - v.y) / 2 * innerHeight - y) < size(this.actors[0]) * 0.6; });
    if (i < 0) return;
    audio.play('hop', i); void this.actors[i].leap(this.engine.timeline, { height: 1.1, air: 0.6 });
  }

  private pose = (): Pose => {
    const { fit, camera } = this.engine, tall = camera.aspect < 1.15;
    if (this.screen === 'characters') {
      const side = tall ? 0 : 1.75, y = this.spot.y;
      return { pos: new Vector3(this.spot.x + side * 0.8, y + 2.2, this.spot.z + 8 * Math.min(fit, 1.5)), look: new Vector3(this.spot.x + side, y + (tall ? 2.35 : 1.25), this.spot.z) };
    }
    if (this.screen === 'menu') return tall
      ? { pos: new Vector3(STAGE.x, 7, STAGE.z + 2 + 14 / camera.aspect), look: new Vector3(STAGE.x, 1.2, STAGE.z) } // de hele rij past in de breedte
      : { pos: new Vector3(STAGE.x - 4.4, 4.4, STAGE.z + 18), look: new Vector3(STAGE.x - 2.9, 4.5, STAGE.z - 4) };
    return { pos: new Vector3(STAGE.x + 6, 15, STAGE.z + 14), look: new Vector3(STAGE.x + 14, 5, STAGE.z - 30) };
  };

  enter() { this.engine.snap({ pos: new Vector3(STAGE.x + 30, 34, STAGE.z + 34), look: new Vector3(0, 6, -10) }); void this.go('menu', 2.8); }

  async go(screen: Screen, duration = 1.25) {
    this.group.visible = true;
    this.screen = screen;
    if (screen === 'menu') void this.title.show(this.engine.timeline); else void this.title.hide(this.engine.timeline);
    this.actors.forEach((a) => { a.mood = 'idle'; });
    if (screen !== 'characters') this.arrange(null);
    if (await this.engine.fly(duration, this.pose, screen === 'menu' ? 0 : 1)) this.engine.follow(this.pose, 3.5, screen === 'characters' ? 0.1 : 0.45);
  }

  /** Zet één personage in de schijnwerper (de rest maakt plaats), of iedereen terug in de rij. */
  private arrange(front: number | null) {
    this.entrance++;
    this.actors.forEach((a, i) => {
      a.halt(); a.rotation.y = this.yaws[i];
      a.visible = front === null || i === front;
      a.position.copy(i === front ? this.spot : this.homes[i]);
      if (i === front || (front === null && a.scale.x < 1)) void this.engine.timeline.tween(0.4, (t) => a.scale.setScalar(Math.max(0.01, t)), ease.back);
    });
  }

  pick(id: string) {
    this.picked = ROSTER.findIndex((r) => r.id === id);
    this.arrange(this.picked);
    this.actors.forEach((a) => { a.mood = 'idle'; });
    if (!reducedMotion()) void this.enterStage(this.actors[this.picked]);
  }

  /** Het gekozen personage rent het podium op, springt en juicht. */
  private async enterStage(a: Actor) {
    const id = this.entrance, tl = this.engine.timeline, x0 = this.spot.x - 4.6;
    const place = (x: number) => a.position.set(x, this.world.terrain.height(x, this.spot.z), this.spot.z);
    place(x0); a.rotation.y = Math.PI / 2; a.gait = 'run';
    await tl.tween(0.95, (t) => { if (id === this.entrance) place(x0 + (this.spot.x - x0) * t); }, (t) => t);
    if (id !== this.entrance) return;
    a.gait = 'none';
    await a.leap(tl, { height: 1.15, air: 0.62, crouch: 0.14, yaw: 0.15 });
    if (id !== this.entrance) return;
    a.mood = 'cheer'; await tl.wait(2);
    if (id === this.entrance) a.mood = 'idle';
  }

  leave() { void this.title.hide(this.engine.timeline); this.engine.timeline.wait(1.2).then(() => { if (this.away) this.group.visible = false; }); this.away = true; }
  private away = false;
  returned() { this.away = false; this.group.visible = true; }

  update(dt: number, time: number) {
    this.title.update(time);
    if (this.group.visible) for (const a of this.actors) a.update(dt, time);
  }
}
