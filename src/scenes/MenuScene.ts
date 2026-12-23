import { Group, Vector2, Vector3 } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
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

  constructor(private engine: Engine, world: World) {
    this.actors = ROSTER.map((d, i) => {
      const a = new Actor(d), k = i - (ROSTER.length - 1) / 2;
      const x = STAGE.x + k * 1.95, z = STAGE.z + 2.4 - Math.abs(k) * 0.55;
      a.position.set(x, world.terrain.height(x, z), z); a.rotation.y = -k * 0.13;
      return a;
    });
    this.homes = this.actors.map((a) => a.position.clone());
    this.spot = new Vector3(STAGE.x - 1, world.terrain.height(STAGE.x - 1, STAGE.z + 3), STAGE.z + 3);
    this.group.add(...this.actors);
    world.scene.add(this.group);
    engine.camera.add(this.title); world.scene.add(engine.camera);
    engine.onResize.add(() => this.title.layout(engine.camera)); this.title.layout(engine.camera);
    engine.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (!this.group.visible) return;
      if (this.title.poke(new Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), engine.camera, engine.timeline)) audio.play('letter', Math.floor(Math.random() * 5));
    });
  }

  private pose = (): Pose => {
    const { fit, camera } = this.engine, tall = camera.aspect < 1.15;
    if (this.screen === 'characters') {
      const side = tall ? 0 : 1.45, y = this.spot.y;
      return { pos: new Vector3(this.spot.x + side * 0.8, y + 2, this.spot.z + 6.4 * Math.min(fit, 1.5)), look: new Vector3(this.spot.x + side, y + (tall ? 1.35 : 0.85), this.spot.z) };
    }
    if (this.screen === 'menu') return tall
      ? { pos: new Vector3(STAGE.x, 7, STAGE.z + 2 + 18 / camera.aspect), look: new Vector3(STAGE.x, 1.2, STAGE.z) } // de hele rij past in de breedte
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
    this.actors.forEach((a, i) => {
      a.visible = front === null || i === front;
      a.position.copy(i === front ? this.spot : this.homes[i]);
      if (i === front || (front === null && a.scale.x < 1)) void this.engine.timeline.tween(0.4, (t) => a.scale.setScalar(Math.max(0.01, t)), ease.back);
    });
  }

  pick(id: string) {
    this.picked = ROSTER.findIndex((r) => r.id === id);
    this.arrange(this.picked);
    this.actors.forEach((a, i) => { a.mood = i === this.picked ? 'cheer' : 'idle'; });
    this.engine.timeline.wait(1.4).then(() => { this.actors[this.picked].mood = 'idle'; });
    this.actors[this.picked].bump(7);
  }

  leave() { void this.title.hide(this.engine.timeline); this.engine.timeline.wait(1.2).then(() => { if (this.away) this.group.visible = false; }); this.away = true; }
  private away = false;
  returned() { this.away = false; this.group.visible = true; }

  update(dt: number, time: number) {
    this.title.update(time);
    if (this.group.visible) for (const a of this.actors) a.update(dt, time);
  }
}
