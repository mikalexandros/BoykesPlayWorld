import { CircleGeometry, Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, Scene, Vector3 } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import type { Engine, Pose } from '../core/Engine';
import { settings } from '../core/settings';
import type { Screen, Stage } from '../ui/screens';

/** Decor achter titel, menu en alle schermen eromheen: de vier helden op een rustig strandje. Staat los van de kaarten, dus het laadt meteen. */
export class MenuScene implements Stage {
  readonly scene = new Scene();
  readonly sun = new DirectionalLight(0xfff0d8, 2.4);
  private cast = ROSTER.map((d) => new Actor(d));
  private order = [...settings.characters];
  private tagged: HTMLElement[] = [];
  private v = new Vector3();

  constructor(private engine: Engine) {
    this.scene.background = new Color('#cfe6e4');
    this.sun.position.set(6, 12, 9);
    const ground = new Mesh(new CircleGeometry(14, 64).rotateX(-Math.PI / 2), new MeshStandardMaterial({ color: '#ead9bc', roughness: 1 }));
    ground.receiveShadow = true;
    this.scene.add(new HemisphereLight(0xffffff, 0xd8c7a8, 1.7), this.sun, this.sun.target, ground, ...this.cast);
    this.arrange();
  }

  private pose = (): Pose => { const far = Math.max(12, 17 * innerHeight / innerWidth * 1.2); return { pos: new Vector3(0, 2.6, far), look: new Vector3(0, 1.4, 0) }; };
  private arrange() { this.order.forEach((id, i) => { this.cast.find((a) => a.def.id === id)!.position.set((i - 1.5) * 2.3, 0, 0); }); }

  enter(_first: Screen) { this.engine.use(this.scene, this.sun); this.engine.snap(this.pose()); this.engine.follow(this.pose, 4); }
  async go(screen: Screen) { this.tagged = []; if (screen !== 'setup' && screen !== 'room') { this.order = [...settings.characters]; this.arrange(); } }
  line(ids: string[]) { this.order = [...ids]; this.arrange(); }
  greet(slot: number, human: boolean) { const a = this.cast.find((c) => c.def.id === this.order[slot]); if (a) { a.mood = human ? 'wave' : 'idle'; } }
  tags(els: HTMLElement[]) { this.tagged = els; }
  pick(_id: string) {}
  /** Vertrek naar de race; `punch` knipt het kaartje van een plek. */
  async depart(punch: (slot: number) => void) { for (let i = 0; i < 4; i++) { punch(i); await this.engine.timeline.wait(0.12); } }
  leave() { this.tagged = []; }
  returned() { this.enter('menu'); }

  update(dt: number, time: number) {
    if (this.engine.scene !== this.scene) return;
    for (const a of this.cast) a.update(dt, time);
    this.tagged.forEach((el, i) => { this.v.set((i - 1.5) * 2.3, 0, 0).project(this.engine.camera); el.style.transform = `translate(${((this.v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - this.v.y) / 2 * innerHeight).toFixed(1)}px)`; });
  }
}
