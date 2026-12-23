import { Mesh, SphereGeometry, type Group, type Object3D } from 'three';
import type { Actor } from '../characters/Actor';
import { audio } from '../core/audio';
import { ease, type Timeline } from '../core/tween';
import type { GameEvent } from '../game/match';
import { gemCount, itemInfo } from '../game/items';
import type { Hud } from '../ui/hud';
import { goods } from '../world/goods';
import { part } from '../world/geo';
import { gloss, MAT } from '../world/materials';
import { PAL } from '../world/palette';
import type { World } from '../world/World';
import type { Particles } from './Particles';

export type ItemEvent = Extract<GameEvent, { type: 'used' | 'chased' | 'robbed' | 'swapped' | 'stuck' | 'skipped' }>;
/** Wat de voorwerpen van de wedstrijd nodig hebben om hun kunstje te doen. */
export interface Cast {
  tl: Timeline; world: World; actors: Actor[]; hud: Hud; fx: Particles; group: Group;
  name(player: number): string;
  /** Laat een speler over het pad achteruit gaan. */
  slide(player: number, to: number): Promise<void>;
  /** Kijkt naar deze speler; zonder nummer weer naar wie aan de beurt is. */
  watch(player?: number): void;
}

const GLASS = gloss(0.05, 0, { rim: 0.6, glow: 0.2 });
GLASS.transparent = true; GLASS.opacity = 0.28;

/** Speelt af wat voorwerpen doen, en bewaart wat blijft hangen: zeepbellen, donderwolken en karamel op het pad. */
export class ItemShow {
  private bubbles: Object3D[]; private clouds: Object3D[]; private traps = new Map<number, Object3D>();

  constructor(private cast: Cast) {
    this.bubbles = cast.actors.map(() => this.keep(new Mesh(new SphereGeometry(1.15, 32, 24), GLASS)));
    this.clouds = cast.actors.map(() => this.keep(new Mesh(part(new SphereGeometry(0.6, 20, 14).scale(1.3, 0.7, 1), PAL.plum, PAL.peri[1]), MAT.glaze)));
  }
  private keep(o: Object3D) { o.visible = false; this.cast.group.add(o); return o; }

  async play(e: ItemEvent): Promise<void> {
    const { tl, actors, hud, fx, name, world } = this.cast, actor = actors[e.player];
    switch (e.type) {
      case 'used': {
        const info = itemInfo(e.item), model = goods(e.item), target = e.target === null ? null : actors[e.target];
        hud.say(target ? `${info.name} voor ${name(e.target!)}!` : `${info.name}!`, actor.def.color, 1800);
        this.cast.group.add(model); audio.play('chest'); actor.mood = 'cheer';
        await tl.tween(0.5, (t) => { model.position.copy(actor.position).y += 1.4 + t * 1.1; model.scale.setScalar(0.2 + t); }, ease.out);
        await tl.wait(0.5);
        if (target) {
          this.cast.watch(e.target!);
          const from = model.position.clone();
          await tl.tween(0.7, (t) => { model.position.lerpVectors(from, target.position, t); model.position.y += 1.2 * t + Math.sin(t * Math.PI) * 3; });
        }
        model.removeFromParent(); actor.mood = 'idle';
        if (e.blocked) { this.bubbles[e.target!].visible = false; audio.play('pop'); fx.bubbles(target!.position); hud.say('De zeepbel hield het tegen!', '#7db8ff'); await tl.wait(0.9); }
        else if (e.item === 'bel') { this.bubbles[e.player].visible = true; await tl.wait(0.4); }
        else if (e.item === 'wolk') { this.clouds[e.target!].visible = true; target!.mood = 'sad'; await tl.wait(0.8); target!.mood = 'idle'; }
        else if (e.item === 'karamel') this.lay(e.player);
        break;
      }
      case 'chased':
        actor.mood = 'scared'; audio.play('slip');
        for (const to of e.path) await this.cast.slide(e.player, to);
        actor.mood = 'sad'; await tl.wait(0.7); actor.mood = 'idle';
        break;
      case 'robbed':
        hud.say(e.item ? `${itemInfo(e.item).name} gepikt!` : `${gemCount(e.gems)} gepikt!`, '#7db8ff'); audio.play('bonk');
        actor.mood = 'sad'; await tl.wait(1); actor.mood = 'idle';
        break;
      case 'swapped': {
        const other = actors[e.by], a = actor.position.clone(), b = other.position.clone();
        fx.swirl(a); fx.swirl(b); audio.play('whoosh');
        await tl.tween(1, (t) => { for (const [o, p, q] of [[actor, a, b], [other, b, a]] as const) { o.position.lerpVectors(p, q, t); o.position.y += Math.sin(t * Math.PI) * 5; } });
        break;
      }
      case 'stuck':
        this.traps.get(e.tile)?.removeFromParent(); this.traps.delete(e.tile);
        if (e.blocked) { this.bubbles[e.player].visible = false; audio.play('pop'); fx.bubbles(actor.position); hud.say('De zeepbel hield het tegen!', '#7db8ff'); }
        else { hud.say(e.by === e.player ? `${name(e.player)} plakt in de eigen karamel!` : e.gems ? `${name(e.player)} plakt vast! ${gemCount(e.gems)} voor ${name(e.by)}.` : `${name(e.player)} plakt vast!`, '#ffb070'); audio.play('splash'); actor.mood = 'slip'; fx.bubbles(world.tilePos(e.tile)); }
        await tl.wait(0.9); actor.mood = 'idle';
        break;
      case 'skipped':
        this.cast.watch(e.player);
        hud.say(`${name(e.player)} is kletsnat en slaat over`, '#8fa2ff'); audio.play('splash');
        actor.mood = 'sad'; await tl.wait(1.5); actor.mood = 'idle'; this.clouds[e.player].visible = false;
        break;
    }
  }

  private lay(player: number) {
    const { actors, world, group } = this.cast, m = goods('karamel'), tile = world.map.positions.findIndex((p) => Math.hypot(p.x - actors[player].position.x, p.z - actors[player].position.z) < 1.4);
    m.position.copy(world.tilePos(tile)); m.scale.set(1.8, 0.35, 1.8); group.add(m); this.traps.set(tile, m);
  }

  update(time: number) {
    this.cast.actors.forEach((a, i) => {
      this.bubbles[i].position.copy(a.position).y += 1 + Math.sin(time * 1.7 + i) * 0.05;
      this.clouds[i].position.copy(a.position).y += 2.7 + Math.sin(time * 1.3 + i) * 0.1;
    });
  }
}
