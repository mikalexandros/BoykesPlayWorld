import { Color, NeutralToneMapping } from 'three';
import { h } from '../../ui/dom';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import type { Plein } from '../plein';
import { mirrored, outlook, type Edge } from './court';
import { layTable } from './deck';
import { BALL, FRONT, lunge, THICK, type Ball, type BounceSim } from './sim';
import './style.css';
import { TUNE } from './tune';

/** Kleuren van de tafel: wit emaille met een blauw veld. De spelers zijn het felst. */
const FIELD = '#2a7cc0', LANE = '#1f659f', SLOT = '#1a3a5e', WHITE = '#ffffff', PALE = '#cfdeea', RED = '#e65545', INK = '#24334c', GOLD = '#e0b04a';
/** Breedte van de houten rand, diepte van een doel, en waar het portret staat (vanaf de kant naar buiten). */
const RIM = 1.54, HOLE = 0.34, BADGE = 0.94;
/** Zo lang blijft het spoor van een bal staan, in seconden. */
const TRAIL = 0.17, TAU = Math.PI * 2;
const dark = (c: string, k = 0.28) => `#${new Color(c).lerp(new Color(INK), k).getHexString()}`;
/** Tonen die bij de muziek passen; een snellere bal klinkt hoger. */
const NOTES = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const ease = (t: number) => 1 - (1 - Math.min(1, Math.max(0, t))) ** 3;

interface Spark { x: number; y: number; vx: number; vy: number; age: number; life: number; r: number; color: string }
interface Ring { x: number; y: number; age: number; color: string; size: number }

class BounceView implements MiniView {
  private plein: Plein; readonly toneMapping = NeutralToneMapping; readonly exposure = 1.08;
  private canvas = h('canvas', { class: 'bo-canvas', 'aria-hidden': 'true' }); private g = this.canvas.getContext('2d')!;
  /** De tafel zelf verandert bijna nooit en wordt daarom apart bewaard. */
  private table = document.createElement('canvas'); private drawn = '';
  private turn: number; private cos: number; private sin: number;
  /** Beeldpunten per eenheid, en het midden van de tafel in beeldpunten. */
  private k = 1; private mx = 0; private my = 0; private dpr = 1; private w = 0; private hh = 0; private tall = false; private size = 1;
  private faces: HTMLImageElement[]; private flash: number[]; private hurt: number[]; private closed: number[]; private won: number[] = [];
  private trails = new Map<number, { x: number; y: number; age: number }[]>(); private sparks: Spark[] = []; private rings: Ring[] = [];
  private kick = { x: 0, y: 0, vx: 0, vy: 0 };
  private humans: number[];

  constructor(private ctx: ViewContext<BounceSim>) {
    const { sim, cast, layer, synth } = ctx, zero = () => cast.map(() => 0);
    this.humans = cast.filter((c) => c.human).map((c) => c.seat);
    this.turn = outlook(sim.field, this.humans); this.cos = Math.cos(this.turn); this.sin = Math.sin(this.turn);
    this.flash = zero(); this.hurt = zero(); this.closed = zero();
    this.faces = cast.map((c) => { const i = new Image(); i.src = ctx.portraits[c.def.id]; return i; });
    this.plein = layTable(ctx.camera, this.outline(0).map(([x, y]) => [x, y] as const), RIM, sim.field.edges.flatMap((e, i) => (e.seat < 0 && i % 2 ? [i] : [])));
    layer.append(this.canvas); synth.play(TUNE);
  }

  get scene() { return this.plein.scene; }

  /** Links op de toetsen is altijd links op het scherm, aan welke kant je ook zit. */
  steer(inputs: ReturnType<NonNullable<MiniView['steer']>>) { const { sim } = this.ctx; return inputs.map((v, i) => (this.humans.includes(i) && mirrored(sim.edge(i), this.turn) ? { ...v, x: -v.x } : v)); }

  handle(e: SimEvent) {
    const { synth, sim, cast, say } = this.ctx, seat = e.seat ?? -1, n = (key: string) => e[key] as number, mine = !!cast[seat]?.human;
    switch (e.type) {
      case 'hit': {
        const f = 262 * 2 ** (NOTES[Math.min(NOTES.length - 1, Math.max(0, Math.floor((n('v') - 4.5) * 0.85)))] / 12), loud = mine ? 1 : 0.6;
        this.flash[seat] = 1;
        synth.tone({ f, len: 0.13, vol: 0.42 * loud, type: 'triangle' }); synth.tone({ f: f * 3.9, len: 0.03, vol: 0.16 * loud }); synth.noise({ len: 0.03, vol: 0.3 * loud, freq: 2200, q: 0.8 });
        if (e.smash) { synth.tone({ f: 190, to: 60, len: 0.18, vol: 0.6 * loud }); synth.noise({ len: 0.2, vol: 0.28 * loud, freq: 900, to: 4200, q: 0.9 }); this.rings.push({ x: n('x'), y: n('y'), age: 0, color: cast[seat].color, size: 1.5 }); }
        break;
      }
      case 'wall': synth.tone({ f: 175, to: 120, len: 0.07, vol: 0.22, type: 'triangle' }); synth.noise({ len: 0.03, vol: 0.12, freq: 900 }); break;
      case 'swing': synth.noise({ len: 0.13, vol: mine ? 0.13 : 0.05, freq: 700, to: 2200, q: 1 }); break;
      case 'serve': synth.tone({ f: 523, len: 0.09, vol: 0.12, type: 'triangle' }); break;
      case 'extra': synth.fx('coin'); break;
      case 'goal': {
        const edge = sim.edge(seat), at = Math.max(-edge.half, Math.min(edge.half, n('at'))), x = edge.tx * at - edge.nx * edge.d, y = edge.ty * at - edge.ny * edge.d;
        this.hurt[seat] = 1; this.rings.push({ x, y, age: 0, color: WHITE, size: 2.1 });
        if (!this.ctx.still) { this.kick.vx -= edge.nx * 2.6; this.kick.vy -= edge.ny * 2.6; }
        for (let i = 0; i < 9; i++) { const a = Math.atan2(edge.ny, edge.nx) + (i / 8 - 0.5) * 2.5, v = 2.6 + (i * 7 % 5) * 0.7; this.sparks.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, age: 0, life: 0.42 + (i % 3) * 0.1, r: 0.09 + (i % 2) * 0.05, color: i % 2 ? WHITE : cast[seat].color }); }
        synth.fx('thud', mine ? 0 : 4); synth.tone({ f: mine ? 330 : 494, to: mine ? 147 : 330, len: mine ? 0.36 : 0.2, vol: mine ? 0.34 : 0.16, type: 'triangle', at: 0.03 });
        break;
      }
      case 'out': say(`${cast[seat].name} is uit`, cast[seat].color); for (let i = 0; i < 3; i++) synth.tone({ f: 160 - i * 22, to: 80, len: 0.16, vol: 0.5, type: 'triangle', at: 0.08 + i * 0.09 }); break;
    }
  }
  finish(winners: number[]) { this.won = winners; this.plein.react('win', 0, 0, 40); }

  update(dt: number, time: number, phase: StagePhase, t: number) {
    const { sim, synth } = this.ctx, { state: s } = sim;
    this.fit(); this.age(dt);
    if (phase === 'play') { synth.speed = 1 + 0.045 * Math.max(0, s.stage - 1); if (dt > 0) this.follow(s.balls, dt); } else if (phase === 'outro') synth.speed = 1;
    const { g, dpr, kick } = this, view = this.ctx.camera.view;
    g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, this.canvas.width, this.canvas.height);
    // Naast (of boven) een open venster is er minder plek: dan komt de tafel in het midden van wat vrij blijft, en gaat hij iets naar achteren.
    const { w, hh, k } = this, aside = view?.enabled ? Math.max(view.offsetX / (w * -0.235), view.offsetY / (hh * 0.27)) : 0, free = this.tall ? hh * 0.44 : Math.min(w * (hh <= 460 ? 0.36 : 0.5), hh - 24), z = dpr * (1 - aside * Math.max(0, 1 - free / this.size));
    const px = this.mx - (view?.enabled ? view.offsetX : 0) + (w / 2 - this.mx) * aside + (kick.x * this.cos - kick.y * this.sin) * k, py = this.my - (view?.enabled ? view.offsetY : 0) + (hh / 2 - this.my) * aside - (kick.x * this.sin + kick.y * this.cos) * k;
    g.setTransform(z / dpr, 0, 0, z / dpr, px * dpr - this.mx * z, py * dpr - this.my * z); g.drawImage(this.table, 0, 0); g.scale(dpr, dpr);
    this.plein.aim(px, py, k * z / dpr); this.plein.update(dt, time);
    for (const e of sim.field.edges) if (e.seat >= 0) this.goalSide(e);
    this.rings.forEach((r) => { const p = r.age / 0.45, [x, y] = this.to(r.x, r.y); g.globalAlpha = (1 - p) * 0.8; g.strokeStyle = r.color; g.lineWidth = this.k * 0.13 * (1 - p); g.beginPath(); g.arc(x, y, this.k * r.size * (0.25 + 0.75 * ease(p)), 0, TAU); g.stroke(); });
    g.globalAlpha = 1;
    if (phase !== 'outro') s.balls.forEach((b) => this.tail(b));
    sim.field.edges.forEach((e) => { if (e.seat >= 0 && sim.alive(e.seat)) this.paddle(e); });
    if (phase !== 'outro') s.balls.forEach((b) => this.ball(b, time));
    this.sparks.forEach((p) => { const [x, y] = this.to(p.x, p.y), q = 1 - p.age / p.life; g.fillStyle = p.color; g.beginPath(); g.arc(x, y, this.k * p.r * q, 0, TAU); g.fill(); });
    for (const e of sim.field.edges) if (e.seat >= 0) this.badge(e, time);
    if (phase === 'countdown' || (phase === 'play' && t < 2.5) || phase === 'intro') this.humans.forEach((i) => this.label(sim.edge(i), phase === 'play' ? Math.min(1, (2.5 - t) * 3) : 1));
  }

  /** Van het veld naar het scherm. */
  private to(x: number, y: number): [number, number] { return [this.mx + (x * this.cos - y * this.sin) * this.k, this.my - (x * this.sin + y * this.cos) * this.k]; }
  private spot(e: Edge, along: number, deep: number) { return this.to(e.tx * along + e.nx * (deep - e.d), e.ty * along + e.ny * (deep - e.d)); }
  /** Hoek van een kant op het scherm, en zo gekozen dat er niets op zijn kop staat. */
  private angle(e: Edge) { return Math.atan2(-(e.tx * this.sin + e.ty * this.cos), e.tx * this.cos - e.ty * this.sin); }

  private age(dt: number) {
    const fade = (list: number[], rate: number) => list.forEach((v, i) => { list[i] = Math.max(0, v - dt * rate); }), { kick } = this, { sim } = this.ctx;
    fade(this.flash, 7); fade(this.hurt, 1.9);
    this.closed.forEach((v, i) => { this.closed[i] = sim.alive(i) ? 0 : Math.min(1, v + dt * 2.6); });
    for (const p of this.sparks) { p.age += dt; p.x += p.vx * dt; p.y += p.vy * dt; const d = Math.exp(-dt * 4); p.vx *= d; p.vy *= d; }
    for (const r of this.rings) r.age += dt;
    this.sparks = this.sparks.filter((p) => p.age < p.life); this.rings = this.rings.filter((r) => r.age < 0.45);
    // De tafel krijgt een duw en veert terug.
    for (let left = Math.min(dt, 0.1); left > 0; left -= 1 / 120) { kick.vx += (-kick.x * 900 - kick.vx * 26) / 120; kick.vy += (-kick.y * 900 - kick.vy * 26) / 120; kick.x += kick.vx / 120; kick.y += kick.vy / 120; }
  }
  /** Onthoudt waar elke bal net was; na een sprong begint het spoor opnieuw. */
  private follow(balls: Ball[], dt: number) {
    for (const id of this.trails.keys()) if (!balls.some((b) => b.id === id)) this.trails.delete(id);
    for (const b of balls) {
      let list = this.trails.get(b.id); if (!list) this.trails.set(b.id, list = []);
      const last = list.at(-1); if (last && Math.hypot(last.x - b.x, last.y - b.y) > 2.5) list.length = 0;
      for (const p of list) p.age += dt;
      while (list.length && list[0].age > TRAIL) list.shift();
      list.push({ x: b.x, y: b.y, age: 0 });
    }
  }

  /** Past de tafel in het beeld en tekent hem opnieuw als er iets aan veranderd is. */
  private fit() {
    const { sim } = this.ctx, w = innerWidth, hh = innerHeight, dpr = Math.min(2, devicePixelRatio || 1), key = `${w}|${hh}|${dpr}|${this.closed.map((c) => +(c >= 1)).join()}`;
    if (key === this.drawn) return;
    this.drawn = key; Object.assign(this, { w, hh, dpr });
    for (const c of [this.canvas, this.table]) { c.width = Math.round(w * dpr); c.height = Math.round(hh * dpr); }
    this.k = 1; this.mx = this.my = 0;
    const pts = this.outline(RIM), xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
    // Op een staand scherm is er boven plek nodig voor de klok en onder voor de knoppen.
    const tall = this.tall = w / hh < 1.15, side = 12, top = tall ? 66 : 12, bottom = tall ? (this.humans.length > 1 ? 210 : 110) : 20, room = hh - top - bottom;
    this.k = Math.min((w - side * 2) / (x1 - x0), room / (y1 - y0));
    this.size = Math.max(x1 - x0, y1 - y0) * this.k; this.mx = w / 2 - (x0 + x1) / 2 * this.k; this.my = top + room / 2 - (y0 + y1) / 2 * this.k;
    this.paint(sim.field.edges);
  }
  /** Hoekpunten van het veld, `out` eenheden naar buiten geschoven. */
  private outline(out: number) {
    const { edges } = this.ctx.sim.field;
    return edges.map((a, i) => { const b = edges[(i + 1) % edges.length], det = a.nx * b.ny - a.ny * b.nx, p = -(a.d + out), q = -(b.d + out); return this.to((p * b.ny - q * a.ny) / det, (q * a.nx - p * b.nx) / det); });
  }

  private paint(edges: Edge[]) {
    const g = this.table.getContext('2d')!, { k, dpr } = this, { cast, sim } = this.ctx;
    const shape = (out: number, dy = 0) => { g.beginPath(); this.outline(out).forEach(([x, y]) => g.lineTo(x, y + dy)); g.closePath(); };
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, this.w, this.hh);
    // De tafel zelf staat in het decor; hier komt het blauwe veld erop, met een donkere bies eromheen.
    shape(0.12); g.strokeStyle = PALE; g.lineWidth = k * 0.12; g.lineJoin = 'round'; g.stroke();
    for (const e of edges) if (e.seat >= 0 && this.closed[e.seat] < 1) {
      // In teams heeft het hele doel de teamkleur, want de batjes zijn van de speler zelf.
      const team = this.ctx.setup.mode === 'teams', hole = [[-e.half, 0.1], [e.half, 0.1], [e.half - 0.1, -HOLE], [-e.half + 0.1, -HOLE]].map(([a, d]) => this.spot(e, a, d));
      g.beginPath(); hole.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = team ? cast[e.seat].teamColor : SLOT; g.fill();
    }
    shape(0); g.fillStyle = FIELD; g.fill();
    g.save(); shape(0); g.clip();
    for (const e of edges) if (e.seat >= 0 && sim.alive(e.seat)) {
      const from = e.half + 0.75, box = [[-e.half, 0], [e.half, 0], [from, FRONT + 0.12], [-from, FRONT + 0.12]].map(([a, d]) => this.spot(e, a, d));
      g.beginPath(); box.forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fillStyle = LANE; g.fill();
    }
    // De rand werpt een smalle schaduw op het laken.
    shape(0.06, k * 0.12); g.strokeStyle = 'rgb(23 48 60 / .22)'; g.lineWidth = k * 0.2; g.stroke();
    g.restore();
    g.strokeStyle = WHITE; g.fillStyle = WHITE; g.globalAlpha = 0.42; g.lineWidth = k * 0.07;
    g.beginPath(); g.arc(this.mx, this.my, k * 1.45, 0, TAU); g.stroke(); g.beginPath(); g.arc(this.mx, this.my, k * 0.13, 0, TAU); g.fill();
    g.globalAlpha = 1; g.lineCap = 'round';
    // De streep van een doel heeft de kleur van de speler; bij teams is het doel zelf al gekleurd.
    for (const e of edges) if (e.seat >= 0 && this.closed[e.seat] < 1) { const a = this.spot(e, -e.half + 0.12, 0), b = this.spot(e, e.half - 0.12, 0); g.strokeStyle = this.ctx.setup.mode === 'teams' ? WHITE : cast[e.seat].color; g.lineWidth = k * 0.13; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
  }

  /** Flits in het doel na een treffer, en de plank die ervoor schuift als iemand uit is. */
  private goalSide(e: Edge) {
    const { g, k } = this, hurt = this.hurt[e.seat], shut = this.closed[e.seat];
    const bar = (half: number, deep: number, width: number, color: string) => { const a = this.spot(e, -half, deep), b = this.spot(e, half, deep); g.strokeStyle = color; g.lineCap = 'butt'; g.lineWidth = width * k; g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); };
    if (hurt > 0.4) { g.globalAlpha = (hurt - 0.4) / 0.6; bar(e.half - 0.08, -HOLE / 2, HOLE, WHITE); g.globalAlpha = 1; }
    if (shut > 0) { const half = e.half * ease(shut); bar(half, -HOLE / 2 + 0.01, HOLE + 0.08, WHITE); bar(half, 0.02, 0.07, PALE); }
  }

  private paddle(e: Edge) {
    const { sim, cast } = this.ctx, { g, k } = this, p = sim.state.paddles[e.seat], half = sim.width(), color = cast[e.seat].color, hit = this.flash[e.seat];
    const [x, y] = this.spot(e, p.at, FRONT + lunge(p) - THICK / 2 - hit * 0.1), a = this.angle(e), l = half * 2 * k, th = THICK * k * (1 + hit * 0.12);
    const bar = (dy: number, fill: string, grow = 0) => { g.save(); g.translate(x, y + dy); g.rotate(a); g.fillStyle = fill; g.beginPath(); g.roundRect(-l / 2 - grow, -th / 2 - grow, l + grow * 2, th + grow * 2, th / 2 + grow); g.fill(); g.restore(); };
    bar(k * 0.2, 'rgb(14 34 60 / .34)', k * 0.07); bar(k * 0.09, dark(WHITE, 0.4), k * 0.07); bar(0, WHITE, k * 0.07); bar(0, color);
    // Tijdens het wachten na een smash is het batje doffer.
    if (hit > 0) { g.globalAlpha = hit * 0.6; bar(0, WHITE); g.globalAlpha = 1; } else if (p.cool > 0 && p.swing <= 0) { g.globalAlpha = 0.3; bar(0, INK); g.globalAlpha = 1; }
  }

  private tail(b: Ball) {
    const list = this.trails.get(b.id); if (!list?.length || b.wait > 0) return;
    const { g, k } = this, color = b.hot > 1 && b.by >= 0 ? this.ctx.cast[b.by].color : WHITE, pts = list.map((p) => this.to(p.x, p.y)), n = pts.length, [hx, hy] = pts[n - 1]; if (n < 2) return;
    // Eén vloeiende punt die naar achteren smal en doorzichtig wordt.
    const fill = g.createLinearGradient(...pts[0], hx, hy), back: [number, number][] = []; fill.addColorStop(0, `${color}00`); fill.addColorStop(1, color);
    let nx = 0, ny = 0; g.beginPath();
    pts.forEach(([x, y], i) => {
      const [ax, ay] = pts[Math.max(0, i - 1)], [bx, by] = pts[Math.min(n - 1, i + 1)], d = Math.hypot(bx - ax, by - ay), r = k * BALL * (0.94 - 0.7 * list[i].age / TRAIL);
      if (d > 0.01) { nx = (ay - by) / d; ny = (bx - ax) / d; }
      g.lineTo(x + nx * r, y + ny * r); back.push([x - nx * r, y - ny * r]);
    });
    for (let i = n - 1; i >= 0; i--) g.lineTo(...back[i]);
    g.globalAlpha = color === WHITE ? 0.36 : 0.8; g.fillStyle = fill; g.fill(); g.globalAlpha = 1;
  }
  private ball(b: Ball, time: number) {
    const { g, k } = this, waits = b.wait > 0, grow = waits ? ease(1 - b.wait / 0.5 + 0.4) : 1, r = BALL * k * grow, [x, y] = this.to(b.x, b.y);
    if (waits) {
      // Een pijl laat zien waar de bal zo heen gaat.
      const a = Math.atan2(-(b.vx * this.sin + b.vy * this.cos), b.vx * this.cos - b.vy * this.sin), far = k * (0.75 + 0.12 * Math.sin(time * 12)), s = k * 0.22;
      g.save(); g.translate(x, y); g.rotate(a); g.strokeStyle = WHITE; g.lineWidth = k * 0.13; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(far - s, -s); g.lineTo(far, 0); g.lineTo(far - s, s); g.stroke(); g.restore();
    }
    g.fillStyle = 'rgb(14 34 60 / .34)'; g.beginPath(); g.arc(x, y + k * 0.14, r, 0, TAU); g.fill();
    g.fillStyle = '#b8c9d7'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    g.fillStyle = WHITE; g.beginPath(); g.arc(x, y - r * 0.12, r * 0.88, 0, TAU); g.fill();
  }

  /** Portret met levens op de rand. Bij een schuine kant staat het rijtje schuin, maar het gezicht staat rechtop. */
  private badge(e: Edge, time: number) {
    const { sim, cast, still } = this.ctx, { g, k } = this, c = cast[e.seat], left = sim.state.lives[e.seat], out = left <= 0, hurt = this.hurt[e.seat], won = this.won.includes(e.seat);
    const lean = this.angle(e), flip = Math.abs(lean) > Math.PI / 2 + 1e-3 ? -1 : 1, slope = Math.abs(Math.cos(lean)) < 0.01 ? 0 : Math.atan(Math.tan(lean)), gap = 0.47, size = 1.16, total = size + 0.16 + gap * sim.full, start = -total / 2;
    const shake = still ? 0 : Math.sin(hurt * 40) * hurt * 0.12, [x, y] = this.spot(e, flip * (start + size / 2 + shake), -BADGE), r = size / 2 * k * (won ? 1.12 + (still ? 0 : 0.05 * Math.sin(time * 6)) : 1);
    g.fillStyle = won ? GOLD : out ? PALE : c.teamColor; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill();
    const face = this.faces[e.seat], q = r * 0.88;
    g.save(); g.globalAlpha = out && !won ? 0.45 : 1; g.beginPath(); g.arc(x, y, q, 0, TAU); g.clip(); if (face.complete && face.naturalWidth) g.drawImage(face, x - q, y - q, q * 2, q * 2); g.restore();
    for (let i = 0; i < sim.full; i++) {
      const [hx, hy] = this.spot(e, flip * (start + size + 0.16 + gap * (i + 0.5)), -BADGE), lost = i >= left, pop = lost && i === left ? hurt : 0;
      this.heart(hx, hy, k * 0.36, PALE, slope); if (!lost) this.heart(hx, hy, k * 0.36, RED, slope); else if (pop > 0) { g.globalAlpha = pop; this.heart(hx, hy - (1 - pop) * k * 0.5, k * 0.36 * (1 + (1 - pop) * 0.8), RED, slope); g.globalAlpha = 1; }
    }
  }
  private heart(x: number, y: number, s: number, color: string, slope: number) {
    const { g } = this, r = s / 2;
    g.save(); g.translate(x, y); g.rotate(slope); g.fillStyle = color; g.beginPath(); g.moveTo(0, r); g.bezierCurveTo(-r * 1.9, -r * 0.2, -r * 1.05, -r * 1.45, 0, -r * 0.5); g.bezierCurveTo(r * 1.05, -r * 1.45, r * 1.9, -r * 0.2, 0, r); g.fill(); g.restore();
  }

  /** Wijst bij de start aan wie jij bent. */
  private label(e: Edge, alpha: number) {
    const { cast, sim } = this.ctx, { g, k } = this, c = cast[e.seat], text = this.humans.length > 1 ? c.name : 'Jij', [x, y] = this.spot(e, sim.state.paddles[e.seat].at, FRONT + 1), fs = Math.max(15, k * 0.55);
    g.globalAlpha = alpha; g.font = `400 ${fs}px "Cherry Bomb One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    const w = g.measureText(text).width + fs, hh = fs * 1.5;
    g.fillStyle = WHITE; g.beginPath(); g.roundRect(x - w / 2, y - hh / 2, w, hh, hh / 2); g.fill(); g.fillStyle = INK; g.fillText(text, x, y + fs * 0.06); g.globalAlpha = 1;
  }

  dispose() { this.ctx.synth.stop(); this.plein.dispose(); this.canvas.remove(); this.canvas.width = this.table.width = 0; }
}
export const createView = (ctx: ViewContext<BounceSim>): MiniView => new BounceView(ctx);
