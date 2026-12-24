import { Mesh, Vector3 } from 'three';
import type { Actor } from '../../characters/Actor';
import { audio } from '../../core/audio';
import { lerp } from '../../core/noise';
import { TOY } from '../../world/goods/toy';
import { whirl } from './props';
import { back, hill, inOut, out, rush, seg, type Act, type Stage } from './stage';

/** Een wervel om iemand heen, die meegaat waar hij heen vliegt. Hij zit laag, zodat zijn hoofd er altijd boven uitsteekt. */
function gust(s: Stage, actor: Actor) {
  const m = new Mesh(whirl(), TOY); m.castShadow = true; m.scale.setScalar(1e-3); s.cast.group.add(m);
  let size = 0;
  const stop = s.each((_dt, time) => { m.position.copy(actor.position).setY(actor.position.y - 1.15 * size); m.rotation.y = -time * 16; m.scale.set(size, size * (0.86 + 0.06 * Math.sin(time * 23)), size); });
  return { grow: (k: number) => { size = Math.max(1e-3, k); }, end: () => { stop(); m.removeFromParent(); } };
}

/** Wisselwind: het molentje blaast een wervel, die pakt ze allebei op, laat ze een rondje om elkaar draaien en zet ze op elkaars plek. */
export const wissel: Act = async (s, { player, target, blocked }) => {
  const { actors, hud, name, seat, tl } = s.cast, me = actors[player], you = actors[target!], both = s.together(me.position, you.position), a = me.position.clone(), b = you.position.clone(), side = Math.sign(b.x - a.x) || 1;
  void s.shoot(0.4, player, both ? [me, you] : [me]);
  const mill = await s.pull(player, 'wissel', 1.6, `${name(player)} ruilt van plek met ${name(target!)}`), wheel = mill.getObjectByName('wiel')!, high = mill.position.clone();
  // Blazen: het molentje draait steeds harder, tot de wind eruit slaat.
  me.mood = 'think'; audio.play('whoosh', 0);
  await s.tween(0.34, (t) => { wheel.rotation.z = -t * t * t * 40; mill.position.set(high.x, high.y - 0.35 * out(t), high.z + 0.5 * out(t)); mill.rotation.z = Math.sin(t * 50) * 0.05 * t; mill.scale.setScalar(1.6 * (1 + 0.12 * t)); });
  const mine = gust(s, me); audio.play('boost'); me.mood = 'slip';
  void s.tween(0.3, (t) => { mill.scale.setScalar(Math.max(1e-3, 1.8 * (1 - rush(t)))); wheel.rotation.z -= 0.6; }).then(() => mill.removeFromParent());
  if (blocked) {
    // De wind botst op de bel en gaat liggen; wie blies, tolt alleen zelf rond.
    const bubble = s.bubbles[target!], theirs = gust(s, you);
    void me.leap(tl, { height: 1.4, crouch: 0.04, air: 0.6, spin: s.calm ? 0 : 2 }); if (!both) await s.shoot(0.5, target!, [you]);
    await s.tween(0.34, (t) => { theirs.grow(1.25 * back(t)); if (!both || t < 0.7) mine.grow(0.9 * hill(t)); bubble.poke(0.12); });
    hud.say(`De zeepbel redt ${name(target!)}!`, '#7db8ff', 1800); bubble.poke(1.6); audio.play('bonk');
    await s.wait(0.14);
    bubble.pop(s); you.mood = 'cheer'; mine.end(); s.puffs.burst(you.position, { count: 8, size: 0.4, speed: 4 });
    await s.tween(0.3, (t) => { theirs.grow(1.25 * (1 - rush(t))); }); theirs.end();
    await s.wait(0.3); you.mood = me.mood = 'idle';
    return;
  }

  return async (e) => {
    if (e.type !== 'swapped') return;
    const theirs = gust(s, you), endA = seat(player), endB = seat(target!), clear = both ? 3.6 : 5;
    /** Waar ze elkaar in de lucht tegenkomen: halverwege, of boven het verste vakje als halverwege te ver weg is. */
    const meet = both ? a.clone().lerp(b, 0.5) : b.clone(); meet.y = Math.max(a.y, b.y, s.above(meet.clone()).y) + clear;
    const whip = both ? 0.42 : 0.56, tour = s.calm ? 0.3 : 0.58, land = 0.38, turns = s.calm ? 0.5 : 1.5, q0 = Math.atan2(0, -side), pm = me.position, pt = you.position, start = new Vector3(), enter = new Vector3();
    const orbit = (to: Vector3, k: number, half: number) => { const q = q0 + half + k * turns * Math.PI * 2; return to.set(meet.x + Math.cos(q) * 1.75, meet.y + Math.sin(q * 0.5) * 0.25, meet.z + Math.sin(q) * 1.2); };
    if (!both) void s.wait(0.2).then(() => s.shoot(0.5, target!, [{ position: b, tall: clear + 2.6 }], 11));
    you.mood = 'scared'; you.bump(3); you.emote('uitroep', 0.7);
    await s.tween(whip, (t) => {
      const mk = both ? inOut(t) : rush(t), tk = inOut(seg(t, both ? 0 : 0.35, 1)); mine.grow(1.15 * back(Math.min(1, t * 2.5))); theirs.grow(1.15 * back(seg(t, both ? 0.05 : 0.3, 0.7)));
      pm.lerpVectors(a, orbit(enter, 0, 0), mk); pm.y += hill(mk) * 1.2; me.rotation.y = t * 9; me.jump = 0.2 + 0.3 * t;
      pt.lerpVectors(b, orbit(enter, 0, Math.PI), tk); pt.y += hill(tk) * 0.6; you.rotation.y = -tk * 7; you.jump = 0.2 + 0.3 * tk;
    });
    audio.play('whoosh', 1); you.mood = 'slip'; const ra = me.rotation.y, rb = you.rotation.y;
    await s.tween(tour, (t) => { orbit(pm, t, 0); orbit(pt, t, Math.PI); me.rotation.y = ra + t * 11; you.rotation.y = rb + t * 11; me.jump = you.jump = 0.5; });
    const fa = pm.clone(), fb = pt.clone(), ya = me.rotation.y, yb = you.rotation.y, home = Math.ceil(ya / 6.2832) * 6.2832, homeB = Math.ceil(yb / 6.2832) * 6.2832;
    await s.tween(land, (t) => {
      const k = t * t; pm.lerpVectors(fa, endA, k); pm.y += hill(t) * 0.8; pt.lerpVectors(fb, start.copy(endB), k); pt.y += hill(t) * 0.8;
      me.rotation.y = lerp(ya, home, t); you.rotation.y = lerp(yb, homeB, t); me.jump = you.jump = 0.5 + 0.49 * t; mine.grow(1.15 * (1 - rush(seg(t, 0.5, 1)))); theirs.grow(1.15 * (1 - rush(seg(t, 0.5, 1))));
    });
    mine.end(); theirs.end(); audio.play('land');
    for (const o of [me, you]) { o.rotation.y = 0; o.bump(6); void s.tween(0.36, (t) => { o.jump = t < 1 ? 1 + t : null; }); s.puffs.burst(o.position, { count: 6, size: 0.32, speed: 3.8 }); }
    me.mood = you.mood = 'slip';
    await s.wait(0.45); me.mood = you.mood = 'idle';
  };
};
