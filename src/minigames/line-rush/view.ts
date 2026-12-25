import { NeutralToneMapping } from 'three';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import { DISH, layTable } from './beach';
import { AIR, GUM, LINE, READY, type LineRushSim, type Racer } from './sim';
import { broken, count, px, py } from './trail';
import { TUNE } from './tune';

/** Een wit emaille dienblad met een donkerblauw rond veld. Alleen de touwen, de koppen en de gum hebben kleur. */
const RING = '#cfdeea', INK = '#1f3a5c', NUMBER = '#28486e', CREAM = '#ffffff', RUBBER = '#e65545';
const HEAD = 0.74, TAU = Math.PI * 2;
/** Mengt twee kleuren zoals je ze op het blad ziet, zonder dat ze uitbleken. */
const blend = (a: string, b: string, k: number) => `#${[1, 3, 5].map((i) => { const [p, q] = [a, b].map((c) => parseInt(c.slice(i, i + 2), 16)); return Math.round(p + (q - p) * k).toString(16).padStart(2, '0'); }).join('')}`;
const ease = (k: number) => 1 - (1 - Math.min(1, Math.max(0, k))) ** 3;
const pop = (k: number) => { const t = Math.min(1, Math.max(0, k)) - 1; return 1 + 2.4 * t ** 3 + 1.4 * t ** 2; };

/** Puf bij een botsing of ring bij een sprong. */
interface Puff { x: number; y: number; t: number; span: number; color: string; kind: 'crash' | 'ring'; size: number }

export function createView(ctx: ViewContext<LineRushSim>): MiniView {
  const { sim, cast, synth, still, camera } = ctx, { plein, handles } = layTable(camera);
  const canvas = document.createElement('canvas'), g = canvas.getContext('2d')!; canvas.className = 'lr-sheet'; ctx.layer.append(canvas);
  const teams = ctx.setup.mode === 'teams', people = cast.filter((c) => c.human).length;
  // De personagekleuren zijn op wit gekozen; op inkt mogen ze een tikje lichter.
  const bright = cast.map((c) => blend(c.color, '#ffffff', 0.08)), faded = bright.map((c) => blend(c, INK, 0.58));
  let tight = false, tall = false, middle = 0.5, w = 0, h = 0, dpr = 1, unit = 1, radius = 0, faces: HTMLCanvasElement[] = [], posters: HTMLCanvasElement[] = [], size = sim.field, shake = 0, age = 0, champs: number[] | null = null, since = 0;
  /** Zicht op wie wanneer viel, zodat een kop netjes verkleurt en de gum in één veeg wist. */
  const dead = cast.map(() => 0), puffs: Puff[] = [];
  /** Punten die iemand net kreeg, en hoelang geleden; een nieuw getal neemt de plek van het vorige in. */
  const won = cast.map(() => ({ gain: 0, t: 9 }));

  const photos = cast.map((c) => { const i = new Image(); i.onload = () => { faces = []; posters = []; }; i.src = ctx.portraits[c.def.id]; return i; });
  /** Rond gezicht op precies de goede grootte; de kleur eromheen is die van de lijn. */
  const face = (seat: number, big: boolean) => ((big ? posters : faces)[seat] ??= (() => {
    const side = Math.ceil(HEAD * unit * dpr * (big ? 10 : 3)), cv = document.createElement('canvas'), c = cv.getContext('2d')!, m = side / 2; cv.width = cv.height = side;
    c.fillStyle = bright[seat]; c.beginPath(); c.arc(m, m, m, 0, TAU); c.fill();
    c.beginPath(); c.arc(m, m, m * 0.8, 0, TAU); c.clip(); c.imageSmoothingQuality = 'high';
    if (photos[seat].complete && photos[seat].naturalWidth) c.drawImage(photos[seat], -m * 0.12, -m * 0.06, side * 1.12, side * 1.12);
    return cv;
  })());

  const root = ctx.layer.parentElement;
  function fit() {
    // Met drie of vier mensen op één aanraakscherm liggen er aan weerskanten knoppen; daar blijft het veld vandaan.
    const ratio = Math.min(2, devicePixelRatio || 1), crowd = people > 2 && !!root?.querySelector('.mg-pads.touch') || people === 2 && innerWidth < innerHeight; if (w === innerWidth && h === innerHeight && dpr === ratio && tight === crowd) return;
    if (w !== innerWidth || h !== innerHeight || dpr !== ratio) { w = innerWidth; h = innerHeight; dpr = ratio; canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr); }
    // De handvatten zouden daar onder de knoppen liggen.
    tight = crowd; handles.visible = !crowd; tall = w / h < 1.15;
    // Staand is er boven ruimte nodig voor de spelers en onder voor de knoppen.
    radius = tall ? Math.min(w * 0.44, h * (crowd ? 0.22 : 0.33)) : Math.min(h * 0.428, w * (crowd ? 0.186 : 0.33)); middle = tall && crowd ? 0.37 : 0.5; unit = radius / sim.field; faces = []; posters = [];
  }
  const X = (x: number) => x * unit, Y = (y: number) => -y * unit;
  const disc = (x: number, y: number, r: number) => { g.beginPath(); g.arc(X(x), Y(y), Math.max(0, r * unit), 0, TAU); };
  const words = (text: string, x: number, y: number, high: number, color: string) => { g.font = `400 ${high * unit}px "Cherry Bomb One", sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = color; g.fillText(text, X(x), Y(y)); };

  /** Trekt het pad als touw: de kleur met lichte slagen erin. */
  function rope(wide = LINE * 2) {
    const color = g.strokeStyle, alpha = g.globalAlpha, thick = wide * unit; g.lineWidth = thick;
    g.stroke();
    g.globalAlpha = alpha * 0.4; g.strokeStyle = CREAM; g.lineWidth = thick * 0.34; g.lineCap = 'butt'; g.setLineDash([thick * 0.8, thick * 0.5]); g.stroke();
    g.setLineDash([]); g.lineCap = 'round'; g.lineWidth = thick; g.globalAlpha = alpha; g.strokeStyle = color;
  }

  /** Tekent een spoor als vloeiende lijn: elke bocht loopt via het midden tussen twee punten. */
  function trail(r: Racer) {
    const n = count(r.trail); let lx = 0, ly = 0, run = 0;
    g.beginPath();
    const to = (x: number, y: number) => { if (!run) g.moveTo(x, y); else if (run === 1) g.lineTo((lx + x) / 2, (ly + y) / 2); else g.quadraticCurveTo(lx, ly, (lx + x) / 2, (ly + y) / 2); lx = x; ly = y; run++; };
    const end = () => { if (run) g.lineTo(lx, ly); run = 0; };
    for (let i = 0; i < n; i++) if (broken(r.trail, i)) end(); else to(X(px(r.trail, i)), Y(py(r.trail, i)));
    if (r.ink) to(X(r.x), Y(r.y)); end(); rope();
  }

  function head(seat: number, x: number, y: number, a: number | null, o: { scale?: number; lift?: number; charge?: number; grey?: number; fade?: number } = {}) {
    const { scale = 1, lift = 0, charge, grey = 0, fade = 1 } = o, r = HEAD * scale * (1 + lift * 0.32), cx = X(x), cy = Y(y), point = charge === undefined ? 1.62 : 1.95;
    if (scale <= 0.01) return;
    if (lift > 0) { g.fillStyle = 'rgb(8 14 28 / .5)'; g.beginPath(); g.arc(cx + lift * unit * 0.35, cy + lift * unit * 0.75, r * unit * 0.86, 0, TAU); g.fill(); }
    // Mensen hebben een crème ring: die is vol als je kunt springen.
    if (charge !== undefined) {
      const full = charge >= 1; g.lineWidth = unit * (full ? 0.15 : 0.12); g.lineCap = 'round'; g.beginPath(); g.arc(cx, cy, r * unit * 1.36, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, charge));
      g.strokeStyle = CREAM; g.globalAlpha = full ? 1 : 0.65; g.stroke(); g.globalAlpha = 1;
    }
    // Een punt aan de voorkant wijst waar hij heen gaat.
    g.fillStyle = teams ? blend(cast[seat].teamColor, '#ffffff', 0.12) : bright[seat]; if (grey) g.fillStyle = faded[seat];
    if (!grey && a !== null) { g.beginPath(); g.moveTo(cx + Math.cos(a) * r * unit * point, cy - Math.sin(a) * r * unit * point); g.arc(cx, cy, r * unit * 1.02, -a + 0.82, -a - 0.82); g.fill(); }
    g.globalAlpha = (1 - grey * 0.5) * fade; g.drawImage(face(seat, scale > 2.4), cx - r * unit, cy - r * unit, r * unit * 2, r * unit * 2); g.globalAlpha = 1;
    if (teams && !grey) { g.lineWidth = unit * 0.16; g.strokeStyle = blend(cast[seat].teamColor, '#ffffff', 0.12); g.beginPath(); g.arc(cx, cy, r * unit, 0, TAU); g.stroke(); }
  }

  function rubber(x: number, y: number, k: number) {
    g.save(); g.translate(X(x), Y(y)); g.rotate(-0.42 + (still ? 0 : Math.sin(age * 2.4) * 0.1)); g.scale(k, k);
    const u = unit * GUM; g.fillStyle = CREAM; g.beginPath(); g.roundRect(-u, -u * 0.56, u * 2, u * 1.12, u * 0.3); g.fill();
    g.fillStyle = RUBBER; g.beginPath(); g.roundRect(-u, -u * 0.56, u * 0.95, u * 1.12, [u * 0.3, 0, 0, u * 0.3]); g.fill(); g.restore();
  }

  /** Voor de start: vier lijnen die als een krul naar binnen draaien. Meteen te zien waar het om gaat. */
  function overture(t: number, fade: number) {
    const n = cast.length, grow = ease(t / 2.6) * 0.94 + 0.06, turn = still ? 0 : t * 0.05;
    cast.forEach((_, i) => {
      const at = (k: number) => { const a = i / n * TAU + 0.5 + k * 3.4 + turn, r = sim.field * (0.84 - 0.6 * k + Math.sin(k * 9) * 0.035); return [Math.cos(a) * r, Math.sin(a) * r] as const; };
      g.lineWidth = LINE * 2.5 * unit; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = bright[i]; g.globalAlpha = fade; g.beginPath();
      for (let k = 0; k <= grow; k += 0.012) { const [x, y] = at(k); g.lineTo(X(x), Y(y)); }
      const [x, y] = at(grow), [bx, by] = at(grow - 0.01); g.lineTo(X(x), Y(y)); rope(LINE * 2.5);
      g.globalAlpha = 1; head(i, x, y, Math.atan2(y - by, x - bx), { scale: 1.7 * fade });
    });
  }

  function field(phase: StagePhase, t: number, dt: number) {
    const s = sim.state, ready = phase === 'play' && s.phase === 'ready', opening = phase === 'countdown' ? ease((t - 0.25) / 0.5) : 1;
    // Na een ronde veert het veld terug naar zijn volle maat, en dan verschijnt het nieuwe nummer groot erin.
    const target = phase === 'outro' || s.phase === 'after' && s.t > 0.2 ? sim.field : s.size; size = still || Math.abs(target - size) < 0.1 ? target : size + (target - size) * (1 - Math.exp(-dt * 11));
    g.fillStyle = INK; disc(0, 0, size); g.fill();
    g.save(); disc(0, 0, size); g.clip();
    if (phase === 'intro' || (phase === 'countdown' && t < 0.35)) { overture(phase === 'intro' ? t : 9, phase === 'intro' ? 1 : 1 - t / 0.35); g.restore(); return; }
    const enter = ready && s.round ? s.t / READY : 1;
    if (phase === 'play' && s.phase !== 'after' && (s.round || !ready)) words(String(s.round + 1), 0, -sim.field * 0.03, sim.field * (ready && s.round ? 0.7 + 0.5 * pop(enter * 2.2) : 1.2) * Math.min(1, size / sim.field), ready && s.round ? blend('#27355a', '#5a6a90', 1 - ease(enter)) : NUMBER);
    g.lineWidth = LINE * 2 * unit; g.lineCap = g.lineJoin = 'round';
    const after = phase === 'play' && s.phase === 'after', dim = phase === 'outro' ? 0.35 : after ? 1 - 0.72 * ease(s.t / 0.35) : 1;
    // Wie eruit ligt ligt onderop en is gedoofd; de lijn telt nog wel.
    for (const alive of [false, true]) s.racers.forEach((r, i) => { if (r.alive === alive) { g.globalAlpha = dim; g.strokeStyle = alive ? bright[i] : blend(bright[i], INK, 0.58 * ease(dead[i] / 0.5)); trail(r); } });
    g.globalAlpha = 1;
    if (s.gum && phase !== 'outro' && !after) rubber(s.gum.x, s.gum.y, 1);
    if (phase !== 'outro') s.racers.forEach((r, i) => { if (!r.alive) head(i, r.x, r.y, r.a, { scale: 1 - 0.25 * ease(dead[i] / 0.3), grey: ease(dead[i] / 0.3), fade: dim }); });
    g.restore();
    if (phase === 'outro') return;
    s.racers.forEach((r, i) => {
      if (!r.alive) return;
      const fly = r.air > 0 ? Math.sin(Math.PI * Math.min(1, r.air / AIR)) : 0, cheer = s.phase === 'after' ? pop(s.t * 2.5) * 0.7 : 0, prize = won[i];
      head(i, r.x, r.y, r.a, { scale: (ready ? pop((s.round ? enter * 1.7 : 1) - i * 0.04) : phase === 'countdown' ? pop(opening) : 1) + cheer, lift: fly, charge: cast[i].human ? r.charge : undefined });
      if ((ready || phase === 'countdown') && cast[i].human) words(people === 1 ? 'jij' : cast[i].name, r.x, r.y + HEAD * (r.y > 0 ? 2.5 : -2.5), 0.95, CREAM);
      if (prize.t < 1 && s.phase === 'run') { g.globalAlpha = 1 - prize.t ** 3; words(`+${prize.gain}`, r.x, r.y + (r.y > 0 ? -1 : 1) * (1.9 + cheer + ease(prize.t) * 0.7), 1.1, CREAM); g.globalAlpha = 1; }
    });
    if (s.phase === 'after' && s.t > 0.1) {
      const [first] = s.winners, line = first === undefined ? 'Gelijk' : teams ? (cast[first].team ? 'Team Blauw' : 'Team Rood') : cast[first].name, k = pop((s.t - 0.1) * 4);
      const y = first !== undefined && Math.abs(s.racers[first].y) < 3.6 ? (s.racers[first].y > 0 ? -2.6 : 3.8) : 0;
      g.save(); g.translate(0, Y(y)); g.scale(k, k); words(line, 0, 0, 2.3, first === undefined ? CREAM : teams ? blend(cast[first].teamColor, '#ffffff', 0.12) : bright[first]);
      const own = s.winners.find((i) => cast[i].human); if (own !== undefined) words(`+${Math.round(s.racers[own].gain)}`, 0, -1.9, 1.3, CREAM); g.restore();
    }
  }

  function effects(dt: number) {
    for (const p of puffs) {
      p.t += dt; const k = Math.min(1, p.t / p.span), out = ease(k);
      if (p.kind === 'ring') { g.globalAlpha = 1 - k; g.strokeStyle = p.color; g.lineWidth = unit * 0.16 * (1 - k) + 0.5; disc(p.x, p.y, p.size * out); g.stroke(); }
      else { g.fillStyle = p.color; g.globalAlpha = 1 - k * k; for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + p.size, d = (1.1 + (i % 3) * 0.55) * out; disc(p.x + Math.cos(a) * d, p.y + Math.sin(a) * d, (0.34 - (i % 3) * 0.06) * (1 - k)); g.fill(); } }
      g.globalAlpha = 1;
    }
    for (let i = puffs.length - 1; i >= 0; i--) if (puffs[i].t >= puffs[i].span) puffs.splice(i, 1);
  }
  const puff = (kind: Puff['kind'], x: number, y: number, span: number, color: string, size: number) => { puffs.push({ kind, x, y, t: 0, span, color, size }); };

  /** Winnaars groot in het midden van het veld. */
  function podium(t: number) {
    const list = champs!, gap = sim.field * 0.62; list.forEach((seat, i) => { const x = (i - (list.length - 1) / 2) * gap, k = pop((t - i * 0.12) * 2.2); if (t > i * 0.12) { head(seat, x, 0.4, null, { scale: k * (list.length > 2 ? 3.4 : 5) }); words(cast[seat].name, x, list.length > 2 ? -3.3 : -4.4, 1.7 * k, CREAM); } });
  }

  synth.play(TUNE); synth.duck(0.55);
  let round = -1, stage = '';
  return {
    scene: plein.scene, toneMapping: NeutralToneMapping, exposure: 1.08,
    handle({ type, seat }: SimEvent) {
      const r = seat === undefined ? null : sim.state.racers[seat], mine = seat !== undefined && cast[seat].human;
      if (type === 'start' && sim.state.round) synth.fx('go');
      else if (type === 'round') synth.fx('whoosh');
      else if (type === 'crash' && r) {
        plein.react('bad', r.x * DISH / sim.field, -r.y * DISH / sim.field, 9); puff('crash', r.x, r.y, 0.55, bright[seat!], seat!); puff('ring', r.x, r.y, 0.4, CREAM, 2.2); shake = Math.max(shake, mine ? 1 : 0.55); synth.fx('thud', mine ? -3 : 2); if (mine) synth.fx('bad', -2);
        sim.state.racers.forEach((o, i) => { if (o.alive && o.gain > 0 && cast[i].human && cast[i].team !== cast[seat!].team) won[i] = { gain: Math.round(o.gain), t: 0 }; });
      } else if (type === 'jump' && r) { puff('ring', r.x, r.y, 0.35, bright[seat!], 1.6); synth.tone({ f: 330, to: 760, len: 0.2, vol: mine ? 0.3 : 0.1, type: 'triangle' }); }
      else if (type === 'land' && r) { puff('ring', r.x, r.y, 0.3, bright[seat!], 1.3); if (mine) synth.fx('step', -7); }
      else if (type === 'gum') synth.fx('reveal', -5);
      else if (type === 'wipe' && r) { puff('ring', r.x, r.y, 0.7, CREAM, sim.field * 1.6); synth.noise({ len: 0.5, vol: 0.4, freq: 900, to: 4200, q: 0.9 }); synth.fx('good'); }
      else if (type === 'end') { const { winners } = sim.state; if (winners.some((i) => cast[i].human)) synth.fx('good', 5); else synth.fx('tick', -5); }
    },
    update(dt, time, phase, t) {
      fit(); age += dt; since += dt; const s = sim.state;
      if (stage !== phase) { stage = phase; synth.duck(phase === 'play' ? 0.9 : 0.5); }
      if (round !== s.round) { round = s.round; synth.speed = 1 + round * 0.035; }
      s.racers.forEach((r, i) => { dead[i] = r.alive ? 0 : dead[i] + dt; won[i].t += dt; });
      const view = camera.view?.enabled ? camera.view : null; shake *= Math.exp(-dt * 9); const jolt = still ? 0 : shake * unit * 0.4;
      g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, w, h);
      // De camera schuift opzij voor een open venster; dit blad schuift even ver mee.
      const x = w / 2 - (view?.offsetX ?? 0) + Math.sin(age * 71) * jolt, y = h * (view ? 0.5 : middle) - (view?.offsetY ?? 0) + Math.cos(age * 83) * jolt; let k = 1; g.translate(x, y);
      // Op een liggende telefoon is het venster breder, dus wordt het veld daar kleiner.
      if (view) { k = tall ? 1 - 0.32 * Math.abs(view.offsetY) / (h * 0.27) : 1 - (1 - Math.min(0.88, h <= 460 ? w * 0.178 / radius : 1)) * Math.abs(view.offsetX) / (w * 0.235); g.scale(k, k); }
      plein.aim(x, y, radius * k / DISH); plein.update(dt, time);
      g.strokeStyle = RING; g.lineWidth = Math.max(1.5, unit * 0.12); disc(0, 0, sim.field); g.stroke();
      field(phase, t, dt); effects(dt); if (champs) podium(since);
    },
    finish(winners) { champs = winners; since = 0; plein.react('win', 0, 0, 40); },
    dispose() { canvas.remove(); plein.dispose(); },
  };
}
