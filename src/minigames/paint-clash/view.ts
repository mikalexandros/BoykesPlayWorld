import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, NeutralToneMapping, Quaternion, Scene, SphereGeometry, Vector3 } from 'three';
import { clamp } from '../../core/noise';
import { Eyes } from '../fp/eyes';
import { disposeTree, fitDistance } from '../kit';
import { turnTo, type SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { EYE, ground, trace } from './arena';
import { Decor } from './decor';
import { Fighter } from './fighter';
import { PaneHud } from './hud';
import { sounds, TUNE } from './music';
import { heldShape, solid } from './shapes';
import { BALL, OUT, RELOAD, type Ball, type PaintClash, type Player } from './sim';
import { FRESH, Drops, Splats } from './splats';

const BALLS = 64;
const mat = new Matrix4(), turn = new Quaternion(), spot = new Vector3(), size = new Vector3(), way = new Vector3(), hue = new Color(), FRONT = new Vector3(0, 0, 1);

/** Pistool in beeld van een speler op dit apparaat. */
interface Held { gun: Mesh; hud: PaneHud; kick: number; toss: number; swayX: number; swayY: number; yaw: number; pitch: number; stride: number; ready: boolean }

export function createView(ctx: ViewContext<PaintClash>): MiniView {
  const { sim, cast, camera, still, synth } = ctx, scene = new Scene(), decor = new Decor(scene, ctx.quality), splats = new Splats(), drops = new Drops(), eyes = new Eyes(ctx, scene, { fov: 72, near: 0.03 }), play = sounds(synth);
  scene.add(decor, splats.mesh, drops.mesh);
  const color = (seat: number) => cast[seat].teamColor;
  const balls = new InstancedMesh(new SphereGeometry(1, 18, 12), new MeshLambertMaterial({ color: FRESH }), BALLS); balls.frustumCulled = false; balls.count = 0; balls.instanceMatrix.setUsage(DynamicDrawUsage); balls.setColorAt(0, hue); scene.add(balls);

  const fighters = cast.map((c) => { const f = new Fighter(c); scene.add(f); return f; }), yaws = sim.state.players.map((p) => p.yaw), pitches = cast.map(() => 0), gone = cast.map(() => false);
  const held = new Map<number, Held>();
  for (const { seat } of eyes.list) {
    // Klein en dichtbij, zodat het pistool nooit door een muur steekt.
    const gun = solid(heldShape(color(seat), cast[seat].def.color)); gun.scale.setScalar(0.36); gun.frustumCulled = false; eyes.hold(seat, gun); eyes.body(seat, fighters[seat]);
    held.set(seat, { gun, hud: new PaneHud(eyes.of(seat)!), kick: 0, toss: 0, swayX: 0, swayY: 0, yaw: yaws[seat], pitch: 0, stride: 0, ready: true });
  }
  synth.play(TUNE);

  /** Ballen die vorig beeld vlogen; wie nu weg is, spatte ergens uit elkaar. */
  const flying = new Map<number, { x: number; y: number; h: number; vx: number; vy: number; vh: number; seat: number; bomb: boolean; fresh: boolean }>();
  let winners: number[] | null = null, last = 0, late = false;

  /** Hoe hard iets klinkt voor de dichtstbijzijnde speler op dit apparaat. */
  const near = (x: number, y: number) => { if (!eyes.list.length) return 0.4; let d = Infinity; for (const e of eyes.list) { const p = sim.state.players[e.seat]; d = Math.min(d, Math.hypot(p.x - x, p.y - y)); } return 1 / (1 + d * 0.22); };
  /** Verf op de eerste muur of vloer langs deze lijn. */
  const splat = (x: number, y: number, h: number, dx: number, dy: number, dh: number, seat: number, wide: number) => {
    const hit = trace(x, y, h, dx, dy, dh); if (!hit) return false;
    const px = x + dx * hit.t, py = y + dy * hit.t, ph = Math.max(0, h + dh * hit.t); splats.add(px, py, ph, hit, wide, color(seat)); drops.burst(px, ph, -py, color(seat), 4, 1.6, hit.nx * 1.8, hit.nh * 1.5, -hit.ny * 1.8); return true;
  };
  const small = () => 0.75 + Math.random() * 0.5;
  const blast = (x: number, y: number, h: number, seat: number) => {
    splat(x, y, h + 0.3, 0, 0, -4, seat, 3.1); for (let k = 0; k < 9; k++) { const a = k * 0.7 + Math.random() * 0.4, r = 1.2 + Math.random() * 1.2; splat(x, y, h + 0.3, Math.cos(a) * r, Math.sin(a) * r, (Math.random() - 0.62) * 1.6, seat, 0.7 + Math.random() * 0.7); }
    drops.burst(x, h + 0.2, -y, color(seat), 36, 6);
  };

  function drawBalls(dt: number) {
    const { players } = sim.state, list = winners ? [] : sim.state.balls; let n = 0;
    for (const f of flying.values()) f.fresh = false;
    for (const b of list) {
      let f = flying.get(b.id); if (!f) flying.set(b.id, f = { x: 0, y: 0, h: 0, vx: 0, vy: 0, vh: 0, seat: b.seat, bomb: b.bomb, fresh: true });
      f.x = b.x; f.y = b.y; f.h = b.h; f.vx = b.vx; f.vy = b.vy; f.vh = b.vh; f.fresh = true;
      if (n < BALLS) place(b, players[b.seat], n++);
    }
    for (const [id, f] of flying) {
      if (f.fresh) continue;
      flying.delete(id); if (f.bomb) continue;
      const ahead = Math.max(0.07, dt * 2), dx = f.vx * ahead, dy = f.vy * ahead;
      // Raakte hij iemand, dan zit de verf daar.
      if (players.some((p, i) => i !== f.seat && sim.foe(i, f.seat) && Math.abs((p.x - f.x) * f.vy - (p.y - f.y) * f.vx) / BALL < 0.7 && Math.hypot(p.x - f.x, p.y - f.y) < 3)) continue;
      if (splat(f.x, f.y, f.h, dx, dy, f.vh * ahead, f.seat, small())) play.splat(near(f.x, f.y) * 0.5);
    }
    balls.count = n; balls.instanceMatrix.needsUpdate = true; if (n) balls.instanceColor!.needsUpdate = true;
  }
  /** Een bal begint bij het oog, maar je ziet hem uit de loop komen. */
  function place(b: Ball, p: Player, i: number) {
    const k = Math.max(0, 1 - b.age / (b.bomb ? 0.35 : 0.16)), right = (b.bomb ? 0.5 : 0.2) * k, down = (b.bomb ? 0.6 : 0.2) * k, r = b.bomb ? 0.2 : 0.085;
    spot.set(b.x + Math.cos(p.yaw) * right, b.h - down, -(b.y - Math.sin(p.yaw) * right)); way.set(b.vx, b.vh, -b.vy);
    const speed = way.length(); turn.setFromUnitVectors(FRONT, way.divideScalar(speed || 1)); size.set(r, r, b.bomb ? r : r * 2.1); balls.setMatrixAt(i, mat.compose(spot, turn, size)); balls.setColorAt(i, hue.set(color(b.seat)));
  }

  function drawFighters(dt: number, time: number, phase: StagePhase) {
    sim.state.players.forEach((p, i) => {
      const f = fighters[i], { actor } = f, down = p.out > 0;
      if (winners) { podium(i, dt, time); return; }
      if (down && !gone[i]) { gone[i] = true; f.mark([]); } else if (!down && gone[i]) { gone[i] = false; yaws[i] = p.yaw; actor.halt(); }
      f.visible = !down || p.out > OUT - 0.3; f.scale.setScalar(down ? clamp((p.out - OUT + 0.3) / 0.3, 0.05, 1) : 1);
      f.position.set(p.x, p.h, -p.y); yaws[i] += turnTo(yaws[i], p.yaw) * (1 - Math.exp(-dt * 22)); pitches[i] += (p.pitch - pitches[i]) * (1 - Math.exp(-dt * 18));
      const speed = Math.hypot(p.vx, p.vy), run = phase === 'play' && !down;
      actor.still = phase !== 'intro'; actor.mood = phase === 'countdown' || run ? 'ready' : 'idle'; actor.gait = run && speed > 0.5 ? speed > 2.6 ? 'run' : 'walk' : 'none';
      if (!down) f.mark(p.hits.map(color));
      f.shield.visible = phase === 'play' && p.safe > 0 && !down; if (f.shield.visible) f.shield.material.opacity = 0.34 * Math.min(1, p.safe * 3);
      f.pose(dt, time, Math.PI - yaws[i], pitches[i], phase !== 'outro');
    });
  }
  /** Na afloop staan de winnaars boven op de verhoging, de rest ervoor. */
  function podium(i: number, dt: number, time: number) {
    const f = fighters[i], won = winners!.includes(i), row = won ? winners! : cast.map((c) => c.seat).filter((s) => !winners!.includes(s)), k = row.indexOf(i) - (row.length - 1) / 2;
    const x = won ? row.length === 1 ? 0 : k * 1.7 : k * (winners!.length > 1 ? 5 : 2.4), y = won ? row.length === 1 ? 0 : -1.2 : -3.3;
    if (!gone[i] || f.position.x !== x) f.actor.halt(); gone[i] = true;
    f.visible = true; f.tag.visible = won; f.scale.setScalar(1); f.shield.visible = false; f.position.set(x, ground(x, y, 3), -y); f.actor.still = false; f.actor.gait = 'none'; f.actor.mood = won ? 'dance' : 'clap'; f.pose(dt, time, 0, 0, false);
  }

  function drawEyes(dt: number, phase: StagePhase) {
    for (const eye of eyes.list) {
      const { seat } = eye, p = sim.state.players[seat], g = held.get(seat)!, own = ctx.look(seat), yaw = own?.yaw ?? p.yaw, pitch = own?.pitch ?? p.pitch, speed = Math.hypot(p.vx, p.vy), down = p.out > 0;
      g.stride += speed * dt * 1.75; const walk = still ? 0 : Math.min(1, speed / 4), bob = Math.sin(g.stride * 2) * 0.022 * walk;
      if (down) {
        // Je zakt door je knieën en kijkt naar wie je raakte.
        const t = clamp((OUT - p.out) / 0.45, 0, 1), k = t * t * (3 - 2 * t), q = sim.state.players[p.hits.at(-1) ?? seat], to = Math.atan2(q.x - p.x, q.y - p.y);
        // Stond die pal voor je neus, dan wijk je achteruit tot je hem kunt zien, of tot de muur.
        const near = Math.hypot(q.x - p.x, q.y - p.y), back = Math.max(0, 3 - near) * k, dx = near ? (p.x - q.x) / near : 0, dy = near ? (p.y - q.y) / near : 0, room = back ? Math.max(0, back * (trace(p.x, p.y, p.h + EYE, dx * (back + 0.3), dy * (back + 0.3), 0, false)?.t ?? 1) - 0.1) : 0;
        eyes.place(seat, { x: p.x + dx * room, y: p.y + dy * room, h: p.h + EYE - k * 0.75, yaw: yaw + turnTo(yaw, to) * k * (still ? 0 : 1), pitch: pitch * (1 - k) + 0.05 * k, roll: still ? 0 : k * 0.16 }, dt);
      } else eyes.place(seat, { x: p.x, y: p.y, h: p.h + EYE + bob, roll: still ? 0 : -clamp((p.vx * Math.cos(yaw) - p.vy * Math.sin(yaw)) / 5.4, -1, 1) * 0.012 }, dt);
      // Het pistool sleept een beetje achter je blik aan.
      const dx = clamp(turnTo(g.yaw, yaw), -0.3, 0.3), dy = clamp(pitch - g.pitch, -0.3, 0.3), soft = 1 - Math.exp(-dt * 14); g.yaw = yaw; g.pitch = pitch;
      g.swayX += ((still ? 0 : clamp(-dx / Math.max(dt, 0.008) * 0.012, -0.09, 0.09)) - g.swayX) * soft; g.swayY += ((still ? 0 : clamp(-dy / Math.max(dt, 0.008) * 0.012, -0.07, 0.07)) - g.swayY) * soft;
      g.kick *= Math.exp(-dt * 15); g.toss = Math.max(0, g.toss - dt * 2.6); const lift = Math.sin(g.toss * Math.PI), tight = Math.min(1, 0.3 + 0.68 * eye.camera.aspect);
      g.gun.visible = !down; g.gun.position.set((0.165 + g.swayX * 0.5 + Math.cos(g.stride) * 0.006 * walk) * tight, -0.17 + g.swayY * 0.5 - Math.abs(Math.sin(g.stride)) * 0.007 * walk - lift * 0.16, -0.3 + g.kick * 0.035);
      g.gun.rotation.set(0.03 + g.kick * 0.16 + g.swayY * 0.8 - lift * 0.12, 0.1 - g.swayX * 0.9, g.swayX * 0.6);
      const ready = p.bomb <= 0; if (ready && !g.ready && phase === 'play' && !down) play.ready(); g.ready = ready;
      g.hud.update(p.hits.map(color), 1 - Math.min(1, p.bomb / RELOAD), phase === 'play' && !down && !!sim.help(p, seat), down);
    }
  }

  /** Overzicht voor de uitleg, de uitslag en potjes met alleen bots. */
  function overview(phase: StagePhase, time: number) {
    const tall = camera.aspect < 1.15;
    if (winners) { const d = Math.max(13, fitDistance(camera, tall ? 8 : 13, 7)); camera.position.set(Math.sin(still ? 0 : time * 0.15) * 1.6, 5.6 + (d - 13) * 0.75, d); camera.lookAt(0, 1.75, 0); return; }
    const a = 0.62 + (still ? 0 : time * 0.045), d = fitDistance(camera, phase === 'play' ? 27 : tall ? 31 : 58, phase === 'play' ? 17 : 24), up = phase === 'play' ? 0.92 : 0.62;
    camera.position.set(Math.sin(a) * Math.cos(up) * d, Math.sin(up) * d, Math.cos(a) * Math.cos(up) * d); camera.lookAt(0, 0, 0);
    // De nevel begint pas achter de arena, van hoe ver je ook kijkt.
    decor.fog.near = d + 80; decor.fog.far = d + 440;
  }

  return {
    scene, toneMapping: NeutralToneMapping, exposure: 1.08,
    handle(e: SimEvent) {
      const seat = e.seat ?? 0, p = sim.state.players[seat], own = held.get(seat), f = fighters[seat], by = e.by as number;
      if (e.type === 'shot') {
        play.shot(own ? 0.8 : near(p.x, p.y) * 0.75, !!own); f.fire(); if (own) { own.kick = 1; eyes.of(seat)!.shake.hit(0.006); }
        // Vlak voor een muur is de bal al uiteengespat voordat hij in beeld kwam.
        const id = p.shots * 4 + seat; if (!flying.has(id) && !sim.state.balls.some((b) => b.id === id) && p.out <= 0) splat(p.x, p.y, p.h + EYE, Math.sin(p.yaw) * 2, Math.cos(p.yaw) * 2, Math.sin(p.pitch) * 2, seat, small());
      }
      if (e.type === 'lob') { play.lob(own ? 0.9 : near(p.x, p.y)); if (own) own.toss = 1; }
      if (e.type === 'burst') { const [x, y, h] = [e.x, e.y, e.h] as number[]; blast(x, y, h, seat); const v = near(x, y); play.burst(Math.min(1, v * 1.5)); for (const eye of eyes.list) { const q = sim.state.players[eye.seat], d = Math.hypot(q.x - x, q.y - y); if (d < 6) eye.shake.hit(0.09 * (1 - d / 6)); } }
      if (e.type === 'hit' || e.type === 'out') {
        const out = e.type === 'out'; if (out) decor.cheer(); const from = e.from as number, me = held.get(by), c = color(by);
        // Bij jezelf spat het laag weg, anders vliegt het in je gezicht.
        if (own) drops.burst(p.x + Math.sin(from) * 0.7, p.h + 0.4, -(p.y + Math.cos(from) * 0.7), c, 8, 1.8); else drops.burst(p.x + Math.sin(from) * 0.45, p.h + 1.1, -(p.y + Math.cos(from) * 0.45), c, out ? 30 : 9, out ? 4.5 : 2.4);
        splat(p.x, p.y, p.h + 0.5, (Math.random() - 0.5) * 0.8, (Math.random() - 0.5) * 0.8, -3, by, out ? 2.1 : 0.7); if (!own) f.actor.bump(4);
        if (me) { me.hud.hit(out ? `${cast[seat].name} is uit!` : `Je raakte ${cast[seat].name}`, color(seat), out); if (out) play.score(); else play.mark(p.hits.length); }
        if (own) { own.hud.smear(c, turnTo(p.yaw, from), out ? 2 : 1); eyes.of(seat)!.shake.hit(0.05); if (out) { own.hud.out(cast[by].name, c); play.down(); } else play.hurt(); }
        if (!me && !own) play.splat(near(p.x, p.y));
      }
      if (e.type === 'back' && own) { own.hud.say('Je bent terug!', color(seat)); play.back(); }
    },
    update(dt, time, phase) {
      const left = sim.clock();
      if (phase === 'play' && left < 10.05 && !late) { late = true; synth.speed = 1.14; ctx.say('Nog 10 tellen!', '', 1300); }
      if (phase === 'outro' && last !== 3) { last = 3; synth.duck(0.5); }
      decor.update(dt, time); splats.update(dt); drawFighters(dt, time, phase); drawBalls(dt); drops.update(dt, eyes.list); drawEyes(dt, phase);
      eyes.update(phase); if (eyes.panes()) { decor.fog.near = 80; decor.fog.far = 440; } else overview(phase, time);
    },
    panes: () => eyes.panes(),
    finish(w) { decor.cheer(60); winners = w.length ? w : cast.map((c) => c.seat); gone.fill(false); fighters.forEach((f) => f.mark([])); },
    dispose() { held.forEach((g) => g.hud.dispose()); decor.dispose(); disposeTree(scene); eyes.dispose(); },
  };
}
