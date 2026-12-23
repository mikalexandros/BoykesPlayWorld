import { Color, LinearMipmapLinearFilter, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, SRGBColorSpace, Vector4, WebGLRenderTarget, type BufferGeometry, type Texture, type WebGLRenderer } from 'three';
import type { Face } from './roster';

/** Uitsnede van het gezicht in modelruimte: links, onder, breedte, hoogte. */
const CROP = [-0.42, 0.96, 0.84, 0.7] as const, SHARP = 800;

/** Stand van het gezicht. `lids`: linkerlid, rechterlid, lachogen, knijpen. `gaze`: blik opzij en omhoog, wijd open, schuine leden. `lips`: mondhoeken, open. */
export interface FaceUniforms { uFace: { value: Texture }; uLids: { value: Vector4 }; uGaze: { value: Vector4 }; uLips: { value: Vector4 } }

/**
 * Foto van het gezicht, recht van voren. De textuur van het model bestaat uit losse lappen met naden dwars door de ogen;
 * op deze foto ligt alles naast elkaar, zodat de shader pupillen, oogleden en mondhoeken vrij kan verschuiven.
 */
export class FacePhoto {
  private print = new WebGLRenderTarget(CROP[2] * SHARP, CROP[3] * SHARP, { colorSpace: SRGBColorSpace, minFilter: LinearMipmapLinearFilter, generateMipmaps: true, anisotropy: 4, depthBuffer: true });
  private taken = false;
  readonly texture = this.print.texture;
  constructor(private geometry: BufferGeometry, private map: Texture, private skin: string) {}

  take(gl: WebGLRenderer) {
    if (this.taken) return;
    this.taken = true;
    const [x, y, w, h] = CROP, scene = new Scene(), paper = new MeshBasicMaterial({ map: this.map }), cam = new OrthographicCamera(x, x + w, y + h, y, 0.1, 10), before = gl.getRenderTarget();
    // Naast het hoofd staat huidskleur, zodat een ooglid daar geen vreemde rand oppikt.
    scene.background = new Color(this.skin); cam.position.z = 5; scene.add(new Mesh(this.geometry, paper));
    gl.setRenderTarget(this.print); gl.clear(); gl.render(scene, cam); gl.setRenderTarget(before);
    paper.dispose();
    gl.domElement.addEventListener('webglcontextrestored', () => { this.taken = false; }, { once: true });
  }
}

const f = (n: number) => n.toFixed(4), vec = (a: readonly number[]) => `vec${a.length}(${a.map(f).join(',')})`, rgb = (c: string) => vec(new Color(c).toArray());

export const FACE_VERTEX = { pars: 'varying vec4 vRest;', assign: 'vRest = vec4(position, normal.z);' };
export const FACE_PARS = 'varying vec4 vRest; uniform sampler2D uFace; uniform vec4 uLids, uGaze, uLips; float lidMask;';
/** Een dicht ooglid is glad: de ribbels van het oog eronder tellen dan niet mee. */
export const FACE_NORMAL = 'normal = normalize(mix(normal, nonPerturbedNormal, lidMask));';

/** Kleur van het gezicht. Alles in maten van het oog: het midden is 0, de rand ligt op 1. */
export const faceGLSL = ({ eyeL, eyeR, iris, lid, ink, mouth, maw }: Face) => /* glsl */ `
  lidMask = 0.;
  {
    vec2 p = vRest.xy, crop = ${vec([CROP[2], CROP[3]])}, gx = dFdx(p) / crop, gy = dFdy(p) / crop, corner = ${vec([CROP[0], CROP[1]])};
    float left = step(${f((eyeL[0] + eyeR[0]) / 2)}, p.x), front = step(.08, vRest.z), toward = smoothstep(.12, .3, vRest.w); vec4 eye = mix(${vec(eyeR)}, ${vec(eyeL)}, left);
    vec2 q = (p - eye.xy) / eye.zw, m = (p - ${vec([mouth[0], mouth[1]])}) / ${vec([mouth[2], mouth[3]])}; float l = length(q);
    float eyes = (1. - smoothstep(1.62, 1.72, l)) * toward, lips = (1. - smoothstep(.9, 1., abs(m.y))) * (1. - smoothstep(1.35, 1.45, abs(m.x))) * smoothstep(0., .04, abs(uLips.x) + abs(uLips.y));
    if (max(eyes, lips) * front > 0.) {
      // Wijd open: het hele oog groeit, de huid eromheen schuift mee.
      float grow = 1. + uGaze.z * .2 * (1. - smoothstep(1., 1.7, l)); q /= grow; l /= grow;
      vec2 from = l < 1.75 ? eye.xy + (q - uGaze.xy * (1. - smoothstep(${f(iris[0])}, ${f(iris[1])}, l))) * eye.zw : p;
      // Mond: de hoeken gaan omhoog of omlaag, en een open mond wordt hoger of juist een streepje.
      float hold = (1. - smoothstep(0., 1., abs(m.y))) * (1. - smoothstep(1., 1.4, abs(m.x))) * smoothstep(1.05, 1.5, l);
      from.y += (m.y / (1. + uLips.y * ${f(maw ? 0 : 0.75)}) - m.y) * hold * ${f(mouth[3])} - uLips.x * (min(m.x * m.x, 1.2) - .38) * hold * ${f(mouth[4])};
      vec3 c = textureGrad(uFace, (from - corner) / crop, gx, gy).rgb;
      if (l < 1.3) {
        float o = q.x * (left * 2. - 1.), arch = max(0., 1. - q.x * q.x), a = mix(uLids.y, uLids.x, left), h = uLids.z, squeeze = uLids.w, w = fwidth(q.y) * .75 + .012;
        // Onderlid komt bij een lach omhoog; het bovenlid zakt, met een schuine stand voor boos of verdrietig.
        float low = mix(-1.22, .36, h) * pow(arch, .5 + .35 * h) - .2 * h, up = mix(1.22, -.34, a) * pow(arch, .5 + .4 * a) - .16 * a + uGaze.w * o * a * (1. - a) * 1.7;
        up = mix(up, low, smoothstep(.55, 1., h)); low = mix(low, up, smoothstep(.7, .95, a));
        float cover = max(smoothstep(-w, w, q.y - up), smoothstep(-w, w, low - q.y));
        cover = mix(cover, 1., smoothstep(.3, .6, squeeze)) * (1. - smoothstep(1.1, 1.2, l)) * step(.004, a + h + squeeze);
        // Het lid neemt aan de rand de huid boven het oog over, zodat er geen kring zichtbaar is.
        vec3 rim = textureLod(uFace, (eye.xy + normalize(vec2(q.x, max(q.y, -.3) + .02)) * 1.34 * eye.zw - corner) / crop, 4.).rgb, skin = mix(${rgb(lid)}, rim, smoothstep(.55, 1.15, l));
        skin *= 1. - .13 * smoothstep(.5, .0, abs(q.y - mix(low, up, step(h, .5)))) * (1. - squeeze);
        c = mix(c, skin, cover); lidMask = cover * eyes;
        // Wimperlijn: één strakke boog, of twee knijpstreepjes die naar de neus wijzen.
        float th = mix(.075, .15, max(a, h)) * (1. - .5 * pow(min(1., abs(q.x)), 6.)), span = (1. - smoothstep(.98, 1.04, abs(q.x))) * smoothstep(1.12, 1.04, l);
        float line = max((1. - smoothstep(th, th + w * 1.6, abs(q.y - up))) * smoothstep(.02, .12, a + smoothstep(.6, .9, h)), (1. - smoothstep(th, th + w * 1.6, abs(q.y - low))) * smoothstep(.05, .2, h)) * span;
        float nip = (1. - smoothstep(.13, .13 + w * 1.6, abs(abs(q.y) - .46 * (o + .78)) * .9)) * smoothstep(-.94, -.9, o) * smoothstep(.86, .8, o);
        c = mix(c, ${rgb(ink)}, mix(line, nip, smoothstep(.35, .65, squeeze)));
      }
      lidMask = max(lidMask, lips * smoothstep(.1, .5, abs(uLips.x) + abs(uLips.y)));
      ${maw ? `// Lachmond onder de liplijn, met een tong.
      vec2 b = (from - ${vec([maw[0], maw[1]])}) / ${vec([maw[2], maw[3]])}; float deep = max(.02, uLips.y), rim = b.y / deep + sqrt(max(0., 1. - b.x * b.x)), bw = fwidth(b.y) / deep + .02, inner = smoothstep(-bw, bw, rim) * smoothstep(bw, -bw, b.y - .16 * b.x * b.x) * step(abs(b.x), 1.) * smoothstep(.08, .2, uLips.y);
      vec3 flesh = mix(vec3(.23, .03, .05), vec3(.93, .33, .33), smoothstep(bw, -bw, length(vec2(b.x * 1.35, b.y / deep + 1.05)) - .72));
      c = mix(c, mix(${rgb(ink)}, flesh, smoothstep(.06, .06 + bw * 2., rim) * smoothstep(.0, -.12, b.y - .16 * b.x * b.x)), inner);` : ''}
      diffuseColor.rgb = mix(diffuseColor.rgb, c, max(eyes, lips) * front);
    }
  }`;
