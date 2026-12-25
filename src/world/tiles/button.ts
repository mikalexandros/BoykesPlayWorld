import { BufferAttribute, Color, LatheGeometry, Vector2, type BufferGeometry, type MeshToonMaterial, type WebGLProgramParametersWithUniforms } from 'three';
import { merge } from '../geo';
import { clay } from '../materials';
import { SPAN, type motifAtlas } from '../tileMotifs';

/** Zo ver steekt de rand van een gewoon vakje; een groter vakje schaalt mee. */
export const EDGE = 1.5;
/** Waar een brugdek ligt ten opzichte van het pad: net genoeg eronder om de rand van een vakje erop te laten rusten. */
export const DECK = -0.05;
/** Randen die iets vertellen: gestreept als een luifel, geblokt als een finishvlag, blokken in de kleuren van de minigames, goud met lampjes, of helemaal rood. */
export const RIM = { plain: 0, awning: 1, flag: 2, arcade: 3, gold: 4, red: 5 } as const;

/** De kleuren van de minigames, op volgorde rond de rand: alleen wit, rood en blauw. */
export const GAMES = [0xe55140, 0xfcf9f5, 0x2a87d3, 0xfcf9f5, 0x8dc1ec] as const;
const glsl = (hex: number) => `vec3(${new Color(hex).toArray().map((v) => v.toFixed(4))})`;

/** De knop en de rand eromheen, los van elkaar zodat de knop erin kan zakken. De voet steekt diep in de grond. */
const CAP = [[0, 0.272], [0.84, 0.254], [0.95, 0.232], [1, 0.16], [1, -0.1]];
const RING = [[0.92, -0.11], [1.05, -0.1], [1.05, 0.17], [1.11, 0.25], [1.23, 0.282], [1.36, 0.255], [1.45, 0.17], [EDGE, 0.05], [1.48, -0.14], [1.38, -0.6]];

/** Eén vakje; de vertexkleur zegt wat bij de knop hoort (1) en wat bij de rand (0). */
export function buttonShape(segments = 40): BufferGeometry {
  return merge([CAP, RING].map((profile, ring) => {
    const g = new LatheGeometry(profile.map(([r, y]) => new Vector2(r, y)).reverse(), segments); g.deleteAttribute('uv');
    g.setAttribute('color', new BufferAttribute(new Float32Array(g.attributes.position.count * 3).fill(1 - ring), 3));
    return g;
  }));
}

/** Van ver, op de kaart, groeien vakjes naar hun belang (`grow`), zodat het bord ook op een telefoon te lezen blijft. */
export const GROW = 'float spread(vec3 at, float grow){ return 1. + grow*smoothstep(60., 150., distance(cameraPosition, at)); }';

/**
 * Mat speelgoed: gekleurde knop met een wit beeldmerk (op een lichte knop juist rood), crème rand, diepe kleur aan de zijkant. Per vakje:
 * `aTone` kleur, `aLook` (vakje op het vel, soort rand, maat van de vorm; onder nul ligt het op een brug), `aShape` (zijden, hoekigheid, stand, groei op de kaart), `aFeel` (ingedrukt, licht).
 */
export function buttonMaterial(atlas: ReturnType<typeof motifAtlas>): MeshToonMaterial {
  const m = clay({
    rim: 0.2,
    attributesGLSL: {
      vertex: /* glsl */ `attribute vec3 aTone; attribute vec4 aLook, aShape; attribute vec2 aFeel;
        varying vec3 vTone, vL; varying vec4 vLook, vE; ${GROW}
        // Veelhoek met ronde hoeken: straal en helling bij hoek a
        vec2 outline(float a){
          if (aShape.x < 1.) return vec2(1., 0.);
          float sum = 0., d = 0.;
          for (int i = 0; i < int(aShape.x); i++) { float b = a - aShape.z - float(i)*6.28318/aShape.x, c = max(cos(b), 0.), p = pow(c, aShape.y - 1.); sum += p*c; d -= p*sin(b); }
          float s = pow(sum, -1./aShape.y); return vec2(s, -s*d/sum);
        }`,
      assign: /* glsl */ `{
        float cap = color.r, len = length(normal.xz), a = atan(position.z, position.x);
        if (aShape.x > .5) a += .55*sin(aShape.x*(a - aShape.z))/aShape.x; // de meeste punten naar de hoeken, daar zijn ze nodig
        vec2 o = outline(a), n = normalize(vec2(o.x*cos(a) + o.y*sin(a), o.x*sin(a) - o.y*cos(a))), way = vec2(cos(a), sin(a))*length(position.xz);
        transformed = vec3(way.x, position.y - aFeel.x*mix(.22, 1., cap), way.y);
        vTone = aTone; vLook = aLook; vL = transformed; transformed.xz *= o.x*abs(aLook.w)*(1. + aFeel.x*.16*(1. - cap)); vE = vec4(way*o.x, length(position.xz), aFeel.y);
        if (aLook.w < 0.) transformed.y = max(transformed.y, -.17); // op een brug: geen voet onder het dek
        transformed.xz *= spread(wm[3].xyz, aShape.w);
        n *= len < .001 ? 0. : len*sign(dot(n, normal.xz)); vec3 face = vec3(n.x, normal.y, n.y);
        vWP = (wm*vec4(transformed, 1.)).xyz; vWN = normalize(mat3(wm)*face); vNormal = normalize(mat3(viewMatrix)*vWN); }`,
      fragment: 'uniform sampler2D uMotif; varying vec3 vTone, vL; varying vec4 vLook, vE;\nvec4 motif(vec2 p){ return texture2D(uMotif, (vLook.xy + .5 + clamp(p*' + (1 / SPAN).toFixed(3) + ', -.49, .49))*vec2(' + (1 / atlas.cols).toFixed(4) + ', ' + (1 / atlas.rows).toFixed(4) + ')); }',
    },
    colorGLSL: /* glsl */ `
      float r = vE.z, a = atan(vL.z, vL.x), lit = vE.w;
      vec3 cream = ${glsl(0xfcf9f5)}, ink = ${glsl(0x22334e)}, deep = vTone*mix(vTone, vec3(.55), .35);
      vec4 mark = motif(vE.xy); float on = crisp(mark.a - .5), under = crisp(motif(vE.xy - vec2(0., .055)).a - .5);
      vec3 cap = mix(vTone, deep, under*.62);
      vec3 sign = mix(vec3(1., .97, .88), ${glsl(GAMES[0])}, step(.7, min(vTone.g, vTone.b)));
      cap = mix(cap, mix(sign, mix(vec3(1.), vTone, .5), crisp(mark.g - .5)), on);
      vec3 rim = cream;
      if (vLook.z > 4.5) rim = mix(${glsl(GAMES[0])}, cream, crisp(.025 - abs(r - 1.27)));
      else if (vLook.z > 3.5) {
        // Goud met een krans van witte lampjes, en een glans die rondgaat
        float k = (a + 3.14159)*2.5465, d = length(vec2((fract(k) - .5)*1.27*.3927, r - 1.27));
        rim = mix(${glsl(0xf2b633)}, ${glsl(0xffe49c)}, smoothstep(.55, 1., sin(a*2. + uTime*1.6)));
        rim = mix(mix(rim, ${glsl(0x9c5f12)}, crisp(.098 - d)), cream, crisp(.068 - d));
      } else if (vLook.z > 2.5) {
        float k = (a + 3.14159)*1.59155, i = floor(k), f = abs(fract(k) - .5); i = mod(i, 5.);
        rim = ${GAMES.map((c, i) => (i < 4 ? `i < ${i}.5 ? ${glsl(c)} : ` : glsl(c))).join('')};
        rim = mix(rim, ink, crisp(f - .42));
      } else if (vLook.z > 1.5) rim = mix(cream, ink, crisp(sin(a*10.)*(r - 1.27)*9.));
      else if (vLook.z > .5) rim = mix(cream, ${glsl(GAMES[0])}, crisp(sin(a*7.)));
      rim = mix(rim*vec3(.74, .79, .87), rim, smoothstep(.11, .275, vL.y));
      rim = mix(rim, vLook.z > 4.5 ? ${glsl(0xf5a195)} : vLook.z > 3.5 ? ${glsl(0xffe49c)} : ${glsl(0xf7efe0)}, lit);
      rim = mix(rim, deep, step(1.3, r)*crisp(.13 - vL.y));
      rim = mix(rim, deep*.5, crisp(1.075 - r));
      diffuseColor.rgb = r > 1.025 ? rim : mix(cap, deep*.5, crisp(r - .985));
      totalEmissiveRadiance += diffuseColor.rgb*lit*.35;`,
  });
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s: WebGLProgramParametersWithUniforms, renderer) => { base.call(m, s, renderer); s.uniforms.uMotif = { value: atlas.map }; };
  m.customProgramCacheKey = () => 'vakje';
  return m;
}
