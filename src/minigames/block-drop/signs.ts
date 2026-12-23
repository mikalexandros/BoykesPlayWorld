import { CanvasTexture, Color, DynamicDrawUsage, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, Sprite, SpriteMaterial, Vector3 } from 'three';
import { drawn } from '../kit';

/** Letters en cijfers in de wereld: verdiepingnummers, aftellen, waarschuwingen, naamborden en uitroepen. */
export const FONT = '"Lilita One"';
const COLS = 8, ROWS = 6, CELL = 96;
/** Cellen 0..40 zijn cijfers, daarna een uitroepteken. */
export const WARNING = 41;

/** Bordjes met een getal, allemaal in één tekenopdracht. */
export class Plates extends InstancedMesh<PlaneGeometry, ShaderMaterial> {
  private look: InstancedBufferAttribute; private m = new Matrix4(); private s = new Vector3();
  constructor(private room: number) {
    const paint = (g: CanvasRenderingContext2D) => { g.font = `${CELL * 0.62}px ${FONT}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#fff'; for (let i = 0; i <= WARNING; i++) g.fillText(i === WARNING ? '!' : String(i), (i % COLS + 0.5) * CELL, (Math.floor(i / COLS) + 0.54) * CELL); };
    const { map, redraw } = drawn(COLS * CELL, ROWS * CELL, paint);
    void document.fonts.load(`64px ${FONT}`).then(() => redraw());
    super(new PlaneGeometry(1, 1), new ShaderMaterial({
      uniforms: { uMap: { value: map } }, transparent: true, depthWrite: false,
      vertexShader: 'attribute vec3 look; varying vec2 vP; varying vec3 vC; varying vec3 vL; void main(){ vP = uv; vC = instanceColor; vL = look; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }',
      // look: cel, doorzichtigheid en vorm (onder 0 een bordje, anders een ring die leegloopt van 1 naar 0).
      fragmentShader: /* glsl */ `uniform sampler2D uMap; varying vec2 vP; varying vec3 vC; varying vec3 vL;
        void main(){ vec2 p = vP * 2. - 1.; float w = fwidth(p.x) * 1.2, ring = step(0., vL.z); vec2 b = abs(p) - vec2(.58, .42); float plate = length(max(b, 0.)) - .3, disc = length(p) - .72;
          float d = mix(plate, disc, ring), a = smoothstep(w, -w, d); vec3 c = vC;
          if (ring > .5) { float r = length(p), an = fract(atan(p.x, p.y) / 6.2832), band = smoothstep(w, -w, abs(r - .86) - .1); a = max(a, band * .9); c = mix(c, vec3(1., .97, .9), band * step(an, vL.z)); }
          vec2 cell = vec2(mod(vL.x, ${COLS}.), ${ROWS - 1}. - floor(vL.x / ${COLS}.)); float ink = texture2D(uMap, (cell + clamp(p * .5 * 1.04 + .5, 0., 1.)) / vec2(${COLS}., ${ROWS}.)).a;
          c = mix(c, vec3(1., .98, .94), ink); a *= vL.y; if (a < .01) discard; gl_FragColor = vec4(c, a);
          #include <colorspace_fragment>
        }`,
    }), room);
    this.look = new InstancedBufferAttribute(new Float32Array(room * 3), 3); this.geometry.setAttribute('look', this.look.setUsage(DynamicDrawUsage)); this.instanceMatrix.setUsage(DynamicDrawUsage);
    this.setColorAt(0, new Color()); this.frustumCulled = false; this.renderOrder = 4; this.count = 0;
  }
  begin() { this.count = 0; }
  put(x: number, y: number, z: number, size: number, cell: number, color: Color, alpha = 1, ring = -1) {
    if (this.count >= this.room) return;
    this.setMatrixAt(this.count, this.m.makeScale(size, size, 1).setPosition(this.s.set(x, y, z))); this.setColorAt(this.count, color); this.look.setXYZ(this.count, cell, alpha, ring); this.count++;
  }
  end() { this.instanceMatrix.needsUpdate = this.look.needsUpdate = this.instanceColor!.needsUpdate = true; }
}

/** Naambord op de kraan: hoogte links, bouwer rechts. Op een gedeelde toren staat erbij dat die aan de beurt is, en na afloop alleen de hoogte. Tekent alleen opnieuw als er iets verandert. */
export class Board extends Mesh<PlaneGeometry, MeshBasicMaterial> {
  private redraw: ReturnType<typeof drawn>['redraw']; private shown = ''; private last: [number, string, string, boolean] = [0, '', '#000', false];
  constructor(private shared: boolean) {
    const { map, redraw } = drawn(512, shared ? 200 : 152, () => {});
    super(new PlaneGeometry(3.2, shared ? 1.25 : 0.95), new MeshBasicMaterial({ map, transparent: true, toneMapped: false }));
    this.redraw = redraw; this.renderOrder = 5;
    void document.fonts.load(`64px ${FONT}`).then(() => { this.shown = ''; this.set(...this.last); });
  }
  /** Halve hoogte in meters, met de schaal erbij. */
  get half() { return this.geometry.parameters.height / 2 * this.scale.y; }
  set(height: number, name: string, color: string, over: boolean) {
    const key = `${height}|${name}|${color}|${over}`; this.last = [height, name, color, over];
    if (key === this.shown) return;
    this.shown = key;
    this.redraw((g, w, h) => {
      g.fillStyle = '#fffaf2'; g.beginPath(); g.roundRect(3, 3, w - 6, h - 6, 40); g.fill();
      g.fillStyle = color; g.beginPath(); g.roundRect(13, 13, w - 26, h - 26, 32); g.fill();
      g.fillStyle = '#1c2750'; g.beginPath(); g.roundRect(13, 13, 134, h - 26, 32); g.fill();
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.fillStyle = '#fffaf2';
      g.font = `84px ${FONT}, sans-serif`; g.fillText(String(height), 80, h / 2 + 6);
      const mid = 148 + (w - 160) / 2;
      const turn = this.shared && !over, text = this.shared && over ? 'hoog' : name;
      if (turn) { g.font = `52px ${FONT}, sans-serif`; g.fillText('aan de beurt', mid, 54, w - 180); }
      g.font = `82px ${FONT}, sans-serif`; g.strokeStyle = 'rgb(20 26 60 / .35)'; g.lineWidth = 9;
      g.strokeText(text, mid, h / 2 + (turn ? 34 : 6), w - 190); g.fillText(text, mid, h / 2 + (turn ? 34 : 6), w - 190);
    });
  }
}

const WORDS = ['Perfect!', 'Perfect x2', 'Perfect x3', 'Perfect x4', 'Perfect x5', 'Perfect x6', 'Perfect x7', 'Super!', 'Scheef!', 'Naast!', 'Hij valt om!', 'Vlag gehaald!'];
export const WORD = { perfect: 0, crooked: 8, miss: 9, topple: 10, flag: 11 };
/** Korte uitroepen die boven een toren opspringen. */
export class Shouts {
  readonly sprites: Sprite[] = []; private life: number[] = []; private from: Vector3[] = []; private at = 0;
  constructor() {
    const { map, redraw } = drawn(1024, 768, (g) => {
      g.font = `74px ${FONT}, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      WORDS.forEach((t, i) => { const x = (i % 2 + 0.5) * 512, y = (Math.floor(i / 2) + 0.5) * 128; g.strokeStyle = '#1c2750'; g.lineWidth = 20; g.strokeText(t, x, y); g.fillStyle = i < 8 ? '#ffd65a' : i === 11 ? '#fffaf2' : '#ffb48c'; g.fillText(t, x, y); });
    });
    for (let i = 0; i < 7; i++) {
      // Elke sprite kijkt naar een eigen stukje van dezelfde tekening.
      const part = new CanvasTexture(map.image as HTMLCanvasElement); part.source = map.source; part.colorSpace = map.colorSpace; part.repeat.set(0.5, 1 / 6); part.needsUpdate = true;
      const s = new Sprite(new SpriteMaterial({ map: part, transparent: true, depthTest: false, depthWrite: false, toneMapped: false })); s.renderOrder = 12; s.visible = false;
      this.sprites.push(s); this.life.push(9); this.from.push(new Vector3());
    }
    void document.fonts.load(`64px ${FONT}`).then(() => { redraw(); for (const s of this.sprites) s.material.map!.needsUpdate = true; });
  }
  show(word: number, at: Vector3) {
    const i = this.at++ % this.sprites.length, map = this.sprites[i].material.map!;
    map.offset.set((word % 2) * 0.5, 1 - (Math.floor(word / 2) + 1) / 6); this.life[i] = 0; this.from[i].copy(at);
  }
  update(dt: number, size: number) {
    this.sprites.forEach((s, i) => {
      const t = (this.life[i] += dt); s.visible = t < 1.15;
      if (!s.visible) return;
      const pop = t < 0.16 ? 1.25 * (t / 0.16) : 1 + 0.25 * Math.exp(-(t - 0.16) * 14);
      s.scale.set(size * 4 * pop, size * pop, 1); s.position.copy(this.from[i]); s.position.y += size * (0.25 + 0.9 * (1 - Math.exp(-t * 2.2))); s.material.opacity = Math.min(1, (1.15 - t) * 4);
    });
  }
}
