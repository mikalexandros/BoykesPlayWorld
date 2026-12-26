import { Group, Mesh, PlaneGeometry, ShaderMaterial, type BufferGeometry, type PerspectiveCamera } from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { ease, type Timeline } from '../core/tween';
import { TILE_WHEELS, type WheelKind } from '../game/wheel';
import { TAU } from '../world/goods/toy';
import { ENAMEL, LAMPS, live, PEG, PIN, PIVOT, RIM } from './wheel/enamel';
import { wheelCrank, wheelModel } from './wheel/model';
import { CRANK, cranked, GRIP, journey, landing, Rotor, SNAP, SPIN, Spring, turned, WAY } from './wheel/run';

/** Tekenvolgorde: na alles wat bij de wereld hoort. De schaduw wist eerst de diepte, dus palmen en rotsen snijden nooit door het rad. */
const ORDER = 50;
/** Zo diep onder de naaf staat de voet van de paal, waar het hele rad om zwaait. Dat is op elk scherm buiten beeld. */
const FOOT = 2.6;
/** Afstand van het draaipunt van de klepel tot de pinnen, en hoe breed blad en pin daar samen half zijn. */
const ARM = PIVOT - PIN, WIDE = PEG + 0.044;

/** Zachte inktschaduw onder hoepel, naambord en paal, zoals onder de kaartjes. */
const SHADOW = new ShaderMaterial({
  transparent: true, depthWrite: false,
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix*modelViewMatrix*vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec2 vP;
    float box(vec2 p, vec2 b){ vec2 q = abs(p) - b; return length(max(q, 0.)) + min(max(q.x, q.y), 0.); }
    void main(){ vec2 p = vP - vec2(.045, -.085);
      float d = min(min(length(p) - ${(RIM + 0.035).toFixed(3)}, length(p - vec2(0., 1.29)) - .19), min(box(p + vec2(0., 1.265), vec2(.36, .09)) - .07, box(p + vec2(0., 2.3), vec2(.1, 1.1)) - .03));
      float a = .42*(1. - smoothstep(-.04, .17, d)); if (a < .004) discard; gl_FragColor = vec4(.0123, .0242, .0865, a);
      #include <colorspace_fragment>
    }`,
});
const sheet = new PlaneGeometry(3.4, 4.6).translate(0, -0.5, 0);

/** Verder naar links dan dit (buiging per eenheid lengte) kan de klepel niet met een pin op `x` naast het midden. */
const shove = (x: number) => Math.asin(clamp((x + WIDE) / ARM, -0.9, 0.9)) / ARM;

/** Alles wat bij één van de drie raden hoort. */
interface Face { kind: WheelKind; slots: number; way: 1 | -1; disc: Group; still: Group; prize: Mesh; leaf: Mesh }

/** Het festivalrad op zijn paal, in drie uitvoeringen: blauw, goud en rood. Er is er altijd hoogstens één te zien. Hangt voor de camera, zodat het nergens achter een palm of rots verdwijnt. */
export class Wheel extends Group {
  /** Een pin schiet onder de klepel door; `force` is 0-1. */
  onTick: (force: number) => void = () => {};
  private body = new Group(); private faces: Face[]; private face!: Face; private arm: Mesh;
  private camera: PerspectiveCamera | null = null; private lens = 0;
  /** Zo ver moet het rad omzwaaien om buiten beeld te zijn. */
  private away = 1.25;
  private mode: 'idle' | 'spin' | 'rest' = 'idle';
  private rotor = new Rotor(); private last = 0; private pushed = 0;
  /** Vak dat nu onder de klepel zit: een pin telt pas als hij losschiet. */
  private gate = 0; private quiet = 0;
  private leaf = new Spring(1300, 13); private sway = new Spring(230, 9); private nod = new Spring(260, 9); private star = new Spring(420, 19);
  /** Zolang de binnenkomst het rad vasthoudt, veert het nog niet. */
  private held = false; private power = 0; private chase = 0; private age = 0; private won = -1; private stamped = false; private cranking = false;
  /** Hoe lang het rad al niets doet, voor het zetje dat het zichzelf geeft. */
  private wait = 0;
  /** Zoveel beelden staat het rad onzichtbaar klein in beeld, zodat de shaders klaarstaan vóór de eerste beurt. */
  private warm = 3;

  /** Hoek van één vak, en de afstand tussen twee pinnen. */
  private slice = 1; private pitch = 1;

  /** `numbers` geeft per rad de getallen, in de volgorde waarin ze erop staan. Elk getal heeft een even groot vak. */
  constructor(numbers: Record<WheelKind, readonly number[]>) {
    super();
    const mesh = (g: BufferGeometry) => { const m = new Mesh(g, ENAMEL); m.renderOrder = ORDER + 1; m.frustumCulled = false; return m; };
    const shadow = new Mesh(sheet, SHADOW); shadow.position.z = -0.2; shadow.renderOrder = ORDER; shadow.frustumCulled = false; shadow.onBeforeRender = (gl) => gl.clearDepth();
    const all = new Group(); all.position.y = FOOT; all.add(shadow); this.arm = mesh(wheelCrank());
    this.faces = (['blauw', ...TILE_WHEELS] as const).map((kind) => {
      const { disc, frame, flap, prize } = wheelModel(kind, numbers[kind]), own: Face = { kind, slots: numbers[kind].length, way: WAY[kind], disc: new Group(), still: new Group(), prize: mesh(prize), leaf: mesh(flap) };
      own.leaf.position.y = PIVOT; own.disc.add(mesh(disc), own.prize); own.still.add(mesh(frame), own.leaf); all.add(own.disc, own.still);
      return own;
    });
    this.body.position.y = -FOOT; this.body.add(all); this.add(this.body); this.body.scale.setScalar(0.001); this.take('blauw');
    // Bij het opwarmen gaan ze alle drie één keer langs de videokaart
    for (const f of this.faces) f.disc.visible = f.still.visible = true;
  }

  /** Hangt het rad van deze soort aan de paal. */
  private take(kind: WheelKind) {
    for (const f of this.faces) if (f.disc.visible = f.still.visible = f.kind === kind) this.face = f;
    const { slots, way, disc } = this.face; this.slice = TAU / slots; this.pitch = PIN * this.slice; live.slice.value = way * this.slice; disc.add(this.arm);
    this.rotor.at = this.last = this.gate = Math.floor(Math.random() * slots); this.rotor.speed = this.pushed = 0; this.clearPrize();
  }

  /** Aanroepen bij elke schermmaat. */
  layout(camera: PerspectiveCamera) {
    this.camera = camera; this.lens = camera.fov;
    const d = 8, h = 2 * d * Math.tan(camera.fov * Math.PI / 360), a = camera.aspect;
    // Maten als deel van de schermhoogte. De knoppen rechtsboven hebben een vaste maat: op lage schermen wordt het rad kleiner en schuift het eronder.
    const tall = a < 1.15, [s, far, y] = tall ? [Math.min(0.385 * a, 0.2), 0, -0.035] : innerHeight <= 520 ? [Math.min(0.29, 0.17 * a), 0.8, -0.08] : innerHeight <= 660 ? [Math.min(0.27, 0.17 * a), 0.62, -0.03] : innerHeight <= 800 ? [Math.min(0.26, 0.17 * a), 0.62, 0.005] : [Math.min(0.28, 0.17 * a), 0.62, 0.035];
    // Staand hangt het in het midden. Opzij vertekent het beeld: hoe verder naar rechts, hoe breder de hoepel, en die moet er net helemaal op.
    const x = tall ? 0 : Math.min(far, a / 2 - 0.4, (a / 2 - 0.022 - 1.2 * s) / (1 + 0.33 * s));
    this.away = tall ? 1.5 : 1.25; this.position.set(x * h, y * h, -d); this.scale.setScalar(s * h);
    // Naar de camera gekeerd, op een kleine draai na waardoor je de dikte ziet
    this.rotation.set(Math.atan(y * h / d) - 0.05, -Math.atan(x * h / d) * 0.8, 0);
  }

  /** Verborgen zolang de kaart open is; het draaien loopt gewoon door. */
  cover(on: boolean) { this.body.visible = !on; }

  private clearPrize() {
    this.won = -1; this.stamped = false; live.lift.value = live.dim.value = 0; live.burst.value = 1; this.star.rest(); this.face.prize.visible = this.arm.visible = this.cranking = false;
  }

  /** Zwaait op zijn paal het beeld in, slaat tegen zijn aanslag en veert uit; de schijf rolt nog een paar pinnen door. */
  async appear(tl: Timeline, kind: WheelKind = 'blauw') {
    if (this.visible && !this.warm && this.mode === 'idle' && this.face.kind === kind) return; // hij hangt er al
    const calm = reducedMotion(); let landed = false;
    this.warm = 0; this.mode = 'idle'; this.take(kind); this.age = this.power = 0; this.sway.rest(); this.nod.rest(); this.leaf.rest(); this.visible = true; this.body.scale.setScalar(calm ? 0.001 : 1);
    if (calm) { await tl.tween(0.2, (t) => this.body.scale.setScalar(Math.max(0.001, t)), ease.out); return; }
    this.held = true; this.sway.x = this.body.rotation.z = -this.away; this.rotor.speed = 9;
    await tl.tween(0.5, (t) => {
      const u = Math.min(1, t / 0.68);
      if (u < 1) this.sway.x = -this.away * (1 - u ** 1.2);
      else if (!landed) { landed = true; this.held = false; this.sway.x = 0; this.sway.v = 1.9; this.nod.v = -1.1; this.onTick(1); }
    }, ease.linear);
  }

  /** Schuift de slinger op de naaf. De eerstvolgende `spin` wordt ermee gedraaid en stopt precies midden in het vak. */
  async crank(tl: Timeline) {
    const { arm } = this, calm = reducedMotion(), rest = -0.75 - this.face.disc.rotation.z; this.cranking = arm.visible = true; arm.scale.setScalar(0.01); this.wait = 0;
    // Van dichtbij de camera schroevend naar de naaf, met de arm klaar om naar beneden te halen; daar klikt hij vast
    await tl.tween(calm ? 0.25 : 0.55, (t) => { const u = (1 - t) ** 2; arm.position.set(-0.9 * u, -0.7 * u, 0.15 + 2.6 * u); arm.rotation.set(-0.5 * u, 0.7 * u, rest + (calm ? 0 : 5 * (1 - t))); arm.scale.setScalar(0.76 * Math.min(1, t * 3 + 0.01)); }, ease.linear);
    this.nod.v = calm ? 0 : -1.6; this.onTick(1);
    await tl.wait(0.25);
  }

  /** Draait en komt tot stilstand op vak `slot` (plek in de getallen van dit rad). Klaar op het moment dat de stempel valt. */
  async spin(tl: Timeline, slot: number) {
    const calm = reducedMotion(), { rotor, face: { slots, way, prize } } = this, from = rotor.at; this.mode = 'spin'; this.age = 0;
    const to = landing(from, slot, calm ? 3 : this.cranking ? 8 : 17, slots), at = calm ? (t: number) => lerp(from, to, ease.inOut(t)) : this.cranking ? cranked(from, to, slots) : journey(from, to, Math.random() < 0.3);
    // De slinger zit op een ratel: hij haalt terug tot hij na de laatste slag recht naar beneden hangt, vrij van het gekozen vak
    const held = this.arm.rotation.z, reach = (((Math.PI + to * this.slice - held) % TAU) + TAU) % TAU;
    await tl.tween(calm ? 1.4 : this.cranking ? CRANK : SPIN, (t) => { rotor.at = at(t); if (this.cranking) this.arm.rotation.z = held + reach * smoothstep(0, GRIP, t); }, ease.linear);
    // Uitschommelen met de echte vaart van het laatste stukje: bij doorspoelen lijkt die per beeld veel hoger, en dan zou hij over de drempel vliegen
    rotor.speed = (at(1) - at(0.99)) / (0.01 * SPIN);
    this.mode = 'rest'; this.won = live.win.value = slot; this.age = 0; prize.visible = true; prize.rotation.z = -way * slot * this.slice;
    // Het vak komt los, hangt even in de lucht en valt als een stempel
    await tl.tween(calm ? 0.3 : 0.72, (t) => {
      live.dim.value = smoothstep(0, 0.4, t);
      live.lift.value = calm ? t : t < 0.84 ? 1.55 * ease.back(Math.min(1, t / 0.45)) + 0.35 * t : lerp(1.844, 0.75, ((t - 0.84) / 0.16) ** 2);
    }, calm ? ease.out : ease.linear);
    this.stamped = true; this.age = 0;
    if (calm) { this.star.x = 1; live.lift.value = 1; } else { live.burst.value = 0; this.nod.v = -1.5; this.sway.v += 0.5 * way; this.star.x = 0.45; this.star.v = 6; }
  }

  /** Buigt even door en zwaait dan het beeld uit. */
  async hide(tl: Timeline) {
    const calm = reducedMotion(), from = this.sway.x; this.held = true;
    await tl.tween(calm ? 0.2 : 0.26, (t) => { if (calm) this.body.scale.setScalar(Math.max(0.001, 1 - t)); else this.sway.x = from + 0.075 * Math.sin(Math.min(1, t * 2.4) * Math.PI) - this.away * t ** 2.6; }, ease.linear);
    this.held = this.visible = false; this.mode = 'idle'; this.sway.rest(); this.clearPrize();
  }

  update(dt: number, time: number) {
    if (!this.visible || dt <= 0) return;
    if (this.warm && !--this.warm) { this.visible = false; this.take(this.face.kind); return; }
    if (this.camera && this.camera.fov !== this.lens) this.layout(this.camera);
    const { rotor, sway, nod, leaf, star, body, face: { slots, way, disc } } = this, calm = reducedMotion(); this.age += dt; this.quiet -= dt;
    if (this.mode === 'idle' && !calm && !this.cranking) this.invite(dt);
    if (this.mode === 'spin') rotor.speed = (rotor.at - this.last) / dt; else rotor.step(dt);
    this.flick(dt);
    this.last = rotor.at; disc.rotation.z = live.turn.value = turned(rotor.at, slots, way); live.bend.value = way * leaf.x;
    // De paal vangt de vaart van de schijf op: hij helt tegen elke zet en elke pin in
    const push = clamp(rotor.speed, -20, 20); sway.v += (push - this.pushed) * 0.07 * way; this.pushed = push;
    if (!this.held) sway.step(dt);
    nod.step(dt);
    // In volle vaart keert het rad zich iets af, zodat je de dikte van de hoepel ziet
    const rush = this.mode === 'spin' && !calm ? smoothstep(4, 15, rotor.speed) : 0; this.power += (rush - this.power) * (1 - Math.exp(-dt * 6));
    body.rotation.set(nod.x - 0.03 * this.power, 0.1 * this.power * way, sway.x);
    if (this.stamped && !calm) { star.step(dt, 1); live.burst.value = Math.min(1, live.burst.value + dt / 0.42); live.lift.value += (1 - live.lift.value) * (1 - Math.exp(-dt * 16)); }
    live.star.value = Math.max(0.001, star.x);
    this.shine(dt, time);
  }

  /** In rust geeft het rad zichzelf af en toe een zetje: even terug, en dan één vak verder. */
  private invite(dt: number) {
    const before = this.wait; this.wait += dt;
    if (this.age < 1.6) this.wait = 0;
    else if (before < 1 && this.wait >= 1) this.rotor.speed -= 2.4;
    else if (before < 1.3 && this.wait >= 1.3) { this.rotor.speed += 5; this.sway.v -= 0.12 * this.face.way; }
    else if (this.wait > 4.2) this.wait = 0;
  }

  /** De klepel veert: een pin duwt hem opzij tot hij eronderdoor schiet, daarna slaat hij terug en trilt uit. */
  private flick(dt: number) {
    const { leaf } = this, n = Math.max(1, Math.ceil(dt * 240)), h = dt / n;
    for (let i = 1; i <= n; i++) {
      const at = lerp(this.last, this.rotor.at, i / n);
      while (at - this.gate - 0.5 > SNAP) { this.gate++; this.snap(1); }
      while (at - this.gate + 0.5 < -SNAP) { this.gate--; this.snap(-1); }
      leaf.step(h);
      const next = shove((at - this.gate - 0.5) * this.pitch), past = -shove((this.gate - at - 0.5) * this.pitch);
      if (leaf.x < next) { leaf.x = next; leaf.v = Math.max(0, leaf.v); }
      if (leaf.x > past) { leaf.x = past; leaf.v = Math.min(0, leaf.v); }
    }
  }
  private snap(way: number) {
    // Losgeschoten: het blad slaat met al zijn spanning door naar de andere kant
    const speed = Math.abs(this.rotor.speed); this.chase += way; this.leaf.v = -36 * this.leaf.x;
    // Op topsnelheid komen de pinnen sneller voorbij dan het oor ze uit elkaar houdt.
    if (this.quiet > 0 || (this.mode !== 'spin' && this.age > 1.2)) return;
    this.quiet = 0.042; this.onTick(this.mode === 'spin' ? clamp(0.35 + speed / 34) : 0.25);
  }

  /** De lampjes: in rust gaat om en om één op de drie aan. Tijdens het draaien rennen drie kopjes met een staart rond, een stap per pin; bij de uitslag knippert alles. */
  private shine(dt: number, time: number) {
    const { mode, age, chase, won, face: { way } } = this, calm = reducedMotion(), spin = mode === 'spin', tense = spin && age > 1.5 && this.rotor.speed < 1.6, step = spin ? chase : Math.floor(time * (calm ? 1 : 2.6)), every = spin ? 6 : 3;
    // Eens in de drie tellen glanst het goud, en vaker als er iets te vieren valt
    live.glint.value = calm ? 0 : Math.min(1, time % (won >= 0 ? 1.1 : 2.8));
    for (let i = 0; i < LAMPS; i++) {
      const low = Math.min(i, LAMPS - 1 - i);
      const on = won >= 0 ? calm || !this.stamped || (age < 1.02 ? age % 0.34 < 0.2 : (i + Math.floor(age / 0.3)) % 2 === 0) : mode === 'idle' && age < 0.9 ? age > 0.34 + (LAMPS / 2 - low) * 0.05 : tense ? low < 2 : (((i - way * step) % every) + every) % every === 0;
      live.lamp.value[i] += ((on ? 1 : 0) - live.lamp.value[i]) * (1 - Math.exp(-dt * (on ? 40 : 11)));
    }
  }

  dispose() { this.clear(); }
}
