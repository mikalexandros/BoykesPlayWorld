import { BoxGeometry, Color, CylinderGeometry, ExtrudeGeometry, Group, IcosahedronGeometry, InstancedMesh, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, Shape, SphereGeometry, Vector3 } from 'three';
import { drawnMesh, GLSL_DOTS, hull, ink, Kit, pen, POP } from './ink';

/** Achterdoek: stripinkt-stralen en rasterpunten op papier. De gekleurde kaders springen er daardoor vanzelf uit. */
export class Backdrop extends Mesh<PlaneGeometry, ShaderMaterial> {
  constructor(a: number, b: number, dot: number) {
    super(new PlaneGeometry(150, 110), new ShaderMaterial({
      uniforms: { ...pen, uA: { value: new Color(a) }, uB: { value: new Color(b) }, uC: { value: new Color(dot) }, uKick: { value: 0 } },
      vertexShader: 'varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: /* glsl */ `varying vec2 vP; uniform vec3 uA, uB, uC; uniform float uTime, uKick; ${GLSL_DOTS}
        void main(){ float r = length(vP), a = atan(vP.y, vP.x) / 6.28318 * 22. - uTime * .11, w = min(.4, fwidth(a) + .001), ray = smoothstep(.5 - w*2., .5 + w*2., abs(fract(a) - .5) * 2.);
          vec3 c = mix(uA, uB, ray); c = mix(c, uC, dots(gl_FragCoord.xy, uCell * 2.4, clamp((r - 7. - uKick * 2.5) * .03, 0., .5)));
          gl_FragColor = vec4(c, 1.);
          #include <colorspace_fragment>
        }`,
    }));
    this.position.z = -16; this.frustumCulled = false;
  }
  /** De rasterpunten wijken even terug op de tel; `k` van 0 tot 1. */
  beat(k: number) { this.material.uniforms.uKick.value = k; }
}

/** Stripwolken die langzaam voorbijdrijven, plus twee dikke vooraan in de onderhoeken: die geven diepte. */
export class Clouds extends Group {
  private body: InstancedMesh; private m = new Matrix4(); private q = new Quaternion(); private spots: [number, number, number, number][] = [[-19, 12, 1.5, 0.35], [15, 13.5, 1.9, 0.28], [-8, 15.5, 1.1, 0.45], [23, 5, 1.7, 0.3], [-24, 2.5, 2, 0.24], [6, -5.5, 1.8, 0.33], [-13, -6, 1.4, 0.4]];
  /** Midden en halve breedte en hoogte van het speelbeeld; daar hangen de voorste wolken aan. */
  readonly view = { x: 0, y: 0, w: 20, h: 10 };
  constructor() {
    super();
    const k = new Kit(); for (const [x, y, r] of [[0, 0, 1], [-1.05, -0.2, 0.72], [1.1, -0.22, 0.78], [0.5, 0.42, 0.72], [-0.52, 0.34, 0.66], [1.85, -0.42, 0.44], [-1.75, -0.42, 0.42]]) k.add(new IcosahedronGeometry(1, 3), POP.white, [x, y, 0], [0, 0, 0], [r, r, r * 0.5]);
    const g = k.build(); this.body = new InstancedMesh(g, ink(), this.spots.length + 2); const line = new InstancedMesh(g, hull({}, 1.8), this.spots.length + 2); line.instanceMatrix = this.body.instanceMatrix;
    this.body.frustumCulled = line.frustumCulled = false; this.add(this.body, line);
  }
  update(time: number) {
    this.spots.forEach(([x, y, s, v], i) => this.body.setMatrixAt(i, this.m.compose(new Vector3(((x + time * v + 34) % 68 + 68) % 68 - 34, y + Math.sin(time * 0.5 + i) * 0.3, -9 - i * 0.4), this.q, new Vector3(s, s, s))));
    const { x, y, w, h } = this.view, size = Math.min(1.5, w * 0.11);
    for (const s of [-1, 1]) this.body.setMatrixAt(this.spots.length + (s + 1) / 2, this.m.compose(new Vector3(x + s * (w - size * 0.35) + Math.sin(time * 0.4 + s) * 0.18, y - h + size * 0.22 + Math.sin(time * 0.6 + s * 2) * 0.1, 2.4), this.q, new Vector3(size, size, size)));
    this.body.instanceMatrix.needsUpdate = true;
  }
}

/** De zeppelin van het samenwerken: eerst een slappe lap, vol een strakke bol. `air` loopt van 0 tot 1. */
export class Zeppelin extends Group {
  air = 0; private shown = 0; private gulp = 0; private u = { uAir: { value: 0 }, uGulp: { value: 0 } }; private prop: Mesh; private tail = new Group(); private gondola: Mesh; private skin: Mesh; private fly = 0; private flying = false;
  constructor() {
    super();
    const g = new SphereGeometry(1, 72, 40), head = 'uniform float uAir, uGulp;';
    // Slap: platter, doorgezakt aan de uiteinden en vol rimpels
    const move = `{ float k = uAir, s = 1. - k; float wr = sin(p.x*13. + p.z*4.) * .10 + sin(p.x*29. - p.z*7.) * .04;
      p.y *= mix(.26, 1., k) * (1. + uGulp * .12 * sin(uTime*16. + p.x*3.)); p.y += s * (wr * (1. - abs(p.x)) - p.x*p.x*.55 - .1); p.x *= mix(.93, 1., k); }`;
    this.skin = drawnMesh(new Kit().add(g, POP.yellow).build(), { uniforms: this.u, head, move, shine: 0.965, look: `{ float b = abs(vP.x) < .3 ? 0. : step(.5, fract(vP.x * 3.2 + .25)); c = mix(vec3(1., .69, .01), vec3(.91, .015, .04), b); if (abs(abs(vP.x) - .3) < .012) c = vec3(.006, .004, .012);
      float e = star5(vP.xy * vec2(5.4, 1.55), 1.12, .5), w = fwidth(e); if (abs(vP.x) < .3 && vP.z > 0.) { c = mix(vec3(1.), c, smoothstep(-w, w, e)); c = mix(vec3(.006, .004, .012), c, smoothstep(.05, .05 + w, abs(e))); } }` });
    this.add(this.skin);
    const rig = new Kit().add(new BoxGeometry(2.4, 0.55, 0.9), POP.blue, [0, -2.05, 0.5]).add(new BoxGeometry(2.6, 0.14, 1.05), POP.white, [0, -1.75, 0.5]);
    for (const x of [-0.75, 0, 0.75]) rig.add(new CylinderGeometry(0.17, 0.17, 0.1, 16), POP.cyan, [x, -2.02, 0.96], [Math.PI / 2, 0, 0]);
    for (const s of [-1, 1]) rig.add(new CylinderGeometry(0.04, 0.04, 0.9, 6), 0x120d1c, [s, -1.45, 0.5]);
    this.gondola = drawnMesh(rig.build()); this.add(this.gondola);
    // Staart: vier vinnen, waarvan je er drie ziet
    const fin = new Shape(); fin.moveTo(1.7, 0); fin.quadraticCurveTo(0.5, 0.5, 0.1, 1.5); fin.lineTo(-0.75, 1.7); fin.lineTo(-0.5, 0); fin.closePath();
    const fins = new Kit(); for (const s of [1, -1]) fins.add(new ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false }), POP.red, [-5.6, s * 0.35, -0.08], [s > 0 ? 0 : Math.PI, 0, 0]).add(new BoxGeometry(0.62, 0.2, 0.24), POP.white, [-5.95, s * 1.7, 0]);
    fins.add(new ExtrudeGeometry(fin, { depth: 0.16, bevelEnabled: false }), POP.red, [-5.6, 0, 0.3], [Math.PI / 2 - 0.25, 0, 0]);
    this.tail.add(drawnMesh(fins.build())); this.add(this.tail);
    this.prop = drawnMesh(new Kit().add(new BoxGeometry(0.1, 1.5, 0.24), POP.white).add(new SphereGeometry(0.2, 12, 10), POP.red).build()); this.prop.position.set(-6.75, 0, 0); this.tail.add(this.prop);
  }
  gulpAir() { this.gulp = 1; }
  launch() { this.flying = true; }
  update(dt: number, time: number) {
    this.shown += (this.air - this.shown) * (1 - Math.exp(-dt * 3)); this.gulp *= Math.exp(-dt * 2.5);
    this.u.uAir.value = Math.min(1, this.shown); this.u.uGulp.value = this.gulp; if (this.flying) this.fly = Math.min(1, this.fly + dt * 0.4);
    this.skin.scale.set(6.3, 1.75, 1.7).multiplyScalar(1 + this.gulp * 0.03);
    this.prop.rotation.x += dt * (1 + this.shown * 16);
    // Zolang hij slap is hangt de staart naar beneden en zit de gondel hoger tegen de lap aan.
    const limp = 1 - this.u.uAir.value; this.gondola.position.y = limp * 0.95; this.tail.position.set(limp * 0.35, -limp * 0.95, 0); this.tail.rotation.z = limp * 0.35;
    this.position.y = this.userData.y + Math.sin(time * 1.1) * 0.08 * (0.3 + this.shown) + this.fly * this.fly * 1.6; this.rotation.z = Math.sin(time * 0.8) * 0.015 * (0.3 + this.shown) + this.fly * 0.05;
  }
}
