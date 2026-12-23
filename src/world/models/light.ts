import { AdditiveBlending, CircleGeometry, Color, DoubleSide, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, NormalBlending, PlaneGeometry, ShaderMaterial, type BufferGeometry, type Scene } from 'three';
import { GLSL_NOISE, shared } from '../materials';

const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Verzamelt lichtstippen en schuimwolkjes, en tekent ze per soort als één instanced sprite-laag. */
export class Glow {
  private halo: number[][] = []; private mote: number[][] = []; private puff: number[][] = [];
  private c = new Color();
  /** Zachte stilstaande gloed die traag ademt. */
  halo_(x: number, y: number, z: number, size: number, hex: number, power = 0.5) { this.c.setHex(hex); this.halo.push([x, y, z, size, this.c.r * power, this.c.g * power, this.c.b * power, this.halo.length * 0.37]); }
  /** Zwevend lichtpuntje dat langzaam stijgt en dwarrelt. `rise` = hoogte van zijn reis. */
  mote_(x: number, y: number, z: number, size: number, hex: number, rise: number) { this.c.setHex(hex); this.mote.push([x, y, z, size, this.c.r, this.c.g, this.c.b, rise]); }
  /** Rond schuimwolkje dat opbolt en wegdrijft in richting (dx, dz). */
  puff_(x: number, y: number, z: number, size: number, dx: number, dz: number) { this.puff.push([x, y, z, size, dx, dz, 0, this.puff.length * 0.618 % 1]); }

  addTo(scene: Scene) {
    if (this.halo.length) scene.add(layer(this.halo, true, `vec3 q=iPos.xyz; float s=iPos.w*(1.+.07*sin(uTime*1.1+iData.w*17.)); vC=iData.rgb; vA=1.;`,
      `float g=max(0.,1.-r); float a=g*g*.5+pow(g,6.)*.35;`));
    if (this.mote.length) scene.add(layer(this.mote, true, `float h=fract(iPos.x*.731+iPos.z*1.37+iPos.y*.21); float k=fract(uTime*(.045+.04*h)+h*7.3);
        vec3 q=iPos.xyz+vec3(sin(uTime*.5+h*40.)*.35, k*iData.w, cos(uTime*.43+h*23.)*.3); float s=iPos.w*(.75+.25*sin(uTime*1.7+h*50.)); vC=iData.rgb; vA=smoothstep(0.,.18,k)*(1.-smoothstep(.6,1.,k));`,
      `float g=max(0.,1.-r); float a=pow(g,3.)*.6+smoothstep(.42,.12,r)*.9;`));
    if (this.puff.length) scene.add(layer(this.puff, false, `float k=fract(uTime*.34+iData.w); vec3 q=iPos.xyz+vec3(iData.x,0.,iData.y)*k*1.5+vec3(0.,sin(k*3.14)*.42,0.);
        float s=iPos.w*(.5+.8*sin(min(1.,k*1.15)*3.14159*.75)); vC=vec3(1.); vA=smoothstep(0.,.15,k)*(1.-smoothstep(.55,1.,k));`,
      `float a=smoothstep(1.,.76,r)*.9; c=mix(vec3(.66,.90,.96),vec3(1.),smoothstep(-.75,.35,vQ.y-vQ.x*.35));`));
  }
}

function layer(rows: number[][], add: boolean, place: string, shape: string) {
  const g = new InstancedBufferGeometry(), quad = new PlaneGeometry(2, 2);
  g.index = quad.index; g.setAttribute('position', quad.attributes.position);
  g.setAttribute('iPos', new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(0, 4))), 4));
  g.setAttribute('iData', new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => r.slice(4))), 4));
  g.instanceCount = rows.length;
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: add ? AdditiveBlending : NormalBlending, uniforms: { uTime: shared.uTime },
    vertexShader: `attribute vec4 iPos, iData; varying vec2 vQ; varying vec3 vC; varying float vA; uniform float uTime;
      void main(){ vQ=position.xy; ${place} vec4 v=viewMatrix*vec4(q,1.); v.xy+=position.xy*s; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; varying vec3 vC; varying float vA; void main(){ float r=length(vQ); vec3 c=vC; ${shape} if(a*vA<.004) discard; gl_FragColor=vec4(c,a*vA); ${OUT} }`,
  }));
  m.frustumCulled = false; m.renderOrder = add ? 6 : 3;
  return m;
}

/** Lichtsluier in de maanpoort: traag golvende zijde van licht, dun in het midden en zacht langs de rand. */
export function veil(R: number): Mesh {
  const m = new Mesh(new CircleGeometry(R, 64), new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, uniforms: { uTime: shared.uTime },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xy/${R.toFixed(2)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime; ${GLSL_NOISE}
      void main(){ float r=length(vP); float t=uTime*.16;
        float w=fbm(vP*vec2(1.6,.8)+vec2(t*.5,-t));
        float fold=.5+.5*sin(vP.x*7.+w*7.+vP.y*1.2+t*2.); float fine=.5+.5*sin(vP.x*17.-w*9.-t*3.);
        float silk=pow(fold,3.)*.75+pow(fine,4.)*.22;
        vec3 c=mix(vec3(.42,.95,.86),vec3(1.,.62,.86),smoothstep(-.6,.6,vP.x+w-.5)); c=mix(c,vec3(1.,.86,.58),smoothstep(.0,-.9,vP.y+w*.4-.2));
        float edge=smoothstep(.35,.97,r); float a=.06+silk*.30*(.35+.65*edge)+pow(edge,4.)*.34;
        c=mix(c,vec3(1.,.98,.94),silk*.45); gl_FragColor=vec4(c,a*smoothstep(1.,.97,r)); ${OUT} }`,
  }));
  m.renderOrder = 4;
  return m;
}

/** Stralenkrans: zacht uitgewaaierde lichtbundels die nergens een rand hebben. */
export function radiance(R: number): Mesh {
  const m = new Mesh(new PlaneGeometry(2, 2), new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime },
    vertexShader: `varying vec2 vQ; void main(){ vQ=position.xy; vec4 v=modelViewMatrix*vec4(0.,0.,0.,1.); v.xy+=position.xy*${R.toFixed(1)}; gl_Position=projectionMatrix*v; }`,
    fragmentShader: `varying vec2 vQ; uniform float uTime;
      void main(){ float r=length(vQ), a=atan(vQ.y,vQ.x), t=uTime*.05;
        float b=.5+.5*sin(a*7.+t+sin(a*2.-t)*1.3); b*=.6+.4*sin(a*11.-t*1.7+1.);
        float g=max(0.,1.-r); float k=smoothstep(.10,.34,r)*max(b,0.)*g*g*.52+pow(g,3.)*.22;
        vec3 c=mix(vec3(1.,.80,.42),vec3(1.,.58,.66),smoothstep(.1,.8,r));
        gl_FragColor=vec4(c,k); ${OUT} }`,
  }));
  m.renderOrder = 3; m.frustumCulled = false;
  return m;
}

/** Waterspiegels en -gordijnen van de fontein. uv.x = rondgang, uv.y = 0..1 van binnen/boven naar buiten/onder; uv.y > 2 = gordijn. */
export function fountainWater(g: BufferGeometry): Mesh {
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, side: DoubleSide, uniforms: { uTime: shared.uTime },
    vertexShader: `varying vec2 vUv; void main(){ vUv=uv; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vUv; uniform float uTime; ${GLSL_NOISE}
      void main(){ float fall=step(1.5,vUv.y), t=vUv.y-fall*2.; float a=vUv.x*6.2832; vec3 c; float k;
        vec2 q=vec2(cos(a),sin(a));
        float rip=sin(t*22.-uTime*2.6+vn(q*2.+uTime*.2)*3.); 
        c=mix(vec3(.16,.72,.78),vec3(.55,.96,.90),t); c+=smoothstep(.55,1.,rip)*vec3(.22,.24,.2)*(1.-t*.4); c=mix(c,vec3(1.),smoothstep(.90,.98,t+vn(q*7.+uTime*.6)*.07)); k=.94;
        if(fall>.5){ float s=vn(vec2(vUv.x*46.,t*1.6-uTime*1.5))*.6+vn(vec2(vUv.x*90.,t*2.4-uTime*2.1))*.4;
          c=mix(vec3(.30,.82,.88),vec3(.93,1.,.99),smoothstep(.50,.72,s)+smoothstep(.75,1.,t)*.7); k=mix(.45,.85,smoothstep(.35,.65,s))*smoothstep(1.02,.86,t)*smoothstep(.0,.8,cos(a*14.)+t*.35+(s-.5)*.8); }
        gl_FragColor=vec4(c,k); ${OUT} }`,
  }));
  m.renderOrder = 2;
  return m;
}

/** Ademende gloed in de vulkaankrater: roze-goud dat traag rondwervelt. */
export function craterGlow(R: number): Mesh {
  const m = new Mesh(new CircleGeometry(R, 48).rotateX(-Math.PI / 2), new ShaderMaterial({
    uniforms: { uTime: shared.uTime },
    vertexShader: `varying vec2 vP; void main(){ vP=position.xz/${R.toFixed(1)}; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: `varying vec2 vP; uniform float uTime; ${GLSL_NOISE}
      void main(){ float r=length(vP); float s=fbm(vP*2.4+vec2(sin(r*4.-uTime*.2),uTime*.08)*.8);
        vec3 c=mix(vec3(1.,.50,.50),vec3(1.,.86,.55),smoothstep(.3,.65,s+.25*(1.-r))); gl_FragColor=vec4(c*1.05,1.); ${OUT} }`,
  }));
  return m;
}
