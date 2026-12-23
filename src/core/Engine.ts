import { CatmullRomCurve3, NeutralToneMapping, PCFShadowMap, PerspectiveCamera, Vector3, WebGLRenderer, type Scene } from 'three';
import { ease, Timeline } from './tween';
import { onSettings, reducedMotion, settings } from './settings';
import { makeEnvironment } from '../world/materials';

/** Camerastand. `fov` (graden) en `roll` (radialen) mogen weg: dan geldt de gewone lens, waterpas. */
export interface Pose { pos: Vector3; look: Vector3; fov?: number; roll?: number }
/** Eén doorlopende camerabeweging langs punten. Zonder `cut` begint die waar de camera nu is. */
export interface Shot { pos: Vector3[]; look: Vector3[]; fov?: number[]; cut?: boolean; easing?: (t: number) => number }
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
  private shadowSize = -1;

  constructor(canvas: HTMLCanvasElement, private scene: Scene, private sunShadow: { mapSize: { set(x: number, y: number): void }; map: { dispose(): void } | null }, private setShadow: (on: boolean) => void) {
    this.renderer = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.toneMapping = NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.shadowMap.type = PCFShadowMap;
    this.scene.environment = makeEnvironment(this.renderer);
    addEventListener('resize', () => { this.applyQuality(); this.renderer.render(this.scene, this.camera); });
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
  /** Filmische beweging over een vloeiende kromme; blijft op het laatste punt staan. Geeft false als een andere camerabeweging het overnam. */
  async path(duration: number, { pos, look, cut, easing = ease.inOut }: Shot, tl = this.timeline): Promise<boolean> {
    const from = cut ? [] : [this.pos.clone()], to = cut ? [] : [this.look.clone()], a = [...from, ...pos], b = [...to, ...look];
    const end = { pos: a[a.length - 1], look: b[b.length - 1] };
    if (reducedMotion()) { this.snap(end); return true; }
    const id = ++this.flight, p = new CatmullRomCurve3(a, false, 'centripetal'), l = new CatmullRomCurve3(b, false, 'centripetal');
    this.goal = () => ({ pos: this.pos, look: this.look });
    await tl.tween(duration, (t) => { if (id === this.flight) { p.getPoint(t, this.pos); l.getPoint(t, this.look); } }, easing);
    if (id !== this.flight) return false;
    this.goal = () => end;
    return true;
  }
  /** Korte trilling van de camera, bijvoorbeeld bij een klap. */
  shake(_strength = 0.3, _seconds = 0.4) {}
  /** Kleine stoot in de lens: positief zoomt even in, negatief geeft vaart. */
  kick(_degrees = 3) {}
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
      this.renderer.render(this.scene, this.camera);
    });
  }

  /** Eén stap van de hele wereld, zonder te tekenen. */
  private frame(dt: number) {
    this.time += dt;
    this.timeline.update(dt);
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
    this.renderer.render(this.scene, this.camera);
  }

  /** Verlaagt de resolutie stapsgewijs als het apparaat het niet bijhoudt. */
  private adapt(dt: number) {
    if (dt > 0.5) return;
    this.slow = dt > 1 / 32 ? this.slow + dt : Math.max(0, this.slow - dt * 2);
    if (this.slow > 2.5 && this.scale > 0.55) { this.scale *= 0.82; this.slow = 0; this.applyQuality(); }
  }
}
