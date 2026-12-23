import { BackSide, Mesh, ShaderMaterial, SphereGeometry, Vector4 } from 'three';
import { HASH, OUT, type Shared } from './glsl';

/**
 * Nachtlucht met gestreepte zon, bergen en een gloeiend raster tot aan de horizon. Alles in één shader op een bol om de camera, dus één tekenopdracht.
 * De bol heeft een eigen kijkhoek (`pitch`): zo blijft de horizon in beeld, ook als de camera steil op de dansvloer kijkt.
 */
export class Backdrop extends Mesh<SphereGeometry, ShaderMaterial> {
  constructor(shared: Shared) {
    super(new SphereGeometry(10, 24, 16), new ShaderMaterial({
      side: BackSide, depthTest: false, depthWrite: false,
      uniforms: { uTime: shared.uTime, uBeat: shared.uBeat, uPulse: shared.uPulse, uPitch: { value: 0.2 }, uYaw: { value: 0 }, uRise: { value: 0 }, uDim: { value: 1 }, uSun: { value: new Vector4(0.3, 0.14, 0.4, 0.55) } },
      vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vDir; uniform float uTime, uBeat, uPulse, uPitch, uYaw, uRise, uDim; uniform vec4 uSun; ${HASH}
        float ridge(float a, float f, float s){ float x = a*f + s, i = floor(x); return mix(hash(vec2(i, s)), hash(vec2(i + 1., s)), fract(x)); }
        float line(float x, float w){ float f = fwidth(x), d = abs(fract(x - .5) - .5); return smoothstep(w + f, w - f*.2, d) * clamp(w*2.6/max(f, 1e-4), 0., 1.); }
        void main(){
          vec3 d = normalize(vDir); float cp = cos(uPitch), sp = sin(uPitch), cy = cos(uYaw), sy = sin(uYaw);
          vec3 w = vec3(d.x, d.y*cp + d.z*sp, d.z*cp - d.y*sp); w = vec3(w.x*cy + w.z*sy, w.y, w.z*cy - w.x*sy);
          float az = atan(w.x, -w.z), el = atan(w.y, length(w.xz));
          vec3 night = vec3(.010,.004,.045), violet = vec3(.085,.014,.24), rose = vec3(.62,.03,.34);
          vec3 c;
          if (el > 0.) {
            c = mix(violet, night, smoothstep(.05,.62,el)); c = mix(c, rose, .82*exp(-el*9.));
            // Nevelbanden
            float neb = vnoise(vec2(az*2.4 + uTime*.01, el*5.)) * vnoise(vec2(az*5. - 3., el*11. + uTime*.014)); c += vec3(.12,.02,.30)*smoothstep(.22,.7,neb)*smoothstep(.02,.3,el);
            // Sterren
            vec2 g = vec2(az, el)*46., id = floor(g), f = fract(g) - .5; float h = hash(id);
            c += step(.86, h)*smoothstep(.1, .0, length(f - (vec2(hash(id + 3.), hash(id + 7.)) - .5)*.7))*(.5 + .5*sin(uTime*(1. + h*3.) + h*40.))*smoothstep(.08,.3,el)*vec3(.8,.85,1.)*1.2;
            // Zon met strepen die langzaam zakken
            vec2 s = vec2(az, el - uSun.y)/uSun.x; float r = length(s), aa = fwidth(r);
            float low = uSun.z - s.y, gap = clamp(low*uSun.w + .03, 0., .5), stripe = fract(s.y*5.2 + uTime*.12), sf = fwidth(s.y*5.2);
            float solid = low < 0. ? 1. : smoothstep(gap - sf, gap + sf, stripe);
            vec3 sun = mix(vec3(1.,.05,.34), vec3(1.,.30,.10), smoothstep(-.55,.15,s.y)); sun = mix(sun, vec3(1.,.80,.20), smoothstep(.1,.95,s.y));
            sun *= mix(vec3(1.25,.52,.62), vec3(1.), smoothstep(.5, 1., uDim));
            c += vec3(.55,.05,.32)*exp(-max(r - 1., 0.)*3.2)*(.55 + .12*uPulse);
            c = mix(c, sun*1.02, smoothstep(1. + aa, 1. - aa, r)*solid);
            // Twee bergketens met een neonrand
            for (int k = 0; k < 2; k++) {
              float q = float(k), away = smoothstep(.12, .9, abs(az)), hgt = (.02 + .16*ridge(az, 7. + q*4., 3. + q*9.)*(.55 + .45*ridge(az, 19., 5. + q)))*mix(.28, 1.15, away)*(1. - .35*q);
              float e = hgt - el, a2 = fwidth(e);
              if (e > -a2*3.) {
                vec3 rock = mix(vec3(.030,.008,.10), vec3(.16,.02,.20), exp(-el*16.));
                float wire = line(az*(26. + q*8.) + el*46., .035) + line(az*(26. + q*8.) - el*46., .035); rock += mix(vec3(.10,.02,.42), vec3(.02,.22,.48), q)*wire*.55;
                c = mix(c, rock, smoothstep(-a2, a2, e)); c += mix(vec3(.75,.08,.95), vec3(.08,.62,.95), q)*smoothstep(a2*2.4, 0., abs(e))*(.8 + .3*uPulse);
              }
            }
          } else {
            // Vlak raster dat naar je toe rolt, met de zon erin weerspiegeld
            float t = -2.1/min(w.y, -.0015); vec2 p = vec2(w.x, w.z)*t; p.y -= uBeat*.5; float far = exp(-t*.030);
            float g = max(line(p.x*.5, .022), line(p.y*.5, .022)), soft = max(line(p.x*.5, .10), line(p.y*.5, .10));
            c = mix(rose*.8, vec3(.016,.003,.062), smoothstep(-.01, .11, -el));
            c += mix(vec3(.95,.05,.75), vec3(.10,.45,1.), smoothstep(.1,.75,-el))*(g*.8 + soft*.12)*far*(.62 + .38*uPulse);
            c += vec3(.9,.16,.22)*exp(-abs(az)*5.)*exp(el*7.)*.42*(.7 + .3*sin(-el*160. + uTime*2.));
          }
          c += vec3(.55,.05,.34)*exp(-abs(el)*30.)*.5;
          c *= (1. + uRise*.25)*uDim; c += (hash(gl_FragCoord.xy + fract(uTime)) - .5)/255.;
          gl_FragColor = vec4(c, 1.);${OUT}
        }`,
    }));
    this.frustumCulled = false; this.renderOrder = -100;
  }
  /** `pitch` = hoek omlaag, `yaw` = draai opzij, in radialen. */
  aim(pitch: number, yaw: number) { this.material.uniforms.uPitch.value = pitch; this.material.uniforms.uYaw.value = yaw; }
  /** Straal en hoogte van de zon in radialen, zodat hij in elk beeld naast of boven het scherm uitkomt. Onder `cut` (deel van de straal) beginnen de strepen, die met `grow` breder worden. */
  sun(radius: number, height: number, cut: number, grow: number) { (this.material.uniforms.uSun.value as Vector4).set(radius, height, cut, grow); }
  /** Tijdens het spelen is de lucht donkerder, zodat de vloer en de spelers het felst zijn. */
  set dim(v: number) { this.material.uniforms.uDim.value = v; }
  /** Extra licht aan het eind. */
  set rise(v: number) { this.material.uniforms.uRise.value = v; }
}
