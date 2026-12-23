import { BoxGeometry, BufferAttribute, CanvasTexture, Color, CustomBlending, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedBufferGeometry, InstancedMesh, LatheGeometry, Matrix4, Mesh, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry, SRGBColorSpace, TorusGeometry, Vector2, Vector3, type BufferGeometry, type MeshStandardMaterial, type Object3D, type WebGLProgramParametersWithUniforms } from 'three';
import { clamp, lerp, smoothstep } from '../core/noise';
import { ease, type Timeline } from '../core/tween';
import type { Tile } from '../game/board';
import { merge, part } from '../world/geo';
import { gloss } from '../world/materials';
import { SHAPE, type Particles } from './Particles';
import { orb, pillow, TAU } from './shapes';

/**
 * Vakjes waarop een minigame begint: een donkere speelhalplaat met lopende lampjes en een zwevende munt met een gamepad.
 * Elke wedstrijd kiest andere vakjes, dus de plaat ligt over het gewone vakje heen. Alles hangt alleen af van posities,
 * nooit van de kleuren van de kaart: op elke kaart zien minigames er hetzelfde uit.
 */

/** Eén juweelkleur per game, op volgorde rond het rad. */
export const JEWELS = [0xff2e9a, 0xff5a2b, 0xffcf1f, 0x22cf7c, 0x259dff] as const;
const GOLD = [0xb96a10, 0xffbd38, 0xffe79a] as const, CREAM = [0xf1d9ff, 0xffffff] as const, INK = 0x1c0a48;
const BULBS = 20, SPARKS = 6, PER_TILE = 3 + SPARKS;
/** Rusthoogte van de munt boven het vakje, en hoe ver hij opzij springt voor wie eronder loopt. */
const REST = 1.95, DODGE = 2.3;
/** Soorten vlakjes die de lichtshader kent. */
const HALO = 0, RING = 1, BEAM = 2, SPARK = 3, GLOW = 4, FLASH = 5, BADGE = 6;
const BADGES = [3, 2, 1, -1];
const UP = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);

/** Een vakje op een helling leunt mee met het pad; dezelfde stand als het gewone vakje eronder. */
export function lean(from: Vector3, to: Vector3): Vector3 {
  const dx = to.x - from.x, dz = to.z - from.z, run = Math.hypot(dx, dz) || 1, k = 0.65 * (to.y - from.y) / run / run;
  return new Vector3(-dx * k, 1, -dz * k).normalize();
}

/** Hangt iets op `at` tussen de camera en een speler in? */
export function covers(at: Vector3, camera: Vector3, player: Vector3, radius = 1.05): boolean {
  return [0.4, 1.3, 2.1].some((h) => {
    const dx = player.x - camera.x, dy = player.y + h - camera.y, dz = player.z - camera.z, x = at.x - camera.x, y = at.y - camera.y, z = at.z - camera.z;
    const t = (x * dx + y * dy + z * dz) / (dx * dx + dy * dy + dz * dz);
    return t > 0 && t < 1 && Math.hypot(x - dx * t, y - dy * t, z - dz * t) < radius;
  });
}

/** Eigenschap per punt: x = metaal, y = eigen licht. */
const stuff = (g: BufferGeometry, metal: number, glow: number) => { const n = g.attributes.position.count, a = new Float32Array(n * 2); for (let i = 0; i < n; i++) a.set([metal, glow], i * 2); return g.setAttribute('aStuff', new BufferAttribute(a, 2)); };
/** Kussentje met een vlakke bovenkant en een ronde rand. */
function cushion(outline: (a: number) => number, depth: number, seg: number) {
  const g = pillow(outline, 1, seg, 4), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const z = p.getZ(i); p.setZ(i, Math.sign(z) * depth * (1 - (1 - Math.abs(z)) ** 2.2)); }
  return g;
}
/** Gamepad van voren: een brede romp met twee handvatten. */
function gamepad(k: number) {
  return (a: number) => {
    const x = Math.cos(a), y = Math.sin(a), body = (Math.abs(x / 0.47) ** 3 + Math.abs(y / 0.265) ** 3) ** (-1 / 3);
    const grip = (cx: number) => { const b = x * cx - y * 0.2, d = b * b - cx * cx - 0.04 + 0.036; return d < 0 ? 0 : Math.max(0, b + Math.sqrt(d)); };
    return k * (body ** 7 + grip(0.33) ** 7 + grip(-0.33) ** 7) ** (1 / 7);
  };
}

/** De munt: een glazen schijf in een gouden rand met vijf juwelen, en aan beide kanten een gamepad. */
function coin() {
  const R = 0.7;
  const g = [
    stuff(part(cushion(() => R, 0.15, 44), 0x2a0a8c, 0xc01290), 0, 0.42),
    stuff(part(new TorusGeometry(R, 0.095, 8, 44), GOLD[0], GOLD[2]), 1, 0.2),
    stuff(part(cushion(gamepad(1.04), 0.27, 72), CREAM[0], CREAM[1]), 0, 0.3),
  ];
  JEWELS.forEach((c, i) => { const a = Math.PI / 2 - i * TAU / 5, d = R + 0.03, deep = new Color(c).multiplyScalar(0.45).getHex(); g.push(stuff(orb([Math.cos(a) * d, Math.sin(a) * d, 0], [0.145, 0.145, 0.165], deep, c, 2), 0, 0.3)); });
  for (const s of [1, -1]) {
    const at = (x: number, y: number, z: number): [number, number, number] => [x * s, y, z * s];
    for (const [w, h] of [[0.23, 0.08], [0.08, 0.23]]) g.push(stuff(part(new BoxGeometry(w, h, 0.05), INK, INK, { p: at(-0.27, 0.045, 0.262), sharp: true }), 0, 0));
    [[0, -1, 0], [1, 0, 1], [0, 1, 3], [-1, 0, 4]].forEach(([x, y, c]) => g.push(stuff(orb(at(0.27 + x * 0.088, 0.045 + y * 0.088, 0.262), [0.056, 0.056, 0.045], JEWELS[c], JEWELS[c], 1), 0, 0.55)));
    g.push(stuff(orb(at(0, 0.09, 0.268), [0.055, 0.055, 0.04], GOLD[1], GOLD[2], 1), 1, 0.3));
  }
  return merge(g);
}

/** De plaat: volgt het gewone vakje net iets ruimer, met een krans van lampjes op de lip. */
function plate() {
  const prof = [[0, 0.268], [0.35, 0.264], [0.7, 0.252], [1.03, 0.232], [1.08, 0.262], [1.13, 0.318], [1.2, 0.35], [1.29, 0.362], [1.38, 0.342], [1.46, 0.284], [1.515, 0.188], [1.532, 0.08], [1.515, -0.03], [1.45, -0.2]];
  const bulb = new SphereGeometry(0.068, 8, 4, 0, TAU, 0, 1.75), mark = (g: BufferGeometry, k: number) => g.setAttribute('aBulb', new BufferAttribute(new Float32Array(g.attributes.position.count).fill(k), 1));
  return merge([mark(part(new LatheGeometry(prof.map(([x, y]) => new Vector2(x, y)).reverse(), 60), 0xffffff), -1),
    ...Array.from({ length: BULBS }, (_, k) => { const a = k / BULBS * TAU; return mark(part(bulb, 0xffffff, 0xffffff, { p: [Math.sin(a) * 1.285, 0.366, -Math.cos(a) * 1.285] }), k); })]);
}

/** Klok van de lampjes, en het vakje dat op dit moment openbarst (xyz) met zijn felheid (w). */
const uniforms = { uBeat: { value: 0 }, uHot: { value: { x: 0, y: 0, z: 0, w: 0 } }, uJewel: { value: JEWELS.map((c) => new Color(c)) } };
/** Hangt eigen metaal, ruwheid, reliëf en licht aan een glansmateriaal. */
function patch(m: MeshStandardMaterial, key: string, rough: string, metal: string, normal: string, light: string) {
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, renderer) => {
    base.call(m, s, renderer); Object.assign(s.uniforms, uniforms);
    s.fragmentShader = s.fragmentShader.replace('#include <roughnessmap_fragment>', `float roughnessFactor = ${rough};`).replace('#include <metalnessmap_fragment>', `float metalnessFactor = ${metal};`)
      .replace('#include <normal_fragment_maps>', normal).replace('#include <opaque_fragment>', `outgoingLight += ${light};\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => key;
  return m;
}

const plateMaterial = () => patch(gloss(0.2, 0, {
  rim: 0.35,
  attributesGLSL: {
    vertex: 'attribute float aBulb; varying float vBulb; varying vec3 vL; varying vec3 vTx; varying vec3 vTz; varying vec3 vAt;',
    assign: 'vBulb = aBulb; vL = position; vAt = instanceMatrix[3].xyz; vTx = normalize(normalMatrix * instanceMatrix[0].xyz); vTz = normalize(normalMatrix * instanceMatrix[2].xyz);',
    fragment: /* glsl */ `uniform float uBeat; uniform vec4 uHot; uniform vec3 uJewel[5]; varying float vBulb; varying vec3 vL; varying vec3 vTx; varying vec3 vTz; varying vec3 vAt;
      vec2 pN; float pMetal, pRough; vec3 pLight;
      // Lampjes lopen in groepjes van vier rond; bij een klapper knipperen ze allemaal.
      float lamp(float k, float hot){ float w = fract((k - uBeat*4.5)*.25), on = smoothstep(.0,.12,w)*(1. - smoothstep(.34,.72,w)); return mix(.1 + .9*on, .55 + .45*sin(uBeat*40. + k*3.14), hot); }
      float star(vec2 p, float r, float rf){ const vec2 k1 = vec2(.809,-.588), k2 = vec2(-.809,-.588); p.x = abs(p.x); p -= 2.*max(dot(k1,p),0.)*k1; p -= 2.*max(dot(k2,p),0.)*k2; p.x = abs(p.x); p.y -= r;
        vec2 ba = rf*vec2(.588,.809) - vec2(0.,1.); float h = clamp(dot(p,ba)/dot(ba,ba), 0., r); return length(p-ba*h)*sign(p.y*ba.x-p.x*ba.y); }`,
  },
  colorGLSL: /* glsl */ `pN = vec2(0.); pMetal = 0.; pRough = .16; pLight = vec3(0.);
    float hot = uHot.w * step(distance(vAt.xz, uHot.xz), 1.);
    if (vBulb > -.5) { float on = lamp(vBulb, hot); diffuseColor.rgb = mix(vec3(.34,.07,.03), vec3(.80,.40,.05), on); pLight = vec3(1.7,1.25,.42)*on*on; pRough = .22; }
    else {
      vec2 p = vL.xz; float r = length(p), a = atan(p.x, -p.y), px = fwidth(r) + .004, s = 1.25664;
      vec2 out2 = p/max(r, .01); vec3 ink = vec3(.016,.004,.075), gold = vec3(1.,.56,.055);
      // Rad met vijf vakken: een licht loopt rond langs de games
      float ks = floor(a/s + .5), q = a - ks*s, k = mod(ks + 5., 5.), th = ks*s;
      vec2 w = vec2(sin(q), cos(q))*r, d = vec2(abs(w.x)*.809 - w.y*.588 + .034, abs(r - .715) - .265) + .06;
      float wd = length(max(d, 0.)) + min(max(d.x, d.y), 0.) - .06;
      vec2 g = d.x > 0. && d.y > 0. ? normalize(d) : d.x > d.y ? vec2(1.,0.) : vec2(0.,1.), n = g.x*vec2(sign(w.x)*.809, -.588) + g.y*sign(r - .715)*w/max(r, .01);
      vec2 across = vec2(cos(th), sin(th)), along = vec2(sin(th), -cos(th));
      float key = smoothstep(px, -px, wd), wave = max(pow(1. - fract((uBeat*1.1 - k)*.2), 5.), hot);
      vec3 jewel = k < .5 ? uJewel[0] : k < 1.5 ? uJewel[1] : k < 2.5 ? uJewel[2] : k < 3.5 ? uJewel[3] : uJewel[4];
      vec3 V = normalize(vViewPosition); vec2 sink = p - vec2(dot(V, vTx), dot(V, vTz))*.13; float core = 1. - smoothstep(.02, .30, length(sink - along*.70));
      vec3 cc = mix(ink, jewel*mix(.30, .62, smoothstep(.0, .13, -wd)) + core*.07, key);
      pN += (n.x*across + n.y*along) * smoothstep(-.085, .0, wd)*key*.85; pLight += jewel*key*(.04 + .16*core + .75*wave);
      // Gouden ster als naaf, met geslepen punten
      float sd = star(vec2(p.x, -p.y), .40, .44), hub = smoothstep(px, -px, sd);
      cc = mix(cc, gold, hub); pMetal = max(pMetal, hub); pN += across*sign(q)*.5*hub*smoothstep(.0, .03, abs(w.x)); 
      // Gouden sponning, een inktblauwe lip waarop de lampjes schijnen, en een magenta buitenkant
      float rim = 1. - smoothstep(.040, .040 + px, abs(r - 1.075)), lip = smoothstep(1.105, 1.105 + px, r), sb = ${(TAU / BULBS).toFixed(5)}, kb = floor(a/sb + .5);
      vec3 coat = mix(vec3(.045,.006,.17), mix(vec3(.12,.01,.36), vec3(.60,.015,.36), smoothstep(-.08, .26, vL.y)), smoothstep(1.395, 1.405 + px, r)); cc = mix(cc, coat, lip);
      float db = length(vec2((a - kb*sb)*r, r - 1.285)), line = (1. - smoothstep(.016, .016 + px, abs(vL.y - .115))) * step(1.44, r);
      pLight += vec3(1.,.40,.12)*exp(-db*db*52.)*lamp(mod(kb + ${BULBS}., ${BULBS}.), hot)*lip*.62;
      float au = max(rim, line); cc = mix(cc, gold, au); pMetal = max(pMetal, au); pN += out2*(r - 1.075)*13.*rim; pRough = mix(pRough, .24, pMetal);
      diffuseColor.rgb = cc;
    }`,
}), 'minigameplaat', 'pRough', 'pMetal*.9', 'normal = normalize(normal + (vTx*pN.x + vTz*pN.y)*1.2);', 'pLight + diffuseColor.rgb*(.05 + .17*pMetal)');

const coinMaterial = () => patch(gloss(0.12, 0, {
  rim: 0.7,
  attributesGLSL: {
    vertex: 'attribute vec2 aStuff; varying vec2 vStuff; varying vec3 vL;', assign: 'vStuff = aStuff; vL = position;',
    fragment: /* glsl */ `uniform float uBeat; varying vec2 vStuff; varying vec3 vL;`,
  },
  // Het glas krijgt fonkels die dieper liggen dan het oppervlak.
  colorGLSL: /* glsl */ `diffuseColor.rgb *= mix(.72, 1., vStuff.x);
    if (vStuff.y > .4 && vStuff.y < .5) { vec2 fc = vL.xy*9., fi = floor(fc); float fh = h21(fi + 3.); vec2 off = vec2(h21(fi + 7.), h21(fi + 13.))*.5 - .25;
      diffuseColor.rgb += step(.55, fh)*smoothstep(.20, .0, length(fract(fc) - .5 - off))*(.35 + .65*sin(uBeat*(1. + fh*2.) + fh*80.))*vec3(1.,.8,1.); }`,
}), 'minigamemunt', 'mix(.14, .22, vStuff.x)', 'vStuff.x*.88', '', 'diffuseColor.rgb*vStuff.y*.6');

/** Alle licht rond de vakjes in één tekenopdracht: krans, straal, gloed, vonken, klap en stappenmedailles. */
const lightMaterial = (map: CanvasTexture) => new ShaderMaterial({
  uniforms: { uBeat: uniforms.uBeat, uMap: { value: map } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -10,
  // Voorvermenigvuldigd: de kleur telt erbij op, en per soort dekt hij de achtergrond meer of minder af. Zo blijft licht ook op een lichte kaart zichtbaar.
  blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor,
  vertexShader: /* glsl */ `attribute vec4 aAt; attribute vec4 aLook; attribute vec3 aTint; attribute vec3 aUp; uniform float uBeat; varying vec2 vP; varying vec3 vC; varying float vK; varying float vA; varying float vCell;
    void main(){
      vec3 at = aAt.xyz, side = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      float size = aLook.x, seed = aLook.z; vP = position.xy*2.; vK = aAt.w; vA = aLook.y; vC = aTint; vCell = seed; vec2 span = vec2(size);
      if (vK < ${BEAM}.) { up = normalize(vec3(0.,0.,-1.) + aUp*aUp.z); side = cross(up, aUp); }
      else if (vK < ${SPARK}.) { up = aUp; side = normalize(cross(cameraPosition - at, up)); span = vec2(1.15, size); at += up*size; }
      else if (vK < ${GLOW}.) { float t = fract(uBeat*(.13 + .09*fract(seed*7.3)) + seed), turn = seed*40. + t*2.4, d = .5 + .75*fract(seed*3.7);
        at += vec3(cos(turn)*d, t*3., sin(turn)*d); vA *= sin(t*3.1416)*(.75 + .25*sin(uBeat*9. + seed*50.)); }
      gl_Position = projectionMatrix*viewMatrix*vec4(at + side*vP.x*span.x + up*vP.y*span.y, 1.);
    }`,
  fragmentShader: /* glsl */ `varying vec2 vP; varying vec3 vC; varying float vK; varying float vA; varying float vCell; uniform float uBeat; uniform sampler2D uMap;
    float sq(float x){ return x*x; }
    void main(){
      float r = length(vP), a = 0., cover = 0.; vec3 c = vC;
      if (vK < .5) { a = sq(max(0., 1. - r))*smoothstep(.5, .6, r)*5.; a *= .8 + .2*sin(uBeat*1.4 + vCell*30.); cover = .8; }
      else if (vK < 1.5) { a = exp(-sq((r - .84)*14.)) + .4*exp(-sq((r - .66)*7.)); c = mix(c, vec3(1.), .4*a); cover = .35; }
      else if (vK < 2.5) { float y = vP.y*.5 + .5, x = abs(vP.x)/mix(.70, 1., y); a = smoothstep(1., .55, x)*pow(1. - y, 1.4)*smoothstep(.0, .06, y)*(.8 + .2*sin(vP.x*9. + uBeat*1.3)*sin(vP.x*17. - uBeat*.8)); cover = .3; }
      else if (vK < 3.5) { a = clamp(exp(-abs(vP.x*vP.y)*60.)*pow(max(0., 1. - r), 1.3)*1.5 + pow(max(0., 1. - r*2.4), 2.)*1.4, 0., 1.); c = mix(c, vec3(1.), .6*smoothstep(.45, .0, r)); cover = .6; }
      else if (vK < 4.5) { a = sq(max(0., 1. - r)); cover = .55; }
      else if (vK < 5.5) { float an = atan(vP.y, vP.x); a = pow(max(0., 1. - r), 1.5)*1.2 + pow(max(0., 1. - r), .8)*pow(.5 + .5*cos(an*10.), 5.)*.6; c = mix(c, vec3(1.), smoothstep(.55, .05, r)); cover = .5; }
      else { vec4 t = texture2D(uMap, vec2((vCell + vP.x*.5 + .5)*.25, vP.y*.5 + .5)); a = t.a; c = t.rgb; cover = 1.; }
      a = min(1., a)*vA; if (a < .004) discard;
      gl_FragColor = vec4(c, a);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
      gl_FragColor = vec4(gl_FragColor.rgb*a, a*cover);
    }`,
});

/** Medailles met het aantal stappen: goud, blauw en groen vooruit, rood terug. */
function badges() {
  const S = 256, cv = document.createElement('canvas'); cv.width = S * 4; cv.height = S;
  const g = cv.getContext('2d')!, tones = [['#ffe27a', '#f08c12', '#6b2c00'], ['#7fe0ff', '#1b6fe6', '#0b1f6b'], ['#a4f59a', '#12a565', '#053d2b'], ['#ff9db0', '#d81f4d', '#5c0423']];
  BADGES.forEach((n, i) => {
    const [light, full, deep] = tones[i], disc = (r: number, wave: number) => { g.beginPath(); for (let k = 0; k <= 96; k++) { const a = k / 96 * TAU, d = r * (1 + wave * Math.cos(a * 12)); g.lineTo(Math.cos(a) * d, Math.sin(a) * d); } g.closePath(); };
    g.save(); g.translate(S * (i + 0.5), S / 2);
    g.fillStyle = deep; disc(121, 0.035); g.fill(); g.fillStyle = '#fff'; disc(111, 0.035); g.fill();
    const f = g.createLinearGradient(0, -100, 0, 100); f.addColorStop(0, light); f.addColorStop(1, full); g.fillStyle = f; disc(98, 0.03); g.fill();
    g.fillStyle = 'rgb(255 255 255 / .3)'; g.beginPath(); g.ellipse(0, -46, 74, 38, 0, 0, TAU); g.fill();
    g.font = '400 138px "Cherry Bomb One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 26; g.strokeStyle = deep; g.fillStyle = '#fff';
    const text = n > 0 ? `+${n}` : `\u2212${-n}`; g.strokeText(text, 0, 6); g.fillText(text, 0, 6); g.restore();
  });
  const map = new CanvasTexture(cv); map.colorSpace = SRGBColorSpace; map.anisotropy = 4;
  return map;
}

let models: { coin: BufferGeometry; plate: BufferGeometry; coinMat: MeshStandardMaterial; plateMat: MeshStandardMaterial; light: ShaderMaterial } | undefined;
/** Eén keer modelleren, daarna hergebruiken in elke wedstrijd. */
const build = () => (models ??= { coin: coin(), plate: plate(), coinMat: coinMaterial(), plateMat: plateMaterial(), light: lightMaterial(badges()) });

interface Spot { id: number; at: Vector3; up: Vector3; seed: number; size: number; speed: number; stay: number; held: boolean }
interface Medal { who: Object3D | null; cell: number; age: number }
/** Zo lang hangt een medaille boven een speler. */
const SHOWN = 1.35;

export class MinigameTiles extends Group {
  private spots: Spot[]; private coins: InstancedMesh; private look: Record<'aAt' | 'aLook', InstancedBufferAttribute>; private lights: InstancedBufferGeometry;
  private medals: Medal[] = Array.from({ length: 4 }, () => ({ who: null, cell: 0, age: 0 }));
  /** Het vakje dat openbarst: `rattle` bouwt op, `blast` loopt van 0 naar 1 na de klap. */
  private struck: Spot | null = null; private rattle = 0; private blast = 1;
  /** Stand waarin de munt openbarst: recht naar de camera. */
  private front = 0;
  private map = 0; private time = 0;
  private m = new Matrix4(); private p = new Vector3(); private q = new Quaternion(); private r = new Quaternion(); private e = new Euler(); private s = new Vector3(); private c = new Color();

  constructor(ids: number[], tiles: Tile[], positions: Vector3[], private still = false) {
    super();
    const { coin: coinGeo, plate: plateGeo, coinMat, plateMat, light } = build(), n = ids.length;
    this.spots = ids.map((id, i) => { const t = tiles[id]; return { id, at: positions[id].clone(), up: lean(positions[t.prev[0] ?? id], positions[t.next[0] ?? id]), seed: i * 0.618 % 1, size: 1, speed: 0, stay: 0, held: false }; });
    const plates = new InstancedMesh(plateGeo, plateMat, n); this.coins = new InstancedMesh(coinGeo, coinMat, n);
    this.spots.forEach((s, i) => { plates.setMatrixAt(i, this.m.compose(s.at, this.q.setFromUnitVectors(UP, s.up), this.s.set(1, 1, 1))); this.coins.setColorAt(i, this.c.setRGB(1, 1, 1)); });
    plates.receiveShadow = this.coins.castShadow = true; this.coins.frustumCulled = false; this.coins.instanceMatrix.setUsage(DynamicDrawUsage);

    // Vlakjes: per vakje een krans, straal, gloed en vonken; achteraan de klap (ring en flits) en vier medailles.
    const total = n * PER_TILE + 6, quad = new PlaneGeometry(1, 1), g = this.lights = new InstancedBufferGeometry(), tint = new Float32Array(total * 3), up = new Float32Array(total * 3);
    g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.instanceCount = total;
    this.look = { aAt: new InstancedBufferAttribute(new Float32Array(total * 4), 4), aLook: new InstancedBufferAttribute(new Float32Array(total * 4), 4) };
    for (const [name, a] of Object.entries(this.look)) { a.setUsage(DynamicDrawUsage); g.setAttribute(name, a); }
    for (let i = 0; i < total; i++) {
      const s = this.spots[Math.floor(i / PER_TILE)], k = i % PER_TILE;
      this.c.set(!s ? (i === n * PER_TILE ? 0xff7ad9 : 0xffe9b8) : k < 3 ? [0x8a2be8, 0xd45cff, 0xb02ff0][k] : JEWELS[(k + Math.floor(i / PER_TILE)) % 5]).toArray(tint, i * 3); (s?.up ?? UP).toArray(up, i * 3);
    }
    g.setAttribute('aTint', new InstancedBufferAttribute(tint, 3)); g.setAttribute('aUp', new InstancedBufferAttribute(up, 3));
    const glow = new Mesh(g, light); glow.frustumCulled = false; glow.renderOrder = 3;
    this.add(plates, this.coins, glow);
  }

  private put(i: number, kind: number, at: Vector3, size: number, alpha: number, seed = 0) { this.look.aAt.setXYZW(i, at.x, at.y, at.z, kind); this.look.aLook.setXYZW(i, size, alpha, seed, 0); }

  /** Laat de munt op vakje `id` trillen en na `after` seconden openbarsten. Klaar op het moment van de klap. */
  async strike(tl: Timeline, id: number, after: number, fx: Particles) {
    const s = this.spots.find((o) => o.id === id);
    if (!s) return tl.wait(after);
    this.struck = s; s.held = true; s.size = Math.max(s.size, 0.6); this.blast = 0;
    this.front = this.still ? 0 : Math.ceil(this.turn(s) / Math.PI + 1.3) * Math.PI;
    await tl.tween(after, (t) => { this.rattle = t; s.size = lerp(s.size, 1.1, 0.2); }, ease.linear);
    const at = this.p.copy(s.at).addScaledVector(UP, REST + DODGE).clone();
    fx.ripple(at, GOLD[2], 6, 0.6, true);
    fx.burst(at, JEWELS, { count: 20, speed: 6.4, up: 5, size: 0.5, life: 1.1, gravity: 9, shapes: [SHAPE.pearl, SHAPE.star] });
    fx.burst(at, [GOLD[2], 0xffffff, ...JEWELS], { count: 22, speed: 5, up: 3.4, size: 0.62, life: 0.75, gravity: 2, shapes: [SHAPE.glint] });
    fx.burst(at, JEWELS, { count: 24, speed: 4.4, up: 8, size: 0.36, life: 1.9, gravity: 7, drag: 1.6, tumble: true, shapes: [SHAPE.petal] });
    void tl.tween(0.15, (t) => { s.size = t < 0.45 ? 1.1 + t * 1.2 : 1.64 * (1 - (t - 0.45) / 0.55); }, ease.linear).then(() => { s.size = s.speed = this.rattle = 0; s.stay = 9; s.held = false; });
    void tl.tween(1.2, (t) => { this.blast = t; }, ease.linear);
  }

  /** Draait als een munt, met een aarzeling op elke voorkant. */
  private turn(s: Spot) { const a = this.time * 1.25 + s.seed * TAU; return this.still ? Math.sin(a) * 0.3 : a - Math.sin(a * 2) * 0.42; }

  /** Toont boven een speler hoeveel stappen hij krijgt. */
  award(tl: Timeline, who: Object3D, steps: number) {
    const cell = BADGES.indexOf(steps), free = this.medals.find((o) => !o.who) ?? this.medals[0];
    if (cell < 0) return;
    Object.assign(free, { who, cell, age: 0 });
    void tl.tween(SHOWN, (t) => { free.age = t * SHOWN; if (t === 1) free.who = null; }, ease.linear);
  }

  /** Munten wijken voor spelers en maken plaats voor `taken` (de routewijzers). Op de kaart worden ze groot en kijken ze omhoog. */
  update(dt: number, map: boolean, camera: Vector3, players: readonly Object3D[], taken: readonly Object3D[]) {
    const { still, spots } = this; uniforms.uBeat.value += dt * (still ? 0.2 : 1);
    const h = Math.min(dt, 0.033), t = (this.time += dt * (still ? 0.3 : 1)), n = spots.length;
    this.map = lerp(this.map, +map, 1 - Math.exp(-dt * 4)); if (Math.abs(this.map - +map) < 0.002) this.map = +map;
    this.coins.castShadow = !map;
    const far = this.map, hot = this.struck ? Math.max(this.rattle * 0.8, this.blast > 0 ? 1 - this.blast : 0) : 0;
    if (this.struck) Object.assign(uniforms.uHot.value, { x: this.struck.at.x, y: this.struck.at.y, z: this.struck.at.z }); uniforms.uHot.value.w = hot;
    spots.forEach((s, i) => {
      let near = 99; for (const o of players) near = Math.min(near, Math.hypot(o.position.x - s.at.x, o.position.z - s.at.z));
      const lift = smoothstep(3.3, 1.5, near) * DODGE * (1 - far), mine = this.struck === s ? this.rattle : 0;
      s.stay = near < 2 ? s.stay + dt : 0;
      this.p.copy(s.at); this.p.y += REST + lift + Math.sin(t * 1.7 + s.seed * 9) * 0.1;
      // Wie blijft staan heeft geen munt boven zich; een munt vóór een speler, naast een medaille of onder een routewijzer krimpt weg. Op de kaart is hij klein naast een portret.
      const room = map ? (near < 2 ? 0 : near < 6 ? 0.62 : 1) : s.stay > 0.7 || this.medals.some((o) => o.who && Math.hypot(o.who.position.x - s.at.x, o.who.position.z - s.at.z) < 3.3) || taken.some((o) => o.visible && Math.hypot(o.position.x - s.at.x, o.position.z - s.at.z) < 2) || (near > 2 && players.some((o) => covers(this.p, camera, o.position))) ? 0 : 1;
      if (!s.held) for (let left = dt; left > 1e-4; left -= h) { const k = Math.min(h, left); s.speed += (room - s.size) * 150 * k - s.speed * (room < 1 ? 25 : 13) * k; s.size = Math.max(0, s.size + s.speed * k); }

      // Op de kaart schuift de munt langs de kijklijn naar de camera: zo staat hij boven bomen en grotdak, maar nog wel precies op zijn vakje.
      if (far > 0) this.p.addScaledVector(this.s.copy(camera).sub(this.p).normalize(), far * 18);
      // Op de kaart kijkt de munt naar de camera, en op het moment van de klap ook.
      const spin = lerp(this.turn(s), this.front, ease.inOut(mine)), face = Math.sin(t * 1.4 + s.seed * 9) * 0.3;
      const tilt = lerp(-0.3, -1.02, far), dist = this.p.distanceTo(camera), big = lerp(1, 4.2 * Math.sqrt(dist / 170), far);
      this.q.setFromAxisAngle(X, tilt).multiply(this.r.setFromEuler(this.e.set(0, far > 0.5 ? face : spin, Math.sin(mine * 60) * 0.12 * mine)));
      this.p.x += Math.sin(mine * 90) * 0.05 * mine;
      this.coins.setMatrixAt(i, this.m.compose(this.p, this.q, this.s.setScalar(Math.max(1e-4, s.size * big))));
      const white = this.struck === s ? 1 + mine * 0.6 + (this.blast > 0 && s.held ? 2.4 : 0) : 1; this.coins.setColorAt(i, this.c.setRGB(white, white, white));

      const show = clamp(s.size), at = i * PER_TILE, boost = this.struck === s ? hot : 0;
      this.put(at + 2, GLOW, this.p, 1.9 * big * show, (0.5 + boost * 0.25) * show);
      this.put(at, HALO, this.s.copy(s.at).addScaledVector(s.up, -0.06), 2.75 + far * 1.6, 0.8 + boost * 0.2, s.seed);
      this.put(at + 1, BEAM, this.s.copy(s.at).addScaledVector(s.up, 0.26), 1.35 + boost * 1.4, (0.34 * show + boost * 0.3) * (1 - far));
      for (let k = 0; k < SPARKS; k++) this.put(at + 3 + k, SPARK, s.at, 0.24 + (k % 3) * 0.06, (1 - far) * (0.35 + 0.65 * show), (s.seed + k * 0.381) % 1);
    });

    // De klap: een ring over de grond en een flits waar de munt was.
    const base = n * PER_TILE, b = this.struck ? this.blast : 1, on = b > 0 && b < 1 && this.struck;
    if (on) { this.put(base, RING, this.p.copy(on.at).addScaledVector(on.up, 0.4), 1.4 + ease.out(b) * 3.6, (1 - b) ** 1.5); this.put(base + 1, FLASH, this.p.copy(on.at).addScaledVector(UP, REST + DODGE), (still ? 1.4 : 2) + ease.out(b) * 1.6, (still ? 0.5 : 0.85) * Math.max(0, 1 - b * 2.6) ** 1.6); }
    else { this.put(base, RING, UP, 0, 0); this.put(base + 1, FLASH, UP, 0, 0); }
    this.medals.forEach((o, i) => {
      if (!o.who) return this.put(base + 2 + i, BADGE, UP, 0, 0);
      // Een stukje naar de camera toe, zodat hoeden en bladeren er niet voor hangen; ver weg groter. Op de kaart even groot als de portretten, en erboven.
      this.p.copy(o.who.position); const d = this.p.distanceTo(camera), k = Math.min(1, o.age / 0.26), pixel = 0.65 * d / innerHeight, near = 0.68 * Math.max(1, d / 22) ** 0.6;
      this.p.y += 2.95 + (near - 0.68) * 1.4 * (1 - far); this.p.z -= far * 92 * pixel;
      this.p.addScaledVector(this.s.copy(camera).sub(this.p).normalize(), d * lerp(0.12, 0.2, far));
      this.put(base + 2 + i, BADGE, this.p, (still ? k : ease.back(k)) * lerp(near, 24 * pixel, far), clamp((SHOWN - o.age) * 5), o.cell);
    });
    this.look.aAt.needsUpdate = this.look.aLook.needsUpdate = this.coins.instanceMatrix.needsUpdate = this.coins.instanceColor!.needsUpdate = true;
  }

  dispose() { this.lights.dispose(); for (const o of this.children) if (o instanceof InstancedMesh) o.dispose(); }
}
