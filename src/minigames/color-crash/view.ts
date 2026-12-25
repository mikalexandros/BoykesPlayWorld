import { CapsuleGeometry, CylinderGeometry, Group, Mesh, NeutralToneMapping, Scene, Vector3 } from 'three';
import { ease } from '../../core/tween';
import { Particles, SHAPE } from '../../scenes/Particles';
import { h, svg } from '../../ui/dom';
import { clay } from '../../world/materials';
import { Eyes } from '../fp/eyes';
import { white } from '../fp/shore';
import { disposeTree, Player } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { bay, SEA } from './bay';
import { Floor } from './floor';
import { sounds, TUNE } from './music';
import { MARK_SVG, TINTS } from './palette';
import { REST, ROUNDS, SKY, TILE, tileAt, tileX, WIND, SIZE, type ColorCrashSim } from './sim';
import './style.css';

/** Ooghoogte iets boven je hoofd en een blik die van zichzelf wat omlaag gaat: zo overzie je het plein. */
const EYE = 2.95, DOWN = 0.2;
/** Laag van de grote tegels in de lucht: alleen te zien door ogen met genoeg ruimte erboven. */
const SIGNS = 12;
const clamp = (v: number, lo = 0, hi = 1) => Math.min(hi, Math.max(lo, v));
interface Hud { card: HTMLElement; icon: Element; name: HTMLElement; word: HTMLElement | null; mist: HTMLElement | null; shown: string }

export class ColorCrashView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.08;
  private floor = new Floor(); private shore: ReturnType<typeof bay>; private bits = new Particles(); private eyes: Eyes; private players: Player[]; private sfx: ReturnType<typeof sounds>;
  private hands = new Map<number, Group>(); private huds = new Map<number, Hud>(); private walk: number[]; private lastTick = -1; private wet: boolean[]; private at = new Vector3();
  /** Seconden sinds de uitslag, en wie er won. */
  private party = -1; private winners: number[] = [];

  constructor(private ctx: ViewContext<ColorCrashSim>) {
    const { cast, synth, quality, layer, camera } = ctx;
    this.shore = bay(this.scene, quality); this.shore.frames.layers.set(SIGNS); this.sfx = sounds(synth);
    camera.fov = 38; camera.near = 0.5; camera.far = 400; camera.updateProjectionMatrix();
    this.eyes = new Eyes(ctx, this.scene, { fov: 72, near: 0.08 });
    this.players = cast.map((c) => { const p = new Player(c, { shadow: 0.3, tagY: 2.75 }); p.actor.shade = false; p.tag.material.sizeAttenuation = false; p.actor.traverse((o) => { o.castShadow = true; }); this.eyes.body(c.seat, p.actor); this.eyes.body(c.seat, p.tag); return p; });
    this.walk = cast.map(() => 0); this.wet = cast.map(() => false);
    this.scene.add(this.shore, this.floor, this.bits, ...this.players);
    for (const { seat, pane } of this.eyes.list) { this.hands.set(seat, this.mittens(seat)); this.huds.set(seat, this.hud(pane, true)); }
    this.floor.air.traverse((o) => o.layers.set(SIGNS));
    if (!this.eyes.list.length) this.huds.set(-1, this.hud(layer, false));
    synth.play(TUNE); synth.duck(0.55);
  }

  private hud(root: HTMLElement, own: boolean): Hud {
    const icon = svg('-1.1 -1.1 2.2 2.2', '', ''), name = h('b', {}), card = h('div', { class: 'cc-call' }, icon, name, h('i', {})), word = own ? h('div', { class: 'cc-word' }) : null, mist = own ? h('div', { class: 'cc-mist' }) : null;
    root.append(...[mist, card, word].flatMap((e) => e ?? [])); return { card, icon, name, word, mist, shown: '' };
  }

  /** Twee wanten in je eigen kleur. */
  private mittens(seat: number) {
    const both = new Group(), skin = clay(), cuff = clay(), palm = white(new CapsuleGeometry(0.085, 0.09, 6, 14)), thumb = white(new CapsuleGeometry(0.034, 0.06, 4, 10)), band = white(new CylinderGeometry(0.082, 0.09, 0.07, 18)), arm = white(new CylinderGeometry(0.07, 0.085, 0.5, 16)); skin.color.set(this.ctx.cast[seat].color);
    for (const side of [-1, 1]) {
      const g = new Group(), p = new Mesh(palm, skin), t = new Mesh(thumb, skin), c = new Mesh(band, cuff), a = new Mesh(arm, skin); p.scale.z = 0.62; t.position.set(-side * 0.085, -0.02, 0.01); t.rotation.z = side * 0.6; c.position.y = -0.14; a.position.y = -0.42; g.add(p, t, c, a); g.scale.setScalar(0.85); both.add(g);
    }
    this.eyes.hold(seat, both); return both;
  }

  /** Waar een speler staat, in de wereld. */
  private stand(seat: number, up = 0) { const p = this.ctx.sim.state.runners[seat]; return this.at.set(p.x, p.h + up, -p.y); }
  private word(seat: number, text: string) { const el = this.huds.get(seat)?.word; if (!el) return; el.textContent = text; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on'); }

  handle(e: SimEvent) {
    const { ctx: { sim, cast, synth, say }, sfx } = this, s = sim.state, seat = e.seat ?? -1, own = !!cast[seat]?.human, watch = !this.eyes.list.length;
    switch (e.type) {
      case 'lay': sfx.lay(); synth.speed = 1 + s.round * 0.018; if (e.round === ROUNDS - 1) say('Laatste ronde telt dubbel', '', 1500); break;
      case 'call': sfx.call(e.color as number); this.lastTick = -1; break;
      case 'on': if (own) sfx.on(); break;
      case 'drop': sfx.drop(); this.eyes.list.forEach((eye) => eye.shake.hit(0.05)); break;
      case 'safe': this.players[seat].actor.act('cheer', 1.3); if (own) { sfx.safe(); this.word(seat, `Goed! +${e.gain as number}`); } break;
      case 'fall': this.shore.cheer(1.4); if (own) { sfx.fall(); this.word(seat, 'Mis!'); } break;
      case 'land': if (own || watch) sfx.land(); this.eyes.of(seat)?.shake.hit(0.12); this.players[seat].actor.bump(5); this.bits.burst(this.stand(seat, 0.1), ['#ffffff'], { count: 7, speed: 2.4, up: 0.8, size: 0.6, life: 0.5, gravity: 0.4, drag: 3, grow: 0.5, alpha: 0.6, spread: 0.4, shapes: [SHAPE.puff] }); break;
      case 'push': if (own || watch) sfx.push(); break;
      case 'shove': if (own || watch || cast[e.by as number].human) sfx.shove(); this.eyes.of(seat)?.shake.hit(0.16); this.players[seat].actor.bump(4); this.bits.burst(this.stand(seat, 1.2), ['#ffffff'], { count: 5, speed: 2.6, up: 1.2, size: 0.34, life: 0.35, gravity: 2, shapes: [SHAPE.puff, SHAPE.star] }); break;
    }
  }

  update(dt: number, time: number, phase: StagePhase) {
    const { ctx: { sim, synth }, eyes } = this, s = sim.state, done = phase === 'outro';
    if (phase === 'countdown') synth.duck(1);
    if (this.party >= 0) this.party += dt;
    const k = Math.ceil((s.span - s.t) / 0.4); if (phase === 'play' && s.phase === 'call' && k <= 3 && k !== this.lastTick) { this.lastTick = k; this.sfx.hurry(3 - k); }
    // Naamplaatjes zijn op elke afstand even groot, zodat wie vlakbij staat het beeld niet vult.
    const panes = eyes.panes(), size = Math.tan((panes?.[0].camera ?? this.ctx.camera).fov * Math.PI / 360) * (panes ? panes.length > 2 ? 0.18 : 0.11 : innerWidth < innerHeight ? 0.1 : 0.15); this.players.forEach((p) => p.tag.scale.set(size * 2.5, size, 1));
    this.crowd(); this.podium(); this.floor.update(s, time, done); this.shore.update(dt, time);
    this.players.forEach((p, i) => this.pose(p, i, dt, time, done));
    for (const { seat } of eyes.list) this.see(seat, dt, time);
    this.call(phase);
    eyes.update(phase); this.film(time, phase); this.bits.update(dt, eyes.panes()?.[0].camera ?? this.ctx.camera);
  }

  /** In een laag vak hangt het kaartje voor de grote tegel. Die blijft daar weg; het kaartje zegt hetzelfde. */
  private crowd() { const { list } = this.eyes, wide = innerWidth >= innerHeight, room = list.length === 1 ? !wide || innerHeight > 480 : list.length === 2 && wide; for (const { camera } of list) if (room) camera.layers.enable(SIGNS); else camera.layers.disable(SIGNS); }

  /** In het slotbeeld staat iedereen op een rij; de tegel van een winnaar komt omhoog. */
  private podium() { const up = ease.out(clamp((this.party - 0.3) / 0.7)); for (const i of this.winners) this.floor.lift[this.row(i)] = up * 0.9; }
  private row(seat: number) { return Math.round((SIZE - this.players.length) / 2 - 0.01) + seat + SIZE; }

  private pose(p: Player, i: number, dt: number, time: number, done: boolean) {
    const { actor } = p, s = this.ctx.sim.state, r = s.runners[i], own = this.ctx.cast[i].human;
    if (done) {
      const cell = this.row(i), won = this.winners.includes(i); p.visible = p.shadow.visible = p.tag.visible = true; p.position.set(this.rowX(i), this.floor.lift[cell], TILE * 1.5); p.shadow.position.y = 0.03; p.shadow.scale.setScalar(1); actor.rotation.set(0, 0, 0); actor.position.set(0, 0, 0); actor.gait = 'none'; actor.mood = this.party < 0 ? 'idle' : won ? 'dance' : 'clap';
      actor.update(dt, time); return;
    }
    const deep = r.air === 'sink' && r.h < SEA - 0.4; if (deep && !this.wet[i]) this.splash(r.x, -r.y); this.wet[i] = deep;
    const speed = Math.hypot(r.vx, r.vy), air = r.air !== 'none', reach = this.reach(i), hidden = r.h < SEA - 2.6 && !own;
    p.visible = !hidden; p.position.set(r.x, r.h, -r.y); p.shadow.visible = !air || r.air === 'float' && !s.gone[tileAt(r.x, r.y)]; p.tag.visible = r.h > -0.5; p.shadow.position.y = 0.03 - r.h; p.shadow.scale.setScalar(r.air === 'float' ? clamp(1 - r.h / SKY, 0.2) : 1);
    p.face(Math.PI - r.yaw, dt, 16); actor.rotation.x = reach * 0.3; actor.gait = air || speed < 0.5 ? 'none' : speed > 3.4 ? 'run' : 'walk';
    if (air) actor.mood = 'scared'; else if (r.daze > 0) actor.mood = 'slip'; else if (actor.mood === 'scared' || actor.mood === 'slip') actor.mood = 'idle';
    actor.update(dt, time);
  }
  private splash(x: number, z: number) { this.bits.burst(this.at.set(x, SEA + 0.2, z), ['#ffffff', '#ffffff', '#9ccaef'], { count: 16, speed: 3, up: 7, size: 0.5, life: 0.9, gravity: 13, drag: 0.6, spread: 0.7, shapes: [SHAPE.pearl, SHAPE.puff] }); }
  private rowX(seat: number) { return tileX(this.row(seat)); }
  /** Duw van 0 (rust) naar 1 (armen gestrekt) en terug. */
  private reach(seat: number) { const t = REST - this.ctx.sim.state.runners[seat].rest; return this.ctx.sim.state.runners[seat].rest <= 0 ? 0 : t < WIND ? ease.out(t / WIND) : 1 - ease.inOut(clamp((t - WIND) / 0.4)); }

  /** Ogen, wanten en water van één mens. */
  private see(seat: number, dt: number, time: number) {
    const { ctx: { sim, still, look }, eyes } = this, r = sim.state.runners[seat], speed = r.air === 'none' ? Math.hypot(r.vx, r.vy) : 0, sink = r.air === 'sink' ? clamp(r.fall / 0.5) : r.air === 'float' ? clamp(r.h / 6) * 0.6 : 0;
    this.walk[seat] += speed * dt * 1.5; const w = this.walk[seat], bob = still ? 0 : Math.abs(Math.sin(w)) * 0.05 * clamp(speed / 4);
    eyes.place(seat, { x: r.x, y: r.y, h: r.h + EYE + bob, pitch: clamp((look(seat)?.pitch ?? 0) - DOWN - sink * 0.45, -1.45, 1.45), roll: still ? 0 : sink * Math.sin(time * 5) * 0.05 + (r.daze > 0 ? r.daze * 0.25 : 0) }, dt);
    const { fov, aspect } = eyes.of(seat)!.camera, half = 0.62 * Math.tan(fov * Math.PI / 360), wide = Math.min(0.46, half * aspect * 0.7), reach = this.reach(seat), rest = r.rest > 0 && reach < 0.05 ? 0.07 : 0, up = sink * 0.2;
    this.hands.get(seat)!.children.forEach((g, i) => {
      const side = i * 2 - 1, swing = still ? 0 : Math.sin(w + i * Math.PI) * 0.03 * clamp(speed / 4), z = -0.62 - reach * 0.34;
      g.position.set(side * (wide - reach * (wide - 0.2) + up * 0.5), -0.82 * half + reach * 0.19 - rest + swing + up, z); g.rotation.set(-0.7 + reach * 0.45 - sink * 0.3, 0, side * (0.22 - reach * 0.14 - up * 1.6));
    });
    const mist = r.air === 'sink' ? clamp((SEA + 0.6 - r.h - EYE) / 0.5) : r.air === 'float' ? clamp((r.h - SKY + 4) / 4) : 0, hud = this.huds.get(seat)!; hud.mist!.style.opacity = mist.toFixed(2);
  }

  /** Kaartje met de geroepen kleur. Je eigen tegel ligt onder je, buiten beeld; daarom kleurt het kaartje mee zodra je goed staat. */
  private call(phase: StagePhase) {
    const s = this.ctx.sim.state, on = phase === 'play' && (s.phase === 'call' || s.phase === 'drop' && s.t < 1.2), left = s.phase === 'call' ? clamp(1 - s.t / s.span) : 0, tint = TINTS[s.color];
    for (const [seat, hud] of this.huds) {
      if (on && hud.shown !== tint.name) { hud.shown = tint.name; hud.icon.innerHTML = MARK_SVG[s.color]; hud.name.textContent = tint.name; hud.card.style.setProperty('--tile', tint.hex); hud.card.style.setProperty('--mark', tint.mark); }
      hud.card.classList.toggle('on', on); hud.card.classList.toggle('low', s.span - s.t < 1.2); hud.card.classList.toggle('ok', on && !!s.runners[seat]?.ok); if (on) hud.card.style.setProperty('--left', left.toFixed(3));
    }
  }

  /** Overzicht voor de uitleg, voor wie alleen kijkt en voor de uitslag. */
  private film(time: number, phase: StagePhase) {
    const { camera, still } = this.ctx, tall = innerWidth / innerHeight < 1.15, a = still ? 0.5 : phase === 'outro' ? Math.sin(time * 0.2) * 0.12 : phase === 'play' ? 0.45 : 0.45 + Math.sin(time * 0.1) * 0.25;
    if (phase === 'outro') { const d = tall ? 37 : 17; camera.position.set(Math.sin(a) * d, tall ? 9 : 4.6, TILE * 1.5 + Math.cos(a) * d); camera.lookAt(0, 1.6, TILE * 1.5); }
    else { const d = tall ? 46 : 29, up = tall ? 24 : 15; camera.position.set(Math.sin(a) * d, up, Math.cos(a) * d); camera.lookAt(0, phase === 'play' || tall ? 0 : 1, 0); }
  }

  panes() { return this.eyes.panes(); }
  finish(winners: number[]) {
    this.party = 0; this.winners = winners; this.shore.cheer(60);
    for (const i of winners) this.bits.burst(this.at.set(this.rowX(i), 1.4, TILE * 1.5), TINTS.map((c) => c.hex), { count: 26, speed: 3.4, up: 9, size: 0.3, life: 2.2, gravity: 7, drag: 1.4, spread: 0.6, tumble: true, shapes: [SHAPE.petal] });
  }
  dispose() { this.shore.dispose(); disposeTree(this.scene); this.eyes.dispose(); this.huds.forEach((q) => { q.card.remove(); q.word?.remove(); q.mist?.remove(); }); }
}
