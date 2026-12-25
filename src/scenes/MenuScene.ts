import { CircleGeometry, Group, Mesh, MeshBasicMaterial, Vector2, Vector3 } from 'three';
import { Actor, type Mood } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import { audio } from '../core/audio';
import type { Engine, Pose } from '../core/Engine';
import { reducedMotion, settings } from '../core/settings';
import { ease } from '../core/tween';
import type { Screen, Stage } from '../ui/screens';
import { BAR, DECK, onDeck, rad } from '../world/haven';
import { berth } from '../world/places/zee/boten';
import { Puffs } from '../world/puffs';
import type { World } from '../world/World';
import { Title } from './Title';

const TAN = Math.tan(18 * Math.PI / 180), HERO = 2.4, DEG = Math.PI / 180;
/** Losse groepsfoto voor titel en menu, en waar de anderen wachten als één held in de schijnwerper staat. */
const PHOTO = [[-3.05, 1.75, 0.2], [-1.05, 2.5, 0.06], [1.05, 1.9, -0.08], [2.95, 2.45, -0.24]], SMALL = [[-2.45, 1.7, 0.16], [-0.85, 2.6, 0.05], [0.85, 1.8, -0.06], [2.4, 2.5, -0.18]];
/** In de schijnwerper, met de anderen wachtend bij de strandbar. */
const STAR = [-0.4, 2.2], BEHIND = [[0.9, -1.7, -0.7], [2.3, -2.1, -0.95], [0.55, -3, -0.6]], BEHIND_TALL = [[3.9, 1.4, -1.3], [2.4, -2, -0.95], [3.6, -1.6, -1.1]];
/** Aan de strandbar: de eerste bestelt, de rest kijkt om. */
const QUEUE = [[4, -2.7, 2.5], [1.8, -3.1, -0.4], [3.1, -3.8, -0.5], [4.3, -0.5, -0.8]];
/** Rond het grote rad, waar je aan de knoppen draait. */
const WHEEL = [[-6.5, -4.6, 0.3], [-5.4, -3.9, 0.14], [-4.3, -4.5, 0], [-3.2, -3.8, -0.14]];
/** Bij de kaartkeuze: aan weerszijden van de kaart. */
const ASIDE = [[-4.25, 1.75, 0.34], [-3.05, 2.6, 0.24], [3.05, 2.6, -0.24], [4.25, 1.75, -0.34]];
/** Waar iedereen zich mee bezighoudt op de steiger: één held tegelijk, dan weer rust. */
const PASTIME: [Mood, number][] = [['wave', 1.7], ['think', 2.6], ['dance', 2.4], ['clap', 1.5], ['wave', 1.7]];

/** Plaats van een strook decor op het scherm: `at` valt op (x, y) in schermdelen, en `size` is het aantal pixels per eenheid. */
interface Frame { at: Vector3; x: number; y: number; size: number; pitch?: number; yaw?: number }
type Spot = readonly [x: number, z: number, yaw: number] | number[];

/** Titel, hoofdmenu en alle schermen eromheen: de haven van Boykes in de echte spelwereld, met de vier helden op de steiger. */
export class MenuScene implements Stage {
  readonly title = new Title();
  private cast: Actor[];
  /** Personage-id per plek in de rij. */
  private order = [...settings.characters];
  private group = new Group();
  private puffs = new Puffs();
  private light: Mesh<CircleGeometry, MeshBasicMaterial>;
  private screen: Screen = 'title';
  private star = settings.characters[0];
  private tagged: HTMLElement[] = [];
  /** Net op een scherm met een rij: de eerste opstelling is een wandeling, geen wissel. */
  private fresh = false;
  /** Telt per held elke nieuwe opdracht, zodat een eerdere wandeling of wissel stopt. */
  private orders = new Map<Actor, number>();
  private rest = 1.6; private last: Actor | null = null;
  private v = new Vector3();

  constructor(private engine: Engine, private world: World) {
    this.cast = ROSTER.map((d) => new Actor(d));
    this.light = new Mesh(new CircleGeometry(1.15, 48).rotateX(-Math.PI / 2), new MeshBasicMaterial({ color: 0xfcf9f5, transparent: true, opacity: 0.6, toneMapped: false, depthWrite: false }));
    this.light.scale.setScalar(0.001);
    this.group.add(...this.cast, this.puffs, this.light);
    world.scene.add(this.group);
    engine.camera.add(this.title); world.scene.add(engine.camera);
    this.title.onThud = () => { engine.shake(0.07, 0.16); this.cast.forEach((a) => a.bump(2.4)); };
    const measure = () => { this.title.layout(engine.camera); document.documentElement.style.setProperty('--slot', `${Math.floor(this.row().size * this.row().gap)}px`); if (this.group.visible) this.arrange('zet'); };
    engine.onResize.add(measure); measure();
    engine.renderer.domElement.addEventListener('pointerdown', (e) => {
      if (!this.group.visible) return;
      if (this.title.poke(new Vector2(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2), engine.camera, engine.timeline)) audio.play('letter', Math.floor(Math.random() * 5));
      else this.poke(e.clientX, e.clientY);
    });
  }

  private hero(id: string) { return this.cast.find((a) => a.def.id === id)!; }

  /** Tik op een held en die springt op; tik op het rad en het draait. */
  private poke(x: number, y: number) {
    this.v.copy(rad.center).project(this.engine.camera);
    if (Math.hypot((this.v.x + 1) / 2 * innerWidth - x, (1 - this.v.y) / 2 * innerHeight - y) < innerHeight * 0.75 / (rad.center.distanceTo(this.engine.camera.position) * TAN)) { rad.spin(); return; }
    const size = (a: Actor) => innerHeight * 0.55 / (a.position.distanceTo(this.engine.camera.position) * TAN);
    const i = this.cast.findIndex((a) => { this.v.copy(a.position).setY(a.position.y + 1.1).project(this.engine.camera); return a.jump === null && a.gait === 'none' && Math.hypot((this.v.x + 1) / 2 * innerWidth - x, (1 - this.v.y) / 2 * innerHeight - y) < size(a); });
    if (i < 0) { this.world.life.poke(x, y, this.engine.camera); return; }
    audio.play('hop', i); if (reducedMotion()) this.cast[i].bump(); else void this.cast[i].leap(this.engine.timeline, { height: 1.1, air: 0.6 });
  }

  // ---------------------------------------------------------------- camera

  /** Camerastand die het decor precies zo op het scherm zet, op elke beeldverhouding. */
  private shot({ at, x, y, size, pitch = 0, yaw = 0 }: Frame): Pose {
    const D = innerHeight / (2 * TAN * size), nx = (x * 2 - 1) * TAN * innerWidth / innerHeight * D, ny = (1 - y * 2) * TAN * D, p = pitch * DEG, [sp, cp, sy, cy] = [Math.sin(p), Math.cos(p), Math.sin(yaw), Math.cos(yaw)];
    const pos = new Vector3(at.x - sy * cp * D - cy * nx - sy * sp * ny, at.y + sp * D - cp * ny, at.z + cy * cp * D - sy * nx + cy * sp * ny);
    return { pos, look: pos.clone().add(new Vector3(sy * cp * D, -sp * D, -cy * cp * D)) };
  }
  private get tall() { return innerWidth / innerHeight < 1.15; }
  private get low() { return innerHeight < 520 && !this.tall; }
  /** De rij helden met kaartjes: zo groot als de breedte toelaat, maar altijd met plaats voor kop en kaartje. */
  private row() {
    const W = innerWidth, H = innerHeight, gap = W < 560 ? 1.5 : this.low ? 2.75 : 2.3;
    return { gap, size: Math.min((this.tall ? W * 0.97 / 4 : W * 0.215) / gap, H * 0.4 / HERO) };
  }

  private pose = (): Pose => {
    const W = innerWidth, H = innerHeight, { tall, low } = this, feet = onDeck(0, 2.15);
    switch (this.screen) {
      case 'title': return this.shot(tall ? { at: feet, x: 0.5, y: 0.8, size: Math.min(W / 6.6, H * 0.27 / HERO), pitch: -1 } : { at: feet, x: 0.5, y: 0.85, size: Math.min(W * 0.66 / 8, H * 0.3 / HERO), pitch: -8 });
      case 'menu': return this.shot(tall ? { at: feet, x: 0.5, y: 0.525, size: Math.min(W / 6.5, H * 0.24 / HERO), pitch: 4 } : { at: feet, x: low ? 0.7 : 0.695, y: 0.88, size: Math.min(W * 0.55 / 8, H * 0.35 / HERO), pitch: -5 });
      case 'characters': return this.shot({ at: onDeck(STAR[0], STAR[1]), yaw: 1, ...(tall ? { x: 0.5, y: 0.585, size: H * 0.315 / HERO, pitch: 3 } : { x: low ? 0.3 : 0.33, y: low ? 0.77 : 0.85, size: H * (low ? 0.57 : 0.6) / HERO, pitch: -1 }) });
      case 'online': return this.shot({ at: BAR, yaw: 0.7, ...(tall ? W < 620 ? { x: 0.5, y: 0.272, size: H * 0.19 / 4.2, pitch: 7 } : { x: 0.5, y: 0.47, size: H * 0.3 / 4.2, pitch: 5 } : { x: 0.265, y: 0.66, size: H * 0.54 / 4.2, pitch: 2 }) });
      case 'settings': return this.shot({ at: onDeck(-4.75, -6.9), yaw: -0.12, ...(tall ? { x: 0.5, y: 0.4, size: H * 0.05, pitch: -2 } : { x: 0.2, y: 0.84, size: H * 0.72 / 5.6, pitch: -9 }) });
      default: { const { size } = this.row(); return this.shot({ at: onDeck(0, 2.35), x: 0.5, y: tall ? (this.screen === 'setup' ? 0.85 : H < 720 ? 0.36 : this.screen === 'room' ? 0.39 : 0.43) : low ? (this.screen === 'setup' ? 0.565 : 0.53) : this.screen === 'setup' ? 0.56 : 0.54, size, pitch: tall ? 4 : 13 }); }
    }
  };

  /** Beginbeeld: de camera staat al bijna goed als de lader opengaat, en schuift nog een klein stukje na. */
  enter(first: Screen) {
    berth.home = true; this.screen = first; this.arrange('zet');
    const { pos, look } = this.pose(), back = look.clone().sub(pos).setLength(5);
    this.engine.snap({ pos: pos.clone().sub(back).setY(pos.y + 1.6), look });
  }

  async go(screen: Screen, duration = 1.05) {
    const from = this.screen, { timeline: tl } = this.engine;
    this.group.visible = true; this.screen = screen; this.tagged = [];
    if (screen === 'title') void this.title.show(tl, 'titel', true); else if (screen === 'menu') void this.title.show(tl, 'menu'); else void this.title.hide(tl);
    if (from === 'title' && screen === 'menu') this.title.bounce(tl);
    // Iedereen kijkt omhoog zolang er letters uit de lucht vallen
    if (screen === 'title') { this.cast.forEach((a) => a.watch(onDeck(0, 6).setY(DECK + 9))); void tl.wait(2).then(() => this.cast.forEach((a) => a.watch(null))); }
    this.fresh = screen === 'crew' || screen === 'room';
    if (!this.fresh) { this.order = [...settings.characters]; this.arrange('loop'); }
    // Boven de hoofden langs als het doel achter de helden ligt
    const deep = (s: Screen) => s === 'settings' || s === 'online';
    if (await this.engine.fly(from === 'title' && screen === 'title' ? 1.9 : duration, this.pose, deep(from) !== deep(screen) ? 1.7 : 0.25)) this.engine.follow(this.pose, 4, screen === 'title' || screen === 'menu' ? 0.12 : 0);
  }

  // ---------------------------------------------------------------- helden

  private spotOf(id: string): Spot {
    const i = this.order.indexOf(id);
    if (this.screen === 'characters') return id === this.star ? [STAR[0], STAR[1], this.tall ? -1 : -0.84] : (this.tall ? BEHIND_TALL : BEHIND)[this.order.filter((o) => o !== this.star).indexOf(id)];
    if (this.screen === 'online') return QUEUE[i];
    if (this.screen === 'settings') return WHEEL[i];
    if (this.screen === 'setup' && !this.tall) return ASIDE[i];
    if (this.screen === 'crew' || this.screen === 'room') return [(i - 1.5) * this.row().gap, 2.35, (1.5 - i) * 0.09];
    return (this.tall ? SMALL : PHOTO)[i];
  }

  /** Stuurt iedereen naar zijn plek voor dit scherm; wie er al staat blijft staan. */
  private arrange(how: 'zet' | 'loop') {
    const lit = this.screen === 'characters', from = this.light.scale.x, tl = this.engine.timeline;
    if (lit) this.light.position.copy(onDeck(STAR[0], STAR[1])).setY(DECK + 0.02);
    void tl.tween(lit ? 0.45 : 0.15, (t) => this.light.scale.setScalar(Math.max(0.001, from + ((lit ? 1 : 0) - from) * t)), lit ? ease.back : ease.out);
    this.cast.forEach((a, i) => { const [x, z, yaw] = this.spotOf(a.def.id); void this.send(a, onDeck(x, z), yaw, how, i * 0.05); });
  }

  private order_(a: Actor) { const id = (this.orders.get(a) ?? 0) + 1; this.orders.set(a, id); return () => this.orders.get(a) === id; }

  /** Loopt of hupt naar een plek en kijkt daar in de richting `yaw`. */
  private async send(a: Actor, to: Vector3, yaw: number, how: 'zet' | 'loop', delay = 0) {
    const mine = this.order_(a), { timeline: tl } = this.engine, far = Math.hypot(to.x - a.position.x, to.z - a.position.z);
    a.mood = 'idle'; a.watch(null);
    if (how === 'zet' || reducedMotion()) { a.halt(); a.position.copy(to); a.rotation.y = yaw; a.scale.setScalar(1); return; }
    if (delay) await tl.wait(delay);
    if (!mine()) return;
    // Een onderbroken sprong of wissel eindigt eerst op de grond
    a.halt(); a.position.y = DECK; a.scale.setScalar(1);
    if (far < 0.05) { a.rotation.y = yaw; return; }
    if (far < 2.4) return void a.leap(tl, { to, yaw, height: 0.55 + far * 0.12, air: 0.34 + far * 0.05, crouch: 0.09 });
    const from = a.position.clone(), along = Math.atan2(to.x - from.x, to.z - from.z), y0 = a.rotation.y, arc = (p: number, q: number) => Math.atan2(Math.sin(q - p), Math.cos(q - p)), seconds = Math.min(1.1, 0.25 + far / 7);
    a.gait = 'run';
    await tl.tween(seconds, (t) => { if (!mine()) return; a.position.lerpVectors(from, to, t); a.rotation.y = t < 0.8 ? y0 + arc(y0, along) * Math.min(1, t * 6) : along + arc(along, yaw) * (t - 0.8) * 5; }, (t) => t < 0.12 ? t * t / 0.24 : (t - 0.06) / 0.94);
    if (!mine()) return;
    a.gait = 'none'; a.rotation.y = yaw; a.bump(3);
  }

  /** Tolt weg in een wolkje en landt op een andere plek in de rij. `greet` = daarna zwaaien. */
  private async swapTo(a: Actor, slot: number, greet: boolean) {
    const mine = this.order_(a), { timeline: tl } = this.engine, [x, z, yaw] = this.spotOf(a.def.id), to = onDeck(x, z), y0 = a.rotation.y;
    a.mood = 'idle'; a.halt();
    if (reducedMotion()) { a.position.copy(to); a.rotation.y = yaw; return; }
    a.bump(5);
    await tl.tween(0.2, (t) => { if (mine()) { a.rotation.y = y0 + t * t * 9; a.scale.setScalar(Math.max(0.01, 1 - t * t * 0.92)); } }, ease.linear);
    if (!mine()) return;
    this.puffs.burst(this.v.copy(a.position).setY(DECK + 0.9), { count: 8, size: 0.5, speed: 3, up: 1.2, ring: 0.3, life: 0.45 });
    if (greet) audio.play('pop', slot);
    // Nieuwe plek: van boven, al draaiend, met een ferme landing
    const from = 2.6; a.position.copy(to).setY(DECK + from); a.jump = 0.5;
    await tl.tween(0.3, (t) => { if (mine()) { a.scale.setScalar(Math.min(1, 0.35 + t * 1.1)); a.position.y = DECK + from * (1 - t * t); a.rotation.y = yaw - (1 - t) * 5; a.jump = 0.5 + t * 0.5; } }, ease.linear);
    if (!mine()) return;
    a.halt(); a.position.copy(to); a.rotation.y = yaw; a.scale.setScalar(1); a.bump(7);
    this.puffs.burst(to, { count: 7, size: 0.3, speed: 3.6, up: 0.5, life: 0.4 });
    if (!greet) return;
    audio.play('hop', slot); a.mood = 'wave';
    await tl.wait(1.5); if (mine()) a.mood = 'idle';
  }

  line(ids: string[], joined = -1) {
    const before = this.order; this.order = [...ids];
    if (this.fresh) { this.fresh = false; this.arrange('loop'); return; }
    ids.forEach((id, i) => { if (before[i] !== id) void this.swapTo(this.hero(id), i, true); else if (i === joined) void this.arrive(this.hero(id)); });
  }
  /** Er komt een medespeler binnen: de held op die plek valt opnieuw in de rij. */
  private async arrive(a: Actor) { await this.swapTo(a, this.order.indexOf(a.def.id), true); }

  greet(slot: number, human: boolean) {
    const a = this.hero(this.order[slot]), mine = this.order_(a), { timeline: tl } = this.engine;
    a.halt(); a.position.y = DECK; a.bump(4); a.emote(human ? 'uitroep' : 'zzz', 1.1);
    if (!human || reducedMotion()) return;
    void a.leap(tl, { height: 0.8, air: 0.45 }).then(async () => { if (!mine()) return; a.mood = 'wave'; await tl.wait(1.2); if (mine()) a.mood = 'idle'; });
  }

  tags(els: HTMLElement[]) { this.tagged = els; this.hang(); }
  /** Kaartjes hangen onder de voeten van hun held, ook terwijl de camera nog onderweg is. */
  private hang() {
    const cam = this.engine.camera; cam.updateMatrixWorld();
    this.tagged.forEach((el, i) => { this.v.copy(onDeck((i - 1.5) * this.row().gap, 2.35)).project(cam); el.style.transform = `translate(${((this.v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - this.v.y) / 2 * innerHeight).toFixed(1)}px)`; });
  }

  pick(id: string) {
    const before = this.star; this.star = id;
    if (this.screen !== 'characters') return;
    this.arrange('loop');
    if (before !== id || this.last === null) void this.show(this.hero(id));
  }
  /** Even laten zien wie je bent: aankomen, zwaaien en een dansje. */
  private async show(a: Actor) {
    const { timeline: tl } = this.engine, busy = () => this.screen !== 'characters' || this.star !== a.def.id;
    await tl.wait(1); if (busy()) return;
    this.puffs.burst(this.v.copy(a.position), { count: 6, size: 0.26, speed: 3, up: 0.4, life: 0.38 });
    for (const [mood, s] of [['wave', 1.6], ['dance', 2.6], ['idle', 0]] as const) { a.mood = mood; await tl.wait(s); if (busy()) return; }
  }

  // ---------------------------------------------------------------- vertrek

  /**
   * Vertrek: iedereen juicht, het rad krijgt een zwieper en de scheepshoorn toetert. Klaar zodra het beeld dicht mag.
   */
  depart(): Promise<void> {
    const act = async () => {
      const { engine } = this, { timeline: tl } = engine, still = reducedMotion();
      for (let i = 0; i < 4; i++) { const a = this.hero(this.order[i]); this.order_(a); a.halt(); a.position.y = DECK; audio.play('hop', i); a.bump(5); a.mood = 'cheer'; await tl.wait(still ? 0.04 : 0.15); }
      await tl.wait(still ? 0 : 0.12);
      rad.spin(); audio.play('horn');
      if (still) return;
      const { pos, look } = this.pose();
      void engine.path(1.1, { pos: [pos.clone().add(new Vector3(-0.4, 0.9, -1.2)), pos.clone().add(new Vector3(-2.4, 2.6, -5))], look: [look.clone().add(new Vector3(-1, 0.4, -3)), look.clone().add(new Vector3(-6, 0.6, -12))], easing: (t) => t * t });
      await tl.wait(0.7);
    };
    // Een verborgen tabblad tekent niet en mag medespelers niet laten wachten: dan gaat het meteen door
    return new Promise((done) => { const hidden = () => { if (document.hidden) finish(); }, finish = () => { document.removeEventListener('visibilitychange', hidden); done(); }; document.addEventListener('visibilitychange', hidden); void act().then(finish); hidden(); });
  }

  leave() { berth.home = this.title.visible = this.group.visible = false; this.tagged = []; void this.title.hide(this.engine.timeline); }
  /** Terug van een race: alles staat weer klaar voor het volgende vertrek. */
  returned() { this.order = [...settings.characters]; this.group.visible = true; this.world.light.snap('ochtend'); this.enter('menu'); }

  update(dt: number, time: number) {
    this.title.update(dt, this.engine.timeline);
    if (!this.group.visible) return;
    for (const a of this.cast) a.update(dt, time);
    this.puffs.update(dt);
    if (this.tagged.length) this.hang();
    this.pastime(dt);
  }

  /** Af en toe doet één held iets, en de buren kijken even op. */
  private pastime(dt: number) {
    if ((this.rest -= dt) > 0) return;
    this.rest = 2.4 + Math.random() * 2.6;
    const free = this.cast.filter((a) => a !== this.last && a.mood === 'idle' && a.gait === 'none' && a.jump === null && a.def.id !== (this.screen === 'characters' ? this.star : ''));
    if (!free.length || reducedMotion()) return;
    const a = this.last = free[Math.floor(Math.random() * free.length)], [mood, s] = PASTIME[Math.floor(Math.random() * PASTIME.length)], mine = this.orders.get(a), { timeline: tl } = this.engine;
    a.mood = mood; const near = this.cast.filter((o) => o !== a && o.position.distanceTo(a.position) < 2.6), face = a.position.clone().setY(DECK + 1.7);
    near.forEach((o) => o.watch(face));
    void tl.wait(s).then(() => { near.forEach((o) => o.watch(null)); if (this.orders.get(a) === mine && a.mood === mood) a.mood = 'idle'; });
  }
}
