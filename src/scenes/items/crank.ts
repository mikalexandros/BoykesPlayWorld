import { Vector3 } from 'three';
import { audio } from '../../core/audio';
import { lerp } from '../../core/noise';
import { inOut, type Act } from './stage';

/** Toverslinger: de held gooit hem op de naaf van het rad. Daarna doet het rad precies wat hij zegt. */
export const slinger: Act = async (s, { player, target }) => {
  const { engine, name, wheel } = s.cast, crank = await s.pull(player, 'slinger', 1.6, `${name(player)} slingert het rad zelf: ${target ?? ''}`), from = crank.position.clone(), to = new Vector3();
  audio.play('whoosh', 1);
  await s.tween(0.42, (t) => { wheel.getWorldPosition(to); s.arc(crank.position, from, to, 1.4, inOut(t)); crank.quaternion.slerp(engine.camera.quaternion, t); crank.scale.setScalar(lerp(1.6, 1.2, t)); });
  audio.play('land'); s.hit(crank.position, 0.6, 2); crank.removeFromParent();
};
