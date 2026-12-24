import { Vector3 } from 'three';
import { audio } from '../../core/audio';
import { live } from '../wheel/enamel';
import { hill, rush, type Act } from './stage';

/** Waar het rad de slinger oppakt: vlak voor de lens, en die plek draait met de schijf mee. */
const HANDOVER = new Vector3(-0.9, -0.7, 2.6), AXLE = new Vector3(0, 0, 1);

/** Toverslinger: opwinden, en met een grote zwaai langs de camera naar het rad. Daar klikt hij op de naaf, en de volgende worp is voor hem. */
export const slinger: Act = async (s, { player }) => {
  const { cast: { actors, engine: { camera }, name, tl, wheel }, p } = s, a = actors[player], crank = await s.pull(player, 'slinger', 2, `${name(player)} zet de Toverslinger op het rad`), from = crank.position.clone();
  const arm = crank.getObjectByName('arm')!; audio.play('roll', 0.3); a.mood = 'ready';
  await s.tween(0.34, (t) => { arm.rotation.z = -t * t * 12.57; crank.rotation.z = Math.sin(t * 40) * 0.06 * t; crank.position.y = from.y - 0.25 * hill(t); });
  audio.play('whoosh', 1); void a.leap(tl, { height: 0.8, crouch: 0.03, air: 0.36, spin: s.calm ? 0 : 1, yaw: 0 });
  const flight = s.tween(0.36, (t) => { crank.position.lerpVectors(from, wheel.localToWorld(p.copy(HANDOVER).applyAxisAngle(AXLE, live.turn.value)), rush(t) * 0.6 + t * 0.4); crank.position.y += hill(t) * 1.8; crank.quaternion.slerp(camera.quaternion, t); crank.scale.setScalar(2 - 0.9 * t); });
  await s.wait(0.24);
  await Promise.all([flight.then(() => crank.removeFromParent()), wheel.crank(tl)]);
  a.mood = 'idle';
};
