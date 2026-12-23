import { BoxGeometry, BufferAttribute, CatmullRomCurve3, Color, CylinderGeometry, ExtrudeGeometry, Group, LatheGeometry, Mesh, MeshBasicMaterial, PlaneGeometry, RingGeometry, ShaderMaterial, Shape, SphereGeometry, TorusGeometry, TubeGeometry, Vector2, Vector3 } from 'three';
import { Actor } from '../../characters/Actor';
import { drawn } from '../kit';
import type { Cast } from '../types';
import { BalloonFactory, BalloonMesh, FACE, radius, type Rubber } from './balloons';
import { css, FONT } from './comic';
import { drawnMesh, GLSL_DOTS, INK, inkActor, Kit, pen, POP, soften } from './ink';
import type { Balloon, Grade, Kind } from './sim';

/** Eén deelnemer: een stripkader met een podium, een blaasbalg onder de voeten, een boog met de meter en daarboven de ballon. */
interface Look { rubber: Rubber; wall: number; ray: number }
const LOOKS: Record<string, Look> = {
  ember: { rubber: { main: POP.red, second: POP.yellow, pattern: 0 }, wall: 0x12b6ee, ray: 0x5fdcff },
  dollie: { rubber: { main: 0x1a7dff, second: POP.white, pattern: 1 }, wall: 0xff3d9a, ray: 0xff7fc0 },
  buzz: { rubber: { main: 0xffd31a, second: 0x1b1626, pattern: 2 }, wall: 0x2a35dc, ray: 0x5264ff },
  sprout: { rubber: { main: 0x33c944, second: 0xe9ff4a, pattern: 3 }, wall: 0xf72b4c, ray: 0xff6a78 },
};
const SPARE: Look[] = [{ rubber: { main: POP.pink, second: POP.white, pattern: 3 }, wall: 0x12b6ee, ray: 0x5fdcff }, { rubber: { main: 0x8d3bff, second: POP.yellow, pattern: 1 }, wall: 0xffcf0a, ray: 0xffec5c }];
export const lookOf = (id: string): Look => LOOKS[id] ?? SPARE[id.length % SPARE.length];

/** Maten van een kader. De boog staat om het personage heen; de tuit zit er bovenop, zodat meter en ballon één blikvanger zijn. */
export const BOX = { w: 4.9, h: 8.6, front: 1.35, slab: 0.62 }, ARC = { y: 2.95, in: 1.5, out: 2.16, swing: 78 * Math.PI / 180 }, NOZZLE = 5.44;
const PODIUM = 0.4, REST = 1.06, SQUASHED = 0.6, Z = 0.42, GROW = 1.16;

const smooth = (a: number, b: number, v: number) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const poly = (pts: [number, number][]) => { const s = new Shape(); pts.forEach(([x, y], i) => (i ? s.lineTo(x, y) : s.moveTo(x, y))); s.closePath(); return s; };

/** Muur van het kader: zonnestralen achter de ballon, rasterpunten naar de rand. */
const wall = (look: Look, spin: number) => new ShaderMaterial({
  uniforms: { ...pen, uA: { value: new Color(look.wall) }, uB: { value: new Color(look.ray) }, uAlarm: { value: 0 }, uSpin: { value: spin } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uA, uB; uniform float uTime, uAlarm, uSpin; ${GLSL_DOTS}
    void main(){ vec2 p = vP - vec2(0., 2.6); float a = atan(p.y, p.x) / 6.28318 * 11. + uTime * uSpin * (.22 + uAlarm * .8), w = fwidth(a) + .001; w = min(w, .5);
      float f = abs(fract(a) - .5) * 2., ray = smoothstep(.5 - w*2., .5 + w*2., f), r = length(p);
      vec3 b = mix(uA, vec3(1.), .92), c = mix(uA, mix(uB, b, step(.5, uAlarm) * .75), ray);
      c = mix(c, uA * vec3(.62, .5, .72), dots(gl_FragCoord.xy, uCell * 1.5, clamp((r - 2.6) * .2, 0., .62)));
      c = mix(c, mix(uB, vec3(1.), .5), dots(gl_FragCoord.xy, uCell * 1.5, clamp((1.9 - r) * .3, 0., .5)) * (1. - uAlarm));
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

/** De meter: rood, oranje en geel vlak op de boog. Geel is raak. */
const dial = (perfect: number, good: number) => new ShaderMaterial({
  uniforms: { ...pen, uZone: { value: new Vector2(perfect, good) }, uFlash: { value: 0 }, uHit: { value: new Color() }, uBeat: { value: 0 } },
  vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: /* glsl */ `varying vec2 vP; uniform vec2 uZone; uniform vec3 uHit; uniform float uFlash, uBeat; ${GLSL_DOTS}
    void main(){ float r = length(vP), th = atan(vP.x, vP.y), p = abs(th) / ${ARC.swing.toFixed(4)}, px = fwidth(r), arc = abs(th) * r;
      vec3 ink = vec3(.006, .004, .012), c = vec3(.93, .02, .06);
      c = mix(c, vec3(.62, .0, .08), dots(gl_FragCoord.xy, uCell * 1.3, .04 + .3 * clamp((p - uZone.y) / (1. - uZone.y), 0., 1.)));
      if (p < uZone.y) { c = vec3(1., .30, .015); c = mix(c, vec3(1., .56, .02), dots(gl_FragCoord.xy, uCell * 1.2, .5 * (1. - (p - uZone.x) / (uZone.y - uZone.x)))); }
      if (p < uZone.x) { c = mix(vec3(1., .72, .0), vec3(1., .96, .25), .5 + .5 * uBeat);
        float star = star5(vec2(th * 1.8, r - 1.82), .25, .115); c = mix(vec3(1.), c, smoothstep(-px, px, star)); c = mix(ink, c, smoothstep(.02, .02 + px*1.5, abs(star))); }
      float scale = ${ARC.swing.toFixed(4)} * r, line = min(abs(p - uZone.x), abs(p - uZone.y)) * scale; c = mix(ink, c, smoothstep(.03, .03 + px*1.5, line));
      c = mix(c, uHit, uFlash * .85);
      float edge = min(r - ${(ARC.in + 0.05).toFixed(2)}, ${(ARC.out - 0.05).toFixed(2)} - r); c = mix(ink, c, smoothstep(.035, .035 + px*1.5, edge)); if (p > 1.07) c = ink;
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});

/** Schaduw van rasterpunten. `flat` = ronde vlek op de vloer, anders in de vorm van de geometrie. */
const shade = (round: boolean, k: number) => new ShaderMaterial({
  uniforms: { ...pen }, transparent: true, depthWrite: false, vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
  fragmentShader: `varying vec2 vP; ${GLSL_DOTS} void main(){ float k = ${k.toFixed(2)}${round ? ' * smoothstep(1., .45, length(vP))' : ''}; gl_FragColor = vec4(.006, .004, .02, dots(gl_FragCoord.xy, uCell * 1.5, k)); }`,
});

/** Pijp van balg naar tuit; `uPulse` is de bult lucht die erdoorheen schiet. */
function pipe(color: number) {
  const pts: [number, number, number][] = [[0.8, 0.72, 0.1], [1.75, 0.66, 0.34], [2.36, 1.0, 0.1], [2.4, 2.1, -0.32]];
  for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI / 2, r = 2.42 - 0.05 * i / 8; pts.push([Math.cos(a) * r, ARC.y + Math.sin(a) * r * 0.985, -0.42]); }
  // De plek langs de pijp zit in de rode kleurwaarde; de shader kiest daarmee zelf de strepen en de bult.
  const g = new TubeGeometry(new CatmullRomCurve3(pts.map((p) => new Vector3(...p))), 72, 0.13, 10), uv = g.attributes.uv, along = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) along[i * 3] = uv.getX(i);
  g.setAttribute('color', new BufferAttribute(along, 3)); soften(g);
  const u = { uPulse: { value: 2 }, uPipe: { value: new Color(color) }, uBand: { value: new Color(POP.white) } };
  const head = 'uniform float uPulse; uniform vec3 uPipe, uBand;', move = 'p += n * .15 * exp(-pow((color.r - uPulse) * 9., 2.));';
  const m = drawnMesh(g, { uniforms: u, head, move, look: 'c = mix(uPipe, uBand, step(.5, fract(vC.r * 13.)));' });
  return { mesh: m, u };
}

export class Unit extends Group {
  readonly actor: Actor; readonly look: Look; readonly nozzle = new Vector3();
  /** Onderdelen die de view uitleest: plek van de ballon in de wereld. */
  readonly top = new Vector3();
  private lines: ReturnType<typeof inkActor>; private balls: BalloonMesh[]; private cur = 0; private shadow: Mesh;
  private wallMat: ShaderMaterial; private dialMat: ShaderMaterial; private pin = new Group(); private knob = { value: new Color(POP.white) };
  private bellows: Mesh; private plate: Mesh; private hose: ReturnType<typeof pipe>; private rag: Mesh; private string: Mesh; private figure: Mesh<PlaneGeometry, MeshBasicMaterial>; private tag: ReturnType<typeof drawn>;
  private r = 0.3; private rv = 0; private jelly = 0; private pumped = 9; private hopTo = 0.4; private flash = 0; private kick = 0; private squeeze = 0; private free = 0; private sway = 0; private moodFor = 0; private countAt = 9;
  private gone = [9, 9]; private leave = 'up' as 'up' | 'suck'; private goal = new Vector3();
  private state: 'open' | 'bank' | 'burst' = 'open';

  constructor(readonly cast: Cast, factory: BalloonFactory, index: number, zones: { perfect: number; good: number }, trim: number, private big: number) {
    super();
    const look = this.look = lookOf(cast.def.id), { main, second } = look.rubber, W = BOX.w / 2, H = BOX.h, tilt = [[0.1, -0.06], [-0.08, 0.1], [0.06, 0.1], [-0.1, -0.05]][index % 4];
    const frame = poly([[-W, 0], [W, 0], [W, H + tilt[0]], [-W, H + tilt[1]]]), hole = 0.2; frame.holes.push(poly([[-W + hole, 0.01], [W - hole, 0.01], [W - hole, H - hole + tilt[0]], [-W + hole, H - hole + tilt[1]]]));
    const arch = new Shape(); arch.absarc(0, 0, ARC.out, 0, Math.PI, false); arch.lineTo(-ARC.out, PODIUM - ARC.y - 0.2); arch.lineTo(-ARC.in, PODIUM - ARC.y - 0.2); arch.lineTo(-ARC.in, 0); arch.absarc(0, 0, ARC.in, Math.PI, 0, true); arch.lineTo(ARC.in, PODIUM - ARC.y - 0.2); arch.lineTo(ARC.out, PODIUM - ARC.y - 0.2); arch.closePath();
    const kit = new Kit()
      .add(new ExtrudeGeometry(frame, { depth: 1.35, bevelEnabled: false }), trim, [0, 0, -2.05])
      .add(new BoxGeometry(BOX.w, BOX.slab, 3.4), second === 0x1b1626 ? POP.cyan : second, [0, -BOX.slab / 2, -0.35]).add(new BoxGeometry(BOX.w + 0.12, 0.16, 3.52), POP.white, [0, -0.08, -0.35])
      .add(new CylinderGeometry(1.24, 1.36, PODIUM, 40), main, [0, PODIUM / 2, Z - 0.1]).add(new TorusGeometry(1.25, 0.07, 8, 40), POP.white, [0, PODIUM, Z - 0.1], [Math.PI / 2, 0, 0])
      .add(new ExtrudeGeometry(arch, { depth: 0.36, bevelEnabled: true, bevelThickness: 0.05, bevelSize: 0.05, bevelSegments: 2, curveSegments: 40 }), POP.white, [0, ARC.y, -0.5]);
    for (const s of [-1, 1]) { kit.add(new BoxGeometry(0.92, 0.5, 0.8), main, [s * 1.8, 0.25, -0.32]); for (const y of [1.0, 1.65, 2.3]) kit.add(new SphereGeometry(0.09, 10, 8), INK, [s * 1.8, y, -0.08]); }
    kit.add(new CylinderGeometry(0.2, 0.32, 0.34, 20), POP.yellow, [0, NOZZLE - 0.24, -0.3]).add(new CylinderGeometry(0.15, 0.15, 0.3, 20), POP.white, [0, NOZZLE - 0.02, -0.3]).add(new TorusGeometry(0.2, 0.06, 8, 20), POP.red, [0, NOZZLE - 0.06, -0.3], [Math.PI / 2, 0, 0]);
    this.add(drawnMesh(kit.build()));

    this.wallMat = wall(look, index % 2 ? -1 : 1);
    const back = new Mesh(new PlaneGeometry(BOX.w, BOX.h), this.wallMat); back.position.set(0, BOX.h / 2, -2.02); this.add(back);
    this.dialMat = dial(zones.perfect, zones.good);
    const face = new Mesh(new RingGeometry(ARC.in + 0.02, ARC.out - 0.02, 72, 1, 0.09, Math.PI - 0.18), this.dialMat); face.position.set(0, ARC.y, -0.07); this.add(face);

    // Wijzer: een balk over de hele breedte van de meter met een bal aan de buitenkant.
    const pin = drawnMesh(new Kit().add(new BoxGeometry(0.17, 0.98, 0.14), POP.white, [0, 1.76, 0]).add(new SphereGeometry(0.3, 20, 14), POP.white, [0, ARC.out + 0.12, 0]).build(), { uniforms: { uKnob: this.knob }, head: 'uniform vec3 uKnob;', look: 'c = uKnob;', shine: 0.95 }, 1.25);
    this.pin.add(pin); this.pin.position.set(0, ARC.y, 0.09); this.add(this.pin);

    const folds: Vector2[] = [new Vector2(0.01, 0)]; for (let i = 0; i <= 8; i++) folds.push(new Vector2(i % 2 ? 1.0 : 0.76, i / 8)); folds.push(new Vector2(0.01, 1));
    this.bellows = drawnMesh(new Kit().add(new LatheGeometry(folds, 32), second).build()); this.bellows.position.set(0, PODIUM, Z);
    this.plate = drawnMesh(new Kit().add(new CylinderGeometry(1.02, 1.02, 0.13, 36), main).add(new CylinderGeometry(0.72, 0.72, 0.03, 32), POP.white, [0, 0.07, 0]).build()); this.add(this.bellows, this.plate);
    this.hose = pipe(POP.red === main ? POP.yellow : POP.red); this.add(this.hose.mesh);

    const spot = new Mesh(new PlaneGeometry(2, 2), shade(true, 0.7)); spot.rotation.x = -Math.PI / 2; spot.scale.set(2.3, 1.5, 1); spot.position.set(0.25, 0.012, Z); this.add(spot);
    this.actor = new Actor(cast.def); this.actor.position.set(0, REST, Z); this.actor.scale.setScalar(GROW); this.lines = inkActor(this.actor); this.add(this.actor);

    this.balls = [factory.make(look.rubber), factory.make(look.rubber)]; this.shadow = new Mesh(this.balls[0].skin.geometry, shade(false, 0.5)); this.add(...this.balls, this.shadow);
    for (const b of this.balls) b.visible = false;
    this.rag = drawnMesh(new Kit().add(new CylinderGeometry(0.17, 0.2, 0.34, 9, 1, true), main, [0, 0.1, 0]).add(new BoxGeometry(0.2, 0.62, 0.06), main, [0.2, 0.32, 0.05], [0.2, 0, -0.9]).add(new BoxGeometry(0.16, 0.5, 0.06), main, [-0.18, 0.28, 0.1], [0.4, 0, 1.1]).build()); this.rag.position.set(0, NOZZLE + 0.05, -0.3); this.rag.visible = false; this.add(this.rag);
    this.string = new Mesh(new CylinderGeometry(0.03, 0.03, 1, 6), new MeshBasicMaterial({ color: INK })); this.string.visible = false; this.add(this.string);
    this.tag = drawn(448, 220, () => {});
    this.figure = new Mesh(new PlaneGeometry(2.04, 1), new MeshBasicMaterial({ map: this.tag.map, transparent: true, depthTest: false, depthWrite: false })); this.figure.renderOrder = 26; this.figure.visible = false; this.add(this.figure);
  }

  private get ball() { return this.balls[this.cur]; }
  /** Er hangt nog een open ballon aan de tuit. */
  get idle() { return this.state === 'open'; }

  /** Nieuwe ballon op de tuit; de vorige vliegt weg. */
  fresh(kind: Kind) {
    if (this.state === 'bank' && this.leave === 'up') this.gone[this.cur] = 0;
    else this.ball.visible = false;
    this.cur = 1 - this.cur;
    const b = this.ball; b.shape(kind); this.shadow.geometry = b.skin.geometry; b.visible = true; b.rotation.set(0, 0, 0); b.u.uDanger.value = 0; b.u.uFace.value = FACE.cool; this.gone[this.cur] = 9;
    this.state = 'open'; this.r = 0.05; this.rv = 2.4; this.free = 0; this.rag.visible = this.string.visible = this.figure.visible = false; this.countAt = 9; this.leave = 'up';
    this.mood('ready', 0);
  }
  private mood(m: Actor['mood'], seconds: number) { this.actor.mood = m; this.moodFor = seconds; }

  pump(grade: Grade, streak: number) {
    this.pumped = 0; this.hopTo = grade === 'perfect' ? 0.5 + Math.min(4, streak) * 0.05 : grade === 'good' ? 0.32 : 0.12;
    this.jelly = grade === 'miss' ? 1 : 0.65; this.flash = 1; (this.dialMat.uniforms.uHit.value as Color).setHex(grade === 'perfect' ? POP.white : grade === 'good' ? POP.orange : 0x5a0a18);
    if (grade === 'miss') this.kick = 1;
    this.mood('idle', 0); this.actor.bump(grade === 'perfect' ? 5 : 3.4);
  }
  /** Tweede druk in dezelfde slinger: er zit nog geen lucht in de balg. */
  empty() { this.actor.bump(1.6); this.squeeze = Math.max(this.squeeze, 0.35); }
  strain(stage: number) { this.jelly = 1.3; this.kick = stage * 0.5; }
  bank(points: number, suck: Vector3 | null) {
    this.state = 'bank'; this.leave = suck ? 'suck' : 'up'; if (suck) this.goal.copy(suck);
    this.free = 0; this.jelly = 0.8; this.string.visible = !suck; this.number(points); this.countAt = 0; this.mood('cheer', 1.5); this.pumped = 9;
    this.ball.u.uFace.value = FACE.relief; this.ball.u.uDanger.value = 0;
  }
  burst() { this.state = 'burst'; this.ball.visible = false; this.rag.visible = true; this.mood('slip', 0.75); this.kick = 1; this.pumped = 0.09; this.hopTo = 0.9; this.number(0); this.countAt = -0.7; }
  /** Zet de ballon in een klap goed na overgeslagen tijd. */
  settle(b: Balloon) { if (b.status === 'burst') { this.burst(); return; } this.r = radius(b.size) * this.big; this.bank(Math.round(b.size), null); }
  private number(points: number) {
    this.tag.redraw((g, w, h) => { const text = points ? `+${points}` : '0'; g.save(); g.font = `400 170px ${FONT}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.translate(w / 2, h / 2 + 8); g.transform(1, -0.05, -0.1, 1, 0, 0); g.fillStyle = g.strokeStyle = '#120d1c'; g.lineWidth = 34; g.strokeText(text, 7, 9); g.strokeText(text, 0, 0); g.fillStyle = points ? '#fff' : css(0xb9b4c6); g.fillText(text, 0, 0); g.restore(); });
  }
  cheer(won: boolean) { this.mood(won ? 'cheer' : 'sad', 0); }

  /** `b` is de stand uit de simulatie, of een bedachte stand voor de aankondiging. */
  update(dt: number, time: number, b: Pick<Balloon, 'size' | 'stage' | 'danger'>, beat: number, marker: number, used: boolean, active: boolean) {
    this.pumped += dt; this.flash *= Math.exp(-dt * 9); this.kick *= Math.exp(-dt * 7); this.jelly *= Math.exp(-dt * 4.2); this.countAt += dt;
    if (this.moodFor > 0 && (this.moodFor -= dt) <= 0) { if (this.state === 'burst') this.mood('sad', 0); else this.actor.mood = 'idle'; }

    // Balg en sprong: in een klap omlaag, even vast, dan opgeveerd de lucht in.
    const t = this.pumped, down = t < 0.06 ? smooth(0, 0.06, t) : t < 0.13 ? 1 : Math.max(0, 1 - smooth(0.13, 0.24, t) * 1.12) - (t < 0.42 ? 0.12 * smooth(0.18, 0.24, t) * (1 - smooth(0.24, 0.42, t)) : 0);
    this.squeeze *= Math.exp(-dt * 14);
    const calm = 0.1 * (0.5 + 0.5 * Math.cos(beat * Math.PI * 2)), press = Math.max(down, this.squeeze, t > 0.5 ? calm : -0.12), plate = REST + (SQUASHED - REST) * press, air = 0.32, u = (t - 0.15) / air;
    this.bellows.scale.y = plate - PODIUM - 0.06; this.plate.position.set(0, plate - 0.07, Z);
    this.actor.position.y = plate + (u > 0 && u < 1 ? 4 * u * (1 - u) * this.hopTo : 0);
    this.actor.jump = t < 0.15 ? 1 + 0.28 * smooth(0, 0.05, t) : u < 1 ? Math.max(0.01, u) : t < 0.75 ? 1 + smooth(0.47, 0.75, t) : null;
    this.actor.update(dt, time);
    this.hose.u.uPulse.value = t < 0.4 ? 0.02 + t / 0.17 : 3;

    // Meter
    this.pin.rotation.z = -marker * ARC.swing; this.knob.value.setHex(used ? 0x8f88a3 : POP.white); this.pin.visible = this.dialMat.uniforms.uBeat.value >= 0 && this.state === 'open';
    this.dialMat.uniforms.uFlash.value = this.flash; this.dialMat.uniforms.uBeat.value = Math.max(0, Math.cos(beat * Math.PI * 2)) ** 3;
    this.wallMat.uniforms.uAlarm.value += ((this.state === 'open' && b.stage === 2 ? 1 : 0) - this.wallMat.uniforms.uAlarm.value) * Math.min(1, dt * 8);

    this.fly(dt, time, b, active);
  }

  private fly(dt: number, time: number, b: Pick<Balloon, 'size' | 'stage' | 'danger'>, active: boolean) {
    const ball = this.ball, h = Math.min(dt, 0.034), open = this.state === 'open';
    this.balls.forEach((o, i) => { // De vorige ballon stijgt het beeld uit
      if (i === this.cur || this.gone[i] > 3) { if (i !== this.cur) o.visible = false; return; }
      this.gone[i] += dt; const g = this.gone[i]; o.position.y += dt * (1 + g * 9); o.position.x += Math.sin(g * 5) * dt * 0.8; o.rotation.z = Math.sin(g * 5) * 0.12;
    });
    if (this.state === 'burst') { this.shadow.visible = false; this.rag.rotation.set(Math.sin(time * 9) * 0.1 * this.kick, 0, Math.sin(time * 14) * 0.5 * this.kick); this.showCount(NOZZLE + 1.1, 1); return; }
    const want = open ? radius(b.size) * this.big * (active ? 1 : 0.9) : this.r;
    if (open) { this.rv += ((want - this.r) * 210 - this.rv * 13) * h; this.r = Math.max(0.05, this.r + this.rv * h); }
    const u = ball.u, r = this.r;
    u.uJelly.value = this.jelly; u.uDanger.value += ((open ? b.danger : 0) - u.uDanger.value) * Math.min(1, dt * 7); u.uFill.value = Math.min(1, b.size / 330);
    if (open) u.uFace.value = b.stage === 2 ? FACE.panic : b.stage === 1 ? FACE.uneasy : FACE.cool;
    this.sway += dt; const d = u.uDanger.value, tremble = d * d * 0.055;
    u.uSway.value = Math.sin(time * 1.7 + this.cast.seat) * 0.05;
    if (!open) this.free += dt;
    // Vastgeknoopt stijgt hij een stukje aan een touwtje
    const lift = open ? 0 : 0.42 * smooth(0.05, 0.6, this.free) + Math.sin(this.free * 2.4) * 0.05;
    let x = Math.sin(time * 71) * tremble, y = NOZZLE + 0.1 + lift + Math.sin(time * 83 + 1) * tremble, s = r, z = -0.3;
    if (this.state === 'bank' && this.leave === 'suck') { // Samenwerken: de ballon schiet de zeppelin in
      const k = smooth(0.55, 1.25, this.free); x += (this.goal.x - x) * k; y += (this.goal.y - y) * k; z += (this.goal.z - z) * k; s = r * (1 - 0.94 * k ** 3); ball.visible = k < 1;
    }
    const pull = Math.max(-0.16, Math.min(0.2, this.rv * 0.05));
    ball.position.set(x, y, z); ball.scale.set(s * (1 - pull * 0.6), s * (1 + pull), s * (1 - pull * 0.6)); ball.rotation.z = open ? Math.sin(time * 1.3 + this.cast.seat * 2) * 0.03 : Math.sin(this.free * 1.8) * 0.05;
    this.shadow.visible = ball.visible && z > -1; this.shadow.position.set(x + 0.42, y - 0.42, -1.99); this.shadow.scale.set(ball.scale.x, ball.scale.y, 0.0001); this.shadow.rotation.z = ball.rotation.z;
    this.string.visible = this.state === 'bank' && this.leave === 'up'; this.string.scale.y = Math.max(0.01, lift + 0.06); this.string.position.set(0, NOZZLE + 0.06 + lift / 2, -0.3);
    this.showCount(y + s * 0.42, Math.max(0.75, Math.min(1.3, s * 0.95)));
  }

  /** Getal bij een vastgeknoopte of geknapte ballon. */
  private showCount(y: number, size: number) {
    const a = this.countAt; this.figure.visible = this.state !== 'open' && a > 0 && (this.leave === 'up' || this.free < 1.15);
    const pop = a < 0.12 ? a / 0.12 * 1.35 : a < 0.24 ? 1.35 - (a - 0.12) / 0.12 * 0.35 : 1;
    this.figure.position.set(0, y, 0.9); this.figure.scale.setScalar(Math.max(0.01, size * pop));
  }
  /** Het getal springt nog eens op, bijvoorbeeld voor de beste van de ronde. */
  shout() { this.countAt = 0; this.jelly = 1; }

  /** Middelpunt van de ballon in de wereld. */
  center(out: Vector3) { return out.set(0, NOZZLE + 0.1 + this.r * 1.05, 0.2).applyMatrix4(this.matrixWorld); }
  spot(x: number, y: number, z: number, out: Vector3) { return out.set(x, y, z).applyMatrix4(this.matrixWorld); }
  dispose() { this.lines.dispose(); this.tag.map.dispose(); }
}
