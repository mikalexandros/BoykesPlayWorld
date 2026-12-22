import { Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector4, type DataTexture } from 'three';
import { GLSL_NOISE, shared } from './materials';
import { BOUNDS } from './terrain';

export const FOG = new Color(0xc4ecee);

export function makeSea(depthMap: DataTexture): Mesh {
  const g = new PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2);
  const m = new ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: shared.uTime, uDepth: { value: depthMap }, uFog: { value: FOG },
      uBounds: { value: new Vector4(BOUNDS.minX, BOUNDS.minZ, BOUNDS.maxX, BOUNDS.maxZ) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `
      varying vec3 vP; uniform float uTime; uniform sampler2D uDepth; uniform vec4 uBounds; uniform vec3 uFog; ${GLSL_NOISE}
      float cells(vec2 p){ vec2 i=floor(p), f=fract(p); float a=9., b=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float h=h21(i+o);
          vec2 q=o+.5+.42*sin(uTime*.7+6.28*vec2(h,fract(h*7.3)))-f; float d=dot(q,q); if(d<a){b=a;a=d;} else if(d<b) b=d; }
        return sqrt(b)-sqrt(a); }
      void main(){
        vec2 uv=(vP.xz-uBounds.xy)/(uBounds.zw-uBounds.xy);
        vec2 e=min(uv,1.-uv); float inside=smoothstep(0.,.04,min(e.x,e.y));
        float depth=mix(6.,-texture2D(uDepth,clamp(uv,0.,1.)).r,inside);
        float dist=distance(cameraPosition,vP), near=1.-smoothstep(50.,150.,dist);
        float n=fbm(vP.xz*.16+uTime*.05);
        float d=depth+(n-.5)*1.3;
        vec3 c=mix(vec3(.36,.90,.80),vec3(.07,.70,.74),smoothstep(.2,2.4,d));
        c=mix(c,vec3(.03,.48,.70),smoothstep(2.2,5.4,d));
        c=mix(c,vec3(.02,.38,.62),smoothstep(.45,.65,fbm(vP.xz*.035+uTime*.008))*smoothstep(4.,6.,depth)*.6);
        float web=1.-smoothstep(.03,.10,cells(vP.xz*vec2(.30,.42)+n*1.2));
        c+=web*vec3(.18,.25,.22)*near*(1.-.55*smoothstep(1.5,5.,depth));
        // Schuimranden die de kust op- en aflopen
        float w=vn(vP.xz*.9)*.35;
        float edge=1.-smoothstep(.16,.24,depth+w-.12+.10*sin(uTime*1.3+vP.x*.25));
        float ring=smoothstep(.80,.88,sin(depth*4.2+uTime*1.25+n*5.))*(1.-smoothstep(.5,1.9,depth))*step(.36,vn(vP.xz*1.3+uTime*.2));
        float foam=clamp(edge+ring*.85,0.,1.);
        float glint=step(.965,vn(vP.xz*vec2(.8,2.2)+vec2(uTime*.5,0.)))*near*smoothstep(1.,3.,depth);
        c=mix(c,vec3(.98,1.,.96),max(foam,glint*.8));
        float alpha=mix(.62,.97,smoothstep(.1,2.8,depth)); alpha=max(alpha,foam);
        float f=smoothstep(110.,330.,dist);
        gl_FragColor=vec4(mix(c,uFog,f),max(alpha,f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 1;
  return mesh;
}

/** Waterval als gebogen doek dat over een rand valt, met wolkjes schuim aan de voet. */
export function makeWaterfall(width: number, drop: number, reach = 3): Group {
  const g = new PlaneGeometry(width, 1, 14, 28), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const t = 0.5 - p.getY(i), x = p.getX(i);
    const over = Math.min(1, t / 0.18), fall = Math.max(0, (t - 0.14) / 0.86);
    p.setXYZ(i, x * (1 + fall * 0.25), -drop * fall ** 1.35 - 0.25 * over, over * reach * 0.7 + fall * reach * 0.6 + Math.cos(x / width * 3) * 0.5);
  }
  const m = new ShaderMaterial({
    side: DoubleSide, transparent: true, uniforms: { uTime: shared.uTime, uDrop: { value: drop } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime,uDrop; ${GLSL_NOISE}
      void main(){ float t=1.-vUv.y; vec2 q=vec2(vUv.x*9., t*uDrop*.32-uTime*(1.5+t));
        float s=vn(q)*.6+vn(q*vec2(2.3,.8)+4.)*.4;
        vec3 c=mix(vec3(.13,.66,.80),vec3(.45,.90,.92),smoothstep(.35,.5,s));
        c=mix(c,vec3(1.),smoothstep(.58,.64,s)); c=mix(c,vec3(1.),smoothstep(.80,1.,t+s*.18));
        float e=min(vUv.x,1.-vUv.x); if(e<.05*vn(vec2(vUv.x>.5?9.:1.,t*uDrop*.8-uTime*3.))+.005) discard;
        gl_FragColor=vec4(c,.96);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const group = new Group();
  const fall = new Mesh(g, m);
  fall.renderOrder = 2;
  group.add(fall);
  return group;
}
