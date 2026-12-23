import { AdditiveBlending, CircleGeometry, ConeGeometry, CylinderGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, OctahedronGeometry, PlaneGeometry, ShaderMaterial, SphereGeometry, type BufferGeometry } from 'three';
import { Player } from '../kit';
import type { Cast } from '../types';
import { ALWAYS, deco, enamel, GOLD, INK, LACQUER, LAMP, litUniforms, SATIN, Solid, type Finish } from './art';
import { hubCanvas, plaqueCanvas, TITLE } from './hub';
import { HUB, PEG, spot, type RotorModel } from './rotor';
import type { SeatState } from './sim';
import { BETS, frac, gap, segmentAt, under } from './wheel';

/** Hoogte van de as, plek van het voetstuk en hoogte van de hele opstelling. */
export const AXLE = 4.35, STEP_Z = 2.75, STEP_Y = 0.34, TOP = 9.1;
const WHEEL_Z = 0.16, PIVOT = 3.36;

/** De kast achter het rad: een getrapte wolkenkrabber van lak en goud, met lampstroken en een zonnewaaier als kroon. */
function cabinet(color: string, golden: boolean): BufferGeometry {
  const s = new Solid(ALWAYS), body = golden ? 0x6b430e : INK.lacquer, skin: Finish = golden ? [1, 0.3, 0] : LACQUER, glow = golden ? 0xffc860 : 0x27c896;
  // Trappen van buiten naar binnen, steeds hoger en verder naar voren
  ([[3.34, 5.3, 0.9], [2.8, 6.75, 1.1], [2.16, 7.85, 1.3], [1.46, 8.6, 1.5]] as const).forEach(([half, top, deep], k) => {
    const front = -1.5 + deep;
    s.box(half * 2, top, deep, 0, 0, -1.5 + deep / 2, body, skin).box(half * 2 + 0.14, 0.09, deep + 0.1, 0, top, -1.5 + deep / 2, INK.gold, GOLD);
    for (const side of [-1, 1]) {
      s.box(0.07, top, 0.07, side * (half - 0.03), 0, front, INK.gold, GOLD).box(0.05, top - 0.4, 0.05, side * (half - 0.36), 0.2, front, INK.gold, SATIN);
      s.box(0.09, 1.15, 0.05, side * (half - 0.2), top - 1.35, front, glow, LAMP);
      if (!k) s.box(0.09, 1.9, 0.05, side * (half - 0.2), 1.1, front, glow, LAMP);
    }
  });
  // Waaier achter de wijzer: gouden stralen met de kleur van de speler ertussen
  for (let i = 0; i <= 12; i++) {
    const a = Math.PI * (0.1 + 0.8 * i / 12), long = i % 2 ? 1.12 : 1.42, tall = 0.9 + Math.sin(a) * 0.5;
    s.add(new ConeGeometry(i % 2 ? 0.09 : 0.07, long * tall, 4).translate(0, long * tall / 2, 0), i % 2 ? color : INK.gold, i % 2 ? [0.2, 0.25, 0.55] : GOLD, [Math.cos(a) * 0.25, AXLE + 3.05 + Math.sin(a) * 0.2, 0.06], [0, 0, a - Math.PI / 2]);
  }
  if (golden) {
    // De uitdager heeft een kroon op de kast
    s.turned([[0.5, 0], [0.56, 0.05], [0.52, 0.2], [0.58, 0.26]], INK.gold, GOLD, [0, 8.7, -0.4], 24);
    for (let i = 0; i < 7; i++) { const a = i / 7 * Math.PI * 2 + 0.45, x = Math.sin(a) * 0.56, z = Math.cos(a) * 0.56 - 0.4; s.add(new ConeGeometry(0.16, 0.62, 4), INK.gold, GOLD, [x, 9.24, z], [0, a, 0], [1, 1, 0.5]).add(new SphereGeometry(0.09, 10, 8), color, [0.1, 0.1, 0.7], [x, 9.58, z]); }
  }
  // Vaste ring met een zwarte goot voor de lampjes
  s.ring([[3.3, -0.3], [3.3, 0.2], [3.25, 0.27], [3.17, 0.24]], INK.gold, GOLD, [0, AXLE, 0]).ring([[3.18, 0.14], [2.97, 0.14]], golden ? 0x3a1f04 : 0x050a08, LACQUER, [0, AXLE, 0]).ring([[2.99, 0.22], [2.95, 0.25], [2.91, 0.2], [2.91, -0.3]], INK.gold, GOLD, [0, AXLE, 0]);
  s.add(new CylinderGeometry(2.92, 2.92, 0.1, 64), 0x020504, LACQUER, [0, AXLE, -0.2], [Math.PI / 2, 0, 0]);
  // Lijst om de naaf
  s.ring([[HUB + 0.02, 0.2], [HUB + 0.02, 0.42], [HUB - 0.03, 0.5], [HUB - 0.12, 0.5], [HUB - 0.15, 0.44]], INK.gold, GOLD, [0, AXLE, 0], 64);
  // Wijzer: gouden pijl met een steen, waar de klepper aan hangt
  s.add(new CylinderGeometry(0.34, 0.2, 0.5, 6), INK.gold, GOLD, [0, AXLE + 3.5, 0.34], [0, 0, 0], [1, 1, 0.6]).add(new OctahedronGeometry(0.17), color, [0.1, 0.08, 0.9], [0, AXLE + 3.52, 0.56], [0, 0, 0], [1, 1.35, 0.6]).box(0.86, 0.1, 0.3, 0, AXLE + 3.74, 0.3, INK.gold, GOLD);
  // Getrapt voetstuk van het rad
  s.box(6.9, 0.3, 2.3, 0, 0, -0.35, body, skin).box(6.96, 0.06, 2.36, 0, 0.3, -0.35, INK.gold, GOLD).box(5.4, 0.42, 1.9, 0, 0.36, -0.35, body, skin).box(5.46, 0.06, 1.96, 0, 0.78, -0.35, INK.gold, GOLD).box(3.4, 0.5, 1.5, 0, 0.84, -0.4, body, skin);
  for (let i = -3; i <= 3; i++) s.box(0.06, 0.4, 0.05, i * 0.72, 0.37, 0.61, INK.gold, GOLD);
  // Podium voor de speler: drie treden met een gekleurde lichtrand
  s.turned([[1.42, 0], [1.42, 0.1], [1.38, 0.12]], INK.gold, GOLD, [-0.15, 0, STEP_Z]).turned([[1.36, 0.1], [1.36, 0.19]], color, [0, 0.4, 1.1], [-0.15, 0, STEP_Z]).turned([[1.3, 0.19], [1.3, 0.3], [1.24, 0.335]], INK.gold, GOLD, [-0.15, 0, STEP_Z]).turned([[1.24, STEP_Y - 0.004], [0.96, STEP_Y - 0.002]], body, skin, [-0.15, 0, STEP_Z]).turned([[0.98, STEP_Y - 0.001], [0.93, STEP_Y]], INK.gold, GOLD, [-0.15, 0, STEP_Z]).turned([[0.94, STEP_Y - 0.002], [0.001, STEP_Y]], 0x123b30, [0.3, 0.22, 0], [-0.15, 0, STEP_Z]);
  // Zuiltje onder de remknop
  s.turned([[0.36, 0], [0.36, 0.08], [0.2, 0.16], [0.13, 0.4], [0.13, 0.74], [0.34, 0.86], [0.38, 0.9], [0.38, 0.98], [0.3, 1]], INK.gold, GOLD, [1.62, 0, STEP_Z], 24);
  return s.build();
}

/** Lichtstralen die achter het rad opengaan bij een treffer. */
function burstMaterial() {
  return new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uT: { value: 0 }, uK: { value: 0 } },
    vertexShader: 'varying vec2 vP; void main(){ vP = uv*2.-1.; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `varying vec2 vP; uniform float uT, uK; void main(){ float r = length(vP), a = atan(vP.y,vP.x);
      float ray = smoothstep(.1,.75,sin(a*14. + uT*1.1)) *.7 + smoothstep(.3,.9,sin(a*9. - uT*.8))*.5;
      float k = ray * smoothstep(1.,.55,r) * uK * .8 + exp(-pow((r-.66)*9.,2.))*.5*uK; gl_FragColor = vec4(mix(vec3(1.,.55,.12), vec3(1.,.86,.5), ray*.5)*k, 1.);
      #include <colorspace_fragment>
    }`,
  });
}

export type Show = 'idle' | 'bet' | 'spin' | 'win' | 'lose';

/** Eén speler met een eigen rad: kast, draaiend rad, klepper, naaf, naamplaat, remknop en personage. */
export class Station extends Group {
  readonly player: Player; readonly hub = hubCanvas(); readonly plaque: ReturnType<typeof plaqueCanvas>;
  private lit = litUniforms(); private rotor = new Group(); private face: Mesh; private relief: Mesh;
  private flapper: Mesh; private mark: Mesh; private rays: Mesh<PlaneGeometry, ShaderMaterial>; private dome: Mesh<SphereGeometry, MeshStandardMaterial>;
  private flap = 0; private flapV = 0; private seen = -1; private flash = 0; private press = 0;
  /** Fijne details die in de wazige spiegeling van de vloer toch niet te zien zijn. */
  get faint() { return [this.relief, this.player]; }
  /** Extra draaiing buiten het spel om, tijdens de uitleg. */
  spare = 0;

  constructor(readonly cast: Cast, readonly golden: boolean, private model: RotorModel) {
    super();
    const { teamColor } = cast, solid = deco(this.lit);
    const box = new Mesh(cabinet(teamColor, golden), solid); box.receiveShadow = true;
    this.face = new Mesh(model.face, enamel(model.map, this.lit)); this.relief = new Mesh(model.relief, solid);
    this.rotor.position.set(0, AXLE, WHEEL_Z); this.rotor.add(this.face, this.relief);
    const naaf = new Mesh(new CircleGeometry(HUB - 0.1, 48), new MeshBasicMaterial({ map: this.hub.map })); naaf.position.set(0, AXLE, 0.47);
    this.flapper = new Mesh(new Solid(ALWAYS).add(new ConeGeometry(0.15, 0.66, 4).rotateX(Math.PI).translate(0, -0.33, 0), INK.ivory, [0.1, 0.3, 0.5], [0, 0, 0], [0, 0, 0], [1, 1, 0.35]).add(new SphereGeometry(0.13, 12, 8), INK.gold, GOLD).build(), solid); this.flapper.position.set(0, AXLE + PIVOT, 0.5);
    // Merkt de plek waar je remde: die komt straks weer onder de wijzer.
    this.mark = new Mesh(new CircleGeometry(0.25, 3), new MeshBasicMaterial({ color: INK.pale })); this.mark.visible = false; this.rotor.add(this.mark);
    this.rays = new Mesh(new PlaneGeometry(10.4, 10.4), burstMaterial()); this.rays.position.set(0, AXLE, 0.03); this.rays.visible = false; this.rays.renderOrder = 1;
    this.plaque = plaqueCanvas(cast.def.name, teamColor, cast.human);
    const plate = new Mesh(new PlaneGeometry(2.9, 0.83), new MeshBasicMaterial({ map: this.plaque.map, transparent: true, side: DoubleSide })); plate.position.set(-0.15, 0.28, STEP_Z + 1.52); plate.rotation.x = -0.2;
    this.dome = new Mesh(new SphereGeometry(0.29, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new MeshStandardMaterial({ color: 0xc4122c, roughness: 0.2, emissive: 0xff2040, emissiveIntensity: 0.2 })); this.dome.position.set(1.62, 0.97, STEP_Z);
    this.player = new Player(cast, { font: TITLE, tagY: 2.75 }); this.player.position.set(-0.15, STEP_Y, STEP_Z); this.player.tag.visible = false; this.player.shadow.position.y = 0.012;
    this.add(box, this.rotor, naaf, this.flapper, this.rays, plate, this.dome, this.player);
  }

  /** Andere indeling op het rad, bijvoorbeeld in de finale. */
  use(model: RotorModel) { if (model === this.model) return; this.model = model; this.face.geometry = model.face; this.relief.geometry = model.relief; const m = this.face.material as MeshStandardMaterial; m.map = model.map; m.needsUpdate = false; }
  push() { this.press = 1; }
  cheer() { this.flash = 1; }

  /** Zet het rad op zijn stand en geeft terug hoeveel pennen de klepper passeerde. */
  turn(dt: number, seat: SeatState): number {
    const angle = seat.angle + this.spare, { segments } = this.model, at = segmentAt(segments, angle), n = segments.length, ticks = this.seen < 0 ? 0 : (this.seen - at + n) % n;
    this.seen = at; this.rotor.rotation.z = -frac(angle) * Math.PI * 2;
    // De pen duwt de klepper opzij en laat hem daarna terugveren.
    let push = 0; const u = under(angle);
    for (const s of segments) { const d = gap(u, s.at); if (d > -0.014 && d < 0.016) push = Math.max(push, (d + 0.014) / 0.03); }
    if (ticks > 1) push = Math.max(push, 0.7);
    const h = Math.min(dt, 0.033) / 2;
    for (let i = 0; i < 2; i++) { this.flapV += (-this.flap * 900 - this.flapV * 16) * h; this.flap += this.flapV * h; }
    if (this.flap < push * 0.62) { this.flap = push * 0.62; this.flapV = Math.max(this.flapV, 0); }
    this.flapper.rotation.z = Math.max(-0.35, this.flap);
    this.mark.visible = seat.mark >= 0 && seat.stage !== 'bet';
    if (this.mark.visible) { const a = spot(seat.mark); this.mark.position.set(Math.cos(a) * (PEG + 0.12), Math.sin(a) * (PEG + 0.12), 0.42); this.mark.rotation.z = a + Math.PI; }
    return ticks;
  }

  /** Licht op de vakken: je inzet straalt, de rest wijkt terug. */
  shine(dt: number, time: number, seat: SeatState, show: Show, canBrake: boolean) {
    const { segments } = this.model, lit = this.lit.uLit.value, k = 1 - Math.exp(-dt * 12), bet = BETS[seat.bet], landed = show === 'win' || show === 'lose' ? segmentAt(segments, seat.angle) : -1;
    const pulse = 0.5 + 0.5 * Math.sin(time * 5.2);
    segments.forEach((s, i) => {
      const own = s.kind === bet;
      const goal = show === 'idle' ? 1 + 0.55 * Math.max(0, Math.sin(time * 2.4 - i / segments.length * 12.57)) ** 3
        : landed >= 0 ? (i === landed ? 1.55 + 0.45 * Math.sin(time * 17) : show === 'win' && own ? 1.35 : 0.22)
        : own ? 1.5 + pulse * (seat.stage === 'bet' && !seat.locked ? 0.4 : 0.2) : seat.locked ? 0.3 : 0.42;
      lit[i] += (goal - lit[i]) * k;
    });
    this.flash *= Math.exp(-dt * 0.55); if (show !== 'win') this.flash *= Math.exp(-dt * 5);
    this.lit.uLamp.value = 0.75 + 0.15 * Math.sin(time * 1.7 + this.position.x) + this.flash * (1.6 + Math.sin(time * 14));
    this.rays.visible = this.flash > 0.02;
    if (this.rays.visible) { this.rays.material.uniforms.uT.value = time; this.rays.material.uniforms.uK.value = Math.min(1, this.flash * 1.3); }
    this.press = Math.max(0, this.press - dt * 3.2);
    this.dome.scale.y = 1 - 0.62 * Math.min(1, this.press * 1.6); this.dome.material.emissiveIntensity = this.press > 0.3 ? 2.6 : canBrake ? 0.9 + 0.8 * Math.sin(time * 11) : 0.12;
  }
}
