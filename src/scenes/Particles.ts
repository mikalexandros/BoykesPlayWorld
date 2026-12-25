import { Color, DoubleSide, DynamicDrawUsage, Euler, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, Quaternion, ShaderMaterial, Vector3, type Camera } from 'three';
import { PAL } from '../world/palette';

/** Vormen die de shader zelf tekent, dus alles past in één tekenopdracht. */
export const SHAPE = { puff: 0, pearl: 1, petal: 2, star: 3, ripple: 4, bubble: 5, glint: 6, aura: 7 } as const;

const material = () => new ShaderMaterial({
  transparent: true, depthWrite: false, side: DoubleSide,
  vertexShader: /* glsl */ `attribute vec2 look; varying vec2 vP; varying vec3 vC; varying float vK; varying float vA;
    void main(){ vP = position.xy*2.; vC = instanceColor; vK = look.x; vA = look.y;
      gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position,1.); }`,
  fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vC; varying float vK; varying float vA;
    float sq(float x){ return x*x; }
    float edge(float d){ float w = fwidth(d)+.015; return smoothstep(w, -w, d); }
    void main(){
      float r = length(vP), a = 0., an = atan(vP.x, vP.y); vec3 c = vC;
      if (vK < .5) { a = pow(max(0., 1.-r), 1.6); }
      else if (vK < 1.5) { a = edge(r-.92); float z = sqrt(max(0., 1.-r*r));
        c *= .72 + .42*clamp(dot(vec3(vP,z), vec3(-.4,.7,.6)), 0., 1.); c += .7*smoothstep(.34,.06, length(vP-vec2(-.3,.36))); c += vec3(.14,.17,.22)*pow(1.-z,2.); }
      else if (vK < 2.5) { float y = vP.y*.5+.5, w = .66*pow(max(0.,sin(3.1416*pow(y,.72))),.6);
        float d = abs(vP.x) - w + .34*smoothstep(.78,1.,y)*smoothstep(.22,.0,abs(vP.x)); a = edge(d);
        c = mix(c*vec3(.72,.78,.88), mix(c, vec3(1.), .38), smoothstep(.05,.95,y)); c *= .92 + .16*smoothstep(.0,.3,abs(vP.x)); }
      else if (vK < 3.5) { float d = r - .72 - .2*cos(an*5.); a = edge(d);
        c = mix(c, vec3(1.,.97,.86), .55*smoothstep(-.1,-.75,d)); c *= .82 + .24*smoothstep(-.8,.7,vP.y); }
      else if (vK < 4.5) { a = exp(-sq((r-.78)*9.)) + .35*exp(-sq((r-.52)*13.)); c = mix(c, vec3(1.), .25); }
      else if (vK < 5.5) { a = edge(r-.92)*(.14 + .7*smoothstep(.55,.92,r)) ; float h = smoothstep(.2,.1,length((vP-vec2(-.34,.4))*vec2(1.,1.3)));
        c = mix(c, vec3(1.), h*.9 + .25*vP.y); a = max(a, h*.95); }
      else if (vK < 6.5) { a = clamp(exp(-abs(vP.x*vP.y)*70.)*pow(max(0.,1.-r),1.3)*1.5 + pow(max(0.,1.-r*2.6),2.), 0., 1.); c = mix(c, vec3(1.), .55*smoothstep(.5,.0,r)); }
      else { float ring = exp(-sq((r-.7)*15.)), wide = exp(-sq((r-.7)*4.6));
        // Krans van druppels rond de ring: groot en klein om en om
        float s = 6.2832/16., i = floor(an/s+.5), q = an - i*s, big = mod(i,2.);
        float drop = edge(length(vec2(q*.86, (r-.86)*.8)) - mix(.028,.05,big));
        a = clamp(ring + wide*.5 + drop, 0., 1.); c = mix(c, vec3(1.,.98,.92), clamp(ring*.18 + drop*.35, 0., 1.)); }
      a *= vA; if (a < .004) discard;
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
});
let shared: ShaderMaterial | undefined;
const quad = new PlaneGeometry(1, 1), UNIT = new Vector3(1, 1, 1);

/** Verzameling zachte, platte vormpjes die elk hun eigen plek, kleur en doorzichtigheid hebben. */
export class SoftSprites extends InstancedMesh {
  private look: InstancedBufferAttribute;
  private m = new Matrix4(); private c = new Color(); private s = new Vector3();
  constructor(n: number) {
    super(quad.clone(), (shared ??= material()), n);
    this.frustumCulled = false; this.renderOrder = 2;
    this.look = new InstancedBufferAttribute(new Float32Array(n * 2), 2); this.look.setUsage(DynamicDrawUsage); this.geometry.setAttribute('look', this.look);
    this.instanceMatrix.setUsage(DynamicDrawUsage);
    for (let i = 0; i < n; i++) { this.setColorAt(i, this.c.setHex(0xffffff)); this.hide(i); }
  }
  tint(i: number, color: number | string) { this.setColorAt(i, this.c.set(color)); this.instanceColor!.needsUpdate = true; }
  put(i: number, shape: number, p: Vector3, q: Quaternion, size: number, alpha = 1) {
    this.setMatrixAt(i, this.m.compose(p, q, this.s.copy(UNIT).multiplyScalar(size))); this.look.setXY(i, shape, alpha);
    this.instanceMatrix.needsUpdate = this.look.needsUpdate = true;
  }
  dispose() { this.geometry.dispose(); return super.dispose(); }
  hide(i: number) { this.setMatrixAt(i, this.m.makeScale(0, 0, 0)); this.instanceMatrix.needsUpdate = true; }
}

interface Bit { on: boolean; p: Vector3; v: Vector3; life: number; max: number; size: number; grow: number; g: number; drag: number; shape: number; alpha: number; r: Vector3; w: Vector3; curl: number; tumble: boolean }
interface Burst { count: number; speed: number; up: number; size: number; life: number; gravity: number; shapes: number[]; drag?: number; grow?: number; alpha?: number; curl?: number; spread?: number; tumble?: boolean }
const N = 420, FLAT = new Quaternion().setFromEuler(new Euler(-Math.PI / 2, 0, 0));
const CONFETTI = [PAL.rose[1], PAL.rose[2], PAL.orchid[1], PAL.apricot[1], PAL.mint[1], PAL.sky[1], PAL.lilac[1]];

/** Eén vaste pool voor stof, bloesem, sterren, bellen en rimpels. */
export class Particles extends SoftSprites {
  private bits: Bit[] = Array.from({ length: N }, () => ({ on: false, p: new Vector3(), v: new Vector3(), life: 0, max: 1, size: 1, grow: 0, g: 0, drag: 1, shape: 0, alpha: 1, r: new Vector3(), w: new Vector3(), curl: 0, tumble: false }));
  private at = 0; private q = new Quaternion(); private e = new Euler(); private rest = new Vector3(0, 0, 1);
  constructor() { super(N); }

  private next(shape: number, at: Vector3, color: number | string) {
    const i = this.at++ % N, b = this.bits[i];
    b.on = true; b.life = 0; b.p.copy(at); b.v.set(0, 0, 0); b.shape = shape; b.alpha = 1; b.grow = 0; b.g = 0; b.drag = 1.4; b.curl = 0; b.tumble = false; b.r.set(0, 0, 0); b.w.set(0, 0, 0);
    this.tint(i, color);
    return b;
  }
  burst(at: Vector3, colors: readonly (number | string)[], o: Burst) {
    for (let k = 0; k < o.count; k++) {
      const b = this.next(o.shapes[k % o.shapes.length], at, colors[Math.floor(Math.random() * colors.length)]);
      const a = (k + Math.random()) / o.count * 6.283, s = o.speed * (0.45 + Math.random() * 0.55), d = (o.spread ?? 0) * (0.6 + Math.random() * 0.4);
      b.p.x += Math.cos(a) * d; b.p.z += Math.sin(a) * d; b.p.y += Math.random() * d * 0.4;
      b.v.set(Math.cos(a) * s, o.up * (0.4 + Math.random() * 0.8), Math.sin(a) * s);
      b.max = o.life * (0.65 + Math.random() * 0.6); b.size = o.size * (0.55 + Math.random() * 0.8); b.g = o.gravity; b.drag = o.drag ?? 1.4; b.grow = o.grow ?? 0; b.alpha = o.alpha ?? 1; b.curl = o.curl ?? 0;
      b.tumble = !!o.tumble; b.r.random().multiplyScalar(6.28); b.w.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5).multiplyScalar(o.tumble ? 9 : 2);
    }
  }
  /** Rimpel die over de grond uitdijt, of (rechtop) een lichtring naar de camera. */
  ripple(at: Vector3, color: number | string, size = 2.6, life = 0.6, upright = false) {
    const b = this.next(SHAPE.ripple, at, color); b.max = life; b.size = size * 0.3; b.grow = size * 0.7; b.tumble = !upright; b.r.set(-1, 0, 0);
    if (!upright) b.p.y += 0.07;
  }
  land(at: Vector3, color: number) {
    this.ripple(at, color, 3.5);
    this.burst(at, [PAL.pearl, PAL.shell], { count: 7, speed: 2.6, up: 0.9, size: 0.62, life: 0.55, gravity: 0.4, drag: 3.2, grow: 0.5, alpha: 0.6, spread: 0.45, shapes: [SHAPE.puff] });
    this.burst(at, [color, PAL.gold[2]], { count: 6, speed: 2.1, up: 3.4, size: 0.32, life: 0.55, gravity: 5, spread: 0.4, shapes: [SHAPE.glint, SHAPE.pearl] });
  }
  hit(at: Vector3) {
    this.burst(at, [PAL.gold[2], PAL.rose[2], PAL.mint[2], PAL.pearl], { count: 16, speed: 4.6, up: 3, size: 0.34, life: 0.5, gravity: 4, shapes: [SHAPE.glint, SHAPE.star, SHAPE.glint, SHAPE.pearl] });
  }
  /** Flits rond de dobbelsteen; `at` ligt er net achter, zodat de ogen vrij blijven. */
  reveal(at: Vector3) {
    this.ripple(at, PAL.gold[2], 4.4, 0.55, true);
    this.burst(at, [PAL.gold[2], PAL.gold[1], PAL.pearl, PAL.rose[2]], { count: 14, speed: 4, up: 2.6, size: 0.46, life: 0.7, gravity: 1.5, spread: 0.8, shapes: [SHAPE.glint, SHAPE.glint, SHAPE.star] });
  }
  /** Stroming mee: een aquablauwe werveling die omhoog krult. */
  swirl(at: Vector3) {
    this.ripple(at, PAL.lagoon[2], 3, 0.7);
    this.burst(at, [PAL.lagoon[1], PAL.lagoon[2], PAL.mint[2], PAL.pearl], { count: 22, speed: 0.4, up: 3, size: 0.36, life: 1, gravity: 0, drag: 0.8, spread: 1, curl: 7, shapes: [SHAPE.pearl, SHAPE.glint, SHAPE.bubble] });
  }
  /** Uitgegleden: een handvol roze zeepbellen. */
  bubbles(at: Vector3) {
    this.ripple(at, PAL.rose[1], 3, 0.7);
    this.burst(at, [PAL.rose[1], PAL.rose[2], PAL.orchid[2], PAL.shell], { count: 16, speed: 1.8, up: 2, size: 0.6, life: 1.2, gravity: -0.8, drag: 1.8, spread: 0.6, shapes: [SHAPE.bubble, SHAPE.bubble, SHAPE.pearl] });
  }
  confetti(at: Vector3) {
    this.burst(at, CONFETTI, { count: 46, speed: 5.4, up: 13, size: 0.42, life: 3, gravity: 6.5, drag: 1.7, tumble: true, shapes: [SHAPE.petal] });
    this.burst(at, [PAL.gold[1], PAL.gold[2]], { count: 16, speed: 5, up: 13, size: 0.4, life: 2.6, gravity: 8, tumble: true, shapes: [SHAPE.star] });
    this.burst(at, [PAL.pearl, PAL.gold[2]], { count: 8, speed: 4, up: 10, size: 0.4, life: 1.8, gravity: 5, shapes: [SHAPE.glint, SHAPE.pearl] });
  }

  update(dt: number, camera: Camera) {
    for (let i = 0; i < N; i++) {
      const b = this.bits[i];
      if (!b.on) continue;
      b.life += dt;
      const k = b.life / b.max;
      if (k >= 1) { b.on = false; this.hide(i); continue; }
      b.v.y -= b.g * dt; b.v.multiplyScalar(Math.max(0, 1 - dt * b.drag));
      if (b.curl) { const x = b.v.x, c = b.curl * dt, cx = -Math.sin(b.life * 5 + i), cz = Math.cos(b.life * 5 + i); b.v.x = x + cx * c * 3; b.v.z += cz * c * 3; }
      b.p.addScaledVector(b.v, dt); b.r.addScaledVector(b.w, dt);
      if (b.shape === SHAPE.ripple) this.q.copy(b.tumble ? FLAT : camera.quaternion);
      else if (b.tumble) this.q.setFromEuler(this.e.set(b.r.x, b.r.y, b.r.z));
      else this.q.copy(camera.quaternion).multiply(TURN.setFromAxisAngle(this.rest, b.shape === SHAPE.glint ? b.w.z * 0.2 : b.shape === SHAPE.star ? b.r.z : 0));
      const soft = b.grow > 0, size = soft ? b.size + b.grow * (1 - (1 - k) ** 3) : b.size * Math.min(1, k * 7) * (1 - Math.max(0, k - 0.6) / 0.4) ** 0.6;
      this.put(i, b.shape, b.p, this.q, size, b.alpha * (soft ? (1 - k) ** 1.4 : Math.min(1, (1 - k) * 4)));
    }
  }
}
const TURN = new Quaternion();
