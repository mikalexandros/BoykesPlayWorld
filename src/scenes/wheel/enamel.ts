import { BufferAttribute, ShaderMaterial, type BufferGeometry } from 'three';
import { shared } from '../../world/materials';
import { TAU } from '../../world/goods/toy';

/** Maten in rad-eenheden: de hoepel met lampjes staat stil, de schijf met vakken en pinnen draait erbinnen. */
export const RIM = 1.165, INNER = 0.965, PIN = 0.895, PEG = 0.04, HUB = 0.2;
/** Midden van een vak, waaromheen het bij winst groeit. */
export const MID = 0.6;
export const LAMPS = 18, LAMP_AT = 1.07;
/** Strepen die wegschieten als de stempel valt. */
export const DASHES = 8, DASH_AT = 0.66;
/** Draaipunt en lengte van de klepel. */
export const PIVOT = 1.215, FLAP = 0.365;

/** Welk onderdeel een punt is. De vakken zijn 1 tot en met `MOST`, de lampjes 20 en verder; een model zonder dit attribuut is gewoon vast. */
export const MOST = 12, PART = { fixed: 0, disc: 13, hoop: 14, flap: 15, star: 16, dash: 17, frame: 18, lamp: 20 } as const;
/** Hoort een punt bij dit onderdeel, of bij een van een rij? Voor in de shader. */
const is = (part: string, from: number, to = from) => `(${part} > ${(from - 0.5).toFixed(1)} && ${part} < ${(to + 0.5).toFixed(1)})`;
export const tag = (g: BufferGeometry, part: number) => g.setAttribute('part', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(part), 1));

/** Wat er beweegt zonder eigen mesh. `lift` tilt het winnende vak op, `dim` zet de rest in de schaduw, `burst` loopt van 0 tot 1 na de stempel. */
export const live = {
  /** Hoek van één vak, met de klok mee; het rode rad draait andersom, dus daar is hij negatief. */ slice: { value: 1 }, /** Waar de glans over het goud is, van 0 tot 1. */ glint: { value: 0 },
  turn: { value: 0 }, win: { value: 0 }, lift: { value: 0 }, dim: { value: 0 }, star: { value: 0 }, burst: { value: 1 }, bend: { value: 0 }, lamp: { value: new Float32Array(LAMPS) }, uDusk: shared.uDusk,
};

/**
 * Emaille, hout en messing met een eigen, geschilderd licht van linksboven. Het rad hangt bij de bediening: een vlak dat naar je toe kijkt heeft
 * precies de kleur van de kaartjes en borden, op het strand, in de grot en 's avonds. Alleen kanten en rondingen worden lichter of donkerder.
 * Doorzichtig is alleen voor de volgorde: zo komt het rad na alle doorzichtige delen van de wereld aan de beurt.
 */
export const ENAMEL = new ShaderMaterial({
  transparent: true, uniforms: live,
  vertexShader: /* glsl */ `
    attribute vec3 color; attribute float shine, part; uniform float slice, turn, win, lift, star, burst, bend;
    varying vec3 vC, vN, vV, vP; varying float vShine, vPart, vOn;
    void main() {
      vec3 p = position, n = normal; vC = color; vShine = shine; vPart = part; vOn = 0.;
      bool slot = ${is('part', 1, MOST)}, over = ${is('part', PART.star, PART.frame)};
      if (slot || over) {
        // Het winnende vak komt los van de schijf, met zijn lijst en ster erachter
        float a = slot ? (part - 1.)*slice : 0.; vec2 mid = vec2(sin(a), cos(a))*${MID.toFixed(2)};
        vOn = slot ? step(abs(part - 1. - win), .5) : 1.;
        if (${is('part', PART.dash)}) {
          // Strepen schieten van het midden weg en worden korter tot er niets over is
          vec2 q = p.xy - mid; float w = (floor(atan(q.x, q.y)*${(DASHES / TAU).toFixed(6)}) + .5)*${(TAU / DASHES).toFixed(6)}; vec2 o = vec2(sin(w), cos(w))*${DASH_AT.toFixed(2)};
          p.xy = mid + o*(1. + .8*burst*(2. - burst)) + (q - o)*(1. - burst*burst); p.z *= step(burst, .99);
        } else p.xy = mid + (p.xy - mid)*(${is('part', PART.star)} ? star : 1. + lift*.16*vOn); if (slot || ${is('part', PART.frame)}) { p.xy += normalize(mid)*.03*lift*vOn; p.z += .27*lift*vOn; }
      } else if (${is('part', PART.flap)} && p.y < 0.) {
        // Een klepel buigt over zijn hele lengte gelijk door: elke hap verder draait hij evenveel bij
        float s = -p.y, q = bend*s, c = cos(2.*q), d = sin(2.*q);
        p.xy = vec2(sin(q), -cos(q))*s*(abs(q) < 1e-3 ? 1. : sin(q)/q) + vec2(c, d)*p.x; n.xy = mat2(c, d, -d, c)*n.xy;
      }
      float ct = cos(turn), st = sin(turn); vP = vec3(slot || ${is('part', PART.disc)} ? mat2(ct, st, -st, ct)*p.xy : p.xy, p.z);
      vec4 v = modelViewMatrix*vec4(p, 1.); vV = -v.xyz; vN = normalMatrix*n; gl_Position = projectionMatrix*v;
    }`,
  fragmentShader: /* glsl */ `
    uniform float lift, dim, bend, glint, uDusk; uniform float lamp[${LAMPS}];
    varying vec3 vC, vN, vV, vP; varying float vShine, vPart, vOn;
    const vec3 SHADE = vec3(.50, .44, .66), INK = vec3(.0123, .0242, .0865);
    void main() {
      vec3 n = normalize(vN), v = normalize(vV), c = vC;
      float lean = n.y*.78 - n.x*.42; lean = sign(lean)*max(0., abs(lean) - .16)*1.19; float gloss = min(vShine, 1.), gild = smoothstep(1.2, 1.8, vShine);
      if (vPart > 19.5) {
        // Gloeilampje: uit is het barnsteen, aan is het bijna wit
        float on = lamp[int(vPart - 19.5)], core = smoothstep(.15, .85, n.z);
        c = mix(mix(vec3(.60, .20, .02), vec3(.93, .47, .07), core), mix(vec3(1., .55, .04), vec3(1., .95, .62), core), on);
        c += smoothstep(.93, .96, dot(n, normalize(vec3(-.42, .62, .72))))*(1. - on*.4)*.8;
      } else {
        vec3 r = reflect(-v, n); float up = r.y*.5 + .5;
        c = mix(c, mix(mix(c*vec3(.70, .38, .18), c, smoothstep(.26, .38, up)), mix(c, vec3(1., .95, .70), .75), smoothstep(.68, .76, up)), gild);
        c *= mix(vec3(1.), SHADE, clamp(-lean*1.15, 0., 1.)*(1. - .6*gild)); c = mix(c, vec3(1.), clamp(lean, 0., 1.)*.20*(1. - gild));
        c += gloss*(1. - gild)*smoothstep(.965, .980, dot(n, normalize(vec3(-.40, .66, .80))))*.55;
        // Over goud trekt af en toe een schuine baan licht
        float sweep = vP.x + vP.y*.55 + 2.2 - glint*4.4; c = mix(c, vec3(1., .97, .82), gild*.8*(smoothstep(.16, .12, abs(sweep)) + smoothstep(.05, .03, abs(sweep + .27))));
        if (${is('vPart', PART.hoop)}) {
          // Elk brandend lampje licht het emaille om zich heen op
          float a = mod(atan(vP.x, vP.y)/${TAU.toFixed(6)}*${LAMPS}. + ${LAMPS}., ${LAMPS}.), i = floor(a), q = (i + .5)*${(TAU / LAMPS).toFixed(6)};
          float d = distance(vP.xy, vec2(sin(q), cos(q))*${LAMP_AT.toFixed(3)});
          c += vec3(.95, .42, .05)*lamp[int(i)]*exp(-d*d*150.)*(.75 + .45*uDusk);
        } else if (${is('vPart', 1, PART.disc)}) {
          // Schaduw van hoepel, naaf en klepel. Die staan stil, dus de schaduw ook
          float low = 1. - smoothstep(.03, .12, vP.z)*.75; vec2 q = vP.xy - vec2(.022, -.040)*low, tip = vec2(sin(bend*${FLAP.toFixed(3)}), -cos(bend*${FLAP.toFixed(3)}))*${FLAP.toFixed(3)}, w = q - vec2(0., ${PIVOT.toFixed(3)});
          float k = clamp(dot(w, tip)/dot(tip, tip), 0., 1.), s = max(smoothstep(.915, .985, length(q)), 1. - smoothstep(${(HUB - 0.005).toFixed(3)}, ${(HUB + 0.045).toFixed(3)}, length(q)));
          s = max(s, 1. - smoothstep(.02, .085, length(w - tip*k) - .012)); c *= mix(vec3(1.), SHADE, s*.85*low*(1. - vOn*min(lift, 1.)));
          c = mix(c, mix(c*SHADE, INK, .45), dim*(1. - vOn)*.72);
        }
      }
      c = mix(c, c*vec3(.86, .84, 1.02), uDusk*.55);
      gl_FragColor = vec4(c, 1.);
      #include <colorspace_fragment>
    }`,
});
