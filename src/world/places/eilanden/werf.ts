import { Color, Mesh } from 'three';
import { reducedMotion } from '../../../core/settings';
import type { Kit } from '../../kit';
import { clay, MAT } from '../../materials';
import { BEAM, board, bowl, deck, enamel, lampion, pole, WHITE, WOOD, YELLOW } from '../../props';
import { V } from '../../sculpt';
import { Print, rounded, spot, type Fit } from '../../stationKit';
import { CHALK, COBALT, CORAL, stilt } from './huis';
import { Rhythm } from './ritme';
import { loft, Shaper, type Rib, type Skin } from './shaper';
import { wet } from './wet';

/** Omgekeerde romp: z is de lengte met de boeg naar voren, de kiel ligt bovenop. */
const RIBS: readonly Rib[] = [[-1.72, 0, 0.02, 0.02, 0], [-1.7, 0, 0.6, 0.62, 0], [-1.45, 0, 0.8, 0.86, 0], [-0.7, 0, 0.93, 0.96, 0], [0.2, 0, 0.93, 0.96, 0], [0.95, 0, 0.7, 0.86, 0], [1.5, 0, 0.32, 0.7, 0], [1.86, 0, 0.02, 0.5, 0]];
const HULL = loft(RIBS, 2.5), DECK = 2.25, WHARF: Fit = { x: -14.0, y: DECK, z: -4.1, ry: 0.1 }, BOAT: Fit = { x: -0.05, y: 0.66, z: -0.35, ry: Math.PI / 2 - 0.06 }, SIGN: Fit = { x: -0.6, y: 0.52, z: 1.24, rx: -0.3 };

/** De boot ligt op zijn kop op de werf en is op de achterste helft na klaar. */
function hull(j: Shaper) {
  // De rand van de verf is met een bezem getrokken: rafelig, en nergens recht
  const edge = (a: number) => 0.36 + 0.035 * Math.sin(a * 7) + 0.022 * Math.sin(a * 17 + 1), half = { arc: [0, Math.PI] as const };
  const bare: Skin = (s, a) => HULL(edge(a) * s, a), wetPaint: Skin = (s, a) => HULL(edge(a) + (1 - edge(a)) * s, a);
  j.skin(bare, 9, 30, new Color(CHALK), half); j.skin(wetPaint, 14, 30, new Color(COBALT), half);
  for (const [a, from, to, hex] of [[Math.PI / 2, 0.06, 0.36, CORAL], [Math.PI / 2, 0.36, 0.99, WHITE]] as const) j.tube((t) => HULL(from + (to - from) * t, a).add(V(0, 0.03, 0)), () => 0.075, () => new Color(hex), 12, 8);
  for (const a of [0, Math.PI]) j.tube((t) => HULL(0.03 + 0.955 * t, a), () => 0.075, () => new Color(WHITE), 20, 8);
  // Gat waar 'zinkt nooit' boven staat, met geknakte planken eromheen
  j.plate(HULL, 0.62, Math.PI - 0.62, 0.115, 0.36, 0.02, new Color(0x23202e), { square: 2, m: 18 });
  for (let i = 0; i < 9; i++) { const f = i / 9 * Math.PI * 2 + 0.2, k = i % 2 ? 1.0 : 1.12; j.plate(HULL, 0.62 + Math.cos(f) * 0.115 * k, Math.PI - 0.62 + Math.sin(f) * 0.36 * k, 0.026, 0.115, 0.06, new Color(i % 3 ? 0xe9c08a : 0xf6d7a8), { square: 3, m: 8, turn: f + 0.3 }); }
}

/** Botenwerf aan de inham: een kokko verft de boot met een bezem, en wie goed kijkt ziet waarom die naam een grapje is. */
export function buildWerf(kit: Kit) {
  const p = kit.place(-14, -4.1, 4.2, { y: 2.6 }), j = new Shaper(), lit = new Shaper(), W = 4.6, D = 3.3;
  j.at(WHARF, () => {
    deck(j, {}, W, D); for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) stilt(j, { x: sx * (W / 2 - 0.4), y: -DECK, z: sz * (D / 2 - 0.35) }, DECK - 0.2, 0.17);
    for (const x of [-1.05, 0.95]) { j.block(0.2, 0.2, 2.1, BEAM, { x, y: 0.56, z: -0.35 }, 0.04); for (const s of [-1, 1]) for (const t of [-1, 1]) j.block(0.14, 0.62, 0.14, BEAM, { x: x + t * 0.16, y: 0.28, z: -0.35 + s * 0.8, rz: t * 0.3 }, 0.03); }
    j.at(BOAT, () => hull(j));
    // Verfpot, geknoeid blauw, en het naambord te drogen tegen een paaltje
    bowl(j, { x: 1.9, z: 0.55 }, 0.42, WOOD, COBALT); for (const [x, z, r] of [[1.35, 0.78, 0.2], [0.62, 0.95, 0.12], [1.95, 1.12, 0.14], [0.2, 0.72, 0.09]] as const) j.turned([[r, 0], [r * 0.9, 0.025], [0, 0.03]], COBALT, { x, y: 0.005, z }, 12);
    for (const x of [-1.5, 0.3]) j.block(0.14, 0.7, 0.14, BEAM, { x, y: 0.34, z: 1.1, rx: -0.22 }, 0.03); board(j, SIGN, 2.5, 0.72, COBALT, 0.1);
    pole(j, 2.5, { x: 2.1, z: -1.35 }, 0.1); lit.at(WHARF, () => lampion(j, lit, { x: 2.1, y: 2.5, z: -1.33 }, YELLOW, 0.95));
  });
  const wharf = new Mesh(j.build(), wet(kit.terrain, { lamps: [V(2.1, 2.0, -1.2).applyMatrix4(spot(WHARF))] })); wharf.castShadow = wharf.receiveShadow = true; p.add(wharf); p.detail(new Mesh(lit.build(), MAT.lamp), 60);
  const name = { x: 0, y: 0, w: 512, h: 128, draw: enamel('ZINKT NOOIT', '#2b57c9') }, sheet = new Print(512, [name]), ink = clay({ textured: true, rim: 0.2 }); ink.map = sheet.texture;
  sheet.put(name, rounded(2.36, 0.59, 0.1), spot(WHARF, SIGN, { z: 0.059 })); p.detail(new Mesh(sheet.build(), ink), 60);

  const on = (f: Fit) => V(0, 0, 0).applyMatrix4(spot(WHARF, BOAT, f)), top = HULL(0.34, Math.PI / 2), hole = HULL(0.62, Math.PI - 0.62);
  const painter = kit.life.add('kokko', { at: on({ x: top.x, y: top.y + 0.05, z: top.z }), yaw: -0.25, act: 'work', hold: 'bezem', hat: 'pet', look: 1 });
  const lodger = kit.life.add('krab', { at: on({ x: hole.x + 0.12, y: hole.y - 0.34, z: hole.z }), yaw: -0.1, scale: 0.62, look: 0, act: 'idle' });
  const own = new Rhythm(11.5, 5);
  p.animate((_, time) => {
    own.tick(time); wharf.castShadow = !kit.wide; if (reducedMotion()) return;
    // Hij verft, neemt even afstand om te kijken, en dan doet het gat iets terug
    painter.act = own.now > 6.4 && own.now < 10.4 ? 'idle' : 'work'; painter.watch = own.now > 7.6 && own.now < 10.2 ? lodger.position : null;
    if (own.hit(6.9)) { lodger.act = 'wave'; lodger.hop(0.12); }
    if (own.hit(7.9)) painter.emote('vraag', 1.5);
    if (own.hit(10.2)) lodger.act = 'idle';
  });
}
