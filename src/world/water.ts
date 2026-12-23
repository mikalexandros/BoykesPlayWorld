import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, PlaneGeometry, ShaderMaterial, Vector4, type DataTexture } from 'three';
import { GLSL_NOISE, shared } from './materials';
import { BOUNDS } from './terrain';

/** Perzikroze horizon: mist, lucht en verre zee delen deze kleur. */
export const FOG = new Color(0xffdac4);

export function makeSea(depthMap: DataTexture): Mesh {
  const g = new PlaneGeometry(900, 900, 1, 1).rotateX(-Math.PI / 2);
  // Textuurpunten liggen op de hoekpunten van het land: een halve texel ruimer dan de kaart.
  const hx = (BOUNDS.maxX - BOUNDS.minX) / (depthMap.image.width - 1) / 2, hz = (BOUNDS.maxZ - BOUNDS.minZ) / (depthMap.image.height - 1) / 2;
  const m = new ShaderMaterial({
    transparent: true,
    uniforms: {
      uTime: shared.uTime, uDepth: { value: depthMap }, uFog: { value: FOG },
      uBounds: { value: new Vector4(BOUNDS.minX - hx, BOUNDS.minZ - hz, BOUNDS.maxX + hx, BOUNDS.maxZ + hz) },
    },
    vertexShader: `varying vec3 vP; void main(){ vP=(modelMatrix*vec4(position,1.)).xyz; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`,
    fragmentShader: `
      varying vec3 vP; uniform float uTime; uniform sampler2D uDepth; uniform vec4 uBounds; uniform vec3 uFog; ${GLSL_NOISE}
      // Zacht gekromde lichtlijnen, zoals zon op een lagunebodem
      float caustic(vec2 p){ vec2 i=p; float c=1.; for(int n=0;n<3;n++){ float t=uTime*.32*(1.-3.5/float(n+3));
          i=p+vec2(cos(t-i.x)+sin(t+i.y),sin(t-i.y)+cos(t+i.x)); c+=1./length(vec2(p.x/(sin(i.x+t)*200.),p.y/(cos(i.y+t)*200.))); }
        c=1.17-pow(c/3.,1.4); return pow(abs(c),8.); }
      float lobes(vec2 p){ vec2 i=floor(p), f=fract(p); float d=9.;
        for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ vec2 o=vec2(x,y); float h=h21(i+o); vec2 q=o+.5+.34*sin(uTime*.35+6.28*vec2(h,fract(h*7.3)))-f; d=min(d,dot(q,q)); }
        return sqrt(d); }
      // Bodem, breed gemiddelde en helling (voor de echte afstand tot de kust)
      vec3 seabed(vec2 uv){ vec2 e=.75/vec2(textureSize(uDepth,0)); vec2 a=texture2D(uDepth,uv+e).rg, b=texture2D(uDepth,uv-e).rg, c=texture2D(uDepth,uv+vec2(e.x,-e.y)).rg, d=texture2D(uDepth,uv+vec2(-e.x,e.y)).rg;
        return vec3(.25*(a+b+c+d),length(vec2(a.r-b.r,c.r-d.r))*.94); }
      void main(){
        vec2 uv=(vP.xz-uBounds.xy)/(uBounds.zw-uBounds.xy);
        vec2 e=min(uv,1.-uv); float inside=smoothstep(0.,.04,min(e.x,e.y));
        vec3 sb=seabed(clamp(uv,0.,1.)); vec2 bed=mix(vec2(6.),-sb.xy,inside); float depth=bed.x, shore=depth/clamp(sb.z,.25,3.);
        vec3 V=cameraPosition-vP; float dist=length(V); V/=dist; float near=1.-smoothstep(45.,130.,dist);
        float n=fbm(vP.xz*.13+uTime*.03), slow=fbm(vP.xz*.028+vec2(uTime*.006,4.));
        float d=min(depth*1.5,bed.y)+(n-.5)*1.3;
        // Parelmoer, zeeglas, turkoois, saffier
        vec3 c=mix(vec3(.36,.90,.78),vec3(.08,.74,.77),smoothstep(-.2,2.4,d));
        c=mix(c,vec3(.02,.46,.73),smoothstep(2.2,5.4,d));
        c=mix(c,vec3(.10,.33,.74),smoothstep(.40,.68,slow)*smoothstep(3.5,6.,depth)*.75);
        c=mix(c,vec3(.06,.66,.82),smoothstep(.52,.30,slow)*smoothstep(3.5,6.,depth)*.35);
        float web=caustic(mod(vP.xz*1.05+vec2(n,slow)*3.,6.2832)-250.);
        c+=min(web,1.2)*vec3(.42,.44,.34)*near*(1.-.75*smoothstep(1.,5.,min(depth,bed.y)));
        // Zachte deining: spiegelt de roze-gouden lucht en glinstert richting de zon
        vec2 sw=vec2(vn(vP.xz*vec2(1.1,2.3)+uTime*.5),vn(vP.xz*vec2(1.3,2.5)-uTime*.45+9.))-.5;
        vec3 N=normalize(vec3(sw.x*.13,1.,sw.y*.17));
        float fres=pow(1.-max(dot(N,V),0.),5.);
        c=mix(c,mix(vec3(1.,.74,.76),vec3(1.,.86,.66),slow),fres*.5);
        float sun=pow(max(dot(reflect(-V,N),normalize(vec3(-.62,.34,-.70))),0.),140.);
        c+=sun*vec3(1.,.80,.56)*.6;
        vec2 gq=vP.xz*1.3, gi=floor(gq); float gh=h21(gi); vec2 gf=fract(gq)-.5-.3*vec2(gh-.5,fract(gh*9.)-.5);
        float glint=step(.86,gh)*exp(-dot(gf,gf)*90.)*pow(.5+.5*sin(uTime*1.3+gh*400.),6.)*near*smoothstep(.8,2.,depth);
        c+=glint*vec3(1.,.95,.85);
        // Schuim in ronde schulpen: een parelrand en een tweede golfje dat uitloopt
        float lb=shore<5.?lobes(vP.xz*.95):.5, tide=sin(uTime*.7+vP.x*.12+vP.z*.09);
        float fw=max(fwidth(shore),.02), e1=shore-.34-.16*tide+(lb-.45)*.75;
        float edge=1.-smoothstep(-fw,fw,e1), halo=(1.-smoothstep(0.,.9,e1))*(1.-edge);
        float roll=fract(uTime*.09+n*.8), e2=shore-mix(3.4,.8,roll)+(lb-.45)*.9;
        float wave=(1.-smoothstep(.05,.05+fw+.10,abs(e2)))*sin(roll*3.14)*smoothstep(.40,.62,vn(vP.xz*.35+3.));
        c=mix(c,vec3(.70,1.,.90),halo*.4);
        c=mix(c,mix(vec3(1.,.93,.92),vec3(1.,.99,.95),smoothstep(.1,.6,lb)),max(edge,wave*.7));
        float alpha=max(mix(.66,.97,smoothstep(.0,2.2,depth)),max(edge,wave*.7)); alpha=max(alpha,fres*.8);
        float f=smoothstep(105.,380.,dist)*(1.-smoothstep(.30,.75,V.y));
        gl_FragColor=vec4(mix(c,uFog,f),max(alpha,f));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 1;
  return mesh;
}

/** Waterval als zijden doek dat rond over de rand glijdt en aan de voet uitwaaiert in ronde schuimschulpen. */
export function makeWaterfall(width: number, drop: number, reach = 3): Group {
  const nx = 20, ny = 36, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const t = j / ny, u = i / nx - 0.5, over = Math.min(1, t / 0.2), fall = Math.max(0, (t - 0.12) / 0.88);
    const round = Math.cos(u * Math.PI), wide = 0.92 - 0.1 * Math.sin(Math.min(1, fall * 1.3) * Math.PI) + fall ** 4 * 0.42;
    pos.push(u * width * wide, -drop * fall ** 1.45 - 0.2 * over * over, -1.3 + Math.sin(over * 1.57) * (reach * 0.7 + 1.3) + fall * reach * 0.55 + (round - 0.6) * 0.7 + fall ** 5 * 0.7);
    uv.push(u + 0.5, 1 - t);
    if (i < nx && j < ny) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const m = new ShaderMaterial({
    side: DoubleSide, transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime, uSize: { value: new Vector4(width, drop, 0, 0) } },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; uniform vec4 uSize; ${GLSL_NOISE}
      void main(){ float t=1.-vUv.y, x=(vUv.x-.5)*uSize.x, y=t*uSize.y;
        // Lange zijden strengen die langzaam langs elkaar schuiven
        float bend=vn(vec2(x*.6,y*.16-uTime*.5))*1.1;
        float a=vn(vec2(x*2.1+bend,y*.20-uTime*1.5)), b=vn(vec2(x*4.6-bend,y*.34-uTime*2.3)+8.);
        float silk=smoothstep(.25,.85,a*.62+b*.38);
        vec3 c=mix(vec3(.24,.70,.88),vec3(.62,.93,.95),silk);
        c=mix(c,vec3(.80,.76,1.),smoothstep(.55,.95,vn(vec2(x*.8+3.,y*.1-uTime*.7)))*.5);
        c=mix(c,vec3(1.,.985,.97),smoothstep(.66,.92,a*.45+b*.55));
        // Lip en voet lossen op in ronde schuimparels
        vec2 q=vec2(x*1.5,y*1.5-uTime*1.3), f=fract(q)-.5; float h=h21(floor(q)); float puff=smoothstep(.46,.30,length(f+.22*vec2(h-.5,fract(h*7.)-.5)));
        float foot=smoothstep(1.-2.6/uSize.y,1.,t); c=mix(c,vec3(1.,.99,.97),clamp(foot*1.15+puff*foot*.7,0.,1.));
        float brow=t-.02-.16*pow(abs(vUv.x*2.-1.),2.5); c=mix(c,vec3(.95,1.,.99),smoothstep(.09,.0,brow)*.8);
        float e=min(vUv.x,1.-vUv.x)*uSize.x, ragged=.18*vn(vec2(vUv.x>.5?9.:1.,y*.7-uTime*1.4))+.10*foot;
        float alpha=smoothstep(ragged*.5,ragged+.28,e)*mix(.84,.97,silk)*smoothstep(-.012,.012,brow);
        alpha*=1.-smoothstep(.94,1.,t+(1.-puff)*.05*foot);
        gl_FragColor=vec4(c,alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  const group = new Group(), fall = new Mesh(g, m);
  fall.renderOrder = 2;
  group.add(fall);
  return group;
}
