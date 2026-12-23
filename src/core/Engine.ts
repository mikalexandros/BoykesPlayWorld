import { NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Vector3, WebGLRenderer, type Scene, type ToneMapping } from 'three';
import { ease, Timeline } from './tween';
import { onSettings, reducedMotion, settings } from './settings';
import { makeEnvironment } from '../world/materials';

export interface Pose { pos: Vector3; look: Vector3 }
/** Een eigen scène die tijdelijk de wereld vervangt, zoals een minigame. */
export interface Stage { scene: Scene; camera: PerspectiveCamera; toneMapping: ToneMapping; exposure: number; update(dt: number, time: number): void }
const PIXELS = { laag: 1, midden: 1.5, hoog: 2 }, SHADOW = { laag: 0, midden: 1024, hoog: 2048 };

/** Renderer, camera en hoofdlus. Scènes hangen hun update-functie aan `onUpdate`. */
export class Engine {
  readonly renderer: WebGLRenderer;
  readonly camera = new PerspectiveCamera(36, 1, 0.3, 900);
  readonly timeline = new Timeline();
  readonly focus = new Vector3();
  onUpdate: (dt: number, time: number) => void = () => {};
  onResize = new Set<() => void>();
  time = 0;
  private pos = new Vector3(); private look = new Vector3();
  private goal: () => Pose = () => ({ pos: this.pos, look: this.look });
  private stiffness = 3; private flight = 0; private drift = 0;
  private slow = 0; private scale = 1; private last = 0;
  private shadowSize = -1; private stage: Stage | null = null;

  constructor(canvas: HTMLCanvasElement, readonly scene: Scene, private sunShadow: { mapSize: { set(x: number, y: number): void }; map: { dispose(): void } | null }, private setShadow: (on: boolean) => void) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.environment = makeEnvironment(this.renderer);
    addEventListener('resize', () => { this.applyQuality(); this.render(); });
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
    if (this.stage) { this.stage.camera.aspect = this.camera.aspect; this.stage.camera.updateProjectionMatrix(); }
    if (size !== this.shadowSize) {
      this.shadowSize = size;
      this.renderer.shadowMap.enabled = size > 0;
      this.setShadow(size > 0);
      if (size) this.sunShadow.mapSize.set(size, size);
      this.sunShadow.map?.dispose(); this.sunShadow.map = null;
    }
    this.onResize.forEach((fn) => fn());
  }

  /** Zet een andere scène in beeld; null brengt de wereld terug. De wereld staat zolang stil. */
  show(stage: Stage | null) {
    this.stage = stage;
    this.renderer.toneMapping = stage?.toneMapping ?? NeutralToneMapping;
    this.renderer.toneMappingExposure = stage?.exposure ?? 1.08;
    if (stage) { stage.camera.aspect = this.camera.aspect; stage.camera.updateProjectionMatrix(); }
    this.slow = 0;
  }
  render() { const s = this.stage ?? this; this.renderer.render(s.scene, s.camera); }

  /** Camera volgt een (bewegend) doel met demping. */
  follow(goal: () => Pose, stiffness = 3, drift = 0) { this.flight++; this.goal = goal; this.stiffness = stiffness; this.drift = reducedMotion() ? 0 : drift; }

  /** Vlucht naar een pose en blijft die daarna volgen. Geeft false als een andere camerabeweging het overnam. */
  async fly(duration: number, goal: () => Pose, lift = 0, tl = this.timeline): Promise<boolean> {
    if (reducedMotion()) { this.snap(goal()); this.goal = goal; return true; }
    const id = ++this.flight, p0 = this.pos.clone(), l0 = this.look.clone();
    this.goal = () => ({ pos: this.pos, look: this.look });
    await tl.tween(duration, (t) => {
      if (id !== this.flight) return;
      const g = goal();
      this.pos.lerpVectors(p0, g.pos, t); this.pos.y += Math.sin(t * Math.PI) * lift;
      this.look.lerpVectors(l0, g.look, t);
    }, ease.inOut);
    if (id !== this.flight) return false;
    this.goal = goal;
    return true;
  }
  cancelFlight() { this.flight++; }
  snap(pose: Pose) { this.flight++; this.pos.copy(pose.pos); this.look.copy(pose.look); this.goal = () => pose; }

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
      this.render();
    });
  }

  /** Eén stap van de hele wereld (of van de scène die ervoor in de plaats staat), zonder te tekenen. */
  frame(dt: number) {
    this.time += dt;
    this.timeline.update(dt);
    if (this.stage) return this.stage.update(dt, this.time);
    this.onUpdate(dt, this.time);
    const g = this.goal(), k = 1 - Math.exp(-dt * this.stiffness);
    this.pos.lerp(g.pos, k); this.look.lerp(g.look, k);
    this.camera.position.copy(this.pos);
    this.camera.position.x += Math.sin(this.time * 0.23) * this.drift; this.camera.position.y += Math.sin(this.time * 0.31) * this.drift * 0.35;
    this.camera.lookAt(this.look);
    this.focus.copy(this.look);
  }

  /** Voor controle tijdens ontwikkelen: zet de lus stil en speelt `seconds` af in vaste stappen, met één beeld aan het eind. */
  async step(seconds: number, dt = 1 / 30) {
    this.renderer.setAnimationLoop(null);
    for (let t = 0; t < seconds; t += dt) { this.frame(dt); await new Promise((r) => setTimeout(r)); }
    this.render();
  }

  /** Verlaagt de resolutie stapsgewijs als het apparaat het niet bijhoudt. */
  private adapt(dt: number) {
    if (dt > 0.5) return;
    this.slow = dt > 1 / 32 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5 && this.scale > 0.55) { this.scale *= 0.82; this.slow = 0; this.applyQuality(); }
  }
}
