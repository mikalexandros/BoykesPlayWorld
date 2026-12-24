import { Object3D, Vector3, type Bone } from 'three';
import { audio } from '../../core/audio';
import { clamp, lerp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { ease, Timeline } from '../../core/tween';
import { STAGE, type Kit, type Place } from '../kit';
import type { Resident, Species } from '../life';
import { KINDS } from '../life/species';
import { clay, MAT } from '../materials';
import { RED, YELLOW } from '../props';
import { DECK } from '../station';
import { Car, closedCoach, crank, FLOOR, FUNNEL, LID, locomotive, luggageVan, NEST, openCoach, SEATS, SHEET, WHISTLE, type Gear } from './cars';
import { buildHalts, START_DECK } from './halts';
import { Line, pace, RAIL } from './line';
import { buildTrack, heave, ride } from './track';
import { assemble, frame, Plates, Works } from './works';

/** De twee haltes: station Boykes in het menu, en het perronnetje bij het eerste vakje. */
export type Stop = 'station' | 'start';
/** Plek van de open wagen als de trein bij een halte staat. */
const PLATFORM: Record<Stop, readonly [x: number, z: number]> = { station: [-30.2, 57], start: [-50, 52.6] };
/** De touwbrug waar hij fluitend onderdoor gaat, en het stuk lagune dat iedereen vanaf het pad kan zien: daar rijdt hij rustig. */
const BRIDGE = [42.2, 6] as const, LAGOON = [[-80, 18], [41, 6]] as const;
/** Vóór de lange steiger wacht hij zolang daar iemand speelt: de winkelcamera staat er midden op het spoor. */
const PIER = [3, 53.2] as const;
/** Ruimte tussen twee wagens als ze rustig hangen, en hoeveel de koppeling kan geven. */
const GAP = 0.14, SLACK = 0.09;
/** Net geen wit: anders gloeit stoom als een lamp. */
const STEAM = 0xe6edf8;
const CRUISE = 8.4, STROLL = 4.8, PULL = 0.95, BRAKE = 1.25;

/**
 * De Zeetrein. Hij rijdt uit zichzelf zijn rondjes: in het menu staat hij klaar aan station Boykes, tijdens een race vertrekt hij, stopt
 * bij START en gaat weer verder. Een regisseur neemt hem over met `at`, `stop` of `drive`; wie daarna niets meer vraagt en niemand
 * laat zitten, geeft hem na een paar tellen vanzelf terug aan de machinist (of meteen, met `free`).
 *
 * Alle afstanden zijn eenheden langs de lijn, in rijrichting, gemeten aan de neus van de locomotief. Onder nul en voorbij `length` mag:
 * dat is gewoon dezelfde plek een ronde eerder of later.
 */
export class Train {
  private readonly line = new Line();
  /** Een ronde. */
  readonly length = this.line.length;
  /** Vier ankers in de open wagen, van voor naar achter: links, rechts, links, rechts. Ze kijken vooruit en staan op de wagenvloer, dus een held met `mood = 'sit'` past er op plek (0, 0, 0). */
  readonly seats: readonly Object3D[];
  /** Waar de neus stilstaat als de open wagen precies langs het perron staat. `station` komt vóór `start`. */
  readonly stops: Readonly<Record<Stop, number>>;
  private readonly cars = [new Car(5.7, [1.02, -1.18], 0.78), new Car(6.1, [2, -2], 0.44), new Car(4.7, [1.4, -1.4], 0.44), new Car(4.7, [1.4, -1.4], 0.44), new Car(4.7, [1.4, -1.4], 0.44)];
  /** Van de neus tot het midden van de open wagen. */
  private readonly back = this.cars[0].length + GAP + this.cars[1].length / 2;
  private readonly gear: Gear; private readonly place: Place;
  /** Reizigers die wuiven, en wie er in de open wagen zit zolang de spelers daar niet zitten. */
  private readonly crowd: Resident[] = []; private readonly guests: Resident[] = [];
  /** Slak reist op het dak, en onder een kokosnoot zit iemand zonder kaartje. */
  private readonly postman: Resident; private readonly stowaway: Resident; private readonly lid: Bone; private peek = 6;

  private nose = 0; private before = 0; private speed = 0; private pull = 0; private fresh = true;
  /** Per koppeling hoever hij is uitgerekt, per wagen hoe de bak op zijn veren hangt. */
  private readonly slack = this.cars.map(() => ({ x: 0, v: 0, felt: 0 })); private readonly springs = this.cars.map(() => ({ x: 0, v: 0 }));
  private ring = 0; private ringV = 0; private puff = 0; private hup = 0; private hupV = 0;
  /** Zolang dit loopt is de regisseur de baas. */
  private hired = 0; private turn = 0; private readonly own = new Timeline();
  private readonly bridge = this.line.nearest(...BRIDGE).at; private readonly pier = this.line.nearest(...PIER).at; private readonly lagoon = LAGOON.map(([x, z]) => this.line.nearest(x, z).at);
  private rest = 0; private next: Stop = 'start'; private atMenu = false; private toured = false;
  private greet = 3; private heard = 0; private readonly eye = new Vector3(0, 99, 0); private readonly v = new Vector3(); private readonly w = new Vector3();

  constructor(private readonly kit: Kit) {
    const { line, cars } = this, bones: Bone[] = [], paint = new Works(bones), lit = new Works(bones), plates = new Plates(bones, 1024, Object.values(SHEET));
    this.gear = locomotive(paint, lit, plates, cars[0]); openCoach(paint, lit, plates, cars[1]); closedCoach(paint, lit, plates, cars[2], YELLOW, RED); closedCoach(paint, lit, plates, cars[3], YELLOW, RED); this.lid = luggageVan(paint, lit, plates, cars[4]);
    const { back } = this, stop = (s: Stop) => line.nearest(...PLATFORM[s]).at + back;
    this.stops = { station: stop('station'), start: stop('start') };
    this.seats = SEATS.map(([x, z]) => { const seat = new Object3D(); seat.position.set(x, FLOOR, z); cars[1].body.add(seat); return seat; });

    const print = clay({ textured: true, rim: 0.2, colorGLSL: '' }), skeleton = frame(bones); print.map = plates.texture;
    const body = assemble(paint.build(), MAT.solid, skeleton), lamps = assemble(lit.build(), MAT.lamp, skeleton), signs = assemble(plates.build(), print, skeleton);
    body.castShadow = body.receiveShadow = signs.receiveShadow = true;
    this.place = kit.place(...PLATFORM.station, 15, { y: 2, far: 340 }); this.place.add(...cars.map((c) => c.root), body); this.place.detail(lamps, 160); this.place.detail(signs, 110);
    ride.uSpan.value = cars.reduce((sum, c) => sum + c.length + GAP, 0);
    // Het water ligt altijd in beeld en ziet dus elke keer welke camera er tekent
    buildTrack(kit, line).onBeforeRender = (_gl, _scene, camera) => { this.eye.setFromMatrixPosition(camera.matrixWorld); };
    buildHalts(kit, line, this.stops.start - back, { station: () => this.clear('station'), start: () => this.clear('start') });
    [this.postman, this.stowaway] = this.board();
    this.halt(this.stops.station);
    kit.animate((dt, time) => this.update(dt, time));
  }

  // ---------------------------------------------------------------- voor de regisseur

  /** Waar de neus nu is, binnen één ronde. */
  get distance() { return this.line.wrap(this.nose); }
  /** Zet de trein ergens neer, stil en in de plooi. */
  at(distance: number): this { this.hire(); this.halt(distance); return this; }
  /** Zet de trein stil langs een perron, met de open wagen precies voor de deur. Geeft de afstand terug, om vandaan of naartoe te rijden. */
  stop(where: Stop): number { this.at(this.stops[where]); return this.stops[where]; }
  /**
   * Rijdt in `seconds` van `from` naar `to`. Wielen, stangen, stoom, geluid en het schokken van de koppelingen volgen vanzelf uit de vaart:
   * `ease.inOut` trekt op en remt, `ease.linear` rijdt door een beeldwissel heen. Geef de tijdlijn van je scène mee: stopt die, dan stopt de rit ook.
   */
  async drive(from: number, to: number, seconds: number, easing: (t: number) => number = ease.inOut, tl: Timeline = this.own): Promise<void> {
    this.hire(); const id = this.turn; if (Math.abs(this.nose - from) > 0.01) this.halt(from);
    // Rijdt hij al op volle vaart als het beeld opent, dan hoort er geen ruk aan het begin
    this.speed = (to - from) * (easing(0.01) - easing(0)) / 0.01 / seconds * tl.speed;
    await tl.tween(seconds, (t) => { if (id !== this.turn) return; this.hire(id); this.nose = from + (to - from) * t; }, easing);
  }
  /** Lange fluit met een witte pluim. */
  whistle() {
    const from = this.cars[0].body.localToWorld(this.v.copy(WHISTLE)), far = clamp((from.distanceTo(this.eye) - 14) / 90);
    audio.play('whistle', far); this.hupV -= 1.4; this.ringV += 3;
    this.kit.puffs.burst(from, { count: 3, size: 0.42, speed: 0.4, up: 3.4, life: 0.8, ring: 0.08, drag: 2.2, color: STEAM });
    this.kit.life.react('pass', from, 16);
  }
  /** Geeft de trein terug aan de machinist, die vanaf hier verder rijdt. */
  free() { this.hired = 0; this.turn++; this.rest = 1; const ahead = (s: Stop) => this.line.wrap(this.stops[s] - this.nose - 0.5); this.next = ahead('start') < ahead('station') ? 'start' : 'station'; }
  /** Punt naast de lijn, voor een camera die meerijdt: `side` naar links in de rijrichting (bij beide perrons is dat de zeekant), `up` boven het water. */
  point(distance: number, side = 0, up = 0, out = new Vector3()): Vector3 {
    const yaw = this.line.yaw(distance); this.line.spot(distance, out);
    return out.set(out.x + Math.cos(yaw) * side, up, out.z - Math.sin(yaw) * side);
  }
  /** Waar je op het perron staat naast stoel `i`: om in te stappen op Boykes, of om op te landen bij START. */
  landing(i: number, where: Stop = 'start') { const at = this.stops[where] - this.back + SEATS[i][1]; return where === 'start' ? this.point(at, -3, START_DECK) : this.point(at, 3.1, DECK); }

  // ---------------------------------------------------------------- rijden

  private hire(id = ++this.turn) { this.turn = id; this.hired = 6; this.atMenu = false; }
  private halt(distance: number) { this.nose = this.before = distance; this.speed = this.pull = this.ring = this.ringV = this.hup = this.hupV = 0; this.fresh = true; for (const s of this.slack) s.x = s.v = s.felt = 0; for (const s of this.springs) s.x = s.v = 0; }
  /** Mag hij weg? Het sein gaat om vlak voor hij rijdt en valt terug als hij voorbij is. */
  private clear(where: Stop) { const past = this.line.wrap(this.nose - this.stops[where] + 1); return past < 30 && (past > 1.05 || this.speed > 0.02 || this.hired <= 0 && this.rest > 0 && this.rest < 1.2 && !this.atMenu); }
  /** Kijkt er iemand vanaf het stationseiland, dan staat het menu open. */
  private get watched() { const { eye } = this; return eye.y < 12 && eye.z > STAGE.z + 3 && eye.z < STAGE.z + 28 && Math.abs(eye.x - STAGE.x) < 24; }

  /** Is er iemand op de lange steiger, of in de winkel daar? */
  private get crowded() { const { eye } = this; return eye.x > -43 && eye.x < -7 && eye.z > (eye.y < 8 ? 54 : 59) && eye.z < 84 && eye.y < 26; }

  /** De machinist: wacht in het menu aan het station, en rijdt anders zijn rondes. */
  private pilot(dt: number) {
    const { line } = this;
    if (this.watched) { if (!this.atMenu) this.halt(this.stops.station); this.atMenu = true; this.toured = false; this.rest = 1.5; this.next = 'start'; return; }
    this.atMenu = false;
    if (this.rest > 0) { this.rest -= dt; if (this.rest <= 0) this.whistle(); return; }
    // Op Boykes stapt er tijdens een race niemand in: daar tuft hij langzaam langs
    const left = line.wrap(this.stops[this.next] - this.nose), { distance, lagoon: [from, to], crowded } = this, slow = distance > from && distance < to || this.next === 'station' && left < 30 && !crowded, stop = this.next === 'start';
    const ahead = line.wrap(this.pier - this.nose), room = Math.min(stop ? left : 999, crowded && ahead < 70 ? ahead : 999), speed = pace(this.speed, room, slow ? STROLL : CRUISE, PULL, BRAKE, dt), was = this.nose; this.nose += Math.min(speed * dt, room);
    if (stop && left < 0.04) { this.rest = 7; this.toured = true; this.next = 'station'; } else if (!stop && left < speed * dt * 2) this.next = 'start';
    // Vlak voor de touwbrug: kijk uit, daar loopt iemand
    const gate = line.wrap(this.bridge - 13 - was); if (gate > 0 && gate <= this.nose - was) this.whistle();
  }

  private update(dt: number, time: number) {
    this.own.update(dt);
    // Wie nog in de wagen zit, wordt niet ontvoerd
    if (this.hired > 0) { this.hired = this.seats.some((s) => s.children.length) ? 6 : this.hired - dt; if (this.hired <= 0) this.free(); } else if (dt) this.pilot(dt);
    if (dt) this.feel(Math.min(dt, 0.05));
    this.pose(time);
    if (dt) { this.steam(); this.wave(dt); this.jokes(dt); }
  }

  /** Vaart en trekkracht, en wat koppelingen, veren en bel daarvan merken. */
  private feel(dt: number) {
    const speed = this.fresh ? this.speed : (this.nose - this.before) / dt; this.fresh = false; this.before = this.nose;
    this.pull += (clamp((speed - this.speed) / dt, -14, 14) - this.pull) * (1 - Math.exp(-dt * 12)); this.speed = speed;
    // De ruk gaat van wagen tot wagen naar achteren
    let felt = this.pull;
    this.slack.forEach((s) => { s.felt += (felt - s.felt) * (1 - Math.exp(-dt * 9)); felt = s.felt; s.v += ((clamp(s.felt * 0.05, -SLACK, SLACK) - s.x) * 190 - s.v * 13) * dt; s.x += s.v * dt; });
    this.springs.forEach((s, i) => { s.v += ((clamp(-this.slack[i].felt * 0.011, -0.05, 0.05) - s.x) * 120 - s.v * 8) * dt; s.x += s.v * dt; });
    this.ringV += (-this.ring * 46 - this.ringV * 1.5 - this.pull * 2.2) * dt; this.ring = clamp(this.ring + this.ringV * dt, -1.1, 1.1);
    this.hupV += (-this.hup * 260 - this.hupV * 13) * dt; this.hup = clamp(this.hup + this.hupV * dt, -0.06, 0.06);
  }

  /** Zet elke wagen met zijn assen op de lijn. */
  private pose(time: number) {
    const { line, cars, v: a, w: b } = this, calm = reducedMotion() ? 0.3 : 1, go = clamp(Math.abs(this.speed) / 6);
    let front = this.nose;
    // Een lage camera die precies hier opduikt, zou in een wagen staan: dan rijdt de trein even onder water
    const near = this.hired <= 0 && this.eye.y < 6.5 ? line.nearest(this.eye.x, this.eye.z) : null, sunk = near && near.away < 2.8 && line.wrap(this.nose + 2 - near.at) < ride.uSpan.value + 4 ? 40 : 0;
    cars.forEach((c, i) => {
      if (i) front -= GAP + this.slack[i].x;
      const mid = front - c.length / 2, [fore, aft] = c.at, f = mid + fore, r = mid + aft;
      line.spot(f, a).y = RAIL + heave(line.wrap(f), time); line.spot(r, b).y = RAIL + heave(line.wrap(r), time);
      c.root.position.lerpVectors(b, a, -aft / (fore - aft)).y -= sunk; c.root.rotation.set(-Math.atan2(a.y - b.y, fore - aft), Math.atan2(a.x - b.x, a.z - b.z), 0, 'YXZ');
      // Slingeren op de maat van de weg, nooit op die van de klok: een trein die stilstaat, staat stil
      c.body.rotation.set(this.springs[i].x * calm, 0, Math.sin(mid * 0.83 + i) * 0.011 * go * calm); c.body.position.y = Math.max(0, Math.sin(mid * 1.6 + i * 2)) ** 6 * 0.022 * go * calm;
      for (const { bone, r: size } of c.axles) bone.rotation.x = (this.nose / size) % (Math.PI * 2);
      front -= c.length;
    });
    cars[0].body.scale.y = 1 + this.hup * calm; crank(this.gear, cars[0], this.nose / cars[0].axles[0].r); this.gear.bell.rotation.x = this.ring * calm;
    line.spot(this.nose - ride.uSpan.value / 2, this.place.center).y = 2;
    ride.uNose.value = this.distance; ride.uPace.value = go;
  }

  /** Alleen wie trekt, stoot stoom uit: twee dikke wolken per omwenteling, op de maat van de stangen. */
  private steam() {
    const beat = Math.floor(this.nose / 1.225); if (beat === this.puff) return;
    this.puff = beat; if (Math.abs(this.speed) < 0.2) return;
    const chimney = this.cars[0].body.localToWorld(this.v.copy(FUNNEL)), away = chimney.distanceTo(this.eye), work = clamp((this.pull - 0.25) / 0.7);
    if (away < 26 && !this.kit.wide) audio.play('chug', clamp(this.speed / 9));
    if (beat % 2 || work <= 0) return;
    this.hupV += 0.5 + 0.4 * work;
    this.kit.puffs.burst(chimney, { count: 2, size: 0.5 + 0.24 * work, speed: 0.4, up: 1.7 + 0.6 * work, life: 1.5, ring: 0.14, drag: 1.1, color: STEAM });
  }

  // ---------------------------------------------------------------- reizigers

  private board(): [postman: Resident, stowaway: Resident] {
    const { kit: { life }, cars: [engine, , one, two, van], seats, crowd, guests } = this, H = Math.PI / 2;
    life.add('kokko', { on: engine.body, at: [1, 2.16, -1.56], yaw: 0.5, hat: 'pet', look: 1 }); life.add('vonk', { on: engine.body, at: [-0.96, 2.1, -1.62], yaw: -0.9, look: 2 });
    const inside: readonly (readonly [Car, Species, side: number, z: number, look: number])[] = [[one, 'schaap', 1, 1.26, 0], [one, 'pinguin', 1, -1.26, 1], [one, 'mol', -1, 1.26, 0], [one, 'krab', -1, 0, 1], [two, 'zaadje', 1, 0, 0], [two, 'zeehond', 1, -1.26, 1], [two, 'toekan', -1, 1.26, 0], [two, 'kokko', -1, -1.26, 3]];
    // Iedereen staat op zijn tenen of op een bankje: alle hoofden net onder het gordijntje
    for (const [car, who, side, z, look] of inside) crowd.push(life.add(who, { on: car.body, at: [side * 0.8, (who === 'krab' ? 2.84 : 2.98) - (KINDS[who]?.tall ?? 1.16), z], yaw: side * H, look }));
    for (const [i, who, look, hat] of [[0, 'kokko', 2, 'strohoed'], [1, 'krab', 0, 'geen'], [3, 'pinguin', 2, 'feestmuts']] as const) guests.push(life.add(who, { on: seats[i], at: [0, 0.55, 0.08], act: 'sit', look, hat }));
    return [life.add('slak', { on: two.body, at: [0, 4.05, 0.08], look: 1, hat: 'pet' }), life.add('mol', { on: van.body, at: NEST, look: 2, busy: true, yaw: -0.7 })];
  }

  /** Slak duikt zijn huisje in als de brug eraan komt. De verstekeling gluurt onder zijn kokosnoot vandaan, kijkt rond en zakt weer weg. */
  private jokes(dt: number) {
    const { postman, stowaway, lid } = this, under = this.line.wrap(this.nose - this.bridge); postman.act = under > this.length - 9 || under < 25 ? 'sleep' : 'idle';
    if ((this.peek -= dt) < 0) this.peek = lerp(9, 16, Math.random());
    const t = 3.4 - this.peek, up = t < 0 ? 0 : t < 2.9 ? ease.back(clamp(t / 0.45)) : 1 - ease.out(clamp((t - 2.9) / 0.2));
    stowaway.visible = up > 0; stowaway.position.y = NEST.y + up * 1.12; lid.position.y = LID + up * 0.62; lid.rotation.z = up * 0.24;
  }

  /** Af en toe zwaait er iemand uit het raam, en wie langs het water staat kijkt om als de trein voorbijkomt. */
  private wave(dt: number) {
    const taken = this.atMenu || !this.toured || this.seats.some((s) => s.children.length);
    for (const g of this.guests) g.visible = !taken;
    if (this.kit.wide || (this.greet -= dt) > 0) return;
    this.greet = lerp(1.6, 3.4, Math.random());
    const engine = this.cars[0].root.position; if (engine.distanceTo(this.eye) > 60) return;
    const free = taken ? this.crowd : [...this.crowd, ...this.guests], who = free[Math.floor(Math.random() * free.length)], act = who.act;
    if (act !== 'wave') { who.act = 'wave'; void this.own.wait(2.4).then(() => { who.act = act; }); }
    if (Math.abs(this.speed) > 1 && (this.heard = (this.heard + 1) % 2) === 0) this.kit.life.react('pass', engine, 11);
  }
}
