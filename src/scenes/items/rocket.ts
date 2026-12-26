import { Vector3 } from 'three';
import { audio } from '../../core/audio';
import { clamp, lerp } from '../../core/noise';
import { hill, inOut, linear, out, yaw, type Act } from './stage';

/** Lengte van de raket, hoe hoog zijn hart boven de grond hangt, en de zitting van zijn zadel. */
const SIZE = 2.5, AXIS = 0.78, SEAT = AXIS + 0.27 * SIZE;
/** Vlieghoogte boven het pad, en de tijd per vakje van gewone lengte. */
const HIGH = 2, STEP = 0.24, TILE = 4.43;
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Turboraket: lont aan, achteroverhangen, en in één zwier vijf vakjes verder. De raket zelf gaat door tot hij knalt. */
export const raket: Act = async (s, { player }) => {
  const { actors, engine, fx, name, seat, shoot, spot, tl, world } = s.cast, a = actors[player], { tiles } = world.map.board, home = a.position.clone();
  void s.shoot(0.4, player, [{ position: home, tall: 3.4 }], 12);
  const rocket = await s.pull(player, 'raket', 1.3, `${name(player)} springt op de Turboraket`), r = rocket.position, inner = rocket.children[0], hull = rocket.getObjectByName('romp')!, flame = rocket.getObjectByName('vlam')!;
  /** Waar zijn voeten zouden staan: dat punt vliegt, en uit die beweging volgen koers, helling en vuur. */
  const foot = home.clone(), last = home.clone(), v = new Vector3(), up = new Vector3(), tail = new Vector3();
  let course = yaw(home, world.tilePos(tiles[s.tile(home)].next[0])), bank = 0, nose = 0, lean = 0, burn = 0, smoke = 0, riding = false, bob = 0;

  // De raket zwaait onder hem, hij wipt in het zadel.
  const high = r.clone(), low = home.clone().setY(home.y + AXIS), off = inner.position.clone(), turn = hull.rotation.clone(), face0 = a.rotation.y, by = wrap(course - face0), wobble0 = rocket.rotation.y; rocket.rotation.order = 'YXZ';
  a.mood = 'sit'; a.seat = 0.7; audio.play('jump', 1);
  await s.tween(0.42, (t) => {
    const k = inOut(Math.min(1, t * 1.35)); r.lerpVectors(high, low, k); const q = hill(k) * 1.5; r.x += Math.cos(course) * q; r.z -= Math.sin(course) * q;
    inner.position.copy(off).multiplyScalar(1 - k); hull.rotation.set(turn.x * (1 - k), turn.y * (1 - k), turn.z * (1 - k), 'ZYX'); rocket.scale.setScalar(lerp(1.3, SIZE, k)); rocket.rotation.y = lerp(wobble0, course, k);
    a.rotation.y = face0 + by * k; a.seat = lerp(0.7, SEAT, t) + hill(t) * 2.2;
  });
  a.seat = SEAT; a.bump(5); audio.play('land'); riding = true; bob = -0.2;
  const stop = s.each((dt, time) => {
    v.copy(foot).sub(last); last.copy(foot);
    const moved = v.length() > 0.02, k = 1 - Math.exp(-dt * 12), veer = moved ? wrap(Math.atan2(v.x, v.z) - course) : 0;
    course += veer * k; bank += (clamp(-veer * 1.5, -0.7, 0.7) - bank) * k; nose += ((moved ? -Math.atan2(v.y, Math.hypot(v.x, v.z)) * 0.8 : 0) + lean - nose) * k; bob += (Math.sin(time * 5) * 0.05 - bob) * k;
    rocket.rotation.set(nose, course, bank); r.copy(foot); r.y += AXIS + bob; flame.scale.set(1 + burn * 0.9, 1 + burn * 0.9, 1 + burn * (2.1 + 0.6 * Math.sin(time * 70)));
    if (riding) { a.rotation.copy(rocket.rotation); a.seat = SEAT; a.position.copy(r).addScaledVector(up.set(0, 1, 0).applyEuler(rocket.rotation), -AXIS); }
    if (burn > 0.5 && (smoke += dt) > 0.026) { smoke = 0; s.puffs.burst(tail.set(0, 0, -1.45).applyEuler(rocket.rotation).add(r), { count: 1, size: 0.42, speed: 0.5, up: 0.2, life: 0.5, ring: 0.06, drag: 1 }); }
  });
  // De lont sist, de raket trilt en zakt in... vasthouden!
  audio.play('roll', 0.45);
  await s.tween(0.36, (t) => { burn = 0.35 * t; lean = 0.2 * out(t); foot.set(home.x + Math.sin(t * 90) * 0.035, home.y - 0.12 * hill(t), home.z); });
  const go = () => { burn = 1; lean = -0.35; engine.kick(-5); audio.play('rocket'); a.bump(-4); s.puffs.burst(tail.set(0, 0, -1.5).applyEuler(rocket.rotation).add(r), { count: 10, size: 0.6, speed: 4.5, up: 1, life: 0.7 }); };
  /** Snelheid waarmee hij het vorige vakje verliet, in eenheden per vakje. */
  const flow = new Vector3(Math.sin(course), 0.9, Math.cos(course)).multiplyScalar(TILE * 0.7), over = new Vector3(), ahead = new Vector3();
  let waiting = true;

  return async (e) => {
    if (e.type !== 'step') return;
    const { next } = tiles[e.to], fork = e.left > 0 && next.length > 1, from = foot.clone(), end = world.tilePos(e.to), to = fork ? seat(player) : end.clone().setY(end.y + HIGH), way = from.distanceTo(to);
    if (waiting) { waiting = false; flow.copy(to).sub(from).multiplyScalar(0.75); go(); }
    over.copy(world.tilePos(next[0] ?? e.to)); ahead.copy(e.left ? over : end);
    void s.shoot(0.45, player, [{ position: foot, tall: 5 }, { position: ahead, tall: 1 }], 14);
    actors.forEach((o, i) => { if (i !== player && Math.hypot(o.position.x - end.x, o.position.z - end.z) < 2.4) void o.act('scared', 0.7); });
    // Vloeiend door naar het volgende vakje; bij een splitsing remt hij af en blijft hangen.
    const exit = fork ? to.clone().sub(from).multiplyScalar(0.2) : over.setY(over.y + HIGH).sub(from).multiplyScalar(0.5), start = flow.clone(); lean = 0;
    await s.tween(STEP * Math.max(0.7, way / TILE) * (fork ? 1.5 : 1), (t) => {
      const u = t * t, w = u * t; foot.set(0, 0, 0).addScaledVector(from, 2 * w - 3 * u + 1).addScaledVector(start, w - 2 * u + t).addScaledVector(to, 3 * u - 2 * w).addScaledVector(exit, w - u);
    }, fork ? (t) => 1 - (1 - t) ** 2 : linear);
    flow.copy(exit);
    if (fork) { burn = 0; waiting = true; foot.copy(to); void shoot(0.45); return; }
    if (e.left && next.length) return;
    // Afspringen. De raket heeft geen haast om te landen: die moet nog knallen.
    riding = false; a.rotation.set(0, course, 0, 'XYZ'); a.position.copy(foot); a.mood = 'idle'; a.seat = 0.55; lean = -0.9;
    const sky = new Vector3(end.x + (Math.sin(course) < 0 ? -3.4 : 3.4), end.y + 5, end.z - 3), leave = foot.clone(), color = a.def.color;
    void tl.tween(0.62, (t) => { s.arc(foot, leave, sky, 0, t); foot.x += Math.sin(t * 9) * 0.7 * hill(t); }, inOut).then(() => {
      stop(); rocket.removeFromParent(); audio.play('firework', 0); fx.ripple(r, color, 6, 0.5, true);
      for (const [n, speed, size, c] of [[14, 8.5, 0.24, color], [9, 5, 0.2, 0xf7efe0], [6, 2.4, 0.17, 0xffffff]] as const) s.drops.splash(r, { count: n, color: c, size, speed, up: 1, life: 0.85, fall: 7, drag: 2.4, flower: engine.camera.quaternion });
    });
    const land = spot(player, e.to); void s.shoot(0.5, player, [{ position: land }, { position: sky, tall: 0.6 }]);
    await a.leap(tl, { to: land, height: 1.5, crouch: 0.01, air: 0.5, flip: s.calm ? 0 : 1, yaw: 0.2 });
    s.puffs.burst(land, { count: 6, size: 0.32, speed: 3.8 });
  };
};
