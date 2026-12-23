import { DirectionalLight, HemisphereLight, NeutralToneMapping, Scene, Vector3 } from 'three';
import { ease } from '../../core/tween';
import { Particles, SHAPE } from '../../scenes/Particles';
import { h } from '../../ui/dom';
import { TEAMS } from '../catalog';
import { disposeTree, Shake } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { Backdrop } from './backdrop';
import { Crew } from './crew';
import { Floor } from './floor';
import { frameShot, type Shot } from './frame';
import { makeShared } from './glsl';
import { sounds, TUNE } from './music';
import { TINTS } from './palette';
import { Jumbotron, SCREEN } from './screen';
import { HALF, ROUNDS, tileX, tileY, type ColorCrashSim } from './sim';
import { Stage } from './stage';
import './style.css';

const FOV = 34, TITLE = [{ text: 'COLOR', size: 31, y: 20, font: 'Monoton' }, { text: 'CRASH', size: 31, y: 52, font: 'Monoton' }];

export class ColorCrashView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.06;
  private shared = makeShared(); private backdrop = new Backdrop(this.shared); private floor = new Floor(this.shared); private screen = new Jumbotron(this.shared); private stage: Stage;
  private sparks = new Particles(); private crew: Crew; private shake: Shake; private sfx: ReturnType<typeof sounds>;
  private play!: Shot; private low!: Shot; private end!: Shot; private framed = '';
  /** Speelcamera (1) of introcamera (0), en de stap naar het eindbeeld. */
  private blend = 0; private party = -1; private pop = 0; private crash = 0; private beat = 0; private lastHurry = -1; private energy = 0.3;
  /** Wat er na afloop op welk moment gebeurt. */
  private cues: { at: number; run(): void }[] = [];
  private at = new Vector3(); private look = new Vector3(); private tags: HTMLElement[];

  constructor(private ctx: ViewContext<ColorCrashSim>) {
    const { cast, sim, synth, quality, still } = ctx;
    ctx.camera.fov = FOV; ctx.camera.near = 0.5; ctx.camera.far = 140; ctx.camera.updateProjectionMatrix();
    this.stage = new Stage(this.shared, this.screen); this.crew = new Crew(sim, cast, this.shared, this.sparks); this.shake = new Shake(still); this.sfx = sounds(synth);
    this.scene.add(this.backdrop, this.floor, this.stage, this.crew, this.sparks);
    this.lights(quality === 'laag' ? 0 : quality === 'midden' ? 1024 : 2048);
    this.crew.onLand = (i) => { const p = this.crew.at(i); this.sparks.ripple(p, cast[i].teamColor, 3.4, 0.5); this.sparks.burst(p, ['#ffffff', cast[i].color], { count: 8, speed: 2.8, up: 2.6, size: 0.34, life: 0.5, gravity: 6, spread: 0.4, shapes: [SHAPE.glint] }); this.sfx.back(); };
    this.tags = cast.map(() => { const el = h('div', { class: 'cc-gain', 'aria-hidden': 'true' }); ctx.layer.append(el); return el; });
    this.screen.say(TITLE, '#5a14b8');
    synth.play(TUNE); synth.duck(0.55);
  }

  private lights(shadow: number) {
    const key = new DirectionalLight('#fff3e6', 2.7); key.position.set(-5, 12, 8);
    if (shadow) { key.castShadow = true; key.shadow.mapSize.set(shadow, shadow); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03; key.shadow.radius = 4; const c = key.shadow.camera; c.left = c.bottom = -9; c.right = c.top = 9; c.near = 2; c.far = 28; }
    const cyan = new DirectionalLight('#3fd8ff', 1.5), pink = new DirectionalLight('#ff3aa0', 1.5); cyan.position.set(-9, 4, -8); pink.position.set(9, 4, -8);
    this.scene.add(key, cyan, pink, new HemisphereLight('#c9c0ff', '#ff6cc0', 1.55));
  }

  /** Rekent de camerastanden uit zodra het venster van vorm verandert. */
  private reframe() {
    const w = innerWidth, hh = innerHeight, key = `${w}x${hh}`;
    if (key === this.framed) return;
    this.framed = key;
    const { camera, sim } = this.ctx, a = w / hh, tall = a < 1.15, coop = sim.config.mode === 'coop', pitch = tall ? 0.98 : 0.80, size = tall ? 1.24 : 1;
    this.rigPose = { scale: size, y: tall ? 5.4 : 3.3, z: -HALF - (tall ? 3.2 : 1.9), tilt: -(pitch - 0.12) };
    const corner = (x: number, y: number) => new Vector3(x * size, y * size, 0).applyAxisAngle(X, this.rigPose.tilt).add(new Vector3(0, this.rigPose.y, this.rigPose.z));
    const e = HALF + 0.75, points = [new Vector3(-e, 0, e), new Vector3(e, 0, e), new Vector3(-e, 0, -e), new Vector3(e, 0, -e), ...[-1, 1].flatMap((sx) => [-1, 1].map((sy) => corner(sx * (SCREEN.w / 2 + 0.2), sy * (SCREEN.h / 2 + 0.3))))];
    this.play = frameShot(camera, a, hh, points, pitch, { top: tall ? 158 + (coop ? 44 : 0) : 10, bottom: tall ? 40 : 12, side: tall ? 4 : 14 });
    // Met vier spelers op een staand scherm komen de bovenste stuurknoppen tussen het grote scherm en de vloer, niet op de tegels
    camera.position.copy(this.play.pos); camera.rotation.set(-this.play.pitch, 0, 0); camera.updateMatrixWorld();
    if (tall) this.ctx.layer.parentElement?.style.setProperty('--rise', `${Math.round((this.at.set(0, 0, -HALF - 0.3).project(camera).y + 1) * hh / 2)}px`); else this.ctx.layer.parentElement?.style.removeProperty('--rise');
    const wide = tall ? 5.2 : Math.max(5.6, 9.4 / Math.max(1, a * 0.9));
    this.low = frameShot(camera, a, hh, [new Vector3(-wide * 1.15, -0.5, 4), new Vector3(wide * 1.15, 8.2, -HALF - 2)], 0.17, { top: 20, bottom: hh * 0.08, side: tall ? 0 : w * 0.12 });
    // Naast (of op een staand scherm onder) dit beeld staat straks de uitslag: de winnaars moeten in de vrije helft passen.
    this.end = frameShot(camera, a, hh, [new Vector3(-3.3, -0.3, 3.4), new Vector3(3.3, -0.3, 3.4), new Vector3(0, tall ? 6 : 7.2, -HALF)], 0.2, { top: hh * (tall ? 0.26 : 0.03), bottom: hh * (tall ? 0.31 : 0.07), side: w * (tall ? 0.01 : 0.24) });
  }
  private rigPose = { scale: 1, y: 4, z: -8, tilt: -0.6 };

  private board() {
    const { sim, cast } = this.ctx, s = sim.state, teams = TEAMS[sim.config.mode];
    return s.calls.map((color, side) => ({ color, name: teams?.[side].name, frame: teams?.[side].color ?? cast[0].color }));
  }

  handle(e: SimEvent) {
    const { sim, cast, synth } = this.ctx, s = sim.state, n = cast.length;
    switch (e.type) {
      case 'shuffle': this.sfx.rise(); synth.speed = 1 + s.round * 0.026; this.announce(); break;
      case 'show': this.screen.ask(this.board()); this.pop = 1; this.lastHurry = -1; this.sfx.call(s.calls[0]); break;
      case 'warn': if (this.warned !== s.round * 100 + Math.round(s.t * 2)) { this.warned = s.round * 100 + Math.round(s.t * 2); this.sfx.warn(); } break;
      case 'flip': { const i = e.tile as number; this.sparks.burst(this.at.set(tileX(i), 0.15, -tileY(i)), [TINTS[e.to as number].hex, '#ffffff'], { count: 5, speed: 2.2, up: 2.8, size: 0.3, life: 0.45, gravity: 6, spread: 0.6, shapes: [SHAPE.glint] }); this.sfx.flip(); break; }
      case 'on': if (cast[e.seat!].human) this.sfx.on(); break;
      case 'claim': this.sfx.claim(); this.sparks.ripple(this.crew.at(e.seat!, this.at), '#ffffff', 2.6, 0.4); break;
      case 'bump': this.sfx.bump(); this.sparks.burst(this.at.set(e.x as number, 0.9, -(e.y as number)), ['#ffffff', '#ffe72e'], { count: 5, speed: 2.4, up: 1.6, size: 0.32, life: 0.32, gravity: 3, shapes: [SHAPE.star, SHAPE.glint] }); break;
      case 'judge': {
        const right = e.right as number; this.crash = 1; this.shake.hit(right === n ? 0.1 : 0.2); this.sfx.crash();
        const text = right === n ? (n === 1 ? 'Goed!' : 'Allemaal goed!') : right === 0 ? 'Crash!' : `${right} van ${n} goed`;
        this.screen.say([{ text, size: right === 0 ? 40 : 20, y: 36, color: right === 0 ? '#ffe72e' : '#fff' }], right === n ? '#067f96' : right === 0 ? '#c00a3c' : '#5a14b8');
        s.gone.forEach((g, i) => { if (g && i % 3 === s.round % 3) this.sparks.burst(this.at.set(tileX(i), 0.1, -tileY(i)), [TINTS[s.tiles[i]].hex, '#ffffff'], { count: 3, speed: 1.6, up: 3.4, size: 0.24, life: 0.7, gravity: 11, spread: 0.5, tumble: true, shapes: [SHAPE.petal] }); });
        break;
      }
      case 'right': this.crew.cheer(e.seat!, sim.call(e.seat!)); this.gain(e.seat!, `+${e.gain as number}`, TINTS[sim.call(e.seat!)].hex); if (cast[e.seat!].human || !cast.some((c) => c.human)) this.sfx.right(e.streak as number); break;
      case 'wrong': this.gain(e.seat!, 'Mis!', '#ff4d6d'); this.sfx.fall(); break;
      case 'goal': synth.fx('fanfare'); break;
    }
  }
  private warned = -1;

  /** Aankondiging van de ronde, met de kleuren die nu meedoen. */
  private announce() {
    const { sim } = this.ctx, r = sim.state.round, seen = [...new Set(sim.state.tiles)].sort((a, b) => a - b);
    this.screen.say([{ text: r === ROUNDS - 1 ? 'Laatste ronde!' : `Ronde ${r + 1}`, size: r === ROUNDS - 1 ? 18 : 27, y: 27 }], '#5a14b8', seen);
  }

  /** Punten die boven een speler opstijgen. */
  private gain(seat: number, text: string, color: string) {
    const el = this.tags[seat], p = this.crew.at(seat, this.at); p.y += 3.4; p.project(this.ctx.camera);
    el.textContent = text; el.style.cssText = `left:${(p.x + 1) * 50}%;top:${(1 - p.y) * 50}%;--c:${color}`; el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
  }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, synth, still, camera } = this.ctx, s = sim.state, u = this.shared;
    if (phase === 'countdown' && this.blend === 0) { synth.duck(1); this.announce(); }
    this.beat += dt * TUNE.bpm * synth.speed / 60; const hit = 1 - this.beat % 1;
    u.uTime.value = time; u.uBeat.value = this.beat; u.uPulse.value = hit ** 3 * (still ? 0.4 : 1);
    this.pop *= Math.exp(-dt * 6); this.crash = Math.max(0, this.crash - dt * 1.5);
    this.energy += ((phase === 'outro' ? 1 : phase === 'play' ? 0.4 + s.round * 0.06 : 0.3) - this.energy) * Math.min(1, dt * 2);
    if (this.party >= 0) { this.party += dt; this.cues = this.cues.filter((c) => { if (c.at > this.party) return true; c.run(); return false; }); }

    const left = s.phase === 'show' ? Math.max(0, 1 - s.t / s.span) : 1, k = Math.floor((s.span - s.t) / 0.3);
    if (phase === 'play' && s.phase === 'show' && s.span - s.t < 1.2 && k !== this.lastHurry) { this.lastHurry = k; this.sfx.hurry(4 - k); }
    this.screen.update(left, this.pop, still ? 0 : this.crash);
    this.floor.update(s, u.uPulse.value, this.beat, { party: this.party, still });
    this.stage.update(this.energy);
    this.crew.update(dt, time, phase, this.floor, camera);
    this.shoot(dt, time, phase, t);
    this.sparks.update(dt, camera);
  }

  /** Camera en scherm: van laag vooraan naar boven de vloer, en aan het eind naar de winnaars. */
  private shoot(dt: number, time: number, phase: StagePhase, t: number) {
    const { camera, still } = this.ctx; this.reframe(); this.shake.update(dt);
    const goal = phase === 'intro' ? 0 : phase === 'outro' ? 1 : phase === 'play' ? 1 : ease.inOut(Math.min(1, t / 1.9));
    this.blend = still && phase !== 'intro' ? 1 : phase === 'outro' ? this.blend : goal;
    const e = phase === 'outro' && this.party >= 0 ? (still ? 1 : ease.inOut(Math.min(1, this.party / 1.5))) : 0, { low, play, end, rigPose: r } = this;
    const pitch = (low.pitch + (play.pitch - low.pitch) * this.blend) * (1 - e) + end.pitch * e;
    this.at.lerpVectors(low.pos, play.pos, this.blend).lerp(end.pos, e);
    const loose = (1 - this.blend) * (1 - e) + e, yaw = still ? 0 : Math.sin(time * 0.22) * 0.13 * loose;
    // Rond het midden van de vloer draaien
    this.look.set(this.at.x * Math.cos(yaw) + this.at.z * Math.sin(yaw), this.at.y, this.at.z * Math.cos(yaw) - this.at.x * Math.sin(yaw)); if (!still) this.look.y += Math.sin(time * 0.35) * 0.22 * loose;
    camera.position.copy(this.look).add(this.shake.offset); camera.rotation.set(-pitch, yaw, 0, 'YXZ'); camera.updateMatrixWorld();
    const T = Math.tan(FOV * Math.PI / 360), tall = innerWidth / innerHeight < 1.15, up = (0.02 + ((tall ? 0.4 : 0.36) - 0.02) * this.blend) * (1 - e) + 0.06 * e;
    this.backdrop.position.copy(camera.position); this.backdrop.aim(Math.atan(T * up), yaw); this.backdrop.rise = e; this.backdrop.dim = 1 - 0.44 * this.blend * (1 - e);
    const b = this.blend * (1 - e), sun = (from: number, to: number) => from + (to - from) * b; this.backdrop.sun(sun(tall ? 0.2 : 0.27, tall ? 0.118 : 0.5), sun(0.13, tall ? 0.07 : -0.2), sun(0.42, tall ? 0.42 : 0.86), sun(0.55, tall ? 0.55 : 0.4));
    const { rig } = this.stage; rig.position.set(0, 4.6 + (r.y - 4.6) * b, -HALF - 1.7 + (r.z + HALF + 1.7) * b); rig.rotation.x = -0.08 + (r.tilt + 0.08) * b; rig.scale.setScalar(1 + (r.scale - 1) * b);
  }

  finish(winners: number[]) {
    const { sim, cast, synth } = this.ctx, coop = sim.config.mode === 'coop', teams = TEAMS[sim.config.mode], who = winners.map((i) => cast[i]);
    this.party = 0; this.crew.finish(winners); this.tags.forEach((el) => el.classList.remove('on')); synth.speed = 1.12;
    const text = coop ? (winners.length ? 'Samen gelukt!' : 'Net niet!') : !who.length ? 'Gelijkspel!' : teams ? `${teams[who[0].team].name} wint!` : who.length > 1 ? 'Gelijkspel!' : `${who[0].def.name} wint!`;
    // De omroeper zegt eerst 'Klaar!'; daarna onthult het scherm wie er won.
    const tone = !who.length ? '#3a1080' : coop ? '#c0157a' : who[0].teamColor, colors = ['#ff2f9e', '#5cefff', '#ffe72e', '#1fd64f', '#8a1fff'];
    this.screen.say([], '#5a14b8');
    this.cues = [{ at: 1.5, run: () => this.screen.say([{ text, size: 22, y: 34 }], tone) }];
    if (winners.length) for (const [x, at] of [[-3.5, 1.1], [3.5, 1.35], [0, 1.6], [-2.5, 2.4], [2.5, 2.9]]) this.cues.push({ at, run: () => { this.sparks.burst(this.at.set(x, 1, 1.5), colors, { count: 36, speed: 4.6, up: 13, size: 0.36, life: 2.6, gravity: 7, drag: 1.6, tumble: true, shapes: [SHAPE.petal, SHAPE.star] }); this.sparks.ripple(this.at, colors[Math.abs(x | 0) % 5], 6, 0.8); } });
  }

  dispose() { this.tags.forEach((el) => el.remove()); disposeTree(this.scene); }
}
const X = new Vector3(1, 0, 0);
