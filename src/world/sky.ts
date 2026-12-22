import { BackSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, MeshBasicMaterial, Object3D, ShaderMaterial, SphereGeometry } from 'three';
import { makeRandom } from '../core/rng';
import { GLSL_NOISE, shared } from './materials';
import { merge, part } from './geo';
import { FOG } from './water';

/** Geschilderde hemel met zonnestralen en boetseerwolken die langzaam voorbij drijven. */
export class Sky extends Group {
  private clouds: InstancedMesh;
  private spots: { x: number; y: number; z: number; s: number; v: number }[] = [];
  private o = new Object3D();

  constructor() {
    super();
    const dome = new Mesh(new SphereGeometry(420, 32, 20), new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: { uTime: shared.uTime, uFog: { value: FOG } },
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vD; uniform float uTime; uniform vec3 uFog; ${GLSL_NOISE}
        void main(){ vec3 d=normalize(vD); float y=d.y;
          vec3 c=mix(uFog,vec3(.42,.80,.93),smoothstep(-.01,.16,y)); c=mix(c,vec3(.10,.50,.86),smoothstep(.10,.62,y));
          vec3 sd=normalize(vec3(-.55,.42,-.72)); float a=acos(clamp(dot(d,sd),-1.,1.));
          vec3 r=normalize(cross(sd,vec3(0,1,0))), u=cross(r,sd); float ang=atan(dot(d,u),dot(d,r));
          float rays=smoothstep(.1,.5,sin(ang*11.+uTime*.12)*.5+.5*sin(ang*5.-uTime*.07));
          c=mix(c,vec3(1.,.95,.74),exp(-a*3.4)*.55+rays*exp(-a*4.)*.22);
          c=mix(c,vec3(1.,.98,.82),smoothstep(.082,.074,a));
          float streak=smoothstep(.55,.72,fbm(vec2(atan(d.z,d.x)*5.,y*26.)+uTime*.01))*smoothstep(.04,.12,y)*smoothstep(.42,.2,y);
          c=mix(c,vec3(1.),streak*.28);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -1;
    this.add(dome);

    const r = makeRandom(5), puffs = [];
    for (let i = 0; i < 9; i++) {
      const t = i / 8 - 0.5, s = (1 - Math.abs(t) * 1.3) * (0.8 + r() * 0.5) + 0.35;
      puffs.push(part(new IcosahedronGeometry(1, 3), 0xb9d4ee, 0xffffff, { p: [t * 6.5, s * 0.55, (r() - 0.5) * 1.6], s: [s * 1.25, s, s], wob: 0.16, seed: i }));
    }
    this.clouds = new InstancedMesh(merge(puffs), new MeshBasicMaterial({ vertexColors: true, fog: false }), 26);
    for (let i = 0; i < 26; i++) {
      const low = i % 3 === 0;
      this.spots.push({ x: r() * 520 - 260, y: low ? 26 + r() * 12 : 48 + r() * 40, z: -90 - r() * 190, s: 3 + r() * 4.5, v: 0.4 + r() * 0.8 });
    }
    this.clouds.frustumCulled = false;
    this.add(this.clouds);
  }

  update(time: number) {
    this.spots.forEach((c, i) => {
      this.o.position.set(((c.x + time * c.v + 260) % 520) - 260, c.y + Math.sin(time * 0.2 + i) * 0.8, c.z);
      this.o.scale.set(c.s, c.s * 0.8, c.s);
      this.o.updateMatrix();
      this.clouds.setMatrixAt(i, this.o.matrix);
    });
    this.clouds.instanceMatrix.needsUpdate = true;
  }
}
