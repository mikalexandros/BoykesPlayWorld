import { CylinderGeometry, NeutralToneMapping, Scene, SphereGeometry, Sprite, SpriteMaterial, Vector3 } from 'three';
import { h, svg } from '../../ui/dom';
import { clay } from '../../world/materials';
import { white } from '../fp/shore';
import { Eyes } from '../fp/eyes';
import { disposeTree, drawn, fitDistance } from '../kit';
import { turnTo, type SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { Bay, HUE } from './bay';
import { EYE, Fighter } from './fighters';
import { Fists, gloveGeometry, gloveMaterial } from './gloves';
import { sounds, TUNE } from './music';
import { Puffs } from './puffs';
import { KO, SINK, WATER, type KnockOffSim } from './sim';
import './style.css';

/** Ster met `n` punten, voor de knal bij een klap. */
const star = (n: number, r: number, inner: number) => `M${Array.from({ length: n * 2 }, (_, i) => { const a = i * Math.PI / n, d = i % 2 ? inner : r; return `${(Math.sin(a) * d).toFixed(1)} ${(-Math.cos(a) * d).toFixed(1)}`; }).join('L')}Z`;

/** Zo ver staan de ogen achter het lijf, zodat wie vlak voor je staat nog helemaal in beeld past. */
const BACK = 0.4;
/** Plekken van wie niet won, zo dat niemand achter de winnaar verdwijnt. */
const REST = [[2.1], [-1.9, 1.9], [-2.1, 1.35, 2.7]];
const WARN = 4.5, CIRCLE = 2 * Math.PI * 15;

/** Wat één mens over het beeld heen ziet. */
class Overlay {
  readonly root = h('div', { class: 'bo' });
  private aim = svg('0 0 40 40', 'bo-aim', `<circle cx="20" cy="20" r="2.6"/><circle class="load" cx="20" cy="20" r="15" stroke-dasharray="${CIRCLE}" transform="rotate(-90 20 20)"/>`);
  private load = this.aim.querySelector<SVGElement>('.load')!; private arc = svg('-100 -100 200 200', 'bo-arc', '<path d="M-42 -82 A92 92 0 0 1 42 -82"/>');
  private dmg = h('b', { class: 'bo-dmg' }); private edge = h('span', { class: 'bo-edge' }, 'Rand achter je'); private word = h('strong', { class: 'bo-word' }); private wet = h('i', { class: 'bo-wet' });
  private shown = ''; from = 0; private hurtT = 0; private wordT = 0; private wetT = 0;
  constructor(pane: HTMLElement) { this.root.append(this.wet, this.arc, this.aim, this.edge, this.word, this.dmg); pane.append(this.root); }
  hurt(from: number) { this.from = from; this.hurtT = 0.9; this.dmg.animate([{ scale: 1.35 }, { scale: 1 }], { duration: 220, easing: 'ease-out' }); }
  say(text: string, good: boolean) { this.word.textContent = text; this.word.classList.toggle('good', good); this.wordT = 1.3; this.word.animate([{ scale: 0.7 }, { scale: 1.08, offset: 0.5 }, { scale: 1 }], { duration: 240, easing: 'ease-out' }); }
  dip() { this.wetT = 1; }
  update(o: { dmg: number; power: number; near: boolean; edge: boolean; yaw: number; out: boolean }, dt: number) {
    this.hurtT = Math.max(0, this.hurtT - dt); this.wordT = Math.max(0, this.wordT - dt); this.wetT = Math.max(0, this.wetT - dt * 1.8);
    this.arc.style.opacity = String(Math.min(1, this.hurtT * 2)); this.arc.style.rotate = `${turnTo(o.yaw, this.from)}rad`; this.word.style.opacity = String(Math.min(1, this.wordT * 4)); this.wet.style.opacity = String(this.wetT * 0.85);
    this.load.style.strokeDashoffset = String(CIRCLE * (1 - o.power));
    const key = `${o.dmg}|${o.near}|${o.edge}|${o.out}|${o.power >= 1}`; if (key === this.shown) return; this.shown = key;
    this.dmg.textContent = `${o.dmg}%`; this.dmg.classList.toggle('hot', o.dmg >= 70); this.root.classList.toggle('out', o.out); this.edge.classList.toggle('on', o.edge); this.aim.classList.toggle('near', o.near); this.aim.classList.toggle('full', o.power >= 1);
  }
}

export class KnockOffView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1.08;
  private bay: Bay; private eyes: Eyes; private puffs = new Puffs(); private fighters: Fighter[]; private fists = new Map<number, { hands: Fists; over: Overlay; h: number; kick: number; /** Scheef hangen: `tilt` is de duw van een klap, `roll` volgt die vloeiend. */ tilt: number; roll: number; /** Hoek en afstand naar wie je gaat raken, zodat je vuist daar ook echt heen gaat. */ toward: number; far: number }>(); private sfx; private stars: { s: Sprite; t: number }[]; private nextStar = 0;
  private shared: { dispose(): void }[] = []; private winners: number[] | null = null; private turn = 0; private creak = 0; private look = new Vector3(); private hurry = false;

  constructor(private ctx: ViewContext<KnockOffSim>) {
    const { cast, sim, synth, quality, camera } = ctx, teams = sim.config.mode === 'teams';
    camera.fov = 34; camera.near = 0.5; camera.far = 600; camera.updateProjectionMatrix();
    this.sfx = sounds(synth); this.bay = new Bay(this.scene, sim.rings, quality); this.scene.add(this.bay, this.puffs);
    this.eyes = new Eyes(ctx, this.scene, { fov: 68, near: 0.06 });
    const glove = gloveGeometry(), ball = new SphereGeometry(1, 24, 16), arm = white(new CylinderGeometry(0.09, 0.1, 2.8, 16).rotateX(Math.PI / 2).translate(0, 0.01, 1.75)), one = teams ? null : gloveMaterial(HUE.coral); this.shared.push(glove, ball, arm);
    const colors = [...new Set(cast.map((c) => c.teamColor))].map((c) => [c, one ?? gloveMaterial(c)] as const); this.shared.push(...colors.map(([, m]) => m));
    this.fighters = cast.map((c) => {
      const f = new Fighter(c, glove, colors.find(([k]) => k === c.teamColor)![1], ball); this.scene.add(f.actor, f.extra); this.eyes.body(c.seat, f.actor); this.eyes.body(c.seat, f.extra); return f;
    });
    for (const { seat, pane } of this.eyes.list) {
      const sleeve = clay({ rim: 0.3 }), hands = new Fists(glove, colors.find(([k]) => k === cast[seat].teamColor)![1], sleeve, arm); sleeve.color.set(cast[seat].color); this.shared.push(sleeve);
      this.eyes.hold(seat, hands); this.fists.set(seat, { hands, over: new Overlay(pane), h: 0, kick: 0, tilt: 0, roll: 0, toward: 0, far: 0.75 });
    }
    const { map } = drawn(128, 128, (g) => { g.translate(64, 64); g.fillStyle = HUE.cream; g.fill(new Path2D(star(9, 62, 34))); }); this.shared.push(map);
    this.stars = [0, 1, 2, 3, 4].map(() => { const s = new Sprite(new SpriteMaterial({ map, transparent: true, depthWrite: false })); s.visible = false; s.renderOrder = 6; this.scene.add(s); this.shared.push(s.material); return { s, t: 9 }; });
    synth.play(TUNE); synth.duck(0.6);
  }

  /** 1 als er een mens op dit apparaat bij betrokken is, anders zachter. */
  private near(...seats: (number | undefined)[]) { return !this.fists.size || seats.some((s) => s !== undefined && this.fists.has(s)) ? 1 : 0.32; }

  handle(e: SimEvent) {
    const { sim } = this.ctx, { boxers } = sim.state, seat = e.seat ?? -1, p = boxers[seat], own = this.fists.get(seat), power = (e.power as number) ?? 0, eye = this.eyes.of(seat);
    switch (e.type) {
      case 'swing': this.sfx.swing(power, this.near(seat)); if (own) own.kick = 0.5 + power * 0.6; break;
      case 'full': if (own) this.sfx.full(); break;
      case 'hit': {
        const q = boxers[e.who as number], x = p.x * 0.34 + q.x * 0.66, y = p.y * 0.34 + q.y * 0.66, s = this.stars[this.nextStar]; this.nextStar = (this.nextStar + 1) % this.stars.length;
        s.t = 0; s.s.position.set(x, q.h + 1.35, -y); s.s.material.rotation = Math.random() * 6; s.s.userData.size = 0.42 + power * 0.5;
        this.sfx.hit(power, this.near(seat, e.who as number)); this.fighters[seat].hit(power); this.puffs.dust(q.x, 0.15, -q.y, 4 + Math.round(power * 5), 1.4 + power, q.kx * 0.2, -q.ky * 0.2);
        if (own && eye) { own.hands.hit(power); own.kick = 1.1 + power; eye.shake.hit(0.035 + power * 0.05); } break;
      }
      case 'hurt': {
        const a = boxers[e.by as number]; this.fighters[seat].hurt(power);
        if (own && eye) { this.sfx.hurt(power); own.over.hurt(Math.atan2(a.x - p.x, a.y - p.y)); own.hands.hurt(); eye.shake.hit(0.05 + power * 0.06); const side = Math.sin(turnTo(p.yaw, Math.atan2(a.x - p.x, a.y - p.y))); if (!this.ctx.still) own.tilt = (Math.abs(side) > 0.25 ? Math.sign(side) : seat % 2 ? 1 : -1) * (0.07 + power * 0.06); }
        break;
      }
      case 'dodge': this.sfx.dodge(this.near(seat, e.by as number)); if (own && p.shield <= 0) own.over.say('Ontweken!', true); break;
      case 'dash': this.sfx.dash(this.near(seat)); this.puffs.dust(p.x, 0.12, -p.y, 5, 1.1, -p.dx * 1.4, p.dy * 1.4); break;
      case 'fall': this.sfx.fall(this.near(seat, e.by as number)); own?.over.say('Je ligt eraf!', false); break;
      case 'ko': if (own) { own.over.say(`Eraf! +${KO}`, true); this.sfx.ko(); } break;
      case 'splash': this.bay.cheer(1.5); this.sfx.splash(this.near(seat)); this.puffs.splash(p.x, WATER, -p.y, 18); own?.over.dip(); break;
      case 'back': this.sfx.back(this.near(seat)); this.puffs.dust(p.x, 0.1, -p.y, 6); own?.over.dip(); break;
      case 'crack': this.sfx.crack(); this.creak = 0; break;
      case 'crumble': {
        this.sfx.crumble(); const r = (sim.rings[(e.ring as number) - 1] + sim.rings[e.ring as number]) / 2; for (let i = 0; i < 12; i++) this.puffs.dust(Math.sin(i / 12 * 6.28) * r, 0, Math.cos(i / 12 * 6.28) * r, 2, 1.2);
        for (const o of this.eyes.list) o.shake.hit(0.08); break;
      }
    }
  }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, synth } = this.ctx, { boxers, ring, warn } = sim.state, fight = phase === 'countdown' || phase === 'play', done = phase === 'outro' && this.winners;
    this.bay.tick(dt, time, ring, warn > 0 && phase === 'play' ? Math.max(0.05, 1 - warn / WARN) : 0, this.ctx.still); this.puffs.update(dt);
    if (warn > 0 && phase === 'play' && (this.creak += dt) > 0.3 + warn * 0.12) { this.creak = 0; this.sfx.creak(); }
    if (phase === 'countdown' && t < dt * 2) synth.duck(1);
    const hurry = phase === 'play' && sim.clock() < 12; if (hurry !== this.hurry) { this.hurry = hurry; synth.speed = hurry ? 1.12 : 1; }
    if (done) this.podium(dt, time); else this.fighters.forEach((f, i) => f.update(boxers[i], dt, time, fight));
    for (const s of this.stars) { s.t += dt; const k = s.t / 0.16; s.s.visible = k < 1; if (k < 1) s.s.scale.setScalar(s.s.userData.size * (0.55 + 0.6 * Math.sqrt(k))); }
    this.eyes.list.forEach(({ seat }) => this.see(seat, dt, time));
    this.eyes.update(phase); this.overview(dt, phase);
  }

  /** Door de ogen van een speler op dit apparaat. */
  private see(seat: number, dt: number, time: number) {
    const { sim } = this.ctx, p = sim.state.boxers[seat], own = this.fists.get(seat)!, eye = this.eyes.of(seat)!, view = this.ctx.look(seat), yaw = view?.yaw ?? p.yaw, r = Math.hypot(p.x, p.y), home = Math.atan2(-p.x, -p.y);
    // De hoogte veert na, zodat een correctie van de host of een landing nooit schokt.
    own.h += ((p.wet ? WATER - 1.05 + Math.sin(time * 2.4) * 0.05 : p.out ? Math.max(WATER - 0.6, p.h) : p.h) - own.h) * (1 - Math.exp(-dt * (p.out ? 30 : 16))); own.kick *= Math.exp(-dt * 12); own.tilt *= Math.exp(-dt * 6); own.roll += (own.tilt - own.roll) * (1 - Math.exp(-dt * 24));
    const push = (this.ctx.still ? 0 : own.kick * 0.06) - BACK, bob = this.ctx.still || p.h > 0 ? 0 : Math.sin(time * 11) * 0.018 * Math.min(1, Math.hypot(p.wx, p.wy) / 4);
    this.eyes.place(seat, { x: p.x + Math.sin(yaw) * push, y: p.y + Math.cos(yaw) * push, h: own.h + EYE + bob, roll: own.roll + (p.out && !p.wet && !this.ctx.still ? Math.min(0.25, p.out * 0.6) : 0), ...(p.wet ? { yaw: home, pitch: 0.24 } : {}) }, dt);
    // Waar staat wie je gaat raken, gezien vanuit de ogen? Daar gaat de vuist heen, en niet dwars door hem heen.
    const foe = p.out ? null : sim.aim(p, seat), hits = foe && (p.act === 'jab' || p.act === 'hook'), dx = hits ? foe.x - p.x : 0, dy = hits ? foe.y - p.y : 0, ahead = dx * Math.sin(yaw) + dy * Math.cos(yaw) + BACK, soft = 1 - Math.exp(-dt * 22);
    own.toward += ((hits ? Math.max(-0.65, Math.min(0.65, Math.atan2(dx * Math.cos(yaw) - dy * Math.sin(yaw), ahead))) : 0) - own.toward) * soft; own.far += ((hits ? Math.max(0.1, Math.min(0.75, ahead - 1.5)) : 0.75) - own.far) * soft;
    own.hands.update(p, yaw, own.toward, own.far, dt, time, Math.min(1, 0.6 + eye.camera.aspect * 0.25), this.ctx.still);
    const inward = Math.abs(turnTo(yaw, home)) < 1.2, limit = sim.state.warn > 0 ? sim.rings[sim.state.ring + 1] : sim.radius;
    own.over.update({ dmg: p.dmg, power: p.act === 'charge' || p.act === 'hook' && p.at < 0.1 ? p.power : 0, near: !!foe, edge: !p.out && inward && r > limit - 1.15, yaw, out: p.out > 0 && p.out < SINK }, dt);
  }

  /** Overzicht voor de uitleg, de uitslag en potjes met alleen bots. */
  private overview(dt: number, phase: StagePhase) {
    const { camera, still } = this.ctx, end = phase === 'outro' && this.winners, tall = camera.aspect < 1.15; if (!still) this.turn += dt * 0.03;
    if (end) { const d = fitDistance(camera, tall ? 7 : 11.8, 5, 1); camera.position.set(0, 2.5, d + 1); camera.lookAt(this.look.set(0, 1.35, 0)); return; }
    const R = this.ctx.sim.rings[0], d = fitDistance(camera, R * 2 + (tall ? 0.5 : 3), R * 1.35, phase === 'intro' ? 1.45 : 1.05), a = Math.sin(this.turn + 0.6) * 0.3, up = 0.4;
    camera.position.set(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d); camera.lookAt(this.look.set(0, 0.7, 0));
  }

  finish(winners: number[]) { this.winners = winners; this.bay.cheer(60); this.bay.ropes.visible = false; }
  private podium(dt: number, time: number) {
    const won = this.winners!, rest = this.fighters.map((_, i) => i).filter((i) => !won.includes(i));
    won.forEach((s, i) => this.fighters[s].pose((i - (won.length - 1) / 2) * 1.6, 1.5, true, dt, time));
    rest.forEach((s, i) => this.fighters[s].pose(REST[rest.length - 1][i], i === 1 && rest.length === 3 ? -1.4 : -0.3, false, dt, time));
  }

  panes() { return this.eyes.panes(); }
  dispose() { this.fighters.forEach((f) => { f.actor.removeFromParent(); f.dispose(); }); this.eyes.dispose(); this.bay.dispose(); disposeTree(this.scene); this.shared.forEach((o) => o.dispose()); }
}
export const createView = (ctx: ViewContext<KnockOffSim>) => new KnockOffView(ctx);
