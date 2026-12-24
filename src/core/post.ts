import { AdditiveBlending, BufferGeometry, Camera, Float32BufferAttribute, HalfFloatType, LinearFilter, Mesh, NoBlending, SRGBColorSpace, ShaderMaterial, Vector2, WebGLRenderTarget, type IUniform, type Light, type Object3D, type PerspectiveCamera, type Scene, type Texture, type TextureDataType, type WebGLRenderer } from 'three';

const KEYS = ['bloom', 'tilt', 'vignette', 'water'] as const;
type Values = Record<typeof KEYS[number], number>;
/** Sterkte van de beeldeffecten, 0 is uit. Zet gerust een waarde: het beeld glijdt er vanzelf naartoe. */
export class Look implements Values {
  /** Gloed om echte lichtpunten: glinstering, lampen, goud. 1 is gewoon, 2 is feest. */
  bloom = 1;
  /** Onscherpe rand boven en onder, alsof je een maquette fotografeert. */
  tilt = 1;
  vignette = 1;
  /** Onder water: het beeld golft zacht en de randen kleuren blauw. */
  water = 0;
  readonly now: Values = { bloom: 1, tilt: 1, vignette: 1, water: 0 };
  update(dt: number) { for (const k of KEYS) { const left = this[k] - this.now[k]; this.now[k] = Math.abs(left) < 0.003 ? this[k] : this.now[k] + left * (1 - Math.exp(-dt * 4)); } }
  /** Meteen op de ingestelde waarden, voor achter een dichte overgang. */
  snap() { for (const k of KEYS) this.now[k] = this[k]; }
}

const VERTEX = 'varying vec2 vUv; void main(){ vUv = position.xy*.5+.5; gl_Position = vec4(position.xy, 0., 1.); }';
const shader = (fragmentShader: string, uniforms: Record<string, IUniform> = {}, blending: typeof NoBlending | typeof AdditiveBlending = NoBlending) => new ShaderMaterial({
  vertexShader: VERTEX, fragmentShader: 'varying vec2 vUv; uniform sampler2D tMap; uniform vec2 uStep;' + fragmentShader, blending,
  uniforms: { tMap: { value: null }, uStep: { value: new Vector2() }, ...uniforms }, depthTest: false, depthWrite: false, toneMapped: false,
});
/** Zoekt wat echt licht geeft. De tonemapping wordt daarvoor omgekeerd: wit papier in de zon komt tot 1,7, een glinstering ver daarboven. */
const LIGHT = shader(/* glsl */ `
  vec4 light(vec2 at) {
    vec3 c = texture2D(tMap, at).rgb; c *= c*(c*.305306 + .682171) + .012523;
    float top = max(c.r, max(c.g, c.b)), peak = top < .76 ? top : .0576/max(1. - top, .007) + .52, over = clamp(peak - 1.9, 0., 4.);
    float k = over*over/(over + .5), w = 1./(1. + k); return vec4(c/max(top, .001)*k, 1.)*w; }
  void main(){ vec4 s = light(vUv + uStep) + light(vUv - uStep) + light(vUv + uStep*vec2(1., -1.)) + light(vUv - uStep*vec2(1., -1.)); gl_FragColor = vec4(s.rgb/s.a, 1.); }`);
const DOWN = shader(/* glsl */ `
  void main(){ vec2 d = uStep*vec2(1., -1.); gl_FragColor = vec4((texture2D(tMap, vUv).rgb*4. + texture2D(tMap, vUv + uStep).rgb + texture2D(tMap, vUv - uStep).rgb + texture2D(tMap, vUv + d).rgb + texture2D(tMap, vUv - d).rgb)/8., 1.); }`);
const UP = shader(/* glsl */ `
  void main(){ vec2 d = uStep*vec2(1., -1.), x = vec2(uStep.x*2., 0.), y = vec2(0., uStep.y*2.);
    vec3 s = texture2D(tMap, vUv + x).rgb + texture2D(tMap, vUv - x).rgb + texture2D(tMap, vUv + y).rgb + texture2D(tMap, vUv - y).rgb;
    s += 2.*(texture2D(tMap, vUv + uStep).rgb + texture2D(tMap, vUv - uStep).rgb + texture2D(tMap, vUv + d).rgb + texture2D(tMap, vUv - d).rgb);
    gl_FragColor = vec4(s*(.8/12.), 1.); }`, {}, AdditiveBlending);
/** Onscherpte die pas buiten het midden begint en naar de rand toeneemt. */
const EDGE = 'float edge(float y, float to){ return smoothstep(.65, to, abs(y*2. - 1.)); }';
const SOFT = shader(EDGE + /* glsl */ `
  void main(){ vec3 s = vec3(0.); float all = 0.; vec2 r = uStep*edge(vUv.y, 1.);
    for (int i = -5; i < 6; i++) { float k = float(i)/5., w = exp(-k*k*2.5); vec3 c = texture2D(tMap, vUv + r*k).rgb; s += c*c*w; all += w; }
    gl_FragColor = vec4(sqrt(s/all), 1.); }`);
const FINAL = shader(EDGE + /* glsl */ `
  uniform sampler2D tLight, tSoft; uniform float uBloom, uTilt, uVignette, uWater, uGrade, uTime;
  void main(){
    vec2 uv = vUv, q = vUv - .5; float far = dot(q, q)*2.; vec3 c;
    if (uWater > 0.) {
      uv += uWater*.0032*vec2(sin(uv.y*19. + uTime*1.7) + .5*sin(uv.y*43. - uTime*2.3), cos(uv.x*15. + uTime*1.4)); uv = mix(uv, vUv*.985 + .0075, uWater*.6);
      c = texture2D(tMap, uv).rgb;
    } else c = texelFetch(tMap, ivec2(gl_FragCoord.xy), 0).rgb;
    if (uTilt > 0.) c = mix(c, texture2D(tSoft, uv).rgb, edge(uv.y, .82)*uTilt);
    if (uBloom > 0.) { vec3 l = 1. - exp(-texture2D(tLight, uv).rgb*uBloom); c = sqrt(c*c + l*(1. - c*c)); }
    float low = min(c.r, min(c.g, c.b)), high = max(c.r, max(c.g, c.b));
    c = mix(vec3(dot(c, vec3(.3, .59, .11))), c, 1. + uGrade*.13*(1. - high + low));
    c = mix(c, c*c*(3. - 2.*c), uGrade*.13)*(1. + uGrade*.012);
    c = mix(c, vec3(.05, .36, .68), uWater*.38*smoothstep(.22, 1., far));
    c *= 1. - uVignette*vec3(.13, .1, .04)*smoothstep(.3, 1.05, far);
    // Driehoekige ruis van hooguit één stapje: zo wordt een lucht nooit een trap van banden.
    float n = fract(52.9829189*fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715))))*2. - 1.;
    gl_FragColor = vec4(c + uGrade*sign(n)*(1. - sqrt(1. - abs(n)))/255., 1.); }`,
{ tLight: { value: null }, tSoft: { value: null }, uBloom: { value: 0 }, uTilt: { value: 0 }, uVignette: { value: 0 }, uWater: { value: 0 }, uGrade: { value: 0 }, uTime: { value: 0 } });

const flat = (points: number[]) => { const m = new Mesh(new BufferGeometry().setAttribute('position', new Float32BufferAttribute(points, 3)), FINAL); m.frustumCulled = false; return m; };
const strip = (a: number, b: number) => [-1, a, 0, 1, a, 0, 1, b, 0, -1, a, 0, 1, b, 0, -1, b, 0];
const SCREEN = flat([-1, -1, 0, 3, -1, 0, -1, 3, 0]), BANDS = flat([...strip(-1, -0.65), ...strip(0.65, 1)]), VIEW = new Camera();
/** Onscherpte aan de rand, als deel van de beeldhoogte. */
const BLUR = 0.009, LEVELS = 5;

/**
 * Beeldeffecten na het tekenen van de wereld. De materialen rekenen in het tussenbeeld precies zoals ze op het canvas doen, dus aan- of
 * uitzetten kost geen nieuwe shaders en verandert niets aan kleur of rand. Tien bits per kleur houden de hoge lichten onderscheidbaar.
 */
export class Post {
  readonly look = new Look();
  private full: WebGLRenderTarget; private light: WebGLRenderTarget[] = []; private soft: WebGLRenderTarget[];
  private size = new Vector2(); private panel: Object3D[] = [];
  private glows: boolean;

  constructor(private renderer: WebGLRenderer) {
    const ten = (samples: number) => {
      const t = new WebGLRenderTarget(1, 1, { samples, depthBuffer: samples > 0, resolveDepthBuffer: false, storeMultisampledDepthBuffer: false, type: 'UNSIGNED_INT_2_10_10_10_REV' as unknown as TextureDataType, internalFormat: 'RGB10_A2', colorSpace: SRGBColorSpace });
      return Object.assign(t, { isXRRenderTarget: true });
    };
    this.full = ten(4); this.soft = [ten(0), ten(0)];
    this.glows = renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float');
    if (this.glows) for (let i = 0; i < LEVELS; i++) this.light.push(new WebGLRenderTarget(1, 1, { depthBuffer: false, type: HalfFloatType, minFilter: LinearFilter }));
  }

  /** Tekent de wereld met effecten op het canvas. `power` is de sterkte van alles samen; `rich` voegt de duurdere onscherpte toe. */
  draw(scene: Scene, camera: PerspectiveCamera, power: number, rich: boolean, time: number) {
    const { renderer, full, light, soft, look: { now }, panel } = this, u = FINAL.uniforms, { shadowMap } = renderer;
    this.resize();
    // Wat aan de camera hangt (logo, rad) hoort bij de bediening: dat komt als laatste en blijft haarscherp.
    for (const o of camera.children) if (o.visible) { panel.push(o); o.visible = false; }
    renderer.setRenderTarget(full); renderer.render(scene, camera);
    for (const o of panel) o.visible = true;

    u.uBloom.value = this.glows ? now.bloom * power * 0.32 : 0; u.uTilt.value = rich ? Math.min(1, now.tilt) * power : 0;
    u.uVignette.value = now.vignette * power; u.uWater.value = now.water * power; u.uGrade.value = power; u.uTime.value = time;
    if (u.uBloom.value > 0) {
      this.pass(LIGHT, full, light[0], 1);
      for (let i = 1; i < LEVELS; i++) this.pass(DOWN, light[i - 1], light[i], 1);
      renderer.autoClear = false;
      for (let i = LEVELS - 1; i > 0; i--) this.pass(UP, light[i], light[i - 1], 0.5);
      renderer.autoClear = true;
      u.tLight.value = light[0].texture;
    }
    if (u.uTilt.value > 0) {
      const r = BLUR * now.tilt;
      this.pass(SOFT, full, soft[0], r * full.height, 0, BANDS); this.pass(SOFT, soft[0], soft[1], 0, r * soft[0].height, BANDS);
      u.tSoft.value = soft[1].texture;
    }
    this.pass(FINAL, full, null, 0);
    if (!panel.length) return;

    const all = scene.children;
    panel.length = 0; scene.traverseVisible((o) => { if ((o as Light).isLight) panel.push(o); }); panel.push(camera);
    renderer.autoClear = shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = false; scene.children = panel;
    renderer.render(scene, camera);
    scene.children = all; renderer.autoClear = shadowMap.autoUpdate = scene.matrixWorldAutoUpdate = true;
    panel.length = 0;
  }

  /** Eén bewerking over het hele beeld; `x` en `y` zijn de stap in beeldpunten van de bron. */
  private pass(material: ShaderMaterial, from: WebGLRenderTarget, to: WebGLRenderTarget | null, x: number, y = x, mesh = SCREEN) {
    material.uniforms.tMap.value = from.texture as Texture; (material.uniforms.uStep.value as Vector2).set(x / from.width, y / from.height);
    mesh.material = material; this.renderer.setRenderTarget(to); this.renderer.render(mesh, VIEW);
  }

  private resize() {
    const { x, y } = this.renderer.getDrawingBufferSize(this.size), { full, light, soft } = this;
    if (full.width === x && full.height === y) return;
    full.setSize(x, y);
    for (const t of soft) t.setSize(Math.ceil(x / 2), Math.ceil(y / 2));
    light.forEach((t, i) => t.setSize(Math.max(1, Math.ceil(x / (4 << i))), Math.max(1, Math.ceil(y / (4 << i)))));
  }

  /** Geeft het geheugen terug zolang de effecten uit staan; het volgende gebruik vraagt het vanzelf weer aan. */
  release() { for (const t of [this.full, ...this.light, ...this.soft]) t.dispose(); }
}
