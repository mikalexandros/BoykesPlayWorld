import { AdditiveBlending, BufferAttribute, BufferGeometry, Color, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Mesh, MeshBasicMaterial, Object3D, Points, ShaderMaterial, SphereGeometry, Vector2, Vector3, type WebGLProgramParametersWithUniforms } from 'three';
import { makeRandom } from '../core/rng';
import type { Region, Tile } from '../game/board';
import { merge, part } from './geo';
import type { Kit } from './kit';
import { gloss, MAT, shared, sized } from './materials';
import { PAL } from './palette';
import { motifAtlas } from './tileMotifs';

type Tone = readonly [number, number, number];
/** Twee kleuren per gebied die om en om liggen, telkens [diep, vol, licht]. */
const TONES: Record<Region, [Tone, Tone]> = {
  strand: [PAL.coral, PAL.lagoon], jungle: [PAL.orchid, PAL.leaf], kloof: [[0xcf4a35, 0xff8640, PAL.apricot[2]], PAL.peri],
  grot: [PAL.mint, PAL.lilac], eilanden: [PAL.rose, PAL.sky], top: [[0xdf761a, 0xffc136, PAL.gold[2]], [0xa82a63, 0xf2577f, PAL.coral[2]]],
};
const SPECIAL: Record<Exclude<Tile['kind'], 'normal'>, Tone> = {
  start: [PAL.lagoon[0], PAL.lagoon[1], PAL.mint[2]], finish: [0xd2542f, 0xffb02e, PAL.gold[2]],
  split: [0x33206e, 0x6a43c4, PAL.orchid[1]], boost: [0x0f7f8c, 0x22cdb4, 0xb6ffd8], slip: [0x9c1f5c, 0xe83a5f, 0xffa27c], shop: [0x8a4a0c, 0xffb21c, 0xfff0a8],
};
const HEART = 1.1;

/** Eén gedraaide vorm: vlakke koepel, gouden zetrand, mollige lip en een voet die diep in de grond steekt. */
function tileShape(segments: number) {
  const prof = [[0, 0.252], [0.35, 0.248], [0.7, 0.236], [HEART - 0.02, 0.208], [HEART + 0.03, 0.225], [1.14, 0.285], [1.21, 0.325], [1.29, 0.338], [1.37, 0.318], [1.44, 0.265], [1.49, 0.18], [1.505, 0.08], [1.49, -0.03], [1.42, -0.2], [1.3, -0.6]];
  const g = new LatheGeometry(prof.map(([x, y]) => new Vector2(x, y)).reverse(), segments);
  g.deleteAttribute('uv');
  g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1), 3));
  return g;
}

/** Glazuur, zeeglas en inleg in één materiaal: het motief komt uit de reliëfkaart, de kleuren per vakje uit de instantie. */
function tileMaterial(atlas: ReturnType<typeof motifAtlas>) {
  const m = gloss(0.2, 0, {
    rim: 0.4,
    attributesGLSL: {
      vertex: `attribute vec3 aDeep; attribute vec3 aFull; attribute vec3 aLight; attribute vec4 aLook;
        varying vec3 vDeep; varying vec3 vFull; varying vec3 vLight; varying vec4 vLook; varying vec3 vL; varying vec3 vTx; varying vec3 vTz;`,
      assign: `vDeep = aDeep; vFull = aFull; vLight = aLight; vLook = vec4(aLook.xy, mod(aLook.z, 8.), aLook.w); vL = position;
        if (aLook.z > 7.) transformed.y = max(transformed.y, -.17); // op een brug: geen voet onder het dek
        vTx = normalize(normalMatrix * instanceMatrix[0].xyz); vTz = normalize(normalMatrix * instanceMatrix[2].xyz);`,
      fragment: `uniform sampler2D uMotif; uniform vec3 uMotifMap;
        varying vec3 vDeep; varying vec3 vFull; varying vec3 vLight; varying vec4 vLook; varying vec3 vL; varying vec3 vTx; varying vec3 vTz;
        vec2 tileN; float tileGold, tilePearl, tileGlass, tileFleck;`,
    },
    colorGLSL: /* glsl */ `
      float r = length(vL.xz), ang = atan(vL.z, vL.x), seed = vLook.w;
      vec4 mt = texture2D(uMotif, (vLook.xy + .5 + vL.xz*uMotifMap.z) * uMotifMap.xy);
      float outer = 1. - smoothstep(1.36, 1.44, r);
      tileN = (mt.xy*2. - 1.) * outer;
      float seat = smoothstep(${(HEART - 0.03).toFixed(2)}, ${(HEART - 0.015).toFixed(3)}, r) * (1. - smoothstep(${(HEART + 0.045).toFixed(3)}, ${(HEART + 0.06).toFixed(2)}, r));
      tileN += vL.xz/max(r, .01) * (r - ${(HEART + 0.015).toFixed(3)}) * 14. * seat;
      tileGold = max(smoothstep(.55, .9, mt.z) * outer, seat);
      tilePearl = smoothstep(.45, .1, mt.z) * outer * (1. - seat);
      tileGlass = (1. - smoothstep(${(HEART - 0.03).toFixed(2)}, ${(HEART - 0.015).toFixed(3)}, r)) * (1. - max(tileGold, tilePearl));
      vec3 V = normalize(vViewPosition), Nv = normalize(vNormal);
      float ndv = max(dot(V, Nv), .25);
      // Zeeglas: een laag die dieper ligt dan het oppervlak, met een lichtkern en melkachtige slierten
      vec2 q = vL.xz - vec2(dot(V, vTx), dot(V, vTz)) / ndv * -.16;
      float core = 1. - smoothstep(.0, 1.02, length(q + vec2(.1, .16)));
      float veil = fbm(q*2.1 + seed*7. + vec2(fbm(q*1.7 - seed*3.), 0.)*1.8);
      vec3 glass = mix(vDeep, vFull, smoothstep(1.12, .62, length(q)));
      glass = mix(glass*.92, vLight, core*.42 + smoothstep(.52, .72, veil)*.2);
      if (vLook.z > .5) { // stroming: lichte banen die langzaam met de pijlen meelopen
        float dir = vLook.z > 1.5 ? 1. : -1., w = vL.x*vL.x*.9 - vL.z*dir;
        glass = mix(glass, vLight, smoothstep(.55, 1., sin((w*-1. - uTime*.32)*7.) + .25*sin(vL.x*9.)) * .30);
      }
      vec2 fc = q*15., fi = floor(fc); float fh = h21(fi + seed*31.);
      tileFleck = step(.93, fh) * smoothstep(.34, .0, length(fract(fc) - .5)) * (.35 + .65*pow(.5 + .5*sin(uTime*(.5 + fh) + fh*90.), 6.)) * tileGlass;
      // Parelmoer: roomwit dat per kijkhoek naar roze, mint en lila verschuift
      float turn = ndv*1.3 + vn(vL.xz*2.3 + seed*5.)*.7 + ang*.16;
      vec3 sheen = .5 + .5*cos(6.283*(turn + vec3(.0, .36, .68)));
      vec3 nacre = mix(vec3(.86, .76, .70), vLight*.86, .3) * mix(vec3(1.), .66 + .5*sheen, .5);
      // Buitenkant: in kleur gedompeld, met een vloeiende glazuurlijn over de lip
      float dip = max(r - 1.385, .06 - vL.y) - .022*sin(ang*4. + seed*20.) - .014*sin(ang*9. - seed*33.);
      vec3 coat = mix(vDeep*.6 + vec3(.04,.02,.08), vFull, smoothstep(-.16, .24, vL.y));
      vec3 ring = mix(nacre*mix(.72, 1., mt.w), coat, smoothstep(-.008, .008, dip));
      ring *= 1. - .25*smoothstep(-.05, .0, dip)*step(dip, 0.);
      vec3 cc = mix(ring, glass * mix(.45, 1., mt.w), tileGlass);
      cc = mix(cc, mix(mix(vFull, vDeep, .35), mix(nacre, vec3(.80,.70,.66), .6)*.86, .2 + .8*smoothstep(.3, .98, mt.w)), tilePearl*(1. - step(${HEART}, r)*.6));
      // Van ver (kaart) wint de kleur het van het parelmoer
      cc = mix(cc, mix(vFull, vDeep, .12), .62*smoothstep(.035, .11, fwidth(r)));
      diffuseColor.rgb = mix(cc, mix(vec3(.50,.15,.06), vec3(.94, .43, .06), max(seat, smoothstep(.3, .9, mt.w))), tileGold);`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, renderer) => {
    base.call(m, s, renderer);
    s.uniforms.uMotif = { value: atlas.map }; s.uniforms.uMotifMap = { value: new Vector3(...atlas.scale, 1 / atlas.span) };
    s.fragmentShader = s.fragmentShader
      .replace('#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(.26, .10, tileGlass), .26, tileGold);')
      .replace('#include <metalnessmap_fragment>', 'float metalnessFactor = tileGold * .88;')
      .replace('#include <normal_fragment_maps>', 'normal = normalize(normal + (vTx*tileN.x + vTz*tileN.y) * 1.3);')
      .replace('#include <opaque_fragment>', `outgoingLight += diffuseColor.rgb * (tileGlass*.2 + tileGold*.1) + tileFleck*(vLight + .5)*.8;
        #include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'vakje';
  return m;
}

/** Schelpengruis en kiezels rond de voet; ligt op de echte bodemhoogte. */
function grit(kit: Kit, tiles: Tile[], r: () => number): BufferGeometry[] {
  const pebble = new SphereGeometry(1, 10, 7), out: BufferGeometry[] = [];
  for (const t of tiles) {
    const p = kit.map.positions[t.id], big = sizeOf(t), tone = tonesOf(t);
    if (onDeck(kit, t)) continue;
    // Een paar groepjes in plaats van een kring: groot steentje, kleintjes ernaast.
    for (let k = 0; k < 2; k++) {
      const start = r() * 6.28, count = 2 + Math.floor(r() * 3);
      for (let i = 0; i < count; i++) {
        const a = start + i * (0.13 + r() * 0.05), s = (i === 0 ? 0.15 : 0.085) * (0.8 + r() * 0.5), d = 1.5 * big + s * 0.45 + r() * 0.06;
        const x = p.x + Math.cos(a) * d, z = p.z + Math.sin(a) * d, pick = r();
        const [lo, hi] = pick < 0.45 ? [PAL.stone[1], PAL.pearl] : pick < 0.75 ? [PAL.rose[1], PAL.shell] : [tone[1], tone[2]];
        out.push(part(pebble, lo, hi, { p: [x, kit.terrain.height(x, z) + s * 0.2, z], r: [0, r() * 6, 0], s: [s, s * 0.62, s * 0.8] }));
      }
    }
  }
  return out;
}

const onDeck = (kit: Kit, t: Tile) => { const p = kit.map.positions[t.id]; return kit.terrain.nearest(p.x, p.z)?.s.style !== 'ground'; };
const sizeOf = (t: Tile) => (t.kind === 'start' || t.kind === 'finish' ? 1.5 : t.kind === 'split' ? 1.12 : 1);
const tonesOf = (t: Tile): Tone => (t.kind === 'normal' ? TONES[t.region][t.id % 2] : SPECIAL[t.kind]);
const keyOf = (t: Tile) => (t.kind === 'normal' ? t.region : t.amount ? t.kind + Math.abs(t.amount) : t.kind);

/** Alle vakjes van het bord, per gebied gebundeld zodat wat buiten beeld ligt niets kost. */
export function buildTiles(kit: Kit) {
  const { board, positions } = kit.map, r = makeRandom(9), o = new Object3D(), c = new Color(), up = new Vector3(0, 1, 0), slope = new Vector3();
  const atlas = motifAtlas([...new Set(board.tiles.map(keyOf))]), mat = tileMaterial(atlas), shape = tileShape(56);
  const pose = (t: Tile) => {
    const p = positions[t.id], big = sizeOf(t);
    // Wijst een vakje ergens heen, dan volgt het motief de route; anders staat het rechtop voor de camera.
    const to = new Vector2(); for (const n of t.next) to.add(new Vector2(positions[n].x - p.x, positions[n].z - p.z).normalize());
    const yaw = t.amount || t.kind === 'split' ? Math.atan2(-to.x, -to.y) : t.kind === 'normal' ? (r() - 0.5) * 0.5 : 0;
    // Op een helling leunt het vakje mee, zodat de rand nergens loskomt.
    const a = positions[t.prev[0] ?? t.id], b = positions[t.next[0] ?? t.id], run = Math.hypot(b.x - a.x, b.z - a.z) || 1, k = 0.65 * (b.y - a.y) / run / run;
    slope.set(-(b.x - a.x) * k, 1, -(b.z - a.z) * k).normalize();
    o.position.copy(p); o.quaternion.setFromUnitVectors(up, slope); o.rotateY(yaw); o.scale.set(big, 1, big); o.updateMatrix();
    return o.matrix;
  };
  const groups = new Map<Region, Tile[]>();
  for (const t of board.tiles) groups.get(t.region)?.push(t) ?? groups.set(t.region, [t]);
  for (const tiles of groups.values()) {
    const n = tiles.length, g = shape.clone(), look = new Float32Array(n * 4), tones = [0, 1, 2].map(() => new Float32Array(n * 3));
    const mesh = new InstancedMesh(g, mat, n);
    tiles.forEach((t, i) => {
      mesh.setMatrixAt(i, pose(t));
      look.set([...atlas.offset(keyOf(t)), (t.amount > 0 ? 1 : t.amount < 0 ? 2 : 0) + (onDeck(kit, t) ? 8 : 0), r()], i * 4);
      const hue = (r() - 0.5) * 0.025, light = (r() - 0.5) * 0.04;
      tonesOf(t).forEach((hex, k) => c.setHex(hex).offsetHSL(hue, 0, light).toArray(tones[k], i * 3));
    });
    ['aDeep', 'aFull', 'aLight'].forEach((name, k) => g.setAttribute(name, new InstancedBufferAttribute(tones[k], 3)));
    g.setAttribute('aLook', new InstancedBufferAttribute(look, 4));
    mesh.receiveShadow = true;
    kit.scene.add(mesh);
    const stones = grit(kit, tiles, r);
    if (stones.length) { const m = new Mesh(merge(stones), MAT.glaze); m.receiveShadow = true; kit.scene.add(m); }
  }
  auras(kit, board.tiles, pose);
}

/** Zachte grondschaduw onder elk vakje; bij bijzondere vakjes een ademende lichtkrans met opstijgende lichtstipjes. */
function auras(kit: Kit, tiles: Tile[], pose: (t: Tile) => Object3D['matrix']) {
  const ring = new LatheGeometry([new Vector2(2.2, -0.05), new Vector2(1.8, -0.07), new Vector2(1.44, -0.095)], 40);
  const mat = new MeshBasicMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -8 });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = shared.uTime;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aGlow; varying vec4 vH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvH = vec4(position.xz, instanceMatrix[3].x, aGlow);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec4 vH; uniform float uTime;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float hr = length(vH.xy), a = atan(vH.y, vH.x), f = 1. - smoothstep(1.44, mix(1.86, 2.18, vH.w), hr + (1. - vH.w)*.1*cos(a + .75));
        diffuseColor.a = mix(f*f*.5, f*sqrt(f) * (.72 + .16*sin(uTime*1.1 + vH.z)) * (.9 + .1*sin(a*3. + uTime*.35)), vH.w);`);
  };
  const glow = new InstancedBufferAttribute(new Float32Array(tiles.map((t) => +(t.kind !== 'normal'))), 1);
  ring.setAttribute('aGlow', glow);
  const mesh = new InstancedMesh(ring, mat, tiles.length), c = new Color(), spots: number[] = [], cols: number[] = [], r = makeRandom(5);
  tiles.forEach((t, i) => {
    const p = kit.map.positions[t.id], big = sizeOf(t), tone = tonesOf(t);
    const m = pose(t); if (onDeck(kit, t)) m.elements[13] += 0.06;
    mesh.setMatrixAt(i, m); mesh.setColorAt(i, c.setHex(!glow.array[i] ? PAL.plum : t.kind === 'split' ? PAL.lilac[1] : tone[2]));
    for (let k = 0; glow.array[i] && k < 7; k++) { const a = r() * 6.28, d = (0.9 + r() * 0.75) * big; spots.push(p.x + Math.cos(a) * d, p.y + 0.25, p.z + Math.sin(a) * d); c.setHex(k % 2 ? PAL.gold[2] : tone[2]).toArray(cols, cols.length); }
  });
  const motes = lights(spots, cols, true);
  mesh.renderOrder = 1;
  kit.scene.add(mesh, motes);
}

/** Zachte lichtstipjes: opstijgend (`drift`) of als stille gloed rond lampjes. */
export function lights(spots: number[], cols: number[], drift: boolean): Points {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(spots), 3)); g.setAttribute('color', new BufferAttribute(new Float32Array(cols), 3));
  const m = new Points(g, new ShaderMaterial({
    uniforms: { uTime: shared.uTime, uHalf: shared.uHalf }, transparent: true, depthWrite: false, blending: AdditiveBlending,
    vertexShader: `attribute vec3 color; varying vec3 vC; varying float vA; uniform float uTime, uHalf;
      void main(){ float s = fract(position.x*7.31 + position.z*3.17), t = fract(uTime*(.09 + s*.06) + s*9.); vec3 p = position; float size = 90. + 80.*s; vC = color;
        ${drift ? 'p.y += t*1.7; p.x += sin(t*5. + s*40.)*.16; p.z += cos(t*4. + s*20.)*.16; vA = sin(t*3.1416)*.8;' : 'size = 420.; vA = .34 + .1*sin(uTime*.9 + s*40.);'}
        vec4 mv = viewMatrix*vec4(p,1.); gl_Position = projectionMatrix*mv; gl_PointSize = uHalf*min(${drift ? '.072' : '.25'}, size*projectionMatrix[1][1]/600./-mv.z); }`,
    fragmentShader: `varying vec3 vC; varying float vA; void main(){ float k = max(0., 1. - length(gl_PointCoord - .5)*2.); gl_FragColor = vec4(mix(vC, vec3(1.), k*k*${drift ? '.6' : '.2'}), k*k*vA);
      #include <colorspace_fragment>
      }`,
  }));
  return sized(m, 2);
}
