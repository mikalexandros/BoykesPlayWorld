import { Color, DirectionalLight, HemisphereLight, Mesh, MeshStandardMaterial, NeutralToneMapping, Quaternion, Scene, SphereGeometry, Vector3 } from 'three';
import { SHAPE, Particles } from '../../scenes/Particles';
import { blob, disposeTree, Shake } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { ballArt, INK } from './paint';
import { Acrobat } from './people';
import { Plate } from './plate';
import { Confetti, Cushion, cushionY, Podium } from './props';
import { R, THROW, WARN, type Ball, type BalancePanicSim, type Vec } from './sim';
import { lampLight, Tent } from './tent';
import { TUNE } from './tune';
import './style.css';

const UP = new Vector3(0, 1, 0), STARS = [INK.shine, '#fff3cf', INK.gold], PUFF = ['#f7dfae', '#e0b070'];

interface BallView { mesh: Mesh; shade: Mesh; r: number; last: Vector3; v: Vector3; gone: number; bounced: number }

export class BalancePanicView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.05;
  private plate: Plate; private tent = new Tent(); private cushion = new Cushion(); private confetti = new Confetti(); private bits = new Particles();
  private people: Acrobat[]; private podium: Podium | null = null; private env: ReturnType<typeof lampLight>;
  private balls = new Map<number, BallView>(); private ballShape = new SphereGeometry(1, 32, 22); private paint: MeshStandardMaterial[];
  private shake: Shake; private key = new DirectionalLight(0xffe9c6, 2.7);
  private lean: Vec = { x: 0, y: 0 }; private leanV: Vec = { x: 0, y: 0 };
  private cam = new Vector3(); private look = new Vector3(); private goal = new Vector3(); private aim = new Vector3(); private placed = false; private aspect = 0;
  private bench: Vector3[] = []; private winners: number[] | null = null; private over = 0; private lastRumble = 0; private front = 0;
  private up = new Vector3(); private q = new Quaternion(); private p = new Vector3(); private n = new Vector3(); private ax = new Vector3();

  constructor(private ctx: ViewContext<BalancePanicSim>) {
    const { scene, key } = this, low = ctx.quality === 'laag';
    this.plate = new Plate(low ? 1024 : 2048); this.shake = new Shake(ctx.still);
    scene.background = new Color(0x14040a); this.env = lampLight(ctx.renderer); scene.environment = this.env.texture; scene.environmentIntensity = 0.75;
    key.position.set(-7, 20, 11); key.target.position.set(0, -2, 0); key.castShadow = !low; key.shadow.mapSize.setScalar(ctx.quality === 'hoog' ? 2048 : 1024); key.shadow.bias = -0.0006; key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -12, right: 12, top: 12, bottom: -11, near: 5, far: 42 });
    const back = new DirectionalLight(0xff8a5c, 1.5); back.position.set(6, 9, -14);
    scene.add(key, key.target, back, new HemisphereLight(0xffe6c4, 0x7c2c30, 1.75), this.tent, this.plate, this.cushion, this.confetti, this.bits);
    this.paint = [0, 1, 2, 3].map((k) => new MeshStandardMaterial({ map: ballArt(k), roughness: 0.28, envMapIntensity: 0.9 }));
    this.people = ctx.cast.map((c) => new Acrobat(c, this.plate, scene, (who, first) => this.landed(who, first)));
    if (ctx.sim.boss !== null) { this.podium = new Podium(); scene.add(this.podium); }
    // De aankondiging kijkt van de kant waar iedereen naast elkaar staat in plaats van achter elkaar.
    const on = ctx.sim.state.people.filter((p) => p !== null), step = Math.PI * 2 / on.length, a = Math.atan2(on[0].y, on[0].x) - ([0, 0, 0, 0.52, 0.32][on.length] ?? 0);
    this.front = ctx.sim.boss === null ? a - Math.round(a / step) * step : -0.36;
    this.layout();
    ctx.synth.play(TUNE);
  }

  /** Vaste plekken en kaders hangen af van de vorm van het scherm. */
  private layout() {
    const { camera, sim } = this.ctx, a = this.aspect = camera.aspect, tall = a < 1.15;
    camera.fov = tall ? 50 : 38; camera.updateProjectionMatrix();
    const spots: [number, number][] = tall ? [[-3.6, 9.6], [3.6, 9.6], [-0.1, 11.2], [-6.4, 8]] : [[-10.4, 2], [10.4, 2], [-12.4, -1.6], [12.4, -1.6]];
    this.bench = spots.map(([x, z]) => new Vector3(x, cushionY(Math.hypot(x, z)), z));
    if (this.podium && sim.boss !== null) {
      const at = tall ? this.podium.put(4.4, -11.5) : this.podium.put(11, -5.6); this.people[sim.boss].mount(at, this.podium.rotation.y, 1.25);
    }
  }

  private color(seat: number) { return this.ctx.cast[seat].color; }
  /** Plek op de plaat naar de wereld. */
  private spot(x: number, y: number, h = 0) { return this.plate.top.localToWorld(this.p.set(x, h, -y)).clone(); }

  handle(e: SimEvent) {
    const { synth: s, cast, sim, say } = this.ctx, n = (k: string) => e[k] as number, seat = e.seat ?? 0;
    switch (e.type) {
      case 'warn': s.tone({ f: 150, to: 96, len: 0.5, vol: 0.2, type: 'sawtooth', cut: 620, q: 6 }); s.tone({ f: 196, to: 120, len: 0.34, vol: 0.12, type: 'sawtooth', cut: 900, q: 8, at: 0.16 }); for (let i = 0; i < 4; i++) s.tone({ f: 1180, len: 0.05, vol: 0.12, type: 'square', cut: 3000, at: i * 0.11 }); break;
      case 'turn': s.noise({ len: 0.8, vol: 0.2, freq: 220, to: 620, q: 1.1 }); this.shake.hit(0.05); break;
      case 'throw': if (n('id') === 1) say('Pas op: ballen!', '', 1500); s.tone({ f: 1500, to: 420, len: 1.2, vol: 0.13, type: 'sine', attack: 0.04 }); for (let i = 0; i < 12; i++) s.noise({ len: 0.05, vol: 0.12 + i * 0.012, freq: 1700, q: 0.7, at: i * 0.11 }); break;
      case 'land': { const at = this.spot(n('x'), n('y'), 0.1); s.fx('thud', 3 - n('r') * 8); s.tone({ f: 190, to: 330, len: 0.2, vol: 0.2, type: 'triangle', at: 0.04 }); this.shake.hit(0.07 + n('r') * 0.12); this.bits.burst(at, PUFF, { count: 10, speed: 3, up: 1.2, size: 0.8, life: 0.6, gravity: 0.5, drag: 3, grow: 0.7, alpha: 0.7, spread: 0.5, shapes: [SHAPE.puff] }); break; }
      case 'hit': {
        const at = this.spot(n('x'), n('y'), 1); this.people[seat].body.actor.bump(7); this.shake.hit(0.1 + n('power') * 0.025); s.fx('pop', -4); s.tone({ f: 320, to: 90, len: 0.22, vol: 0.4, type: 'triangle' });
        this.bits.burst(at, STARS, { count: 12, speed: 4.6, up: 3.4, size: 0.5, life: 0.65, gravity: 6, shapes: [SHAPE.star, SHAPE.glint] }); this.tent.cheer(0.25); break;
      }
      case 'bump': {
        const at = this.spot(n('x'), n('y'), 1.1); this.people[seat].body.actor.bump(4); this.people[n('other')].body.actor.bump(4);
        s.tone({ f: 260 + n('power') * 24, to: 480, len: 0.13, vol: 0.16, type: 'triangle' }); s.tone({ f: 480, to: 300, len: 0.12, vol: 0.12, type: 'triangle', at: 0.1 });
        this.bits.burst(at, STARS, { count: n('power') > 2.4 ? 7 : 3, speed: 3, up: 2.2, size: 0.34, life: 0.45, gravity: 5, shapes: [SHAPE.glint, SHAPE.star] }); break;
      }
      case 'clack': s.tone({ f: 820, to: 500, len: 0.07, vol: 0.26, type: 'triangle' }); s.noise({ len: 0.05, vol: 0.2, freq: 2400 }); break;
      case 'off': s.tone({ f: 700, to: 190, len: 0.6, vol: 0.09 }); break;
      case 'finale': say('Finale!', INK.shine, 1700); s.noise({ len: 1.4, vol: 0.34, freq: 6500, type: 'highpass' }); s.fx('fanfare', 0); this.tent.cheer(0.6); break;
      case 'fall': {
        s.tone({ f: 1100, to: 170, len: 1.05, vol: 0.22, type: 'triangle', attack: 0.03 }); s.noise({ len: 0.9, vol: 0.32, freq: 420, to: 760, q: 2.2 }); s.noise({ len: 0.8, vol: 0.18, freq: 900, to: 640, q: 3, at: 0.1 });
        this.tent.cheer(1); this.shake.hit(0.16); const left = n('left');
        if (sim.config.mode === 'coop' && left > 0 && sim.fallen() === sim.spare) say('Niemand mag meer vallen!', '', 1700);
        else say(sim.config.mode === 'ffa' && left === 2 ? 'Nog twee!' : `${cast[seat].name} valt!`, this.color(seat), 1300);
        break;
      }
    }
  }

  private landed(who: Acrobat, first: boolean) {
    const { synth: s } = this.ctx, { x, y, z } = who.at; this.cushion.hit(x, z, first ? 1 : 0.55);
    this.bits.burst(new Vector3(x, y + 0.2, z), PUFF, { count: first ? 14 : 6, speed: 4, up: 1.6, size: first ? 1 : 0.6, life: 0.6, gravity: 0.4, drag: 3, grow: 0.8, alpha: 0.6, spread: 0.6, shapes: [SHAPE.puff] });
    s.tone({ f: first ? 92 : 140, to: first ? 240 : 260, len: first ? 0.34 : 0.2, vol: first ? 0.6 : 0.24, type: 'triangle' }); s.noise({ len: 0.2, vol: first ? 0.34 : 0.12, freq: 340, q: 0.7 });
    if (first) this.shake.hit(0.12);
  }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { ctx: { sim, camera, synth, still }, plate, up } = this, { state: s } = sim, playing = phase === 'play', danger = playing || phase === 'outro' ? sim.danger() : 0;
    if (Math.abs(camera.aspect - this.aspect) > 0.01) this.layout();
    // Buiten het spelen veert de plaat zelf: zacht wiebelen ervoor, uitdeinen erna.
    if (playing) { this.leanV.x = (s.tilt.x - this.lean.x) / Math.max(dt, 1e-3); this.leanV.y = (s.tilt.y - this.lean.y) / Math.max(dt, 1e-3); this.lean.x = s.tilt.x; this.lean.y = s.tilt.y; }
    else { const h = Math.min(dt, 0.033), w = phase === 'outro' ? 0 : 0.035; for (const [k, to] of [['x', Math.sin(time * 1.1) * w], ['y', Math.cos(time * 0.83) * w]] as const) { this.leanV[k] = Math.max(-1.2, Math.min(1.2, this.leanV[k])) + ((to - this.lean[k]) * 16 - this.leanV[k] * 3.4) * h; this.lean[k] += this.leanV[k] * h; } }
    plate.tilt(this.lean); plate.updateMatrixWorld(true);
    // De uitdager kondigt niets aan, maar zijn stuur is de plaat altijd voor: die voorsprong is dan de waarschuwing.
    const boss = sim.boss !== null, warn = !playing ? null : boss ? s.aim : s.next, power = !warn ? 0 : Math.min(1, boss ? Math.max(0, Math.hypot(s.aim.x - s.tilt.x, s.aim.y - s.tilt.y) - 0.05) * 12 : (WARN - s.turn) * 6);
    plate.lights(time, this.lean, warn, power, playing ? s.balls : [], danger);
    up.copy(UP).applyQuaternion(this.q.copy(plate.top.quaternion).invert());

    this.people.forEach((a, i) => this.person(a, i, dt, time, phase, t));
    this.roll(dt, playing);
    this.podium?.steer(playing ? s.aim : { x: Math.sin(time * 0.8) * 0.12, y: 0 }, dt);
    this.tent.update(dt, time, danger); this.cushion.update(dt); this.confetti.update(dt); this.bits.update(dt, camera);
    if (playing) synth.speed = 1 + 0.2 * danger + (sim.length > 45 && danger === 1 ? 0.12 : 0);
    if (playing && time - this.lastRumble > 0.14) { this.lastRumble = time; const v = s.balls.reduce((m, b) => (b.wait ? m : Math.max(m, Math.hypot(b.vx, b.vy) * b.r)), 0); if (v > 1) synth.noise({ len: 0.18, vol: Math.min(0.14, v * 0.03), freq: 130, q: 1.4 }); }
    this.over = phase === 'outro' ? this.over + dt : 0;
    this.shake.update(dt); this.film(dt, time, phase, t, still);
  }

  private person(a: Acrobat, i: number, dt: number, time: number, phase: StagePhase, t: number) {
    const { sim } = this.ctx, s = sim.state.people[i], playing = phase === 'play', { actor } = a.body;
    if (a.place === 'podium') { if (phase === 'countdown' || playing) actor.mood = 'ready'; else if (phase === 'intro') actor.mood = 'idle'; a.update(dt, time); return; }
    if (s && a.place === 'plate') {
      if (s.out !== null) {
        const free = this.bench.slice(0, Math.max(2, sim.fallen())).filter((b) => !this.people.some((o) => o !== a && o.place !== 'plate' && o.place !== 'podium' && o.spot === b)), side = free.length ? free : this.bench;
        const b = side.reduce((m, c) => (Math.hypot(c.x - s.x, c.z + s.y) < Math.hypot(m.x - s.x, m.z + s.y) ? c : m)); a.spot = b;
        if (sim.time - s.out > 1.5) a.sit(b); else a.drop(s, b);
      } else if (phase === 'outro') this.triumph(a, i, dt);
      else {
        if (phase === 'intro') { actor.mood = Math.floor(t / 1.6) % sim.seats === i && t > 0.8 ? 'cheer' : 'idle'; a.look(this.front); } else if (phase === 'countdown') actor.mood = 'ready';
        a.stand(s, dt, this.up, playing);
      }
    }
    a.update(dt, time);
  }

  /** Wie nog staat rent naar het midden, naast elkaar zodat ieders naam leesbaar blijft, en laat zich toejuichen. */
  private triumph(a: Acrobat, i: number, dt: number) {
    const { people } = this.ctx.sim.state, s = people[i]!, left = [...this.ctx.sim.standing()].sort((u, v) => people[u]!.x - people[v]!.x), k = left.indexOf(i), n = left.length, tall = this.aspect < 1.15;
    const p = (a.end ??= { x: s.x, y: s.y }), dx = (k - (n - 1) / 2) * (tall ? 1.4 : 1.9) - p.x, dy = (n < 3 ? 0 : k % 2 ? 0.6 : tall ? -0.8 : -0.3) - p.y, far = Math.hypot(dx, dy), step = Math.min(far, dt * 5.4), go = far > 0.12 ? { x: dx / far, y: dy / far } : { x: 0, y: 0 };
    if (far > 1e-4) { p.x += dx / far * step; p.y += dy / far * step; }
    a.body.actor.mood = go.x || go.y ? 'idle' : this.winners?.includes(i) ? 'cheer' : 'idle'; if (!go.x && !go.y) a.look(0);
    a.stand({ x: p.x, y: p.y, vx: 0, vy: 0, daze: 0, go }, dt, this.up, false);
  }

  private roll(dt: number, playing: boolean) {
    const balls = this.over ? [] : this.ctx.sim.state.balls;
    for (const b of balls) {
      let v = this.balls.get(b.id);
      if (!v) { const mesh = new Mesh(this.ballShape, this.paint[b.id % 4]), shade = blob(1, 0x200008, 0.5); mesh.scale.setScalar(b.r); mesh.castShadow = true; mesh.quaternion.random(); this.scene.add(mesh); this.plate.top.add(shade); this.balls.set(b.id, v = { mesh, shade, r: b.r, last: new Vector3(), v: new Vector3(), gone: 0, bounced: 0 }); }
      this.place(v, b);
      if (playing && dt > 0) v.v.copy(v.mesh.position).sub(v.last).divideScalar(dt).clampLength(0, 14);
      this.spin(v, v.mesh.position.clone().sub(v.last)); v.last.copy(v.mesh.position);
    }
    // Van de plaat gerold: vallen, stuiteren op het kussen en wegrollen.
    for (const [id, v] of this.balls) {
      if (!balls.some((b) => b.id === id)) {
        v.gone += dt; v.v.y -= 17 * dt; const m = v.mesh, d = v.v.clone().multiplyScalar(dt); m.position.add(d); this.spin(v, d); v.shade.visible = false;
        const r = Math.hypot(m.position.x, m.position.z), on = r < R + 0.2 ? this.plateY(m.position) : cushionY(Math.min(r, 14.3)), ground = on + v.r;
        if (m.position.y < ground && v.v.y < 0) { if (v.v.y < -4 && r > R) { this.cushion.hit(m.position.x, m.position.z, 0.5); this.ctx.synth.tone({ f: 120, to: 210, len: 0.2, vol: 0.2, type: 'triangle' }); } m.position.y = ground; v.v.y *= -0.55; v.v.x *= 0.85; v.v.z *= 0.85; if (r > R) { v.v.x += m.position.x / r * 0.8; v.v.z += m.position.z / r * 0.8; } }
        // Na afloop is de plaat snel leeg: het podium is voor de winnaars.
        const life = playing ? 3.6 : 1.3; m.scale.setScalar(v.r * Math.min(1, Math.max(0, (life - v.gone) * 3)));
        if (v.gone > life) { m.removeFromParent(); v.shade.removeFromParent(); v.shade.geometry.dispose(); (v.shade.material as MeshStandardMaterial).dispose(); this.balls.delete(id); }
      }
    }
  }
  private plateY(p: Vector3) { this.n.copy(UP).applyQuaternion(this.plate.top.quaternion); return -(p.x * this.n.x + p.z * this.n.z) / this.n.y; }
  /** Rolt een bal over de afgelegde weg. */
  private spin(v: BallView, d: Vector3) { const l = d.length(); if (l > 1e-5 && l < 2) v.mesh.quaternion.premultiply(this.q.setFromAxisAngle(this.ax.crossVectors(UP, d).normalize(), Math.hypot(d.x, d.z) / v.r)); }
  /** Een aangekondigde bal komt met een boog van de tribune; daarna ligt hij op de plaat. */
  private place(v: BallView, b: Ball) {
    const { mesh, shade } = v, u = 1 - b.wait / THROW, land = this.plate.top.localToWorld(mesh.position.set(b.x, b.r, -b.y)); shade.position.set(b.x, 0.03, -b.y);
    const k = Math.max(0, u); shade.scale.setScalar(b.r * 2.6 * (b.wait ? 0.4 + 0.6 * k : 1)); (shade.material as MeshStandardMaterial).opacity = b.wait ? 0.2 + 0.3 * k : 0.5;
    if (!b.wait) return;
    // Aan de voorkant hangt de camera: van daar stuitert hij laag op uit het kussen.
    const d = Math.hypot(b.x, b.y), near = Math.min(1, Math.max(0, -b.y / d * 1.6)), far = (11 - 6.5 * near) * (1 - k); land.x += b.x / d * far; land.z -= b.y / d * far; land.y += (5.5 - 10 * near) * (1 - k) + 4 * k * (1 - k) * (4.2 - 1.4 * near);
  }

  /** Camera: laag en wijd bij de aankondiging, hoog en vast tijdens het spel, dicht op de winnaars na afloop. */
  private film(dt: number, time: number, phase: StagePhase, t: number, still: boolean) {
    const { camera, sim } = this.ctx, tall = this.aspect < 1.15, tan = Math.tan(camera.fov * Math.PI / 360), { goal, aim } = this, sway = still ? 0 : 1;
    let rate = 3.4;
    if (phase === 'intro') {
      const a = (sim.boss !== null && tall ? 0.16 : this.front) + Math.sin(time * 0.16) * 0.13 * sway, d = tall ? 27 : 25.5; goal.set(Math.sin(a) * d, -0.6 + Math.sin(time * 0.21) * 0.5 * sway, Math.cos(a) * d); aim.set(0, tall ? 1 : 0.9, 0); rate = 2.4;
    } else if (phase === 'outro' && this.over > 0.35 && this.winners) {
      const high = this.winners.filter((i) => this.people[i].place === 'plate' || this.people[i].place === 'podium'), list = this.winners.length ? (high.length ? high : this.winners).map((i) => this.people[i].at) : [this.p.set(0, -1, 0)], c = aim.set(0, 0, 0); for (const w of list) c.addScaledVector(w, 1 / list.length);
      const spread = Math.max(...list.map((w) => w.distanceTo(c))), boss = sim.boss !== null && this.winners.includes(sim.boss), lost = !this.winners.length, d = lost ? 22 : Math.max(tall ? 9.5 : 8.2, spread * (tall ? 4.4 : 2.7) + 5), a = boss ? -0.45 : Math.sin(time * 0.3) * 0.22 * sway;
      goal.set(c.x + Math.sin(a) * d, c.y + (lost ? 6 : 1.9), c.z + Math.cos(a) * d); aim.y += lost ? 0 : 1.7; rate = 2;
    } else {
      // Plaat, reuzenbal en kussen passen er samen in, met ruimte voor de vlaggen en klok bovenin.
      // Op een liggende telefoon neemt dat bovenin veel meer plek in, en samen staat er nog een doelbalk; dan staat alles lager en iets kleiner.
      const { mode } = sim.config, low = tall ? 0 : innerHeight < 480 ? (mode === 'ffa' || mode === 'duel' ? 0.7 : 1.5) : mode === 'coop' ? 0.9 : 0, w = tall ? 14.9 : 22, h = tall ? 20 : 13.4 + low * 1.45, d = Math.max(h / 2 / tan, w / 2 / (tan * this.aspect)), pitch = tall ? 0.72 : 0.64;
      aim.set(0, tall ? -0.9 : -0.6 + low, tall ? 0.6 : 0.5); goal.set(0, aim.y + Math.sin(pitch) * d, aim.z + Math.cos(pitch) * d); goal.x += this.lean.x * 1.6 * sway;
    }
    if (!this.placed || (still && t < dt * 1.5)) { this.cam.copy(goal); this.look.copy(aim); this.placed = true; }
    const k = 1 - Math.exp(-dt * rate); this.cam.lerp(goal, k); this.look.lerp(aim, k);
    camera.position.copy(this.cam).add(this.shake.offset); camera.lookAt(this.look);
  }

  finish(winners: number[]) {
    this.winners = winners; this.tent.cheer(winners.length ? 1.2 : 0.3);
    this.people.forEach((a, i) => { if (a.place !== 'plate') a.body.actor.mood = winners.includes(i) ? 'cheer' : a.place === 'podium' ? 'sad' : a.body.actor.mood; });
    if (!winners.length) return;
    this.confetti.start();
    for (const x of [-R, R]) this.bits.burst(new Vector3(x, 0.4, 0.5), [INK.red, INK.cream, INK.shine, '#2f86b0'], { count: 60, speed: 5.5, up: 13, size: 0.42, life: 2.6, gravity: 8, drag: 1.5, tumble: true, shapes: [SHAPE.petal, SHAPE.star, SHAPE.petal] });
  }
  dispose() { this.env.dispose(); this.scene.environment = null; disposeTree(this.scene); this.ballShape.dispose(); this.paint.forEach((m) => { m.map?.dispose(); m.dispose(); }); }
}

