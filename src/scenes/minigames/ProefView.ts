import { BoxGeometry, Group, Mesh, SphereGeometry, TorusGeometry, Vector3, type BufferGeometry } from 'three';
import { COMING, type Ballon } from '../../game/minigames/ballon';
import type { MiniCue } from '../../game/minigames/base';
import type { Koffer } from '../../game/minigames/koffer';
import type { Perron } from '../../game/minigames/perron';
import type { Trommel } from '../../game/minigames/trommel';
import { part } from '../../world/geo';
import { MAT } from '../../world/materials';
import { PAL } from '../../world/palette';
import { Finale, frame, playArea } from './reef';
import { ARENA, type MiniStage, type MiniView } from './view';

/** Eenvoudig decor waarmee een nieuw spel al te spelen is, tot het zijn eigen plek krijgt. */
export class ProefView implements MiniView {
  readonly group = new Group();
  private finale: Finale; private things: Mesh[] = []; private made: BufferGeometry[] = [];
  constructor(private s: MiniStage<Perron | Koffer | Trommel | Ballon>) {
    this.finale = new Finale(s.engine, s.actors, s.tl); this.group.position.copy(ARENA); this.group.position.y = 1;
  }
  private box(w: number, h: number, d: number, tone: readonly number[]) { return this.add(new BoxGeometry(w, h, d), tone); }
  private add(g: BufferGeometry, tone: readonly number[]) { const p = part(g, tone[0], tone.at(-1)!), m = new Mesh(p, MAT.glaze); m.castShadow = m.receiveShadow = true; this.made.push(p); this.group.add(m); return m; }
  private at(i: number, make: () => Mesh) { return (this.things[i] ??= make()); }
  private lane(i: number) { return (i - (this.s.game.seats - 1) / 2) * 4; }

  pose() {
    const w = this.s.game.id === 'perron' ? 8 : Math.max(5, this.s.game.seats * 2 + 1), h = this.s.game.id === 'ballon' ? 7.5 : 6.5;
    return frame(this.s.engine.camera, [[-w, 0], [w, 0], [-w, h], [w, h]].map(([x, y]) => new Vector3(x, y, 0).add(this.group.position)), 0.2, playArea());
  }

  update() {
    const { game, actors } = this.s, { x: gx, y: gy, z: gz } = this.group.position;
    this.things.forEach((m) => { m.visible = false; });
    const show = (i: number, make: () => Mesh, x: number, y: number, z = 0) => { const m = this.at(i, make); m.visible = true; m.position.set(x, y, z); return m; };
    if (game.id === 'perron') {
      show(0, () => this.box(16, 0.6, 7, PAL.wood), 0, -0.3);
      const m = show(1, () => this.box(1.2, 3, 1.2, PAL.lagoon), 7.4, 1.5, -2); m.rotation.y = game.gaze === 'kijkt' ? 0.8 : game.gaze === 'draait' ? 0.4 : 0; m.scale.setScalar(game.gaze === 'kijkt' ? 1.3 : 1);
      actors.forEach((a, i) => { a.position.set(gx - 6.8 + game.pos[i] * 13, gy, gz + this.lane(i) * 0.4); a.rotation.y = Math.PI / 2; a.gait = game.going[i] ? 'walk' : 'none'; if (!game.done) a.mood = game.stun[i] > 0 ? 'sad' : 'idle'; });
    } else if (game.id === 'koffer') {
      actors.forEach((a, i) => {
        const x = this.lane(i), f = game.falling[i], n = game.tower[i].length, lift = Math.max(0, n - 7) * 0.5;
        a.position.set(gx + x, gy, gz + 1.6); show(i, () => this.box(3.4, 0.5, 2, PAL.wood), x, -0.25);
        game.tower[i].forEach((o, k) => show(100 + i * 40 + k, () => this.box(1.4, 0.48, 1, [PAL.coral, PAL.gold, PAL.lagoon, PAL.orchid][k % 4]), x + o, 0.25 + k * 0.5 - lift, -0.6));
        const y = 5.4, t = f ? 1 - Math.max(0, f.at - game.time) / 0.42 : 0;
        if (f || game.time >= game.hookAt[i]) show(300 + i, () => this.box(1.4, 0.48, 1, PAL.sky), x + (f ? f.x : game.swing(i)), f ? y + (0.25 + n * 0.5 - lift - y) * t * t : y, -0.6);
      });
    } else if (game.id === 'trommel') {
      actors.forEach((a, i) => {
        const x = this.lane(i); a.position.set(gx + x, gy, gz); show(i, () => this.box(1.6, 0.8, 1.2, PAL.coral), x, 0.4, 1.3);
        game.notes.forEach((n, k) => { const d = n.at - game.time; if (d < 2.4 && d > 0 && k >= game.judged[i]) show(100 + i * 100 + k, () => this.add(new SphereGeometry(n.big ? 0.34 : 0.26, 14, 10), PAL.wood), x, 1 + d * 2.4, 1.3); });
      });
    } else {
      actors.forEach((a, i) => { a.position.set(gx - 3 + i * 0.5, gy + game.y[i] * 6.4, gz - i * 0.8); a.rotation.y = 1; });
      game.gates.forEach((g, k) => { const d = g.at - game.time; if (d < COMING && d > -0.6) show(k, () => (g.kind === 'ring' ? this.add(new TorusGeometry(1.1, 0.16, 10, 28).rotateY(1.2), PAL.gold) : this.add(new SphereGeometry(0.95, 16, 12), PAL.plum ? [PAL.plum, PAL.peri[1]] : PAL.peri)), -2.6 + d * 3.4, g.y * 6.4 + 1.1, -1); });
    }
    if (game.done) this.finale.update();
  }
  cue(c: MiniCue) {
    const { fx, actors, game } = this.s, a = actors[c.seat];
    if (!a) return;
    if (c.kind === 'gold' || c.kind === 'top') fx.confetti(a.position.clone());
    if ((c.kind === 'hurt' || c.kind === 'bonk') && !game.done) a.bump();
  }
  dispose() { this.made.forEach((g) => g.dispose()); }
}
