import { Color, type BufferGeometry } from 'three';
import { merge } from '../geo';
import { gloss } from '../materials';
import { PAL } from '../palette';
import { GOLD, orb, petal, put, ring, skin, TAU, type V3 } from './craft';

const GOLDS = [PAL.gold[0], PAL.gold[1], PAL.gold[2]] as const;

/** Goud zoals je het zou schilderen: een lichte hemel, een donkere horizon en een warme vloer die erin weerspiegelen. Dag en nacht even begeerlijk. `sway` zegt wat goud is; de rest is glanzend blad. */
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
/** De gouden kokosnoot: een echte kokosnoot met drie brede ribben, drie ogen en een kroon van dik blad, maar dan van goud. */
export function goldenCoconut(): BufferGeometry {
  const c = new Color(), hi = new Color(PAL.gold[2]), H = 1.17, W = 1.12;
  const shape = (u: number, v: number): V3 => { const a = u * TAU, b = v * Math.PI, r = W * Math.sin(b) ** 0.9 * (1 + 0.09 * Math.cos(b)) * (1 + 0.05 * Math.cos(3 * (a - TAU / 4)) * Math.sin(b)); return [Math.cos(a) * r, H - Math.cos(b) * H, Math.sin(a) * r]; };
  const parts = [skin(66, 30, shape, (u, v) => c.set(0xf7efe0).lerp(hi, 0.12 + 0.3 * v + 0.22 * Math.max(0, Math.cos(3 * (u - 0.25) * TAU)) ** 2), { kind: GOLD })];
  for (const [x, y, r] of [[-0.38, 1.5, 0.2], [0.38, 1.5, 0.2], [0, 0.98, 0.27]]) {
    const z = Math.sqrt(1 - (x / W) ** 2 - ((y - H) / H) ** 2) * W * 1.03, turn: V3 = [-(y - H) / H * 0.85, Math.atan2(x, z), 0];
    parts.push(put(merge([ring(r, r * 0.26, GOLDS, { r: [Math.PI / 2, 0, 0], seg: 26, sides: 8, kind: GOLD }), orb([0x47150f, 0x654621], { n: 9, s: [r, r, 0.07] })]), { p: [x, y, z], r: turn }));
  }
  for (let i = 0; i < 9; i++) { const up = i > 5; parts.push(petal(up ? 0.95 : 1.5 - i % 2 * 0.2, up ? 0.24 : 0.36, [PAL.leaf[0], PAL.leaf[1], PAL.moss[2]], { n: 8, thick: 0.1, lift: up ? 1 : 0.85, droop: up ? 0.12 : 1.1, rib: 0.06, peak: 1.25, p: [0, H * 2 - 0.12, 0], r: [0, (up ? i / 3 + 0.12 : i / 6 + 0.083) * TAU, 0] })); }
  parts.push(orb(GOLDS, { n: 9, p: [0, H * 2 + 0.06, 0], s: [0.26, 0.2, 0.26], kind: GOLD }));
  return merge(parts);
}
