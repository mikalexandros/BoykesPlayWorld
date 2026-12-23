import { Color, DirectionalLight, HemisphereLight, NeutralToneMapping, Scene, Vector3, type WebGLRenderTarget } from 'three';
import { ease, Timeline } from '../../core/tween';
import { Particles, SHAPE } from '../../scenes/Particles';
import { disposeTree, Shake } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { makeHall, INK } from './art';
import { buildHall, type Hall } from './hall';
import { TEXT, TITLE, type HubFace } from './hub';
import type { Glyph } from './icons';
import { arrange, type Arrangement } from './layout';
import { Sounds, TEMPO, TUNE } from './music';
import { makeRotor, type RotorModel } from './rotor';
import { RISE, SPIN, type Gift, type Landing, type LuckySpinSim, type SeatState } from './sim';
import { Bulbs, Coins } from './sparkle';
import { AXLE, Station, STEP_Z, type Show } from './station';
import './style.css';
import { Table } from './table';
import { BETS, EMERALD, forRound } from './wheel';

/** Zover staan de naamplaten voor de raderen. */
const FRONT = STEP_Z + 1.55;
const CONFETTI = [INK.gold, INK.pale, INK.jade, INK.ivory, 0x0fa06c];
const GIFT: Record<Gift, string> = { rain: 'Muntregen', joker: 'Joker!', thief: 'Gepikt!', magnet: 'Magneet!' };

/** Het casino: ieder een eigen rad, één inzettafel, en een camera die ruimte laat voor wat er op het scherm ligt. */
export class LuckySpinView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.05;
  private stations: Station[]; private bulbs: Bulbs; private coins = new Coins(); private dust = new Particles(); private hall: Hall | null = null;
  private plan!: Arrangement; private tall: boolean | null = null; private models: { base: RotorModel; last: RotorModel }[];
  private sun = new DirectionalLight(0xffe6c0, 2.5); private env: WebGLRenderTarget;
  private shake: Shake; private tl = new Timeline(); private sounds: Sounds; private table: Table;
  private pos = new Vector3(); private look = new Vector3(); private goalPos = new Vector3(); private goalLook = new Vector3(); private placed = false;
  private winners: number[] = []; private spinUp = 0; private showers = 0; private yaw: number[]; private shown: string[] = []; private alive = true;

  constructor(private ctx: ViewContext<LuckySpinSim>) {
    const { sim, cast, quality } = ctx;
    this.scene.background = new Color(INK.night); this.env = makeHall(ctx.renderer); this.scene.environment = this.env.texture;
    this.shake = new Shake(ctx.still); this.sounds = new Sounds(ctx.synth); this.yaw = cast.map(() => 0);
    const px = quality === 'laag' ? 768 : 1024;
    this.models = [sim.state.wheel, ...(sim.state.golden ? [sim.state.golden] : [])].map((w) => ({ base: makeRotor(w, px), last: makeRotor(forRound(w, true), px) }));
    this.stations = cast.map((c) => new Station(c, sim.isGolden(c.seat), this.modelOf(c.seat, false)));
    this.bulbs = new Bulbs(this.stations);
    const rim = new DirectionalLight(0x7dffd0, 1.1); rim.position.set(8, 9, -10);
    const { sun } = this; sun.castShadow = quality !== 'laag'; sun.shadow.mapSize.setScalar(quality === 'hoog' ? 2048 : 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; sun.shadow.radius = 3;
    this.scene.add(sun, sun.target, rim, new HemisphereLight(0xfff1dc, 0x2c5b4a, 1.55), ...this.stations, this.bulbs, this.coins, this.dust);
    this.table = new Table(sim, cast); ctx.layer.append(this.table.edge, this.table.root);
    // De naaf en naamplaten zijn getekend; opnieuw zodra de letters geladen zijn.
    void Promise.all([document.fonts.load(`64px ${TITLE}`), document.fonts.load(`64px ${TEXT}`)]).then(() => { if (this.alive) for (const s of this.stations) { s.hub.refresh(); s.plaque.refresh(); } });
    ctx.synth.play(TUNE);
  }

  private modelOf(seat: number, last: boolean) { const m = this.models[this.ctx.sim.isGolden(seat) ? 1 : 0]; return last ? m.last : m.base; }
  private human(seat?: number) { return seat !== undefined && this.ctx.cast[seat].human; }
  /** Klinkt voluit als het om een mens gaat, of als er alleen bots spelen. */
  private loud(seat?: number) { return this.human(seat) || !this.ctx.cast.some((c) => c.human); }

  /** Bouwt de zaal voor liggend of staand; alleen opnieuw als het scherm echt kantelt. */
  private arrange(tall: boolean) {
    if (tall === this.tall) return;
    this.tall = tall; this.plan = arrange(this.ctx.cast, this.ctx.setup.mode, tall);
    this.stations.forEach((s, i) => { const p = this.plan.places[i]; s.position.set(p.x, p.y, p.z); s.rotation.y = p.yaw; });
    this.bulbs.place();
    if (this.hall) { this.scene.remove(this.hall.group); disposeTree(this.hall.group); this.hall.dispose(); }
    this.hall = buildHall(this.plan.plan, this.ctx.quality, [this.bulbs.lamps, this.coins, this.dust, ...this.stations.flatMap((s) => s.faint)]); this.scene.add(this.hall.group);
    const { sun } = this, { half, top } = this.plan.box, cam = sun.shadow.camera, mid = top / 2;
    sun.position.set(-9, mid + 15, 20); sun.target.position.set(0, mid - 1, 1);
    cam.left = -half - 1; cam.right = half + 1; cam.top = mid + 3; cam.bottom = -mid - 3; cam.near = 4; cam.far = 50; cam.updateProjectionMatrix();
    this.placed = false;
  }

  handle(e: SimEvent) {
    const { sim, synth, cast } = this.ctx, seat = e.seat ?? 0, st = this.stations[seat], actor = st.player.actor;
    switch (e.type) {
      case 'round':
        this.stations.forEach((s) => { s.player.actor.mood = 'idle'; });
        synth.speed = TEMPO[sim.state.round]; synth.duck(1);
        this.ctx.say(sim.last ? 'Finale: alles dubbel!' : `Ronde ${sim.state.round + 1}`, '', sim.last ? 1900 : 1300);
        if (sim.last) { synth.fx('reveal'); this.stations.forEach((s) => this.dust.burst(s.localToWorld(new Vector3(0, AXLE, 1)), [INK.gold, INK.pale], { count: 14, speed: 4, up: 4, size: 0.5, life: 1, gravity: 3, spread: 2.4, shapes: [SHAPE.glint, SHAPE.star] })); }
        break;
      case 'move': actor.bump(2.2); if (this.human(seat)) this.sounds.move(sim.state.seats[seat].bet); break;
      case 'edge': if (this.human(seat)) this.sounds.edge(); break;
      case 'lock': actor.bump(4); this.sounds.chip(this.loud(seat)); if (!e.auto) void actor.leap(this.tl, { height: 0.35, crouch: 0.08, air: 0.3 }); break;
      case 'launch': this.sounds.launch(); this.stations.forEach((s) => { s.player.actor.mood = 'ready'; }); break;
      case 'free': if (cast.some((c) => c.human)) { this.ctx.say('Rem!', '', 700); this.sounds.free(); } break;
      case 'brake': {
        st.push(); this.sounds.brake(this.loud(seat)); if (this.human(seat)) this.shake.hit(0.07);
        void actor.leap(this.tl, { height: 0.45, crouch: 0.05, air: 0.26 });
        this.dust.burst(st.localToWorld(new Vector3(1.6, 1.3, STEP_Z)), ['#ff8a70', INK.pale], { count: 8, speed: 2.4, up: 3, size: 0.3, life: 0.45, gravity: 6, shapes: [SHAPE.glint] });
        break;
      }
      case 'land': this.landed(seat, e as unknown as Landing); break;
      case 'steal': { const from = this.stations[e.from as number]; from.player.actor.mood = 'sad'; this.coins.spray(from.localToWorld(new Vector3(0, 2.2, STEP_Z)), from.position.y, 10, 0.7, 0.6); break; }
      case 'together': {
        this.ctx.say(`Samen raak! +${e.gain}`, '', 1500); synth.fx('good', 5);
        for (const i of e.seats as number[]) this.dust.burst(this.stations[i].localToWorld(new Vector3(0, AXLE, 1.2)), [INK.jade, INK.pale], { count: 18, speed: 5, up: 5, size: 0.5, life: 1.1, gravity: 2, spread: 1, shapes: [SHAPE.star, SHAPE.glint] });
      }
    }
  }

  private landed(seat: number, l: Landing) {
    const st = this.stations[seat], own = this.loud(seat), { actor } = st.player, top = st.localToWorld(new Vector3(0, AXLE + 3, 0.8)), hub = st.localToWorld(new Vector3(0, AXLE, 0.9)), rank = this.ctx.sim.state.seats[seat].bet;
    if (l.hit) {
      st.cheer(); actor.mood = 'cheer'; this.sounds.win(rank, own); this.shake.hit(own ? 0.2 : 0.08);
      this.coins.spray(hub, st.position.y, 16 + rank * 7, 1 + rank * 0.07, 1.6);
      this.dust.ripple(hub, INK.pale, 9, 0.7, true);
      this.dust.burst(top, CONFETTI, { count: 26 + rank * 6, speed: 5, up: 7, size: 0.4, life: 2, gravity: 6.5, drag: 1.5, tumble: true, shapes: [SHAPE.petal, SHAPE.petal, SHAPE.star] });
      if (rank > 2) {
        // Kroon en diamant zijn een jackpot: kort daarna komt er nog een regen van boven.
        void this.tl.tween(0.45, () => {}, ease.linear).then(() => { this.coins.spray(top, st.position.y, 26 + rank * 4, 0.6, 5); this.dust.ripple(hub, INK.gold, 13, 1, true); });
      }
      if (this.human(seat)) this.ctx.say(`${l.gift ? 'Joker!' : l.times > 1 ? `Raak, ×${l.times}!` : rank > 2 ? 'Jackpot!' : 'Raak!'} +${l.gain}`, '', 1500);
    } else if (l.kind === 'blank') { actor.mood = 'sad'; this.sounds.miss(own); }
    else if (l.kind === 'double') { this.sounds.double(own); actor.bump(5); this.dust.burst(top, [INK.gold, INK.ivory], { count: 14, speed: 3, up: 4, size: 0.46, life: 0.9, gravity: 3, shapes: [SHAPE.star, SHAPE.glint] }); }
    else if (l.gift) {
      this.sounds.gift(own); actor.bump(5); if (l.gift === 'rain') this.coins.spray(top, st.position.y, 22, 0.7, 2.4);
      this.dust.burst(top, l.gift === 'magnet' ? ['#7fd8ff', INK.ivory] : [INK.ivory, INK.gold], { count: 16, speed: 3.4, up: 4, size: 0.46, life: 1, gravity: 2.5, shapes: [SHAPE.glint, SHAPE.star] });
    } else { this.sounds.small(own); actor.mood = 'idle'; }
    // Wat een verrassing doet, staat er bij een mens in woorden bij.
    if (this.human(seat) && !l.hit && (l.gift || l.kind === 'double')) this.ctx.say(!l.gift ? 'Je volgende treffer telt dubbel!' : l.gift === 'magnet' ? 'Magneet: volgende keer sneller raak!' : `${GIFT[l.gift]} +${l.gain}`, '', 1700);
  }

  /** Wat er op de naaf hoort te staan. */
  private hubFace(seat: number, phase: StagePhase): HubFace {
    const { sim, cast } = this.ctx, p = sim.state.seats[seat], bet = BETS[p.bet], own = cast[seat].human, gold = '#f2b44a', ring = p.locked ? cast[seat].teamColor : gold;
    if (this.winners.includes(seat)) return { glyph: 'crown', tone: '#ffd257', big: String(sim.results().seats[seat].score), small: this.ctx.setup.mode === 'coop' ? 'Gelukt!' : 'Winnaar!', ring: '#fff3c0', glow: '#b8761a' };
    if (phase === 'intro' || phase === 'countdown') return { glyph: BETS[(seat * 2 + 4) % 5], big: '', small: '', ring: cast[seat].teamColor };
    const l = p.landing, pay = String(sim.payOf(seat)[bet] * sim.worth * p.times), extra = p.times > 1 ? `×${p.times}` : p.magnet ? 'Magneet' : '';
    if (l) {
      if (l.hit) return { glyph: l.gift ?? bet, big: `+${l.gain}`, small: l.gift ? 'Joker!' : 'Raak!', ring: '#fff3c0', glow: '#b8761a' };
      if (l.gift) return { glyph: l.gift, big: l.gain ? `+${l.gain}` : '', small: GIFT[l.gift], ring: '#fff0cf', glow: '#5a4a22' };
      if (l.kind === 'double') return { glyph: null, big: `×${p.times}`, small: 'Dubbel!', ring: '#fff0b8', glow: '#7a5210' };
      return l.kind === 'blank' ? { glyph: null, big: 'Niets', small: '', ring: '#4d5a55' } : { glyph: l.kind as Glyph, big: `+${l.gain}`, small: 'Net niet', ring: '#8a7448' };
    }
    if (p.stage === 'spin' && own) return { glyph: bet, big: 'Rem!', small: extra, ring: '#ff4a52' };
    return { glyph: bet, big: pay, small: extra, pips: extra ? undefined : EMERALD.parts[bet].count, ring, arrows: own && !p.locked && p.stage === 'bet' };
  }

  private showOf(p: SeatState, phase: StagePhase, seat: number): Show { return this.winners.includes(seat) ? 'win' : phase !== 'play' && phase !== 'outro' ? 'idle' : p.stage === 'bet' ? 'bet' : p.stage !== 'still' ? 'spin' : p.landing?.hit ? 'win' : 'lose'; }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, camera, cast } = this.ctx, { state } = sim, W = innerWidth, H = innerHeight;
    this.arrange(W / H < 1.05); this.tl.update(dt); this.shake.update(dt);
    // Tijdens de uitleg draaien de raderen rustig; bij het aftellen lopen ze uit op de echte beginstand.
    if (phase === 'intro') this.spinUp += dt * 0.07; else if (this.spinUp) { const end = Math.ceil(this.spinUp - 0.02); this.spinUp = phase === 'countdown' ? this.spinUp + (end - this.spinUp) * (1 - Math.exp(-dt * 2.6)) : 0; }
    const left = state.phase === 'spin' ? 1 - Math.min(1, Math.max(0, (state.t - RISE) / SPIN)) : 1; let rolling = -1;
    this.stations.forEach((s, i) => {
      const p = state.seats[i], show = this.showOf(p, phase, i), { player } = s, { actor } = player;
      s.use(this.modelOf(i, sim.last)); s.spare = this.spinUp; const ticks = s.turn(dt, p);
      if (ticks && phase === 'play') this.sounds.tick(time, p.speed, this.loud(i));
      s.shine(dt, time, p, show, p.stage === 'spin' && cast[i].human); this.bulbs.chase(i, time, p, show, left);
      s.plaque.set(Math.min(1000, p.points), p.times > 1 ? `×${p.times}` : '');
      const key = `${phase}${this.winners.length}${state.round}${p.stage}${p.bet}${p.locked}${p.landing?.gain}`; if (this.shown[i] !== key) { this.shown[i] = key; s.hub.set(this.hubFace(i, phase)); }
      if (p.stage === 'brake') rolling = Math.max(rolling, p.at / p.span);
      // Kijkt naar het rad zolang het draait, en naar de zaal als er iets te kiezen of te vieren valt.
      const aim = phase !== 'play' ? 0 : p.stage === 'rise' || p.stage === 'spin' ? 2.05 : p.stage === 'brake' ? 2.5 : 0;
      this.yaw[i] += (aim - this.yaw[i]) * (1 - Math.exp(-dt * 7)); actor.rotation.y = this.yaw[i] + s.rotation.y;
      actor.update(dt, time); player.shadow.scale.setScalar(1 - Math.min(0.5, actor.position.y * 0.4));
    });
    if (rolling >= 0 && phase === 'play') this.sounds.drums(dt, rolling);
    this.table.update(phase === 'play' && state.phase === 'bet');
    const { classList } = this.ctx.layer; classList.toggle('spin', state.phase !== 'bet'); classList.toggle('calm', state.phase !== 'bet' && !cast.some((c) => c.human && state.seats[c.seat].stage === 'spin'));
    if (this.showers > 0) this.celebrate(dt);
    this.coins.update(dt); this.dust.update(dt, camera); this.hall!.update(time);
    this.aim(dt, phase, t, W, H);
  }

  /** Muntregen boven de winnaars, tot de uitslag weg is. */
  private celebrate(dt: number) {
    const before = this.showers; this.showers -= dt;
    if (Math.floor(before * 4) === Math.floor(this.showers * 4)) return;
    for (const w of this.winners) { const s = this.stations[w]; this.coins.spray(s.localToWorld(new Vector3((Math.random() - 0.5) * 5, AXLE + 4, 2)), s.position.y, 5, 0.45, 2); }
    const s = this.stations[this.winners[Math.floor(Math.random() * this.winners.length)]];
    if (s) this.dust.burst(s.localToWorld(new Vector3(0, AXLE + 3.4, 2)), CONFETTI, { count: 12, speed: 4, up: 4, size: 0.42, life: 2.4, gravity: 4, drag: 1.4, tumble: true, spread: 2, shapes: [SHAPE.petal, SHAPE.petal, SHAPE.star] });
  }

  /** Zet de camera: alle raderen passen altijd in de ruimte die de balken boven en de inzettafel onder overlaten. */
  private aim(dt: number, phase: StagePhase, t: number, W: number, H: number) {
    const { camera, sim, still, setup } = this.ctx, { box } = this.plan, tan = Math.tan(camera.fov * Math.PI / 360), tall = !!this.tall, short = H < 520;
    if (camera.fov !== 30) { camera.fov = 30; camera.updateProjectionMatrix(); }
    const frame = (half: number, bottom: number, top: number, x: number, px: { top: number; bottom: number }, pitch: number) => {
      const free = Math.max(0.3, (H - px.top - px.bottom) / H); let d = 0, y = 0, low = bottom;
      // De naamplaten staan ver naar voren en zakken daardoor in beeld; een tweede ronde rekent dat mee.
      for (let i = 0; i < 3; i++) { d = Math.max((top - low) / 2 / (tan * free), half / (tan * W / H)); y = (top + low) / 2 - (px.bottom - px.top) / H * tan * d; low = Math.min(bottom, bottom + 0.4 - (y - bottom - 0.4) * FRONT / (d - FRONT)); }
      this.goalLook.set(x, y, 0); this.goalPos.set(x, y + Math.sin(pitch) * d, Math.cos(pitch) * d);
    };
    if (phase === 'intro') {
      const s = this.stations[Math.max(0, this.ctx.cast.findIndex((c) => c.human))], a = still ? 0 : t * 0.12, { x, y } = s.position;
      // Staand ligt de uitleg over de onderste helft; liggend schuift het beeld vanzelf opzij.
      if (tall) { frame(3.7, y - 0.2, y + 8.6, x, { top: H * 0.28, bottom: H * 0.27 }, 0.02); this.goalPos.x += Math.sin(a) * 4; }
      else { this.goalLook.copy(s.localToWorld(new Vector3(0, 3.6, 0))); this.goalPos.copy(this.goalLook).add(new Vector3(Math.sin(a) * 4 - 1.5, -0.7 + Math.sin(a * 0.7) * 0.5, 19.5)); }
    } else if (phase === 'outro' && this.winners.length) {
      const xs = this.winners.map((w) => this.stations[w].position.x), ys = this.winners.map((w) => this.stations[w].position.y), many = this.winners.length > 1, x = (Math.min(...xs) + Math.max(...xs)) / 2;
      frame((Math.max(...xs) - Math.min(...xs)) / 2 + (many ? 3.6 : 3.3), Math.min(...ys) - 0.65, Math.max(...ys) + (many ? 8.2 : 7.9), x, { top: 0, bottom: 0 }, 0.02);
      // Bij een open uitslag is maar de helft van het beeld vrij.
      if (!tall && many) this.goalPos.z *= 1.35;
    } else {
      // Tijdens het draaien is alleen de rand onderin nodig. Liggend gaat die nooit ten koste van de raderen, want de knoppen zitten in de hoeken.
      const bet = phase === 'countdown' || sim.state.phase === 'bet', top = tall ? 148 : short ? (setup.mode === 'teams' || setup.mode === 'onevsthree' ? 70 : 44) : 78, high = box.top - (short ? 0.9 : 0), spare = H - top - (high - box.bottom) * W / (2 * box.half);
      frame(box.half, box.bottom, high, 0, { top, bottom: bet ? this.table.reach : tall ? this.table.edge.offsetHeight : Math.max(8, Math.min(this.table.edge.offsetHeight, spare)) }, tall ? 0.02 : 0.05);
    }
    const k = still || !this.placed ? 1 : 1 - Math.exp(-dt * (phase === 'intro' ? 1.6 : 2.7)); this.placed = true;
    this.pos.lerp(this.goalPos, k); this.look.lerp(this.goalLook, k);
    camera.position.copy(this.pos).add(this.shake.offset); camera.lookAt(this.look);
  }

  finish(winners: number[]) {
    this.winners = winners; this.showers = winners.length ? 9 : 0; this.ctx.synth.duck(0.4);
    this.stations.forEach((s, i) => {
      const won = winners.includes(i); s.player.actor.mood = won ? 'cheer' : 'sad';
      if (won) { s.cheer(); this.coins.spray(s.localToWorld(new Vector3(0, AXLE, 1)), s.position.y, 30, 1.1, 2); void this.tl.tween(0.5, () => {}, ease.linear).then(() => s.cheer()); }
    });
  }

  dispose() {
    this.alive = false; this.tl.clear(); this.table.root.remove(); this.table.edge.remove(); this.hall?.dispose(); this.env.dispose();
    // De indeling van de finale hangt soms niet in de scène en wordt hier apart opgeruimd.
    for (const { base, last } of this.models) for (const m of [base, last]) { m.face.dispose(); m.relief.dispose(); m.map.dispose(); }
    disposeTree(this.scene);
  }
}
