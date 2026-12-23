import { NeutralToneMapping, PCFShadowMap, PerspectiveCamera, WebGLRenderer, type Scene } from 'three';
import { Timeline } from './tween';
import { LENS, Rig, type Pose, type Shot } from './camera';
import { onSettings, settings } from './settings';
import { makeEnvironment } from '../world/materials';

export type { Pose, Shot } from './camera';
const PIXELS = { laag: 1, midden: 1.5, hoog: 2 }, SHADOW = { laag: 0, midden: 1024, hoog: 2048 };

/** Renderer, camera en hoofdlus. Scènes hangen hun update-functie aan `onUpdate`. */
export class Engine {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(LENS, 1, 0.3, 900);
  readonly timeline = new Timeline();
  private rig = new Rig();
  /** Waar de camera naar kijkt. */
  readonly focus = this.rig.look;
  onUpdate: (dt: number, time: number) => void = () => {};
  onResize = new Set<() => void>();
  time = 0;
  private slow = 0; private scale = 1; private last = 0;
  private shadowSize = -1;

  constructor(canvas: HTMLCanvasElement, private scene: Scene, private sunShadow: { mapSize: { set(x: number, y: number): void }; map: { dispose(): void } | null }, private setShadow: (on: boolean) => void) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.environment = makeEnvironment(this.renderer);
    addEventListener('resize', () => { this.applyQuality(); this.rig.apply(this.camera, this.time); this.renderer.render(this.scene, this.camera); });
    onSettings(() => { this.scale = 1; this.applyQuality(); });
    this.applyQuality();
  }

  /** Op smalle schermen gaat de camera verder weg, zodat dezelfde breedte zichtbaar blijft. */
  get fit() { return Math.min(1.75, Math.max(1, 1.25 / this.camera.aspect)); }

  private applyQuality() {
    const q = settings.quality, size = SHADOW[q];
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, PIXELS[q]) * this.scale);
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (size !== this.shadowSize) {
      this.shadowSize = size;
      this.renderer.shadowMap.enabled = size > 0;
      this.setShadow(size > 0);
      if (size) this.sunShadow.mapSize.set(size, size);
      this.sunShadow.map?.dispose(); this.sunShadow.map = null;
    }
    this.onResize.forEach((fn) => fn());
  }

  /** Doel van de camera op dit moment. */
  get goal() { return this.rig.goal; }
  set goal(goal: () => Pose) { this.rig.goal = goal; }
  /** Hoogte van grond of water op (x, z). Zolang die er is gaat geen vlucht door land of zee. */
  set floor(floor: (x: number, z: number) => number) { this.rig.floor = floor; }

  /** Camera volgt een (bewegend) doel. Een hogere `stiffness` zit er dichter op; verspringt het doel, dan volgt een korte vlucht. */
  follow(goal: () => Pose, stiffness = 3, drift = 0) { this.rig.follow(goal, stiffness, drift); }
  /** Vlucht naar een (bewegende) pose en blijft die daarna volgen; `lift` is de boog omhoog. Geeft false als een andere camerabeweging het overnam. */
  fly(duration: number, goal: () => Pose, lift = 0, tl = this.timeline) { return this.rig.fly(duration, goal, lift, tl); }
  /** Filmshot langs punten of achter iets aan; blijft op het eind staan. Geeft false als een andere camerabeweging het overnam. */
  path(duration: number, shot: Shot, tl = this.timeline) { return this.rig.path(duration, shot, tl); }
  /** Korte trilling van de camera, bijvoorbeeld bij een klap. */
  shake(strength = 0.3, seconds = 0.4) { this.rig.shake(strength, seconds); }
  /** Kleine stoot in de lens: positief zoomt even in, negatief geeft vaart. */
  kick(degrees = 3) { this.rig.kick(degrees); }
  cancelFlight() { this.rig.release(); }
  snap(pose: Pose) { this.rig.snap(pose); }

  /** Online moet het spel doorlopen als dit tabblad even niet in beeld is: anderen wachten op dit apparaat. */
  set background(on: boolean) { this.inBackground = on; this.onVisibility(); }
  private inBackground = false;
  private ticker: Worker | null = null;
  private onVisibility = () => {
    if (!document.hidden || !this.inBackground) { this.ticker?.terminate(); this.ticker = null; return this.loop(); }
    if (this.ticker) return;
    // Browsers knijpen timers van een verborgen tabblad af, maar niet die van een worker.
    this.renderer.setAnimationLoop(null);
    const url = URL.createObjectURL(new Blob(['setInterval(() => postMessage(0), 50)'], { type: 'text/javascript' }));
    this.ticker = new Worker(url); URL.revokeObjectURL(url);
    this.ticker.onmessage = () => {
      const now = performance.now(); let left = Math.min(2, (now - this.last) / 1000);
      for (this.last = now; left > 0; left -= 0.05) this.frame(Math.min(left, 0.05));
    };
  };

  start() {
    this.last = performance.now();
    document.addEventListener('visibilitychange', this.onVisibility);
    this.loop();
  }

  private loop() {
    this.renderer.setAnimationLoop((now) => {
      // De tijd van het eerste beeld kan vóór de start liggen; terugspoelen mag nooit.
      const raw = Math.max(0, now - this.last) / 1000;
      this.last = now;
      this.frame(Math.min(raw, 0.1));
      // Eerst eventueel schalen, dan tekenen: setSize wist het canvas.
      this.adapt(raw);
      this.renderer.render(this.scene, this.camera);
    });
  }

  /** Eén stap van de hele wereld, zonder te tekenen. */
  private frame(dt: number) {
    this.time += dt;
    this.timeline.update(dt);
    this.onUpdate(dt, this.time);
    this.rig.update(dt); this.rig.apply(this.camera, this.time);
  }

  /** Voor controle tijdens ontwikkelen: zet de lus stil en speelt `seconds` af in vaste stappen, met één beeld aan het eind. */
  async step(seconds: number, dt = 1 / 30) {
    this.renderer.setAnimationLoop(null);
    for (let t = 0; t < seconds; t += dt) { this.frame(dt); await new Promise((r) => setTimeout(r)); }
    this.renderer.render(this.scene, this.camera);
  }

  /** Verlaagt de resolutie stapsgewijs als het apparaat het niet bijhoudt. */
  private adapt(dt: number) {
    if (dt > 0.5) return;
    this.slow = dt > 1 / 32 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5 && this.scale > 0.55) { this.scale *= 0.82; this.slow = 0; this.applyQuality(); }
  }
}
