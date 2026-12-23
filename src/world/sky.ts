import { BackSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, Object3D, ShaderMaterial, SphereGeometry } from 'three';
import { makeRandom } from '../core/rng';
import { GLSL_NOISE, shared } from './materials';
import { merge, part } from './geo';
import { FOG } from './water';

interface Drift { x: number; y: number; z: number; s: number; flip: number; v: number }

/** Late namiddag: turkoois naar perzikroze, een grote zachte zon, een vleug regenboog en mollige wolken die voorbij drijven. */
export class Sky extends Group {
  private flocks: { mesh: InstancedMesh; spots: Drift[] }[] = [];
  private o = new Object3D();

  constructor() {
    super();
    const dome = new Mesh(new SphereGeometry(420, 32, 20), new ShaderMaterial({
      side: BackSide, depthWrite: false, uniforms: { uTime: shared.uTime, uFog: { value: FOG } },
      vertexShader: `varying vec3 vD; void main(){ vD=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
      fragmentShader: `varying vec3 vD; uniform float uTime; uniform vec3 uFog; ${GLSL_NOISE}
        void main(){ vec3 d=normalize(vD); float y=d.y;
          vec3 c=mix(uFog,vec3(1.,.78,.72),smoothstep(-.02,.06,y)); c=mix(c,vec3(.95,.76,.86),smoothstep(.03,.12,y)*.8);
          c=mix(c,vec3(.46,.78,.92),smoothstep(.07,.25,y)); c=mix(c,vec3(.16,.62,.82),smoothstep(.20,.62,y));
          // Zijdezachte veegwolken
          float az=atan(d.x,-d.z), veil=smoothstep(.42,.80,fbm(vec2(az*2.6+y*3.,y*13.-az*1.2)+uTime*.006))*smoothstep(.05,.16,y)*smoothstep(.58,.26,y);
          c=mix(c,vec3(1.,.90,.86),veil*.42);
          float a=acos(clamp(dot(d,normalize(vec3(-.62,.34,-.70))),-1.,1.));
          c=mix(c,vec3(1.,.82,.58),exp(-a*2.6)*.62); c=mix(c,vec3(1.,.95,.80),exp(-a*a*42.)*.8);
          c=mix(c,vec3(1.,.985,.92),1.-smoothstep(.070,.092,a));
          // Parelmoeren regenboog tegenover de zon
          float r=acos(clamp(dot(d,normalize(vec3(.42,-.12,-.90))),-1.,1.)), k=(r-.50)/.085;
          vec3 bow=.62+.38*cos(6.28*(k*.72+vec3(.02,.34,.64)));
          c=mix(c,c*.45+bow*.68,smoothstep(0.,.3,k)*smoothstep(1.,.7,k)*smoothstep(.02,.20,y)*.42);
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }));
    dome.renderOrder = -1;
    this.add(dome);

    const cloud = new ShaderMaterial({
      uniforms: { uFog: { value: FOG } },
      vertexShader: `varying vec3 vN; varying vec3 vW; varying float vH; void main(){ mat4 m=modelMatrix*instanceMatrix; vec4 w=m*vec4(position,1.);
        vN=normalize(mat3(m)*normal); vW=w.xyz; vH=position.y; gl_Position=projectionMatrix*viewMatrix*w; }`,
      fragmentShader: `varying vec3 vN; varying vec3 vW; varying float vH; uniform vec3 uFog;
        void main(){ vec3 N=normalize(vN), V=normalize(cameraPosition-vW); float up=N.y*.5+.5, sun=max(dot(N,normalize(vec3(-.6,.55,.2))),0.);
          vec3 c=mix(vec3(.80,.70,.94),vec3(1.,.80,.72),smoothstep(.05,.36,up+vH*.06)); c=mix(c,vec3(1.,.965,.93),smoothstep(.28,.74,up+vH*.07+sun*.16));
          float rim=pow(1.-abs(dot(N,V)),2.4); c=mix(c,vec3(1.,.90,.80),rim*.65);
          c=mix(c,uFog,0.04+.36*smoothstep(150.,330.,distance(cameraPosition,vW)));
          gl_FragColor=vec4(c,1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    });
    // Twee met de hand gestapelde wolken: een grote bol met kleinere buren en een laag, rond staartje
    const heaps: [number, number, number, number][][] = [
      [[0, 1.5, 0, 2.05], [-2.1, 0.9, 0.3, 1.4], [2.2, 1, -0.2, 1.5], [0.9, 2.7, -0.3, 1.25], [-3.6, 0.45, 0, 0.85], [3.9, 0.5, 0.2, 0.95], [5.1, 0.25, 0, 0.55], [0.4, 0.5, 1.1, 1.3], [-1.1, 2.4, 0.2, 0.9]],
      [[-0.8, 1.05, 0, 1.45], [1.1, 0.8, 0.2, 1.15], [-2.6, 0.55, 0, 0.9], [2.6, 0.45, 0, 0.75], [-0.1, 1.75, -0.2, 0.85], [3.6, 0.22, 0.1, 0.42]],
    ];
    const r = makeRandom(5);
    heaps.forEach((heap, k) => {
      const count = k ? 12 : 11;
      const g = merge(heap.map(([x, y, z, s], i) => part(new IcosahedronGeometry(1, 4), 0xffffff, 0xffffff, { p: [x, y, z], s: [s * 1.08, s * 0.94, s], wob: 0.09, freq: 1.3, seed: i + k * 20 })));
      const mesh = new InstancedMesh(g, cloud, count), spots: Drift[] = [];
      for (let i = 0; i < count; i++) {
        const low = i % 3 === 0;
        spots.push({ x: (i + r() * 0.8) / count * 520 - 260, y: low ? 24 + r() * 10 : 46 + r() * 46, z: -120 - r() * 170, s: (k ? 3.2 : 3.6) + r() * r() * 5, flip: r() > 0.5 ? 1 : -1, v: 0.3 + r() * 0.5 });
      }
      mesh.frustumCulled = false;
      this.flocks.push({ mesh, spots });
      this.add(mesh);
    });
  }

  update(time: number) {
    for (const { mesh, spots } of this.flocks) {
      for (let i = 0; i < spots.length; i++) {
        const c = spots[i];
        this.o.position.set(((c.x + time * c.v + 260) % 520) - 260, c.y + Math.sin(time * 0.2 + i) * 0.8, c.z);
        this.o.rotation.y = c.flip > 0 ? 0.2 : 2.94;
        this.o.scale.set(c.s, c.s * (0.82 + Math.sin(time * 0.17 + i * 2) * 0.015), c.s);
        this.o.updateMatrix();
        mesh.setMatrixAt(i, this.o.matrix);
      }
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
}
