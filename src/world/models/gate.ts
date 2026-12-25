import { type BufferGeometry } from 'three';
import { merge } from '../geo';
import { gloss } from '../materials';
import { PAL } from '../palette';
import { blend, GOLD, lathe, orb, put, skin, smooth, TAU, tube, type V3 } from './craft';

const GOLDS = [PAL.gold[0], PAL.gold[1], PAL.gold[2]] as const;

/** Goud zoals je het zou schilderen: een lichte hemel, een donkere horizon en een warme vloer die erin weerspiegelen. Dag en nacht even begeerlijk. `sway` zegt wat goud is; de rest is glanzende lak. */
export const GILDED = (() => {
  const m = gloss(0.45, 0, { rim: 0.3, attributesGLSL: { vertex: 'attribute float sway; varying float vGold;', assign: 'vGold = sway;', fragment: 'varying float vGold;' } }), base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => {
    base.call(m, s, r);
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `if (vGold > .5) {
      vec3 gn = normalize(vWN), gv = normalize(cameraPosition - vWP); gn *= sign(dot(gn, gv) + 1e-4); float h = reflect(-gv, gn).y + .05*sin(gn.x*4.), edge = 1. - dot(gn, gv);
      vec3 au = mix(vec3(.60,.22,.02), vec3(1.,.57,.05), smoothstep(-.95, -.25, h)); au = mix(au, vec3(.66,.25,.02), smoothstep(-.20, -.04, h)); au = mix(au, vec3(1.,.70,.09), smoothstep(-.02, .10, h)); au = mix(au, vec3(1.,.90,.42), smoothstep(.45, .85, h));
      au *= .62 + .5*diffuseColor.rgb/max(.2, diffuseColor.r); au += vec3(1.,.55,.16)*edge*edge*edge*.5;
      outgoingLight = au*(.9 + .1*sunK) + vec3(1.,.96,.80)*(smoothstep(.90,.99, dot(gn, normalize(gv + vec3(-.5,.8,.45))))*.25 + smoothstep(.984,.990, dot(gn, normalize(gv + vec3(-.5,.8,.45))))*1.1); }
      #include <opaque_fragment>`);
  };
  return m;
})();
/** Mollige ster met zijn voorkant naar +z. */
const star = (r: number, thick: number, stops: readonly number[], p: V3) => skin(50, 10, (u, v) => {
  const a = u * TAU, b = v * Math.PI, wave = 0.5 + 0.5 * Math.cos(a * 5), k = Math.sin(b) ** 0.7 * r * (0.56 + 0.44 * wave ** 0.85);
  return [Math.sin(a) * k, Math.cos(a) * k, -Math.cos(b) * thick];
}, (_, v) => blend(stops, v), { p });
/** De gouden beker: een dikke kom op een stevige voet, twee grote oren en voorop een rode ster. Staat met zijn voet op y = 0. */
export function goldenCup(): BufferGeometry {
  const parts = [
    lathe([[0, 0], [0.66, 0], [0.76, 0.08], [0.74, 0.2], [0.5, 0.31], [0.25, 0.42], [0.2, 0.54]], GOLDS, { seg: 44, rows: 20, kind: GOLD }), orb(GOLDS, { n: 10, p: [0, 0.6, 0], s: [0.33, 0.16, 0.33], kind: GOLD }),
    lathe([[0.18, 0.66], [0.46, 0.78], [0.84, 1.04], [1.03, 1.42], [1.07, 1.84], [1.12, 2.1], [1.2, 2.2], [1.19, 2.31], [1.08, 2.35], [0.98, 2.24], [0.92, 1.8], [0.74, 1.3], [0, 1.14]], GOLDS, { seg: 56, rows: 44, kind: GOLD }),
  ];
  for (const s of [-1, 1]) {
    const ear = smooth([[0.98 * s, 2.02, 0], [1.4 * s, 2.14, 0], [1.72 * s, 1.92, 0], [1.68 * s, 1.52, 0], [1.34 * s, 1.24, 0], [0.86 * s, 1.14, 0]], 22);
    parts.push(tube(ear, (t) => 0.15 - 0.035 * t, GOLDS, { sides: 14, kind: GOLD }), orb(GOLDS, { n: 9, p: [1.62 * s, 2.16, 0], s: 0.17, kind: GOLD }));
  }
  parts.push(put(star(0.46, 0.13, [0xa82c20, 0xd63c2e, 0xe65545], [0, 0, 0]), { p: [0, 1.62, 1.07], r: [0.1, 0, 0] }));
  return merge(parts);
}
