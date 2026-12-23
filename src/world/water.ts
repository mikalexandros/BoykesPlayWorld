import { BufferAttribute, BufferGeometry, DoubleSide, Group, IcosahedronGeometry, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial, Vector2, Vector4, type DataTexture } from 'three';
import { makeRandom } from '../core/rng';
import { day } from './daylight';
import { GLSL_NOISE, shared } from './materials';
import { BOUNDS } from './terrain';

/** Zee: helder boven het zand, dan turkoois, felblauw en diep. Alle kleuren volgen het daglicht. `coast` = r: afstand tot de kust, g: hoogte van de bodem. */
export function makeSea(coast: DataTexture): Mesh {
  const g = new PlaneGeometry(1700, 1700, 1, 1).rotateX(-Math.PI / 2);
  // Textuurpunten liggen op de hoekpunten van het land: een halve texel ruimer dan de kaart.
  const hx = (BOUNDS.maxX - BOUNDS.minX) / (coast.image.width - 1) / 2, hz = (BOUNDS.maxZ - BOUNDS.minZ) / (coast.image.height - 1) / 2;
  const m = new ShaderMaterial({
    transparent: true,
    uniforms: { ...day, uTime: shared.uTime, uCoast: { value: coast }, uBounds: { value: new Vector4(BOUNDS.minX - hx, BOUNDS.minZ - hz, BOUNDS.maxX + hx, BOUNDS.maxZ + hz) } },
    vertexShader: 'varying vec3 vP; void main(){ vP = (modelMatrix*vec4(position,1.)).xyz; gl_Position = projectionMatrix*viewMatrix*vec4(vP,1.); }',
    fragmentShader: /* glsl */ `
      varying vec3 vP; uniform float uTime, uMirror, uTrail, uStars; uniform sampler2D uCoast; uniform vec4 uBounds;
      uniform vec3 shallow, lagoon, open, deep, far, foam, glint, horizon, low, disc, glare, uSun, uMoon; ${GLSL_NOISE}
      float cut(float e, float w){ return smoothstep(-w, w, e); }
      float arc(vec2 f, float len, float thick, float px){ float t = 1.-f.x*f.x/(len*len); return t <= 0. ? 0. : cut(thick*sqrt(t)-abs(f.y+.10*f.x*f.x/len), px); }
      // Losse penseelstreken in een ruim verband: ze groeien, drijven een stukje mee en lossen weer op.
      float strokes(vec2 p, float px, float often){
        p = vec2(p.x*.97+p.y*.24, p.y*.97-p.x*.24)/vec2(5.6,2.5); p.x += fract(floor(p.y)*.5)+.13*floor(p.y);
        vec2 i = floor(p); float h = h21(i), h2 = fract(h*91.7), h3 = fract(h*417.3); if (h > often) return 0.;
        float life = fract(uTime*(.045+.03*h2)+h3), grow = smoothstep(0.,.3,life)*smoothstep(1.,.65,life);
        vec2 f = (fract(p)-.5)*vec2(5.6,2.5)-vec2((h2-.5)*1.5+(life-.5)*1.1,(h3-.5)*.9);
        return max(arc(f, mix(.75,1.55,h3)*grow, .085*grow, px), h2 > .45 ? arc(f-vec2(.75*(h3-.3),-.34), .62*grow, .065*grow, px) : 0.);
      }
      void main(){
        vec2 q = clamp(vP.xz, uBounds.xy, uBounds.zw), sea = texture2D(uCoast,(q-uBounds.xy)/(uBounds.zw-uBounds.xy)).rg;
        float s = sea.r + length(vP.xz-q), depth = -sea.g, px = length(fwidth(vP.xz))*.6;
        vec3 V = cameraPosition-vP; float dist = length(V); V /= dist;
        float swell = sin(vP.x*.045+uTime*.05)*sin(vP.z*.06-uTime*.04), e = s+swell*1.6*smoothstep(3.,14.,s);
        vec3 c = mix(shallow, lagoon, smoothstep(.1,2.6,e)); c = mix(c, open, smoothstep(2.6,11.,e)); c = mix(c, deep, smoothstep(12.,40.,e)*(.82+.18*swell));
        // Lange deining op open water: elk golfvlak loopt licht op naar zijn kam en breekt daar scherp af.
        float cr = (vP.z+2.6*sin(vP.x*.071+uTime*.10)+1.1*sin(vP.x*.19-vP.z*.06-uTime*.13))*.105-uTime*.035, ci = floor(cr), cf = cr-ci, cw = max(px*.13,.004);
        float mound = smoothstep(.25,.95,sin(vP.x*.047+ci*2.4+uTime*.04)*.5+.5);
        c = mix(c, mix(open, lagoon, .5), cf*cf*smoothstep(1.,1.-cw*2.,cf)*mound*smoothstep(5.,14.,s)*(1.-smoothstep(.30,.75,px))*.42);
        // Deining: laag over het water spiegelt de lucht, van boven bijna niets. Ver weg blijft alleen de brede golf over.
        float ripple = .028*(1.-smoothstep(14.,48.,dist)), wideW = .016*(1.-smoothstep(70.,190.,dist));
        vec2 w = vec2(sin(vP.x*.9+vP.z*.35+uTime*.9), sin(vP.z*1.1-vP.x*.3+uTime*.8))*ripple + vec2(sin(vP.x*.23-vP.z*.31-uTime*.5), sin(vP.z*.27+vP.x*.16+uTime*.4))*wideW;
        float fres = 1.-max(dot(normalize(vec3(w.x,1.,w.y)),V),0.); fres *= fres; fres *= fres;
        c = mix(c, mix(low,horizon,.2), fres*uMirror);
        // Witte streken, op grote afstand een maat groter zodat ze leesbaar blijven.
        float fine = 1.-smoothstep(.05,.09,px), wide = smoothstep(.05,.09,px)*(1.-smoothstep(.28,.45,px)), st = 0.;
        if (fine > 0.) st = strokes(vP.xz, px, .24)*fine; if (wide > 0.) st = max(st, strokes(vP.xz*.36, px*.36, .20)*wide);
        c = mix(c, glint, st*smoothstep(2.2,3.6,s)*(.80-.35*smoothstep(12.,40.,s)));
        // Baan van losse lichtstreken onder een lage zon of de maan; van boven gezien is die er niet.
        float low0 = uTrail*smoothstep(.40,.14,V.y)*smoothstep(.02,.2,abs(uStars-.5));
        if (low0 > .01) {
          vec2 to = normalize(uStars > .5 ? uMoon.xz : uSun.xz), v = vP.xz-cameraPosition.xz, b = vec2(dot(v,vec2(-to.y,to.x)), dot(v,to));
          if (b.y > 6.) {
            float row = log(b.y)*17., i = floor(row), h = h21(vec2(i,7.)), h2 = fract(h*57.), wide = (1.2+b.y*.05)*(.45+.9*h), x = b.x+(h2-.5)*wide*1.3+sin(uTime*(.4+.5*h)+h*30.)*wide*.18, t = 1.-x*x/(wide*wide);
            if (t > 0.) c = mix(c, mix(mix(glare,disc,.6), vec3(1.,.93,.74), uStars), cut(.34*sqrt(t)-abs(fract(row)-.5), max(fwidth(row),.02))*low0*smoothstep(6.,22.,b.y)*.9);
          }
        }
        c = mix(c, far, smoothstep(110.,460.,dist)*(1.-smoothstep(.35,.75,V.y)));
        // Schuim: een ademende rand tegen het land en een dunner golfje dat naar de kust rolt.
        float along = vP.x*.21+vP.z*.17, wob = sin(vP.x*1.35+1.1*sin(vP.z*.9))*sin(vP.z*1.2+.7), w1 = px*1.1+.012;
        float edge = cut(.40+.12*sin(uTime*.8+along*2.)+.11*wob-s, w1), roll = fract(uTime*.075+.5*sin(along)+.2*sin(vP.x*.13-vP.z*.11)), fade = sin(roll*3.1416);
        float ring = cut(.085*fade-abs(s-mix(2.5,.8,roll)+.14*wob), w1)*smoothstep(.12,.3,fade)*smoothstep(-.35,-.2,sin(vP.x*.33+2.*sin(vP.z*.21))), white = max(edge,ring*.9);
        c = mix(c, foam, white);
        gl_FragColor = vec4(c, max(max(mix(.34,1.,smoothstep(.0,2.7,depth)), white), smoothstep(40.,120.,dist)));
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(g, m);
  mesh.renderOrder = 1;
  return mesh;
}

const FALL = /* glsl */ `varying vec2 vUv; uniform float uTime; uniform vec2 uSize; uniform vec3 foam, lagoon, open, glint; ${GLSL_NOISE}
  // Lange spitse strepen; elke kolom valt in zijn eigen tempo.
  float streaks(float x, float y, float n, float pace, float len, float often, float wide){ float c = x*n, i = floor(c), h = h21(vec2(i,n)), v = y/len-uTime*pace*(.85+.3*h)+h*9., j = floor(v), k = h21(vec2(i+n,j)), f = fract(v)-.5; if (k > often) return 0.;
    float r = wide*(.6+.4*fract(k*37.))*(1.-4.*f*f), a = fwidth(c); return smoothstep(-a,a,.5*r-abs(fract(c)-.5+(fract(k*91.)-.5)*(1.-r)*.7)); }`;

/** Waterval als dikke blauwe baan met stevige witte strepen, een schuimrand langs de zijkanten en mollige schuimkoppen aan de voet. */
export function makeWaterfall(width: number, drop: number, reach = 3): Group {
  const nx = 20, ny = 36, pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const t = j / ny, u = i / nx - 0.5, over = Math.min(1, t / 0.2), fall = Math.max(0, (t - 0.12) / 0.88);
    const round = Math.cos(u * Math.PI), wide = 0.95 + fall ** 3 * 0.14;
    pos.push(u * width * wide, -drop * fall ** 1.45 - 0.2 * over * over, -1.3 + Math.sin(over * 1.57) * (reach * 0.7 + 1.3) + fall * reach * 0.55 + (round - 0.6) * 0.9 + fall ** 5 * 0.4);
    uv.push(u + 0.5, t);
    if (i < nx && j < ny) { const p = j * (nx + 1) + i, q = p + nx + 1; idx.push(p, q, p + 1, p + 1, q, q + 1); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3)); g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(idx);
  const size = { value: new Vector2(width, drop + reach) };
  const m = new ShaderMaterial({
    side: DoubleSide, transparent: true, uniforms: { ...day, uTime: shared.uTime, uSize: size },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: /* glsl */ `${FALL}
      void main(){ float x = vUv.x, y = vUv.y*uSize.y, e = min(x,1.-x)*uSize.x, wave = .16*sin(y*1.7-uTime*5.+(x > .5 ? 2. : 0.))+.08*sin(y*3.9-uTime*8.);
        float n = floor(uSize.x*.8+.5), b = x+.10/uSize.x*sin(y*1.3-uTime*3.6); vec3 c = mix(open, lagoon, .30);
        c = mix(c, lagoon, streaks(b, y, n, 1.0, 7.5, .85, 1.1));
        c = mix(c, mix(lagoon,foam,.55), streaks(b+.37, y, floor(n*1.5), 1.5, 5.4, .62, .95));
        c = mix(c, foam, streaks(b+.11, y, floor(n*2.4), 2.1, 4.2, .46, .72));
        c = mix(c, foam, smoothstep(-1.,1.,(.26+wave-e)/fwidth(e)));
        c = mix(c, foam, smoothstep(-1.,1.,(y-uSize.y+1.0+.75*abs(sin(x*uSize.x*1.5+uTime*1.4))+.25*sin(x*uSize.x*3.7-uTime*2.))/fwidth(y)));
        gl_FragColor = vec4(c, smoothstep(-1.,1.,(e-.05-.5*abs(wave))/fwidth(e)));
        #include <colorspace_fragment>
      }`,
  });
  const group = new Group(), fall = new Mesh(g, m); fall.renderOrder = 2;
  // Schuimkoppen: dikke bollen die om de beurt opzwellen en weer wegzakken.
  const n = Math.round(width * 3), heads = new InstancedMesh(new IcosahedronGeometry(1, 3), FROTH, n), o = new Object3D(), r = makeRandom(Math.round(width * 100 + drop)), z = reach * 1.25 + 0.35;
  for (let i = 0; i < n; i++) {
    const u = (i + 0.5) / n - 0.5, front = i % 3 === 0; o.position.set(u * width * 1.3, 0.75 - drop + (front ? 0 : 0.25), z + Math.cos(u * Math.PI) * 0.7 + (front ? 0.75 : r() * 0.35)); o.scale.setScalar((front ? 0.5 : 0.78) + r() * 0.34); o.updateMatrix(); heads.setMatrixAt(i, o.matrix);
  }
  heads.computeBoundingSphere();
  group.add(fall, heads);
  return group;
}

const FROTH = new ShaderMaterial({
  uniforms: { ...day, uTime: shared.uTime },
  vertexShader: `varying vec3 vN; uniform float uTime; void main(){ float k = float(gl_InstanceID)*2.4, b = sin(uTime*2.6+k), s = 1.+.16*b; vec4 w = modelMatrix*instanceMatrix*vec4(position*vec3(s,s*1.05,s),1.); w.y += .14*b;
    vN = normalize(mat3(modelMatrix*instanceMatrix)*position); gl_Position = projectionMatrix*viewMatrix*w; }`,
  fragmentShader: `varying vec3 vN; uniform vec3 foam, glint, lagoon, uBeam; void main(){ float k = dot(normalize(vN),uBeam)*.5+.5; gl_FragColor = vec4(mix(mix(glint,lagoon,.35), foam, smoothstep(.60,.70,k)),1.);
    #include <colorspace_fragment>
  }`,
});
