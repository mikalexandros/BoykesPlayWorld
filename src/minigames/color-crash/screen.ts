import { LinearFilter, Mesh, PlaneGeometry, ShaderMaterial, Vector2, Vector3, Color } from 'three';
import { drawn } from '../kit';
import { HASH, OUT, SYMBOLS, type Shared } from './glsl';

/** Lampjes in de breedte en hoogte. Alles op het scherm rekent in lampjes, dus het beeld blijft echt een ledwand. */
const W = 168, H = 72;
export const SCREEN = { w: 9.8, h: 4.2 };
/** Eén helft of het hele beeld: kleur, en bij teams een naam met een rand in de teamkleur. */
interface Call { color: number; name?: string; frame?: string }
export type TextLine = { text: string; size: number; y: number; font?: string; color?: string };

/** Reusachtige, licht gebogen ledwand. De achtergrond, het symbool en de tijdbalk komen uit de shader; tekst uit een klein getekend plaatje. */
export class Jumbotron extends Mesh<PlaneGeometry, ShaderMaterial> {
  private art = drawn(W, H, () => {}); private last: TextLine[] = []; private calls: Call[] = [];
  constructor(shared: Shared) {
    const g = new PlaneGeometry(SCREEN.w, SCREEN.h, 28, 1), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setZ(i, (p.getX(i) / SCREEN.w * 2) ** 2 * 0.75);
    g.computeVertexNormals();
    super(g, new ShaderMaterial({
      uniforms: {
        uTime: shared.uTime, uBeat: shared.uBeat, uPulse: shared.uPulse, uTint: shared.uTint, uInk: shared.uInk, uText: { value: null },
        /** 0 = tekst op een dansend patroon, 1 = gevraagde kleur. */
        uShow: { value: 0 }, uCall: { value: new Vector2() }, uSplit: { value: 0 }, uFrame: { value: [new Vector3(), new Vector3()] }, uLeft: { value: 1 }, uPop: { value: 0 }, uCrash: { value: 0 }, uCount: { value: 0 }, uRow: { value: Array<number>(8).fill(0) }, uTone: { value: new Vector3(0.2, 0.02, 0.4) },
      },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform float uTime, uBeat, uPulse, uShow, uSplit, uLeft, uPop, uCrash, uCount, uRow[8]; uniform vec3 uTint[8], uInk[8], uFrame[2], uTone; uniform vec2 uCall; uniform sampler2D uText; ${HASH} ${SYMBOLS}
        const vec2 G = vec2(${W}., ${H}.);
        void main(){
          vec2 grid = vUv*G, cell = floor(grid), at = cell + .5; float row = cell.y;
          // Storing bij een crash: rijen schuiven opzij
          float jolt = uCrash*step(.55, hash(vec2(floor(row/5.), floor(uTime*18.))))*(hash(vec2(floor(row/5.), floor(uTime*18.) + 7.)) - .5)*26.; at.x = mod(at.x + floor(jolt), G.x);
          vec3 c;
          float half_ = uSplit > .5 ? step(G.x*.5, at.x) : 0., wide = uSplit > .5 ? G.x*.5 : G.x; vec2 mid = vec2(wide*(half_ + .5), uSplit > .5 ? 24. : 31.), p = at - mid;
          if (uShow > .5) {
            float id = half_ > .5 ? uCall.y : uCall.x; vec3 tint = uTint[int(id + .5)], ink = uInk[int(id + .5)];
            // Kleurvlak met ringen die op de maat uitdijen
            float d = length(p*vec2(1., 1.1)), ring = .5 + .5*cos(d*.42 - uBeat*3.1416); c = tint*(.80 + .30*ring*smoothstep(8., 60., d) + uPop*.8);
            float size = (uSplit > .5 ? 20. : 27.)*(1. + .07*uPulse + uPop*.35), s = symbol(p/size, id)*size;
            c = mix(c, tint*.30, smoothstep(5., 3.4, s)*step(.4, dot(ink, vec3(.33)))*.8); c = mix(c, vec3(1.), smoothstep(5., 3.4, s)*step(dot(ink, vec3(.33)), .4)*.45); c = mix(c, ink*1.05, smoothstep(.7, -.7, s));
            if (uSplit > .5) { float lx = mod(at.x, wide), e = min(min(lx, wide - lx), min(at.y, G.y - 10. - at.y)); c = mix(c, uFrame[int(half_ + .5)], step(e, 3.)); c = mix(c, uFrame[int(half_ + .5)]*.85, step(G.y - 24., at.y)); c *= step(1., min(lx, wide - lx)); }
          } else {
            // Rustbeeld: donkere equalizer met schuivende banen
            float col = floor(at.x/6.), bar = 6. + 26.*pow(.5 + .5*sin(col*1.7 + uBeat*3.1416)*sin(col*.6 - uTime*2.1), 1.5)*(.55 + .45*uPulse), lit = step(at.y, bar + 8.)*step(1., mod(at.x, 6.))*step(1., mod(at.y, 4.));
            c = uTone*(.22 + .20*smoothstep(0., 72., at.y)) + uTone*lit*.75; c += uTone*.5*step(.92, fract((at.x + at.y)*.02 - uTime*.35));
          }
          // Rij met de kleuren die nu meedoen
          if (uShow < .5 && uCount > .5) { float x = (at.x - G.x*.5)/18. + uCount*.5, k = floor(x); if (k >= 0. && k < uCount && abs(at.y - 19.) < 8.) { int id = int(uRow[int(k)] + .5); vec2 o = vec2((fract(x) - .5)*18., at.y - 19.); c = mix(c, uTint[id], step(max(abs(o.x), abs(o.y)), 8.)*step(abs(o.x) + abs(o.y), 14.)); c = mix(c, uInk[id], smoothstep(.6, -.6, symbol(o/5.6, float(id))*5.6)); } }
          vec4 txt = texture2D(uText, at/G); vec3 tc = txt.rgb; c = mix(c*(1. - .55*(1. - uShow)*smoothstep(0., .6, txt.a)), tc*1.1, smoothstep(.12, .75, txt.a));
          // Tijdbalk: loopt van buiten naar binnen leeg en gaat knipperen als het nu moet
          if (uShow > .5 && at.y > G.y - 10.) { float x = abs(at.x/G.x*2. - 1.), on = step(x, uLeft), hurry = step(uLeft, .34), y = G.y - at.y; c = vec3(.012,.004,.03); if (y > 1. && y < 9.) c = mix(vec3(.10,.03,.20), mix(mix(vec3(.55,1.,1.), vec3(.05,.62,1.), abs(y - 4.5)/4.), mix(vec3(1.,.04,.10), vec3(1.,.62,.05), step(.5, fract(uTime*3.))), hurry), on); }
          c += uCrash*vec3(1.,.1,.4)*step(.94, hash(vec2(row, floor(uTime*24.))))*.8;
          // Losse lampjes, die samenvloeien zodra ze te klein worden om te zien
          vec2 f = fract(grid) - .5; float px = max(fwidth(grid.x), fwidth(grid.y)), dot_ = smoothstep(.52, .30, length(f)); c *= mix(dot_*1.62 + .16, 1.04, smoothstep(.28, .62, px));
          float edge = min(min(vUv.x, 1. - vUv.x)*G.x, min(vUv.y, 1. - vUv.y)*G.y); c *= smoothstep(0., 1.2, edge);
          gl_FragColor = vec4(c, 1.);${OUT}
        }`,
    }));
    this.art.map.minFilter = this.art.map.magFilter = LinearFilter; this.art.map.generateMipmaps = false; this.set('uText', this.art.map);
    // De tekst is er meteen in een reservelettertype en wordt opnieuw getekend zodra het echte er is.
    for (const f of ['Audiowide', 'Monoton']) void document.fonts.load(`40px "${f}"`).then(() => this.draw());
  }
  private set(name: string, value: unknown) { this.material.uniforms[name].value = value; }

  /** Tekst, met eronder eventueel een rij kleine symbolen van de kleuren die meedoen. */
  say(lines: TextLine[], tone: string, row: number[] = []) {
    const c = new Color(tone); (this.material.uniforms.uTone.value as Vector3).set(c.r, c.g, c.b);
    this.calls = []; this.last = lines; this.set('uShow', 0); this.set('uCount', row.length); row.forEach((c, i) => { (this.material.uniforms.uRow.value as number[])[i] = c; }); this.draw();
  }
  /** Toont de gevraagde kleur, of twee kleuren naast elkaar. */
  ask(calls: Call[]) {
    this.calls = calls; this.last = []; this.set('uShow', 1); this.set('uSplit', calls.length > 1 ? 1 : 0);
    (this.material.uniforms.uCall.value as Vector2).set(calls[0].color, calls[calls.length - 1].color);
    calls.forEach((k, i) => { const c = new Color(k.frame ?? '#ffffff'); (this.material.uniforms.uFrame.value as Vector3[])[i].set(c.r, c.g, c.b); });
    this.draw();
  }
  private draw() {
    this.art.redraw((g) => {
      g.textAlign = 'center'; g.textBaseline = 'middle';
      this.calls.forEach((k, i) => { if (!k.name) return; g.font = '11px Audiowide, sans-serif'; g.fillStyle = '#fff'; g.fillText(k.name, W * (0.25 + i * 0.5), 17.5, W / 2 - 10); });
      for (const l of this.last) { g.font = `${l.size}px ${l.font ?? 'Audiowide'}, sans-serif`; g.fillStyle = l.color ?? '#fff'; g.fillText(l.text, W / 2, l.y, W - 10); }
    });
    this.set('uText', this.art.map);
  }
  /** `left` = resterend deel van de tijd, `pop` = flits als de kleur verschijnt, `crash` = storing als de tegels vallen. */
  update(left: number, pop: number, crash: number) { this.set('uLeft', left); this.set('uPop', pop); this.set('uCrash', crash); }
}
