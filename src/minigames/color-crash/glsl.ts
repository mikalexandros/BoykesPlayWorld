import { Color, Vector3 } from 'three';
import { TINTS } from './palette';

/** Stukjes shader die vloer, scherm en decor delen. */

/** `symbol(p, id)`: afstand tot de rand van een symbool in een vak van -1 tot 1, negatief is binnen. Zelfde volgorde als TINTS. */
export const SYMBOLS = /* glsl */ `
  float dot2(vec2 v){ return dot(v, v); }
  float box2(vec2 p, vec2 b){ vec2 d = abs(p) - b; return length(max(d, 0.)) + min(max(d.x, d.y), 0.); }
  float heart(vec2 p){ p = p*.6 + vec2(0., .56); p.x = abs(p.x);
    float d = p.y + p.x > 1. ? length(p - vec2(.25,.75)) - .35355 : sqrt(min(dot2(p - vec2(0.,1.)), dot2(p - .5*max(p.x + p.y, 0.)))) * sign(p.x - p.y);
    return d / .6; }
  float star(vec2 p){ const float r = .96, rf = .5; const vec2 k1 = vec2(.809017, -.587785), k2 = vec2(-.809017, -.587785);
    p.y += .06; p.x = abs(p.x); p -= 2.*max(dot(k1, p), 0.)*k1; p -= 2.*max(dot(k2, p), 0.)*k2; p.x = abs(p.x); p.y -= r;
    vec2 ba = rf*vec2(-k1.y, k1.x) - vec2(0., 1.); float h = clamp(dot(p, ba)/dot(ba, ba), 0., r);
    return length(p - ba*h) * sign(p.y*ba.x - p.x*ba.y) - .03; }
  float triangle(vec2 p){ const float k = 1.7320508, r = .8; p.y += .18; p.x = abs(p.x) - r; p.y += r/k; if (p.x + k*p.y > 0.) p = vec2(p.x - k*p.y, -k*p.x - p.y)/2.;
    p.x -= clamp(p.x, -2.*r, 0.); return -length(p)*sign(p.y) - .07; }
  float moon(vec2 p){ p = vec2(p.x*.94 + p.y*.34, p.y*.94 - p.x*.34); p.x += .12; p.y = abs(p.y); const float ra = .86, rb = .7, d = .46; float a = (ra*ra - rb*rb + d*d)/(2.*d), b = sqrt(max(ra*ra - a*a, 0.));
    if (d*(p.x*b - p.y*a) > d*d*max(b - p.y, 0.)) return length(p - vec2(a, b)); return max(length(p) - ra, rb - length(p - vec2(d, 0.))); }
  float symbol(vec2 p, float id){
    if (id < .5) return heart(p);
    if (id < 1.5) return length(p) - .8;
    if (id < 2.5) return star(p);
    if (id < 3.5) return triangle(p);
    if (id < 4.5) return min(box2(p, vec2(.8, .24)), box2(p, vec2(.24, .8))) - .05;
    if (id < 5.5) return box2(p, vec2(.62)) - .08;
    if (id < 6.5) return moon(p);
    p = abs(p); return (p.x*.82 + p.y*.572) - .53;
  }`;

export const HASH = /* glsl */ `
  float hash(vec2 p){ vec3 q = fract(vec3(p.xyx)*.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y)*q.z); }
  float vnoise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); return mix(mix(hash(i), hash(i + vec2(1,0)), f.x), mix(hash(i + vec2(0,1)), hash(i + vec2(1,1)), f.x), f.y); }`;

/** Afsluiting van elke eigen shader: zelfde toonwerk en kleurruimte als de rest van het beeld. */
export const OUT = /* glsl */ `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>`;

const linear = (hex: string) => { const c = new Color(hex); return new Vector3(c.r, c.g, c.b); };
/** Waarden die elk beeld veranderen, gedeeld door alle materialen van deze scène. */
export const makeShared = () => ({
  uTime: { value: 0 },
  /** Muziektijd in tellen, en een stoot die op elke tel van 1 naar 0 uitdooft. */
  uBeat: { value: 0 }, uPulse: { value: 0 },
  uTint: { value: TINTS.map((t) => linear(t.hex)) }, uInk: { value: TINTS.map((t) => linear(t.ink)) },
});
export type Shared = ReturnType<typeof makeShared>;
