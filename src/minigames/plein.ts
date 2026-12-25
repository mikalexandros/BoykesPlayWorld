import { Color, DirectionalLight, Float32BufferAttribute, HemisphereLight, Matrix4, Mesh, PlaneGeometry, Scene, Vector3, type BufferGeometry, type Material, type PerspectiveCamera } from 'three';
import { reducedMotion, settings } from '../core/settings';
import { bush, FLORA, FLORA_SOLID, palm } from '../world/flora';
import { Life, type Resident, type ResidentOptions, type Species } from '../world/life';
import { clay, shared } from '../world/materials';
import { PAL } from '../world/palette';
import { Joiner } from '../world/stationKit';
import { disposeTree } from './kit';

/** Hoever iets dat rechtop staat op het beeld naar boven leunt. De grond blijft recht van boven gezien, dus daar past een tekening precies op. */
const LEAN = 0.8, SHEAR = new Matrix4().set(1, 0, 0, 0, 0, 1, 0, 0, 0, -LEAN, 1, 0, 0, 0, 0, 1);
/** Vaste lens: van ver weg, zodat hoge dingen aan de rand niet omvallen. */
const LENS = 16;
const lin = (hex: number) => { const { r, g, b } = new Color(hex); return `vec3(${[r, g, b].map((v) => v.toFixed(4)).join()})`; };

/** Zand met een rustig stukje zee. `side` is een GLSL-uitdrukking met `p` als plek op de grond: boven 0 is zand, eronder water. */
const shore = (side: string) => /* glsl */`{ vec2 p = vWP.xz; float d = ${side} + sin(p.x*.55+p.y*.3)*.5 + sin(p.y*.8-p.x*.2)*.28, t = sin(uTime*.55)*.22, w = fwidth(d);
  vec3 c = mix(${lin(0xf6e8cc)}, ${lin(0xfbf4e6)}, smoothstep(.2,.8,vn(p*.16)));
  c = mix(c, ${lin(0xe9d3ab)}, 1.-smoothstep(.75,1.15,d));
  vec3 sea = mix(${lin(0x88c8df)}, ${lin(0x40a2c5)}, smoothstep(-.6,-3.4,d)); sea = mix(sea, ${lin(0x2e86ce)}, smoothstep(-3.,-7.5,d));
  c = mix(c, sea, 1.-smoothstep(-w,w,d-t));
  c = mix(c, vec3(1.), 1.-smoothstep(.16-w,.16+w,abs(d-t+.1)));
  c = mix(c, vec3(1.), .75*(1.-smoothstep(.06-w,.06+w,abs(d-t+1.25+.2*sin(p.x*.9+uTime*.4)))));
  diffuseColor.rgb = c; }`;

/**
 * Het plein op het eiland waar een 2D-minigame op tafel ligt: grond, decor en bewoners die meekijken, recht van boven gezien.
 * Het spel zelf tekent op een doorzichtig canvas erboven; `aim` houdt die twee precies op elkaar. x is rechts en z naar onderen; het blad ligt op hoogte 0.
 */
export class Plein {
  readonly scene = new Scene();
  private life: Life; private fans: Resident[] = []; private models: Mesh[] = []; private at = { x: 0, y: 0, k: 40 }; private wood = clay({ sway: true, rim: 0.28 });
  private kept = { dusk: shared.uDusk.value, deep: shared.uDeep.value, veiled: shared.uVeiled.value, shade: shared.uShade.value.clone() };

  /** `floor` is de hoogte van de grond onder de tafel, `sea` zegt waar het water begint (zie `shore`) en `wet` hoeveel dieper dat water ligt. */
  constructor(private camera: PerspectiveCamera, readonly floor: number, sea: string, wet = 0) {
    const { scene } = this, { quality } = settings; scene.background = new Color(0x2e86ce);
    // Hier is het altijd volop dag, ook als het op het bord al avond is.
    shared.uDusk.value = shared.uDeep.value = shared.uVeiled.value = 0; shared.uShade.value.setRGB(0.98, 0.96, 1.14);
    const sun = new DirectionalLight(0xfbf9f5, 2.42); sun.position.set(-11, 24, 7);
    if (quality !== 'laag') { sun.castShadow = true; sun.shadow.mapSize.setScalar(quality === 'hoog' ? 2048 : 1024); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.05; const c = sun.shadow.camera; c.left = c.bottom = -17; c.right = c.top = 17; c.near = 4; c.far = 48; }
    scene.add(sun, new HemisphereLight(0xe1edf7, 0x9ebbd2, 1.6));
    const ground = new PlaneGeometry(150, 150).rotateX(-Math.PI / 2); ground.setAttribute('color', new Float32BufferAttribute(new Float32Array(12).fill(1), 3));
    this.put(ground, clay({ rim: 0, colorGLSL: shore(sea) }), 0, floor - wet, 0).castShadow = false;
    this.life = new Life(scene, () => floor);
    // Pas vlak voor het tekenen staat vast hoever het beeld opzij is geschoven voor een venster.
    scene.onBeforeRender = () => { this.settle(); camera.matrixWorldInverse.multiply(SHEAR); };
  }

  put(g: BufferGeometry, m: Material, x = 0, y = 0, z = 0, s = 1) {
    const mesh = new Mesh(g, m); mesh.position.set(x, y, z); mesh.scale.setScalar(s); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; this.models.push(mesh); this.scene.add(mesh); return mesh;
  }
  /** Timmerwerk in één tekenopdracht. */
  build(make: (j: Joiner) => void) { const j = new Joiner(); make(j); return this.put(j.build(), this.wood); }
  palm(x: number, z: number, tall: number, lean: number, seed: number) { this.put(palm(tall, lean, seed), FLORA, x, this.floor, z); }
  bush(x: number, z: number, seed: number, s = 1, up = 0) { this.put(bush(PAL.leaf, seed), FLORA_SOLID, x, this.floor + up, z, s); }
  /** Een bewoner die meekijkt. */
  fan(species: Species, x: number, z: number, o: Omit<ResidentOptions, 'at'> = {}) { this.fans.push(this.life.add(species, { at: [x, z], yaw: Math.abs(x) < 5 ? 0 : Math.sign(-x) * 0.75, scale: 1.25, ...o })); }

  /** Het midden van de tafel ligt op het scherm op (x, y), en één eenheid is `k` beeldpunten. */
  aim(x: number, y: number, k: number) { Object.assign(this.at, { x, y, k }); }
  private settle() {
    const { camera: c, at } = this, v = c.view?.enabled ? c.view : null, high = innerHeight / 2 / (Math.tan(LENS * Math.PI / 360) * at.k);
    if (c.fov !== LENS || Math.abs(c.far - high * 2) > 1) { c.fov = LENS; c.near = high / 2; c.far = high * 2; c.updateProjectionMatrix(); }
    c.position.set((innerWidth / 2 - (v?.offsetX ?? 0) - at.x) / at.k, high, (innerHeight / 2 - (v?.offsetY ?? 0) - at.y) / at.k); c.rotation.set(-Math.PI / 2, 0, 0); c.updateMatrixWorld();
  }
  update(dt: number, time: number) { this.settle(); this.life.update(dt, time, this.camera); }

  /** Er gebeurt iets op (x, z): wie dichtbij staat kijkt op, en bij iets moois springt hij. */
  react(what: 'good' | 'bad' | 'win', x: number, z: number, radius = 9) {
    this.life.react(what, AT.set(x, this.floor, z), radius);
    if (what !== 'bad' && !reducedMotion()) for (const f of this.fans) if (Math.hypot(f.position.x - x, f.position.z - z) < radius) f.hop(0.5);
  }

  dispose() {
    const { kept } = this; shared.uDusk.value = kept.dusk; shared.uDeep.value = kept.deep; shared.uVeiled.value = kept.veiled; shared.uShade.value.copy(kept.shade);
    // De bladmaterialen horen bij de wereld en blijven dus heel.
    for (const m of this.models) { m.geometry.dispose(); m.removeFromParent(); if (m.material !== FLORA && m.material !== FLORA_SOLID) (m.material as Material).dispose(); }
    disposeTree(this.scene);
  }
}
const AT = new Vector3();
