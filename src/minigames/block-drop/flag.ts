import { BoxGeometry, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial } from 'three';
import { drawn } from '../kit';
import { ball, bar, cityMaterial, INK, join, ROLE, soft } from './shapes';
import { FONT } from './signs';

/** Doel bij samenwerken: een grote vlag op een zwevend platform, met een lint op de hoogte die de toren moet halen. */
export class Flag extends Group {
  private night = { uNight: { value: 0 }, uTime: { value: 0 } }; private ribbon: Mesh;
  constructor(height: number) {
    super();
    const pole = new Mesh(join([soft(1.7, 0.24, 1.4, 0.1, INK.cream, [-5.9, -0.6, 0], { seg: 2 }), soft(1.2, 0.3, 1, 0.1, INK.navy, [-5.9, -0.84, 0], { seg: 2 }), bar(0.11, 4.4, 0.11, INK.cream, [-5.9, 1.6, 0]), ball(0.2, INK.sun, [-5.9, 3.9, 0], { role: ROLE.lamp, d: 2 })]), cityMaterial(this.night));
    const { map, redraw } = drawn(512, 320, (g, w, h) => {
      g.fillStyle = '#ff7a2b'; g.fillRect(0, 0, w, h); g.fillStyle = '#fffaf2'; g.fillRect(0, h * 0.72, w, h * 0.1);
      g.font = `150px ${FONT}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Doel', w / 2, h * 0.38);
    });
    void document.fonts.load(`64px ${FONT}`).then(() => redraw());
    const cloth = new Mesh(new PlaneGeometry(2.6, 1.62, 20, 6).translate(1.3, 0, 0), new ShaderMaterial({
      uniforms: { ...this.night, uMap: { value: map } }, side: DoubleSide,
      vertexShader: 'uniform float uTime; varying vec2 vP; varying float vS; void main(){ vP = uv; vec3 p = position; float a = p.x * 2.4 - uTime * 5.; p.z += sin(a) * .2 * p.x * .5; p.y += cos(a * .7) * .05 * p.x; vS = .92 + .16 * cos(a) * min(1., p.x); gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.); }',
      fragmentShader: 'uniform sampler2D uMap; varying vec2 vP; varying float vS; void main(){ gl_FragColor = vec4(texture2D(uMap, vP).rgb * vS, 1.);\n#include <colorspace_fragment>\n}',
    }));
    cloth.position.set(-5.8, 2.75, 0);
    this.ribbon = new Mesh(new BoxGeometry(8.6, 0.07, 0.07).translate(-1.5, 0, 1.25), new MeshBasicMaterial({ color: '#ffd65a', transparent: true, opacity: 0.85 }));
    this.add(pole, cloth, this.ribbon); this.position.y = height;
  }
  update(time: number, day: number) { this.night.uTime.value = time; this.night.uNight.value = Math.max(0, day - 1); (this.ribbon.material as MeshBasicMaterial).opacity = 0.65 + 0.25 * Math.sin(time * 4); }
}
