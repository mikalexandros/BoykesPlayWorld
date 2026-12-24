import { DynamicDrawUsage, Frustum, InstancedBufferAttribute, InstancedMesh, Matrix4, PlaneGeometry, ShaderMaterial, Sphere, Vector3 } from 'three';
import { day } from '../../daylight';
import { shared } from '../../materials';

/** Waterlijn van één ding: verander gerust alles, elk beeld. */
export class Rim {
  x = 0; z = 0; yaw = 0;
  /** Dikte van de schuimkraag. */
  wide = 0.1;
  /** Hekgolf, 0 tot 1. De boeg wijst naar +z. */
  wake = 0;
  /** Kring van een plons: 0 is net begonnen, 1 is uitgelopen. */
  ring = 1;
  /** Zichtbaarheid. */
  show = 1;
  constructor(/** Halve breedte en halve lengte op het water. */ readonly half: [number, number], /** Licht ondiep water eromheen, voor iets dat op de bodem staat. */ readonly shoal: number) {}
}

/** Streep die verdwijnt zodra hij een haar dreigt te worden. */
const LINE = 'float line(float d, float w){ float a = max(fwidth(d), .004); return smoothstep(-a, a, w-abs(d))*smoothstep(.02, .05, w); }';
/**
 * Waar iets de zee raakt: een koele schaduw, een ademende kraag, kringen van een plons en een hekgolf.
 * Alles wat drijft, zwemt of vaart deelt deze ene tekenopdracht.
 */
export class Foam extends InstancedMesh {
  private readonly rims: Rim[] = []; private readonly m = new Matrix4();
  private readonly hull: InstancedBufferAttribute; private readonly mood: InstancedBufferAttribute;
  /** Waar de camera bij het vorige beeld stond, en wat hij zag. Het water is altijd in beeld, dus dit klopt voor elke camera. */
  readonly eye = new Vector3(0, 99, 0); private readonly view = new Frustum(); private readonly ball = new Sphere();
  constructor(max: number) {
    super(new PlaneGeometry(2, 2).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, uniforms: { uTime: shared.uTime, foam: day.foam, deep: day.deep, shallow: day.shallow },
      vertexShader: `attribute vec4 hull, mood; varying vec2 vP; varying vec4 vH, vM; varying float vS;
        void main(){ vH = hull; vM = mood; vS = float(gl_InstanceID)*1.7; float side = hull.x+3.2+mood.x*3.5, back = hull.y+3.2+mood.x*11., front = hull.y+3.2;
          vP = vec2(position.x*side, mix(-back, front, position.z*.5+.5)); gl_Position = projectionMatrix*modelViewMatrix*instanceMatrix*vec4(vP.x, 0., vP.y, 1.); }`,
      fragmentShader: `varying vec2 vP; varying vec4 vH, vM; varying float vS; uniform float uTime; uniform vec3 foam, deep, shallow; ${LINE}
        void main(){
          vec2 r = vH.xy; float a = length(vP/r), b = length(vP/(r*r)), d = a*(a-1.)/max(b, .001), ang = atan(vP.x, vP.y);
          float wob = .055*sin(ang*3.+uTime*.9+vS)+.03*sin(ang*7.-uTime*.7+vS*2.);
          float white = line(d-.09-wob, vH.z*(1.+.25*sin(uTime*1.1+vS)));
          float k = fract(uTime*.16+vS*.37); white = max(white, line(d-.25-.7*k-wob*1.5, .065*sin(k*3.1416))*step(.01, vH.z));
          if (vM.y < 1.) white = max(white, max(line(d-3.*vM.y-wob*2., .17*(1.-vM.y)), line(d-1.7*vM.y-wob*2.5, .10*(1.-vM.y))));
          if (vM.x > .01) {
            // Twee lange strepen die achter het schip uit elkaar lopen, met ertussen korte golfjes die achterblijven
            float back = -vP.y+r.y*.35, reach = 2.5+10.*vM.x, gone = 1.-clamp(back/reach, 0., 1.), out_ = abs(vP.x)-r.x*.8-max(back,0.)*.27;
            float on = step(0., back)*step(back, reach); white = max(white, on*line(out_+.05*sin(back*2.2-uTime*3.), .26*gone*vM.x));
            float row = back*.62+out_*out_*.2-uTime*.2, f = fract(row)-.5; white = max(white, on*step(out_, -.18)*line(f*1.6, .16*gone*gone*vM.x)*step(.35, fract(floor(row)*.618+vS)));
          }
          vec4 under = vec4(deep*.6, .34*smoothstep(.55,-.25,d)); if (vH.w > .01) under = mix(under, vec4(shallow, vH.w), smoothstep(3.,.2,d+wob*3.));
          float alpha = max(under.a, white*.95)*vM.z; if (alpha < .01) discard;
          gl_FragColor = vec4(mix(under.rgb, foam*.93, white), alpha);
          #include <colorspace_fragment>
        }`,
    }), max);
    const attribute = () => { const a = new InstancedBufferAttribute(new Float32Array(max * 4), 4); a.setUsage(DynamicDrawUsage); return a; };
    this.geometry.setAttribute('hull', this.hull = attribute()); this.geometry.setAttribute('mood', this.mood = attribute());
    this.instanceMatrix.setUsage(DynamicDrawUsage); this.count = 0; this.renderOrder = 2; this.frustumCulled = false;
    this.onBeforeRender = (_gl, _scene, camera) => { this.eye.setFromMatrixPosition(camera.matrixWorld); this.view.setFromProjectionMatrix(this.m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse)); };
  }
  /** Ziet iemand deze plek op het water, van niet te ver weg? */
  sees(x: number, z: number, r: number, far = 80) { this.ball.center.set(x, 0, z); this.ball.radius = r; return this.eye.distanceTo(this.ball.center) < far && this.view.intersectsSphere(this.ball); }
  /** Dichtbij genoeg om te horen. */
  near(p: Vector3) { return this.eye.distanceTo(p) < 36; }
  rim(width: number, length: number, shoal = 0): Rim { const r = new Rim([width / 2, length / 2], shoal); this.rims.push(r); this.count = this.rims.length; return r; }
  update() {
    const { rims, hull, mood, m } = this;
    rims.forEach((r, i) => { this.setMatrixAt(i, m.makeRotationY(r.yaw).setPosition(r.x, 0.07, r.z)); hull.setXYZW(i, r.half[0], r.half[1], r.wide, r.shoal); mood.setXYZW(i, r.wake, r.ring, r.show, 0); });
    this.instanceMatrix.needsUpdate = hull.needsUpdate = mood.needsUpdate = true;
  }
}
