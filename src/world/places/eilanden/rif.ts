import { Color, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { WHITE, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { CORAL } from './huis';
import { along } from './ritme';
import { Shaper, type Skin } from './shaper';
import { wet } from './wet';

const FISH = 16, INK = new Color(0x141a33);

/**
 * School die in een liggende acht onder de steiger door zwemt, met de kruising precies onder de planken. Elke vis is van boven gezien breed en plat:
 * vanaf het pad zie je alleen zijn rug. Het nummer van de vis zit in `sway`.
 */
function school() {
  const j = new Shaper(), white = new Color(WHITE), fin = new Color(CORAL), own = [new Color(YELLOW), new Color(0xff9a3c)];
  const wide = (s: number) => 0.27 * Math.sin(Math.PI * Math.min(1, s ** 0.72)) ** 0.8, body: Skin = (s, a) => V(Math.cos(a) * wide(s), Math.sin(a) * wide(s) * 0.7, 0.5 - s);
  for (let n = 0; n < FISH; n++) {
    j.limb = () => n; const c = own[n % 2];
    for (const [from, to, hue] of [[0, 0.3, c], [0.3, 0.42, white], [0.42, 0.68, c], [0.68, 0.78, white], [0.78, 1, c]] as const) j.skin(body, from ? 2 : 4, 10, hue, { from, to, side: -1 });
    for (const s of [-1, 1]) { j.blade(V(s * 0.02, 0, -0.42), V(s * 0.62, 0, -1), V(0, 1, 0), 0.42, 0.1, () => fin, { n: 3, cup: 0, taper: -0.3 }); j.blade(V(s * 0.2, 0, 0.12), V(s, 0, -0.7), V(0, 1, 0), 0.26, 0.08, () => fin, { n: 2, cup: 0 }); j.blob(V(s * 0.15, 0.1, 0.32), 0.045, () => INK, { n: 4, m: 6 }); }
  }
  return j.build();
}
/** Elke vis volgt de acht een eindje achter de vorige, met zijn eigen plek in de school en een zwiepende staart. */
const SWIM = `float n = sway, r1 = fract(n*.618+.13), r2 = fract(n*.371+.41), f = uTime*.19-n*.052-r1*.05, w = sin(uTime*(7.+r2*2.)+n*2.4+transformed.z*2.6)*(.5-transformed.z)*.16;
  vec2 way = normalize(vec2(5.6*cos(f), 5.2*cos(2.*f))), at = vec2(5.6*sin(f), 2.6*sin(2.*f))+vec2(-way.y, way.x)*(r2-.5)*1.7;
  // Een kwartslag gedraaid, zodat de acht dwars op de steiger ligt.
  way = mat2(.70,.71,-.71,.70)*way; at = mat2(.70,.71,-.71,.70)*at; vec3 q = transformed*(.95+.3*r1); q.x += w;
  transformed = vec3(at.x+way.y*q.x+way.x*q.z, q.y-.32-.3*r2-.06*sin(uTime*.9+n), at.y-way.x*q.x+way.y*q.z);
  vWN = vec3(way.y*normal.x+way.x*normal.z, normal.y, way.y*normal.z-way.x*normal.x); vNormal = normalize(normalMatrix*vWN);`;

/** Rog: een vliegend tapijt met een lachende buik, die je alleen ziet als hij uit het water springt. In `sway` zit hoe ver een punt op de vleugel zit. */
function ray() {
  const j = new Shaper(), back = new Color(0x2a4fb0), pale = new Color(0x9cc8ff), belly = new Color(0xfff6e6); j.limb = (p) => Math.min(1, Math.max(0, (Math.abs(p.x) - 0.35) / 1.25));
  // Breedte langs het lijf: een spitse neus, wijde vleugels en een smalle stuit
  const reach = (s: number) => 1.62 * Math.sin(Math.PI * s ** 0.8) ** 1.35 + 0.16 * Math.sin(Math.PI * s), half = (up: number): Skin => (s, a) => { const x = -Math.cos(a), k = reach(s), t = Math.sqrt(Math.max(0, 1 - x * x)); return V(x * k, up * (0.05 + 0.26 * t ** 1.4 * Math.exp(-((x * k) ** 2) * 1.6)) * Math.min(1, Math.sin(Math.PI * s) * 3) * t, 0.95 - s * 1.9 - Math.abs(x * k) * 0.28); };
  j.skin(half(1), 16, 22, back, { arc: [0, Math.PI], side: -1 }); j.skin(half(-1), 16, 22, belly, { arc: [0, Math.PI], side: 1 });
  for (const [s, a, r] of [[0.42, 0.95, 0.1], [0.42, Math.PI - 0.95, 0.1], [0.58, 1.25, 0.07], [0.58, Math.PI - 1.25, 0.07]] as const) j.plate(half(1), s, a, r * 0.62, r * 1.5, 0.015, pale, { side: -1, square: 2, m: 14 });
  j.tube((t) => V(0, 0.05 - t * 0.03, -0.85 - t * 1.35), (t) => 0.075 * (1 - t) + 0.018, () => back, 7, 8);
  for (const s of [-1, 1]) { j.blob(V(s * 0.27, 0.25, 0.42), 0.12, () => back, { n: 7, m: 10 }); j.blob(V(s * 0.31, 0.3, 0.49), 0.06, () => INK, { n: 5, m: 8 }); j.blob(V(s * 0.17, -0.2, 0.42), 0.045, () => INK, { n: 5, m: 7 }); }
  j.tube((t) => V((t - 0.5) * 0.44, -0.25 + 0.02 * Math.sin(t * Math.PI), 0.24 - 0.12 * Math.sin(t * Math.PI)), () => 0.028, () => INK, 8, 6);
  return j.build();
}
const FLAP = `float up = sin(uTime*2.1-transformed.z*.8-sway*1.3)*uBeat; transformed.y += sway*sway*up*.62; vWN = normalize(vec3(-sign(transformed.x)*sway*up*.7, 1., 0.)*sign(normal.y)+normal*.9); vNormal = normalize(normalMatrix*vWN);`;

/** Leven onder de rifsteiger: een school die eronderdoor trekt, en een rog die af en toe de lucht in moet. */
export function buildRif(kit: Kit) {
  const reef = kit.place(-35.2, 7.9, 6.4, { y: 0 }), shoal = new Mesh(school(), wet(kit.terrain, { vertex: 'attribute float sway;', pose: SWIM, sight: 3.6, tint: 0.14 }));
  shoal.position.set(-35.2, 0, 7.9); shoal.frustumCulled = false; reef.detail(shoal, 70);

  const LOOP = { x: -41.4, z: 4.4, long: 4.5, short: 2.1, turn: 0.905 }, LAP = 30, p = kit.place(LOOP.x, LOOP.z, 6, { y: 0.8 }), beat = { value: 1 };
  const manta = new Mesh(ray(), wet(kit.terrain, { vertex: 'attribute float sway; uniform float uBeat;', pose: FLAP, uniforms: { uBeat: beat }, sight: 2.6 })); p.detail(manta, 75);
  const at = (a: number) => { const x = Math.cos(a) * LOOP.long, z = Math.sin(a) * LOOP.short, c = Math.cos(LOOP.turn), n = Math.sin(LOOP.turn); return V(LOOP.x + x * c + z * n, 0, LOOP.z - x * n + z * c); };
  let wasUp = false;
  p.animate((_, time) => {
    // Twee keer per ronde: eerst dieper en stiller, dan met een klap van de vleugels eruit, en plat op zijn buik terug
    const half = LAP / 2, t = time % half, leap = reducedMotion() ? 0 : Math.max(0, 1 - ((t - 4.55) / 0.55) ** 2), rush = along([[0, 0], [3.2, -0.3], [4.0, -0.32], [5.2, 0.34], [6.4, 0.1], [half, 0]], t), a = (Math.floor(time / half) + (t + rush * 2) / half) * Math.PI - 0.55;
    const deep = along([[0, -0.42], [2.8, -0.42], [3.7, -0.95], [4.0, -0.3], [5.1, -0.3], [5.5, -0.8], [7.5, -0.42], [half, -0.42]], t), here = at(a), next = at(a + 0.03);
    manta.position.set(here.x, deep + leap * 2.3, here.z); beat.value = along([[0, 0.55], [2.8, 0.5], [3.7, 0.15], [4.0, 1.5], [4.6, 0.4], [5.1, 0.9], [5.6, 0.1], [7, 0.55], [half, 0.55]], t);
    const climb = leap > 0 ? -Math.max(-1, Math.min(1, (t - 4.55) / 0.55)) : 0; manta.rotation.set(-climb * 0.75, Math.atan2(next.x - here.x, next.z - here.z), 0.16, 'YXZ');
    const up = manta.position.y > 0.15; if (up !== wasUp) kit.puffs.burst(here.setY(0.1), up ? { count: 6, size: 0.3, speed: 1.6, up: 2.4, life: 0.6 } : { count: 11, size: 0.46, speed: 3.4, up: 2.2, life: 0.7, ring: 0.8 }); wasUp = up;
  });
}
