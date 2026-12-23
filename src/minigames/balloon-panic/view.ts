import { DirectionalLight, HemisphereLight, Mesh, MeshBasicMaterial, NoToneMapping, PlaneGeometry, Scene, Vector3 } from 'three';
import { h } from '../../ui/dom';
import { disposeTree, Shake } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { BalloonFactory } from './balloons';
import { Bits, Blast, puffball, shred, sparkle, Words, type Word } from './comic';
import { pen, POP } from './ink';
import { arrange, type Frame, type Room } from './layout';
import { Band, Sounds, TUNE } from './music';
import type { BalloonPanicSim, Grade, Kind } from './sim';
import { Backdrop, Clouds, Zeppelin } from './stage';
import { BOX, NOZZLE, Unit } from './unit';
import './style.css';

const NAMES: Record<Kind, string> = { round: 'de gewone ballon', star: 'de ster', heart: 'het hart', rabbit: 'het konijn', fish: 'de kogelvis' };
const FOV = 26, TAN = Math.tan(FOV * Math.PI / 360);
interface Plate { root: HTMLElement; total: HTMLElement; marks: HTMLElement[]; now: HTMLElement; size: HTMLElement; shown: string }

export class BalloonPanicView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NoToneMapping; readonly exposure = 1;
  private units: Unit[]; private factory = new BalloonFactory(); private order: number[]; private solo: number;
  private words = new Words(); private shreds = new Bits(shred(), 110, 'tumble'); private stars = new Bits(sparkle(), 150, 'flat'); private puffs = new Bits(puffball(), 60, 'puff'); private blast = new Blast();
  private clouds = new Clouds(); private drop: Backdrop; private ship: Zeppelin | null = null; private versus: Mesh | null = null; /** Smal beeld: het VS-teken past niet tussen de kaders. */ private tight = false;
  private band: Band; private sounds: Sounds; private shake: Shake;
  private frame!: Frame; private key = ''; private cam = { x: 0, y: 4, k: 40, set: false }; private look = new Vector3();
  private plates: Plate[]; private phase: StagePhase | null = null; private round = -1; private demo = -1; private winners: number[] = []; private over = false; private notes: string[]; private late: { at: number; run: () => void }[] = []; private time = 0;
  private v = new Vector3(); private w = new Vector3();

  constructor(private ctx: ViewContext<BalloonPanicSim>) {
    const { sim, cast, synth, still, setup, layer } = ctx, humans = cast.filter((c) => c.human), teams = setup.mode === 'teams' || setup.mode === 'onevsthree';
    this.band = new Band(synth); this.sounds = new Sounds(synth); this.shake = new Shake(still);
    this.order = cast.map((c) => c.seat).sort((a, b) => (teams ? cast[a].team - cast[b].team : 0) || a - b); this.solo = humans.length === 1 ? humans[0].seat : -1; this.notes = cast.map(() => '');
    // Ploegen en de zeppelin krijgen een blauwe lucht, de rest knalgeel papier.
    this.drop = setup.mode === 'teams' || setup.mode === 'coop' ? new Backdrop(0x16bdf2, 0x4fd6ff, 0x1477e8) : new Backdrop(0xffd91a, 0xffe75c, 0xff9a14);
    const sun = new DirectionalLight(0xffffff, 2.3), sky = new HemisphereLight(0xffffff, 0xd8c8ff, 1.5); sun.position.set(-4, 6, 8); this.scene.add(sun, sky);
    this.units = cast.map((c) => {
      const trim = teams ? Number(`0x${c.teamColor.slice(1)}`) : c.human && humans.length < cast.length ? POP.yellow : POP.white;
      return new Unit(c, this.factory, this.order.indexOf(c.seat), sim.zones(c.seat), trim, sim.giant(c.seat) ? 1.12 : 1);
    });
    this.blast.position.z = -1.1;
    this.scene.add(this.drop, this.clouds, ...this.units, this.blast, this.shreds, this.stars, this.puffs, this.words);
    if (setup.mode === 'coop') { this.ship = new Zeppelin(); this.scene.add(this.ship); }
    if (setup.mode === 'duel') { this.versus = new Mesh(new PlaneGeometry(4.6, 2.9), new MeshBasicMaterial({ map: this.words.texture('VS'), transparent: true })); this.scene.add(this.versus); }
    this.plates = cast.map((c) => {
      const total = h('b', {}, '0'), marks = [0, 1, 2].map(() => h('i', {})), size = h('b', {}), now = h('div', { class: 'bp-now' }, size), root = h('div', { class: `bp-plate${c.human ? ' human' : ''}`, style: `--c:${c.color}` }, this.solo === c.seat ? h('em', {}, 'Jij') : null, h('span', {}, c.def.name), h('div', {}, ...marks), total);
      layer.append(root, now);
      return { root, total, marks, now, size, shown: '' };
    });
    synth.play(TUNE);
  }

  /** Vrije ruimte in beeld: rekening houdend met klok, namen en knoppen. */
  private room(): Room {
    const w = innerWidth, height = innerHeight, tall = w / height < 1, low = height <= 520, humans = this.ctx.cast.filter((c) => c.human).length;
    const pads = humans > 1 && !!this.ctx.layer.parentElement?.querySelector('.mg-pads.touch'), solo = humans === 1;
    return { w, h: height, top: tall ? 128 : low ? 50 : 78, bottom: solo && !low ? 92 : 10, side: solo && low ? 92 : 6, keys: pads ? (low ? 64 : 80) : 0 };
  }

  private arrange() {
    const r = this.room(), key = JSON.stringify(r);
    if (key === this.key) return;
    this.key = key;
    const { mode } = this.ctx.setup, giant = this.ctx.cast.findIndex((c) => this.ctx.sim.giant(c.seat)), f = this.frame = arrange(mode, this.order, giant, r);
    this.units.forEach((u, i) => { u.position.set(f.places[i].x, f.places[i].y, 0); u.scale.setScalar(f.places[i].s); u.updateMatrixWorld(true); });
    const top = Math.max(...f.places.map((p) => p.y)) + BOX.h;
    if (this.ship) { this.ship.position.set(0.5, top + 1.75, -2.6); this.ship.userData.y = top + 1.75; }
    Object.assign(this.clouds.view, { x: f.x, y: f.y, w: r.w / 2 / f.k, h: r.h / 2 / f.k });
    if (this.versus) { this.tight = r.w < r.h; this.versus.position.set(0, f.places[0].y + (this.tight ? 9.5 : 4.4), 0.4); }
    this.ctx.layer.style.setProperty('--k', f.k.toFixed(2));
    // De knoppen bij aanraken staan onder het eigen kader; ze zitten buiten onze laag, dus via variabelen op het scherm.
    const root = this.ctx.layer.parentElement;
    this.ctx.cast.filter((c) => c.human).forEach((c, k) => { const p = f.places[c.seat]; root?.style.setProperty(`--x${k}`, `${(r.w / 2 + (p.x - f.x) * f.k).toFixed(0)}px`); root?.style.setProperty('--w', `${(BOX.w * f.k).toFixed(0)}px`); root?.style.setProperty(`--y${k}`, `${(r.h / 2 - (p.y - BOX.slab * p.s - f.y) * f.k).toFixed(0)}px`); });
  }

  private volume(seat: number) { return this.ctx.cast[seat].human ? 1 : this.solo >= 0 || this.ctx.cast.some((c) => c.human) ? 0.34 : 0.6; }
  private after(seconds: number, run: () => void) { this.late.push({ at: this.time + seconds, run }); }

  handle(e: SimEvent) {
    const { sim, cast, setup, say } = this.ctx, seat = e.seat ?? -1, u = this.units[seat], v = seat >= 0 ? this.volume(seat) : 1, human = seat >= 0 && cast[seat].human;
    switch (e.type) {
      case 'start': say(e.round === 0 ? 'Pompen maar!' : 'Pompen!', '', 800); break;
      case 'round': { const n = e.round as number; this.fresh(n); say(n === 2 ? `Laatste: ${NAMES[sim.state.kinds[n]]}` : `Nu ${NAMES[sim.state.kinds[n]]}`, '', 1300); this.sounds.stab([52, 59, 64, 67], 0.22); break; }
      case 'pump': {
        const grade = e.grade as Grade, streak = e.streak as number, word: Word = grade === 'miss' ? 'MIS!' : grade === 'good' ? 'PFT!' : streak >= 5 ? 'OP DREEF!' : streak >= 3 ? 'LEKKER!' : 'PFFFT!';
        u.pump(grade, streak); this.sounds.pump(grade, streak, v);
        this.puffs.spray(u.spot(0, 0.55, 1, this.v), [POP.white], { count: grade === 'perfect' ? 7 : 4, speed: 2.4, size: 0.62, life: 0.4, gravity: -1, drag: 4, spread: 1, front: 0.2 });
        this.words.pop(word, u.spot(streak % 2 ? -1.5 : 1.5, NOZZLE + 0.45, 1, this.v), (grade === 'perfect' ? 1.35 : 1) * u.scale.x, 0.5);
        if (grade === 'perfect') this.stars.spray(u.spot(0, NOZZLE - 0.1, 0.5, this.v), [POP.yellow, POP.white], { count: 5 + Math.min(5, streak), speed: 4.6, up: 2, size: 1, life: 0.5, gravity: 7 });
        if (human) this.shake.hit(grade === 'miss' ? 0.07 : 0.035);
        this.pop(seat); break;
      }
      case 'empty': u.empty(); if (human) this.ctx.synth.fx('step', -7); break;
      case 'strain': u.strain(e.stage as number); this.sounds.strain(e.stage as number, v); this.words.pop(e.stage === 2 ? 'KRAAK!' : 'PIEP!', u.spot(e.stage === 2 ? 0 : -1.4, NOZZLE + (e.stage === 2 ? 0.5 : 1.7), 1.4, this.v), (e.stage === 2 ? 2 : 1.25) * u.scale.x, 0.8); if (human && e.stage === 2) this.shake.hit(0.12); break;
      case 'bank': {
        const points = e.points as number, spare = e.spare as number; if (this.ship) this.ship.getWorldPosition(this.w);
        u.bank(points, this.ship && points ? u.worldToLocal(this.w) : null); this.sounds.bank(v); this.notes[seat] = !points ? '' : spare === 0 ? 'Op het randje!' : `Kon nog ${spare} keer`;
        if (points) { this.words.pop(spare === 0 ? 'OP HET RANDJE!' : 'HEBBES!', u.spot(0, 3.9, 1.6, this.v), 1.9 * u.scale.x, 0.95); this.stars.spray(u.center(this.v), [POP.yellow, POP.white, POP.cyan], { count: 14, speed: 6, up: 2, size: 1.1, life: 0.8, gravity: 8 }); }
        if (this.ship) this.after(1.15, () => { this.ship!.gulpAir(); this.ship!.air = this.airShare(); this.ctx.synth.fx('whoosh', 4); });
        break;
      }
      case 'burst': {
        const { main, second } = u.look.rubber; u.center(this.v); u.burst(); this.sounds.burst(Math.min(1, v * 1.8)); this.blast.fire(this.v, second === 0x1b1626 ? POP.orange : second, main);
        this.shreds.spray(this.v, [main, main, second], { count: 26, speed: 12, up: 3, size: 1.25, life: 1.7, gravity: 11, drag: 1, spread: 1.2, front: 0.9 });
        this.puffs.spray(this.v, [POP.white], { count: 9, speed: 5, size: 1.5, life: 0.5, gravity: 0, drag: 4, spread: 0.8 });
        this.words.pop((['KNAL!', 'BOEM!', 'PATS!'] as const)[(seat + sim.state.round) % 3], this.v, 3.3 * u.scale.x, 1.05, 0.3); this.shake.hit(human || this.solo < 0 ? 0.5 : 0.22); this.notes[seat] = `${e.lost as number} kwijt!`;
        break;
      }
      case 'goal': say('De zeppelin is vol!', '', 1600); this.after(1.2, () => this.party(8)); break;
      case 'show': {
        const best = Math.max(...sim.state.banked.map((l) => l[e.round as number])), top = cast.filter((c) => sim.state.banked[c.seat][e.round as number] === best);
        this.after(0.5, () => {
          if (setup.mode === 'coop') return; // De meter vertelt het al, en de zeppelin moet vrij in beeld blijven.
          if (!best) say('Alles geknapt!', '', 1300);
          else { say(top.length > 1 ? 'Gelijk opgeblazen!' : `${top[0].def.name} blies het grootst!`, '', 1300); for (const c of top) { const w = this.units[c.seat]; w.shout(); this.stars.spray(w.center(this.v), [POP.yellow, POP.red, POP.white, POP.cyan], { count: 22, speed: 7, up: 4, size: 1.2, life: 1.1, gravity: 9 }); } }
          this.sounds.stab(best ? [64, 67, 71, 76] : [52, 55, 58, 61], 0.4);
        });
        break;
      }
    }
  }

  private airShare() { const s = this.ctx.sim.state; return s.banked.flat().reduce((a, b) => a + b, 0) / Math.max(1, s.target); }
  private pop(seat: number) { const el = this.plates[seat].size; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); }
  private fresh(round: number) { this.round = round; this.notes.fill(''); this.units.forEach((u) => u.fresh(this.ctx.sim.state.kinds[round])); }
  private party(n: number) { for (let i = 0; i < n; i++) this.after(i * 0.16, () => this.stars.spray(this.v.set(this.cam.x + (Math.random() - 0.5) * innerWidth / this.cam.k * 0.8, this.cam.y + (Math.random() - 0.1) * innerHeight / this.cam.k * 0.4, 1), [POP.yellow, POP.red, POP.white, POP.cyan, POP.pink], { count: 16, speed: 6, up: 4, size: 1.3, life: 1.5, gravity: 7 })); }

  finish(winners: number[]) {
    this.winners = winners; this.over = true; this.units.forEach((u, i) => u.cheer(winners.includes(i)));
    if (winners.length) this.party(16);
    for (const i of winners) this.after(0.55 + 0.2 * winners.indexOf(i), () => this.words.pop('HOERA!', this.units[i].spot(0, 4.15, 1.6, this.v), 2.1 * this.units[i].scale.x, 1.3));
    if (this.ship && this.ctx.sim.results().success) this.after(0.4, () => this.ship!.launch());
    this.after(2.6, () => { this.ctx.synth.play(TUNE); this.ctx.synth.duck(0.55); });
  }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, camera, renderer, synth } = this.ctx, s = sim.state;
    this.time = time; pen.uTime.value = time; pen.uCell.value = Math.max(5, renderer.domElement.height / 112);
    this.arrange();
    if (phase !== this.phase) { if (phase === 'countdown') this.fresh(0); if (phase === 'play') { synth.stop(); if (this.round < 0) this.fresh(0); } if (phase === 'intro') this.demonstrate(); this.phase = phase; }
    if (phase === 'play' || phase === 'outro') this.catchUp();
    for (let i = 0; i < this.late.length; i++) if (this.late[i].at <= time) this.late.splice(i--, 1)[0].run();

    // Buiten het spelen swingt de wijzer op een eigen tel, die precies uitkomt op de eerste slinger.
    const intro = phase === 'intro', beat = intro ? time * 1.1 : phase === 'countdown' ? 0.5 + (t - 2.4) * sim.tempo() : s.beat, marker = sim.marker(beat);
    if (intro && Math.floor(beat) !== this.demo) { this.demo = Math.floor(beat); this.units.forEach((u, i) => { if ((this.demo + i) % 3) u.pump('perfect', 1); }); }
    this.units.forEach((u, i) => {
      const b = intro ? { size: 90 + 70 * Math.sin(time * 0.5 + i * 1.7), stage: 0, danger: 0 } : s.balloons[i];
      u.update(dt, time, b, beat, marker, !intro && s.phase === 'pump' && s.balloons[i].used >= sim.sweep(), !intro);
    });
    if (phase === 'play') {
      const watch = this.ctx.cast.some((c) => c.human && s.balloons[c.seat].status === 'open') ? this.ctx.cast.filter((c) => c.human) : this.ctx.cast, open = watch.map((c) => s.balloons[c.seat]).filter((b) => b.status === 'open');
      this.band.update(s.beat, sim.tempo(), s.phase === 'pump' ? Math.max(0, ...open.map((b) => Math.max(b.danger, b.size / 420))) : 0, s.phase === 'pump');
      for (const c of watch) { const b = s.balloons[c.seat]; if (b.status === 'open' && b.stage === 2 && Math.random() < dt * 5) this.sounds.squeak(b.danger, this.volume(c.seat)); }
    }
    this.drop.beat(phase === 'play' && !this.ctx.still ? Math.max(0, Math.cos(beat * Math.PI * 2)) ** 3 : 0); this.clouds.update(time); this.ship?.update(dt, time); this.words.update(dt); this.shreds.update(dt); this.stars.update(dt); this.puffs.update(dt); this.blast.update(dt);
    if (this.versus) { this.versus.rotation.z = Math.sin(time * 2) * 0.06; this.versus.scale.setScalar((this.tight ? 0.72 : 1) + 0.05 * Math.max(0, Math.cos(beat * Math.PI * 2)) ** 4); }
    this.shake.update(dt); this.film(dt, time, phase, t);
    camera.updateMatrixWorld(); this.captions(phase);
  }

  /** In de aankondiging pompt iedereen alvast vrolijk mee. */
  private demonstrate() { this.units.forEach((u, i) => u.fresh(this.ctx.sim.state.kinds[i % 3])); }
  /** Na overgeslagen tijd kloppen de gebeurtenissen niet meer; neem dan de stand over. */
  private catchUp() {
    const s = this.ctx.sim.state;
    if (this.round !== s.round) this.fresh(s.round);
    this.units.forEach((u, i) => { const b = s.balloons[i]; if (b.status === 'open' || !u.idle) return; u.settle(b); if (this.over) u.cheer(this.winners.includes(i)); });
    if (this.ship && this.ctx.sim.done) this.ship.air = this.airShare();
  }

  private film(dt: number, time: number, phase: StagePhase, t: number) {
    const { camera } = this.ctx, f = this.frame, w = innerWidth, height = innerHeight, tall = w / height < 1.15, c = this.cam;
    let x = f.x, y = f.y, k = f.k;
    const fit = (list: number[], half: boolean) => { // Een paar kaders passend in de vrije helft of in het hele beeld
      const p = list.map((i) => f.places[i]), x0 = Math.min(...p.map((q) => q.x - BOX.w / 2 * q.s)), x1 = Math.max(...p.map((q) => q.x + BOX.w / 2 * q.s)), y0 = Math.min(...p.map((q) => q.y - BOX.slab * q.s)), y1 = Math.max(...p.map((q) => q.y + 9.4 * q.s)) + (this.ship ? 2.6 : 0);
      x = (x0 + x1) / 2; y = (y0 + y1) / 2; k = Math.min((half && !tall ? w * 0.45 : w * 0.94) / (x1 - x0), (half && tall ? height * 0.37 : height * 0.92) / (y1 - y0));
    };
    if (phase === 'intro') { const n = this.order.length; const turn = 0.5 - 0.5 * Math.cos(time * 0.22); if (n > 2 && !this.ship) { const i = tall ? (turn > 0.5 ? n - 2 : 0) : Math.min(n - 2, Math.floor(turn * (n - 1))); fit([this.order[i], this.order[i + 1]], true); } else fit(this.order, true); }
    else if (phase === 'outro' && this.winners.length) { fit(this.winners, t > 1.65); k = Math.min(k, f.k * 1.75); }
    else if (phase === 'outro') fit(this.order, t > 1.65);
    const g = !c.set || this.ctx.still ? 1 : 1 - Math.exp(-dt * (phase === 'intro' ? 1.6 : phase === 'outro' ? 3 : 4.5)); c.set = true;
    c.x += (x - c.x) * g; c.y += (y - c.y) * g; c.k *= (k / c.k) ** g;
    camera.fov = FOV; camera.near = 1; camera.far = 260;
    const d = height / (2 * c.k * TAN), sway = this.ctx.still ? 0 : phase === 'play' ? 0.12 : 0.5, o = this.shake.offset;
    camera.position.set(c.x + Math.sin(time * 0.31) * sway * d / 22 + o.x, c.y + d * 0.045 + o.y, d + o.z); camera.lookAt(this.look.set(c.x + o.x * 0.6, c.y + o.y * 0.6, 0)); camera.updateProjectionMatrix();
    pen.uLine.value = Math.max(0.05, 1.9 / c.k);
  }

  /** Naambordjes en tellers op het scherm, vast aan hun kader. */
  private captions(phase: StagePhase) {
    const { sim, layer, camera } = this.ctx, s = sim.state, on = phase === 'play' || phase === 'countdown', put = (el: HTMLElement, v: Vector3) => { v.project(camera); el.style.transform = `translate(${((v.x + 1) / 2 * innerWidth).toFixed(1)}px, ${((1 - v.y) / 2 * innerHeight).toFixed(1)}px) translate(-50%, -50%)`; };
    layer.classList.toggle('on', on);
    if (!on) return;
    this.units.forEach((u, i) => {
      const p = this.plates[i], b = s.balloons[i], list = s.banked[i], note = s.phase === 'show' ? this.notes[i] : b.status === 'open' && b.pumps ? `${Math.round(b.size)}` : '';
      put(p.root, u.spot(0, -BOX.slab * 0.54, BOX.front, this.v)); put(p.now, u.spot(s.phase === 'show' ? 0 : 1.62, s.phase === 'show' ? 4.42 : NOZZLE + 0.02, 0.6, this.v));
      const key = `${sim.total(i)}|${list.join()}|${note}|${b.stage}|${b.status}|${s.round}|${s.phase}`;
      if (key === p.shown) return;
      p.shown = key; p.total.textContent = String(sim.total(i)); p.size.textContent = note; p.now.className = `bp-now${note ? '' : ' none'}${s.phase === 'show' ? ' note' : ` s${b.stage}`}`;
      p.marks.forEach((m, r) => { m.className = r < list.length ? (list[r] ? 'full' : 'burst') : r === s.round ? 'now' : ''; });
    });
  }

  dispose() { this.units.forEach((u) => u.dispose()); this.factory.dispose(); this.words.dispose(); disposeTree(this.scene); }
}
