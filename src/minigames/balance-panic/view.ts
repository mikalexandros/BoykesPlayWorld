import { Color, DirectionalLight, HemisphereLight, NeutralToneMapping, Scene } from 'three';
import { disposeTree, fitDistance, Player } from '../kit';
import type { SimEvent } from '../sim';
import type { MiniView, StagePhase, ViewContext } from '../types';
import type { BalancePanicSim } from './sim';
import './style.css';

export class BalancePanicView implements MiniView {
  readonly scene = new Scene(); readonly toneMapping = NeutralToneMapping; readonly exposure = 1;
  private players: Player[];
  constructor(private ctx: ViewContext<BalancePanicSim>) {
    this.scene.background = new Color(0x223344);
    const sun = new DirectionalLight(0xffffff, 2.5); sun.position.set(-3, 6, 5); this.scene.add(sun, new HemisphereLight(0xffffff, 0x8888aa, 1.8));
    this.players = ctx.cast.map((c, i) => { const p = new Player(c); p.position.x = (i - (ctx.cast.length - 1) / 2) * 2.2; return p; });
    this.scene.add(...this.players);
  }
  handle(_e: SimEvent) {}
  update(dt: number, time: number, _phase: StagePhase, _t: number) {
    const d = fitDistance(this.ctx.camera, 10, 5); this.ctx.camera.position.set(0, 3, d); this.ctx.camera.lookAt(0, 1, 0);
    for (const p of this.players) p.actor.update(dt, time);
  }
  finish(winners: number[]) { this.players.forEach((p, i) => { p.actor.mood = winners.includes(i) ? 'cheer' : 'sad'; }); }
  dispose() { disposeTree(this.scene); }
}
