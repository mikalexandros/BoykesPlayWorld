import { NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Scene, WebGLRenderer, type DirectionalLight, type Texture, type ToneMapping } from 'three';
import { Timeline } from './tween';
import { LENS, Rig, type Pose, type Shot } from './camera';
import { Post, type Look } from './post';
import { onSettings, settings } from './settings';
import { makeEnvironment } from '../world/materials';

export type { Pose, Shot } from './camera';
/** Deel van het scherm met een eigen camera, in schermpunten vanaf linksboven. Voor een gedeeld scherm. */
export interface Pane { camera: PerspectiveCamera; x: number; y: number; w: number; h: number }
/** Een eigen scène die tijdelijk de wereld vervangt, zoals een grote minigame. */
export interface Stage { scene: Scene; camera: PerspectiveCamera; toneMapping: ToneMapping; exposure: number; update(dt: number, time: number): void; /** Zonder vakken vult `camera` het hele scherm. */ panes?(): readonly Pane[] | null }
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
  private post: Post;
  /** Sterkte van alle beeldeffecten samen, en of ze nog aan mogen. */
  private power = 0; private effects = true; private quality = settings.quality;
  private slow = 0; private mean = 0; private before = 0; private scale = 1; private last = 0;
  private shadowSize = -1; private stage: Stage | null = null;

  /** Wat er in beeld is zolang er geen minigame speelt: het menudecor of een kaart. Zie `use`. */
  scene = new Scene();
  /** Spiegeling van de lucht, voor elke scène met glanzende materialen. */
  readonly environment: Texture;
  private sun: DirectionalLight | null = null;

  constructor(canvas: HTMLCanvasElement) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = PCFShadowMap;
    // Iedereen werpt schaduw, ook een lijf op een laag die deze camera niet ziet: het eigen lijf in first person. Zo past één schaduwkaart bij elk vak.
    const { shadowMap } = this.renderer, cast = shadowMap.render.bind(shadowMap);
    shadowMap.render = (lights, scene, camera) => { const { mask } = camera.layers; camera.layers.enableAll(); cast(lights, scene, camera); camera.layers.mask = mask; };
    // Een beeld bestaat uit meerdere rondes; de tellers horen over het hele beeld te gaan.
    this.renderer.info.autoReset = false;
    this.environment = makeEnvironment(this.renderer);
    this.post = new Post(this.renderer);
    addEventListener('resize', () => { this.applyQuality(); this.rig.apply(this.camera, this.time); this.draw(); });
    onSettings(() => {
      if (settings.quality !== this.quality) { this.scale = 1; this.slow = this.before = 0; this.effects = true; }
      this.applyQuality();
    });
    this.applyQuality();
  }

  /** Op smalle schermen gaat de camera verder weg, zodat dezelfde breedte zichtbaar blijft. */
  get fit() { return Math.min(1.75, Math.max(1, 1.25 / this.camera.aspect)); }

  /** Sterkte van gloed, onscherpe randen, vignet en onderwaterbeeld. Zet een of meer waarden: `engine.look = { water: 1 }`. */
  get look(): Look { return this.post.look; }
  set look(look: Partial<Look>) { Object.assign(this.post.look, look); }

  private applyQuality() {
    const q = this.quality = settings.quality, size = SHADOW[q];
    this.power = q === 'laag' || !this.effects ? 0 : 1;
    if (!this.power) this.post.release();
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, PIXELS[q]) * this.scale);
    this.renderer.setSize(innerWidth, innerHeight);
    this.camera.aspect = innerWidth / innerHeight;
    this.camera.updateProjectionMatrix();
    if (this.stage) { this.stage.camera.aspect = this.camera.aspect; this.stage.camera.updateProjectionMatrix(); }
    if (size !== this.shadowSize) {
      this.shadowSize = size;
      this.renderer.shadowMap.enabled = size > 0;
      this.fitShadow();
    }
    this.onResize.forEach((fn) => fn());
  }

  private fitShadow() {
    const { sun, shadowSize: size } = this; if (!sun) return;
    sun.castShadow = size > 0; if (size) sun.shadow.mapSize.set(size, size);
    sun.shadow.map?.dispose(); sun.shadow.map = null;
  }

  /** Wisselt van decor, bijvoorbeeld van het menu naar een kaart. */
  use(scene: Scene, sun: DirectionalLight) {
    this.camera.removeFromParent(); this.scene = scene; this.sun = sun; scene.environment = this.environment; scene.add(this.camera);
    this.fitShadow();
  }

  /** Zet een andere scène in beeld; null brengt de wereld terug. De wereld staat zolang stil. */
  show(stage: Stage | null) {
    this.stage = stage;
    this.renderer.toneMapping = stage?.toneMapping ?? NeutralToneMapping;
    this.renderer.toneMappingExposure = stage?.exposure ?? 1.08;
    if (stage) { stage.camera.aspect = this.camera.aspect; stage.camera.updateProjectionMatrix(); }
    this.slow = this.before = 0;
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
      this.draw();
    });
  }

  /** Eén stap van de hele wereld (of van de scène die ervoor in de plaats staat), zonder te tekenen. */
  frame(dt: number) {
    this.time += dt;
    this.timeline.update(dt);
    if (this.stage) return this.stage.update(dt, this.time);
    this.onUpdate(dt, this.time);
    this.rig.update(dt); this.rig.apply(this.camera, this.time); this.post.look.update(dt);
  }

  draw() {
    const { stage } = this, panes = stage?.panes?.(); this.renderer.info.reset();
    if (stage && panes?.length) this.split(stage.scene, panes); else if (stage) this.renderer.render(stage.scene, stage.camera); else if (this.power > 0) this.post.draw(this.scene, this.camera, this.power, settings.quality === 'hoog', this.time); else this.renderer.render(this.scene, this.camera);
  }

  /** Elke speler op dit apparaat een eigen vak. De scène is in elk vak dezelfde: plaatsen uitrekenen en schaduw tekenen hoeft maar één keer. */
  private split(scene: Scene, panes: readonly Pane[]) {
    const { renderer } = this; renderer.setScissorTest(true); scene.updateMatrixWorld(); scene.matrixWorldAutoUpdate = false;
    for (const { camera, x, y, w, h } of panes) { renderer.setViewport(x, innerHeight - y - h, w, h); renderer.setScissor(x, innerHeight - y - h, w, h); renderer.render(scene, camera); renderer.shadowMap.autoUpdate = false; }
    scene.matrixWorldAutoUpdate = renderer.shadowMap.autoUpdate = true; renderer.setScissorTest(false); renderer.setViewport(0, 0, innerWidth, innerHeight);
  }

  /** Voor controle tijdens ontwikkelen: zet de lus stil en speelt `seconds` af in vaste stappen, met één beeld aan het eind. */
  async step(seconds: number, dt = 1 / 30) {
    this.renderer.setAnimationLoop(null);
    for (let t = 0; t < seconds; t += dt) { this.frame(dt); await new Promise((r) => setTimeout(r)); }
    this.draw();
  }

  /**
   * Houdt het apparaat het niet bij, dan doven eerst de effecten uit en daalt daarna de resolutie, stap voor stap. Er is geen weg terug:
   * een beeld dat heen en weer springt valt meer op dan een beeld dat iets zachter is.
   */
  private adapt(dt: number) {
    if (dt > 0.5) return;
    if (!this.effects && this.power > 0) { this.power = Math.max(0, this.power - dt * 2); if (!this.power) this.post.release(); }
    this.mean += (dt - this.mean) * 0.05;
    this.slow = dt > 1 / 32 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow < 2.5) return;
    this.slow = 0;
    if (this.power > 0) { this.effects = false; return; }
    // Hielp de vorige stap niet, dan ligt het niet aan het aantal beeldpunten en wordt nog minder alleen lelijker.
    if (this.scale < 0.6 || this.before && this.mean > this.before * 0.92) return;
    this.before = this.mean; this.scale *= 0.82; this.applyQuality();
  }
}
