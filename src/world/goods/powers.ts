import { Group, Mesh, MeshBasicMaterial, SphereGeometry, Vector3, type Object3D } from 'three';
import { merge } from '../geo';
import { brick, corners, CREAM, enamel, flow, GOLD, HALF, matte, melt, RED, rod, TAU, TEAL, Toy, WHITE, YELLOW, type Paint } from './toy';

const COBALT = matte(0x4094d9), NAVY = matte(0x1f3f73), STEEL = matte(0xf1f3ff);

/**
 * Toverslinger: de slinger die op de naaf van het rad past. `naaf` staat schuin voor de etalage; met zijn rotation op nul wijst de as naar +z.
 * `arm` (kind van `naaf`) draait om z.
 */
export function slinger(): Object3D {
  const hub = new Toy(), arm = new Toy();
  hub.at({ r: [HALF, 0, 0] }, () => hub.turn(corners([[0, -0.3], [0.1, -0.3, 0.04], [0.1, -0.08], [0.25, -0.08, 0.06], [0.25, 0.06, 0.06], [0.1, 0.06]]), GOLD, 28));
  arm.sweep([[0, 0, 0.09], [0, 0.2, 0.09], [0.03, 0.42, 0.13], [0.03, 0.62, 0.14]], (t) => 0.118 - 0.012 * t, GOLD, { n: 9, sides: 14, flat: 0.55 });
  arm.at({ r: [HALF, 0, 0] }, () => arm.turn(corners([[0.12, 0.09], [0.12, 0.2, 0.07], [0, 0.2]]), enamel(0xe55140), 20));
  arm.at({ p: [0.03, 0.62, 0.14], r: [HALF, 0, 0] }, () => {
    arm.turn(corners([[0.09, 0.04], [0.125, 0.05, 0.03], [0.125, 0.15, 0.03], [0.09, 0.15]]), RED, 22);
    arm.at({ p: [0, 0.31, 0] }, () => arm.ball(0.205, WHITE, 26, 14));
  });
  const all = new Group(), base = hub.mesh('naaf');
  base.add(arm.mesh('arm')); base.rotation.set(0.12, -0.98, -0.1); all.add(base);
  return all;
}

/**
 * Kokosraket. `romp` ligt met zijn rotation op nul plat: neus naar +z, zadel boven. `vlam` (kind van `romp`) is het vuurtje aan de lont;
 * zijn wortel is het nulpunt en hij wijst naar -z, dus met schaal wordt hij een uitlaat.
 */
export function raket(): Object3D {
  const t = new Toy(), fire = new Toy(), BROWN = matte(0x916f45), DARK = matte(0x51221d);
  t.at({ r: [HALF, 0, 0] }, () => {
    // Gebarsten dop: een bruine rand met zeven tanden, daarbinnen de witte kraag en daarop de neus.
    t.turn([...flow([[0, -0.37], [0.17, -0.34], [0.285, -0.17], [0.3, 0], [0.285, 0.08]], 9), ...corners([[0.285, 0.08], [0.27, 0.12, 0.02], [0.225, 0.1]])], BROWN, 28,
      (u, y) => (Math.abs((u * 7) % 1 - 0.5) * 4 - 1) * 0.036 * Math.max(0, Math.min(1, (y + 0.02) / 0.1)));
    t.turn(flow([[0.262, 0.03], [0.255, 0.13], [0.215, 0.245]], 4), CREAM, 22);
    t.turn([...corners([[0.18, 0.205], [0.235, 0.205, 0.025], [0.228, 0.25]]), ...flow([[0.224, 0.265], [0.17, 0.38], [0.085, 0.475], [0.035, 0.505], [0, 0.512]], 9)], RED, 24);
    t.turn(corners([[0, -0.45], [0.125, -0.45, 0.04], [0.16, -0.31]]), RED, 18);
  });
  // De drie kiemgaatjes maken er een kokosnoot van.
  for (const s of [-1, 1]) for (const [q, z] of [[0.3, -0.13], [-0.22, -0.17], [-0.17, -0.03]]) t.at({ r: [0, 0, q * s] }, () => t.at({ p: [s * (0.297 - (z + 0.02) ** 2 * 1.1), 0, z], r: [0, s * (HALF - (z + 0.02) * 1.4), 0] }, () => t.stud([0.044, 0.044, 0.022], DARK)));
  // Drie vinnen; de bovenste is meteen de rugleuning van het zadeltje.
  const fin = corners([[-0.06, 0.22], [0.0, 0.28, 0.1], [-0.17, 0.46, 0.07], [-0.44, 0.5, 0.07], [-0.37, 0.3, 0.12], [-0.3, 0.14]], true);
  for (let i = 0; i < 3; i++) t.at({ r: [0, 0, i * TAU / 3] }, () => t.at({ r: [0, -HALF, 0] }, () => t.cut(fin, 0.1, 0.04, RED, RED)));
  t.sweep([[0, 0.325, 0.1], [0, 0.285, 0.02], [0, 0.285, -0.06], [0, 0.31, -0.12]], 0.14, YELLOW, { n: 4, sides: 14, flat: 0.52, up: [0, 1, 0] });
  t.sweep([[0, 0, -0.42], [0, -0.01, -0.5], [0, 0.03, -0.56]], 0.05, matte(0xebdcbf), { n: 4, sides: 10, caps: 1 });
  fire.at({ r: [-HALF, 0, 0] }, () => { fire.turn(flow([[0, -0.06], [0.1, 0.01], [0.09, 0.1], [0.035, 0.2], [0, 0.27]], 7), matte(0xe15647), 12); });
  const all = new Group(), body = t.mesh('romp'), flame = fire.mesh('vlam');
  flame.position.set(0, 0.05, -0.59); flame.rotation.x = 0.6; body.add(flame); body.rotation.set(0, HALF, 0.7, 'ZYX'); all.add(body);
  return all;
}

/** Zeepvlies: helder, met een scherp glimlicht linksboven en een dunne regenboog langs de rand. De bol zelf bepaalt de tekening, dus elke maat klopt. */
export const SOAP = new MeshBasicMaterial({ transparent: true, depthWrite: false });
SOAP.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoap; varying vec3 vEye;').replace('#include <project_vertex>', '#include <project_vertex>\nvSoap = normalMatrix * normal; vEye = -mvPosition.xyz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vSoap; varying vec3 vEye;').replace('#include <color_fragment>', /* glsl */ `{
    // Plek op de schijf van de bol, gezien vanaf de camera
    vec3 e = normalize(vEye), n = normalize(vSoap), x = normalize(cross(vec3(0., 1., 0.), e)); vec2 d = vec2(dot(n, x), dot(n, cross(e, x)));
    float r = length(d), a = atan(d.y, d.x), w = fwidth(r)*1.2 + .004;
    vec3 hue = .5 + .5*cos(6.2832*(r*2.1 + a*.16 + vec3(.55, .88, .22)));
    float edge = smoothstep(.70, .97, r);
    diffuseColor = vec4(mix(vec3(.50, .84, 1.), mix(hue, vec3(.25, .72, 1.), .35), edge), mix(.16, .88, edge));
    float arc = smoothstep(w, -w, max(abs(r - .70) - .075, (abs(a - 2.32) - .40)*r)), dot2 = smoothstep(w, -w, length(d - vec2(-.06, .74)) - .06), low = smoothstep(w, -w, max(abs(r - .78) - .035, (abs(a + .72) - .30)*r));
    diffuseColor = mix(diffuseColor, vec4(1.), max(max(arc, dot2), low*.75)); }`);
};

/** Zeepbel: blaasring van opzij, met een grote bel die er net uit bolt. `bel` is het vlies, los om weg te laten waaien. */
export function bel(): Object3D {
  const t = new Toy(), all = new Group(), out = new Vector3(0.8, 0.26, 0.54).normalize();
  t.at({ r: [0, 0, Math.atan2(out.y, out.x)] }, () => t.at({ r: [0, Math.acos(out.z), 0] }, () => t.sweep(Array.from({ length: 12 }, (_, i) => [Math.cos(i / 12 * TAU) * 0.24, Math.sin(i / 12 * TAU) * 0.24, 0] as const), (u) => 0.056 + 0.007 * Math.cos(u * TAU * 12), TEAL, { n: 48, sides: 9, loop: true })));
  t.sweep([[0.07, -0.27, 0.03], [0.03, -0.42, 0.02], [-0.07, -0.68, 0]], (u) => 0.06 + 0.036 * u * u, TEAL, { n: 5, sides: 15 });
  t.at({ p: [0.06, -0.315, 0.03], r: [0, 0, -0.25] }, () => t.turn(corners([[0, -0.05], [0.096, -0.05, 0.035], [0.096, 0.05, 0.035], [0, 0.05]]), YELLOW, 20));
  const bubble = (r: number, x: number, y: number, z: number) => new SphereGeometry(r, r > 0.2 ? 24 : 12, r > 0.2 ? 16 : 8).translate(x, y, z), wand = t.mesh(), film = new Mesh(merge([bubble(0.35, out.x * 0.42, out.y * 0.42, out.z * 0.42), bubble(0.1, 0.1, 0.5, 0.1), bubble(0.06, 0.68, 0.49, 0.1)]), SOAP);
  film.name = 'bel'; wand.add(film); all.add(wand);
  return all;
}

/** Zwaard zoals op het 1-tegen-1-vak van het rad: wit lemmet, gouden stootplaat en turkoois gevest op een donkere rand. */
function sword(t: Toy) {
  const flat = (z: number, make: () => void) => t.at({ p: [0, 0, z] }, make), bar = (x: number, y0: number, y1: number, r: number, d: number, paint: Paint) => t.cut(corners([[-x, y0, r], [x, y0, r], [x, y1, r], [-x, y1, r]], true, 0.8), d, 0.012, paint);
  flat(0, () => { t.cut(corners([[-0.052, -0.235, 0.03], [0.052, -0.235, 0.03], [0.058, 0.15, 0.02], [0, 0.235, 0.02], [-0.058, 0.15, 0.02]], true, 0.8), 0.03, 0.01, NAVY); bar(0.115, -0.105, -0.025, 0.03, 0.036, NAVY); });
  flat(0.016, () => { t.cut(corners([[-0.037, -0.05], [0.037, -0.05], [0.037, 0.138, 0.02], [0, 0.2, 0.012], [-0.037, 0.138, 0.02]], true, 0.8), 0.03, 0.014, STEEL); bar(0.027, -0.17, -0.05, 0.01, 0.03, TEAL); });
  flat(0.024, () => bar(0.095, -0.086, -0.044, 0.02, 0.04, GOLD));
  t.at({ p: [0, -0.185, 0.015] }, () => t.stud([0.036, 0.036, 0.03], GOLD));
}

/** Duelhandschoen: mollige handschoen die iemand aanwijst, met de gekruiste zwaarden van het rad op de rug. */
export function duel(): Object3D {
  const t = new Toy(), all = new Group(), long: readonly (readonly [number, number, number, number])[] = [[-0.018, 0.185, 0.081, 0.01], [-0.133, 0.172, 0.079, 0.0], [-0.236, 0.125, 0.07, -0.01]];
  const palm = brick([-0.07, -0.05, 0], [0.205, 0.225, 0.145], 0.14), index = rod([0, 0.105, 0.0], [0.43, 0.135, 0.04], 0.1, 0.094), thumb = rod([-0.17, 0.13, 0.07], [0.055, 0.25, 0.1], 0.09, 0.078);
  const hand = melt(0.04, palm, index, thumb, ...long.map(([y, x, r, z]) => rod([-0.04, y, z], [x, y, z], r)));
  t.press(hand, () => {
    t.at({ p: [-0.07, -0.05, 0] }, () => t.ball([0.215, 0.235, 0.15], COBALT, 22, 12));
    t.sweep([[0, 0.105, 0], [0.43, 0.135, 0.04]], 0.096, COBALT, { n: 6, sides: 16 }); t.sweep([[-0.17, 0.13, 0.07], [0.055, 0.25, 0.1]], 0.082, COBALT, { n: 5, sides: 14 });
    for (const [y, x, r, z] of long) t.sweep([[-0.04, y, z], [x, y, z]], r, COBALT, { n: 3, sides: 12 });
  });
  t.at({ p: [-0.36, -0.045, 0], r: [0, 0, -HALF], s: [1, 1, 0.8] }, () => t.turn(corners([[0, -0.16], [0.285, -0.16, 0.06], [0.265, 0, 0.05], [0.19, 0.12, 0.04], [0.1, 0.12]]), WHITE, 26));
  t.at({ p: [-0.43, -0.045, 0.215], r: [HALF, 0, 0] }, () => t.turn(corners([[0.056, -0.03], [0.056, 0.03, 0.03], [0, 0.03]]), GOLD, 18));
  t.on(hand, -0.04, -0.045, () => { for (const s of [1, -1]) t.at({ p: [0, 0, s > 0 ? 0 : 0.03], r: [0, 0, s * 0.78], s: 0.88 }, () => sword(t)); });
  const glove = t.mesh(); glove.rotation.z = 0.2; all.add(glove);
  return all;
}
