import { CanvasTexture, Group, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearMipmapLinearFilter, Mesh, SRGBColorSpace, ShaderMaterial, Vector3, type Object3D, type PerspectiveCamera } from 'three';

/** Wat iemand zonder woorden kan zeggen. */
export type Emote = 'noot' | 'uitroep' | 'vraag' | 'hart' | 'zzz' | 'druppel' | 'ster' | 'lach';

const KINDS: readonly Emote[] = ['noot', 'uitroep', 'vraag', 'hart', 'zzz', 'druppel', 'ster', 'lach'];
const POOL = 24, CELL = 256, INK = '#1d2b53';

/** Eén cel van 200 bij 200 rond het midden; vlak, dik en zonder verloop. */
const DRAW: Record<Emote, (c: CanvasRenderingContext2D) => void> = {
  noot(c) {
    fill(c, '#1789e6', () => { c.moveTo(-34, -58); c.lineTo(52, -76); c.lineTo(52, -42); c.lineTo(-10, -29); c.lineTo(-10, 40); c.lineTo(-34, 40); c.closePath(); c.rect(28, -64, 24, 86); });
    for (const [x, y] of [[-34, 42], [28, 24]]) fill(c, '#1789e6', () => c.ellipse(x, y, 32, 24, -0.35, 0, 7));
  },
  uitroep(c) { fill(c, '#ef3e36', () => { c.moveTo(-23, -70); c.quadraticCurveTo(0, -86, 23, -70); c.lineTo(14, 16); c.quadraticCurveTo(0, 26, -14, 16); c.closePath(); }); fill(c, '#ef3e36', () => c.arc(0, 54, 20, 0, 7)); },
  vraag(c) {
    c.strokeStyle = '#6a4bd8'; c.lineWidth = 30; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-36, -36); c.bezierCurveTo(-34, -80, 40, -80, 38, -32); c.bezierCurveTo(36, -4, 0, -8, 0, 20); c.stroke(); fill(c, '#6a4bd8', () => c.arc(0, 60, 19, 0, 7));
  },
  hart(c) { fill(c, '#ff5a7a', () => { c.moveTo(0, 66); c.bezierCurveTo(-100, -4, -72, -80, -30, -70); c.bezierCurveTo(-12, -66, -2, -52, 0, -40); c.bezierCurveTo(2, -52, 12, -66, 30, -70); c.bezierCurveTo(72, -80, 100, -4, 0, 66); }); fill(c, '#ffffff', () => c.ellipse(-36, -36, 9, 15, 0.6, 0, 7)); },
  zzz(c) {
    c.strokeStyle = '#1789e6'; c.lineCap = c.lineJoin = 'round';
    for (const [x, y, s] of [[-36, 34, 27], [16, -2, 21], [50, -48, 14]]) { c.lineWidth = s * 0.72; c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y - s); c.lineTo(x - s, y + s); c.lineTo(x + s, y + s); c.stroke(); }
  },
  druppel(c) { fill(c, '#2fb4f0', () => { c.moveTo(6, -80); c.bezierCurveTo(22, -34, 54, -8, 54, 26); c.bezierCurveTo(54, 86, -46, 86, -46, 26); c.bezierCurveTo(-46, -8, -10, -34, 6, -80); }); fill(c, '#ffffff', () => c.ellipse(-22, 28, 9, 17, 0.35, 0, 7)); },
  ster(c) { fill(c, '#ffc61a', () => { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, r = i % 2 ? 40 : 80; c.lineTo(Math.cos(a) * r, Math.sin(a) * r + 6); } c.closePath(); }, 16); },
  lach(c) {
    fill(c, '#ffc61a', () => c.arc(0, 0, 76, 0, 7)); c.strokeStyle = INK; c.lineWidth = 13; c.lineCap = 'round';
    for (const x of [-32, 32]) { c.beginPath(); c.arc(x, -8, 15, Math.PI * 1.08, Math.PI * 1.92); c.stroke(); }
    fill(c, INK, () => { c.moveTo(-42, 14); c.quadraticCurveTo(0, 8, 42, 14); c.quadraticCurveTo(34, 60, 0, 60); c.quadraticCurveTo(-34, 60, -42, 14); }); fill(c, '#ff6b6b', () => c.ellipse(0, 48, 20, 10, 0, 0, 7));
  },
};
/** Vult een vorm; `soft` rondt de punten af door er met dezelfde kleur omheen te gaan. */
function fill(c: CanvasRenderingContext2D, colour: string, path: () => void, soft = 6) {
  c.beginPath(); path(); c.fillStyle = c.strokeStyle = colour; c.lineWidth = soft; c.lineJoin = 'round'; c.fill(); c.stroke();
}
function atlas(): CanvasTexture {
  const canvas = document.createElement('canvas'); canvas.width = CELL * 4; canvas.height = CELL * 2; const c = canvas.getContext('2d')!;
  KINDS.forEach((kind, i) => {
    c.save(); c.translate((i % 4 + 0.5) * CELL, (Math.floor(i / 4) + 0.5) * CELL);
    // Wit ballonnetje met inktrand; het staartje wijst naar het hoofd eronder.
    c.beginPath(); c.moveTo(-22, 72); c.quadraticCurveTo(-14, 104, 4, 118); c.quadraticCurveTo(14, 98, 26, 70); c.closePath(); c.ellipse(0, -14, 104, 92, 0, 0, 7);
    c.lineJoin = 'round'; c.strokeStyle = INK; c.lineWidth = 18; c.stroke(); c.fillStyle = '#ffffff'; c.fill('nonzero'); c.beginPath(); c.ellipse(0, -14, 100, 88, 0, 0, 7); c.fill();
    c.translate(0, -14); c.scale(0.78, 0.78); DRAW[kind](c); c.restore();
  });
  const t = new CanvasTexture(canvas); t.colorSpace = SRGBColorSpace; t.minFilter = LinearMipmapLinearFilter; t.anisotropy = 4;
  return t;
}

/** Is dit te zien, of staat het in een groep die nu verborgen is? */
export const onStage = (o: Object3D | null) => { for (let p = o; p; p = p.parent) if (!p.visible) return false; return true; };

interface Balloon { on: Object3D | Vector3 | null; height: number; age: number; seconds: number; cell: number; tilt: number }

/** Tekstloze ballonnetjes boven hoofden, gedeeld door winkeliers en helden: samen één tekenopdracht. */
class Emotes {
  readonly group = new Group();
  private readonly pool: Balloon[] = Array.from({ length: POOL }, () => ({ on: null, height: 0, age: 0, seconds: 1, cell: 0, tilt: 0 }));
  private mesh: Mesh<InstancedBufferGeometry> | null = null;
  private readonly at = new InstancedBufferAttribute(new Float32Array(POOL * 4), 4); private readonly how = new InstancedBufferAttribute(new Float32Array(POOL * 4), 4);

  /**
   * Volgt `on` op `height` boven zijn voeten; een nieuw ballonnetje bij hetzelfde hoofd vervangt het vorige.
   * `on` mag ook een punt zijn dat zelf meebeweegt.
   */
  show(kind: Emote, on: Object3D | Vector3, height = 2.6, seconds = 1.4) {
    this.mesh ??= this.build();
    let b = this.pool.find((p) => p.on === on) ?? this.pool.find((p) => !p.on);
    b ??= this.pool.reduce((a, c) => (c.seconds - c.age < a.seconds - a.age ? c : a));
    b.on = on; b.height = height; b.age = 0; b.seconds = seconds + 0.18; b.cell = KINDS.indexOf(kind); b.tilt = (Math.random() - 0.5) * 0.12;
  }

  /** Haalt het ballonnetje van `on` meteen weg, bijvoorbeeld omdat hij zelf verdwijnt. */
  hide(on: Object3D | Vector3) { for (const b of this.pool) if (b.on === on) b.on = null; }

  update(dt: number, camera: PerspectiveCamera) {
    if (!this.mesh) return;
    let n = 0; const zoom = Math.tan(camera.fov * Math.PI / 360) / 0.325;
    for (const b of this.pool) {
      if (!b.on) continue;
      b.age += dt; const { age, seconds } = b, left = seconds - age;
      if (left <= 0) { b.on = null; continue; }
      if ('isVector3' in b.on) HERE.copy(b.on); else { if (!b.on.parent) { b.on = null; continue; } if (!onStage(b.on)) continue; b.on.getWorldPosition(HERE); }
      HERE.y += b.height;
      // Groeit mee met de afstand, zodat het op elk scherm leesbaar blijft. Vanaf de kaart geldt dat alleen voor helden: anders hangt die vol met ballonnen.
      const away = HERE.distanceTo(camera.position), far = 'isVector3' in b.on ? Math.min(away, 40) : away, size = (0.34 + 0.043 * far) * zoom;
      const pop = age < 0.3 ? 1 + 2.4 * (age / 0.3 - 1) ** 3 + 1.4 * (age / 0.3 - 1) ** 2 : 1, out = left < 0.16 ? (left / 0.16) * (1 + 1.6 * (1 - left / 0.16) * (left / 0.16)) : 1;
      const wiggle = Math.sin((age - 0.42) * 19) * 0.16 * Math.exp(-Math.max(0, age - 0.42) * 5) * (age > 0.42 ? 1 : 0);
      this.at.setXYZW(n, HERE.x, HERE.y, HERE.z, size); this.how.setXYZW(n, b.cell, Math.max(0, pop * out), b.tilt + wiggle, Math.max(0, 1 - age / 0.22)); n++;
    }
    this.mesh.geometry.instanceCount = n; this.mesh.visible = n > 0; if (n) this.at.needsUpdate = this.how.needsUpdate = true;
  }

  private build() {
    const g = new InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]);
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 0, 1, 0, 0, 1, 2, 0, -1, 2, 0]), 3)); g.setAttribute('at', this.at); g.setAttribute('how', this.how);
    const m = new Mesh(g, new ShaderMaterial({
      transparent: true, depthWrite: false, toneMapped: false, uniforms: { uAtlas: { value: atlas() } },
      // Draait en groeit vanuit het puntje van de staart, rekt even uit bij het opkomen, en schuift iets naar de camera zodat een hoed er niet doorheen steekt.
      vertexShader: /* glsl */ `attribute vec4 at; attribute vec4 how; varying vec2 vUv;
        void main() { vec2 p = position.xy * vec2(1. - how.w * .25, 1. + how.w * .3) * how.y * at.w * .5; float c = cos(how.z), s = sin(how.z); p = mat2(c, s, -s, c) * p;
          vUv = (vec2(mod(how.x, 4.), 1. - floor(how.x / 4.)) + vec2(position.x * .5 + .5, position.y * .5)) * vec2(.25, .5);
          vec4 mv = viewMatrix * vec4(at.xyz, 1.); mv.xy += p; gl_Position = projectionMatrix * mv; vec4 near = projectionMatrix * vec4(mv.xy, mv.z + 1.4, 1.); gl_Position.z = near.z / near.w * gl_Position.w; }`,
      fragmentShader: /* glsl */ `uniform sampler2D uAtlas; varying vec2 vUv;
        void main() { vec4 c = texture2D(uAtlas, vUv, -.6); if (c.a < .02) discard; gl_FragColor = c;
          #include <colorspace_fragment>
        }`,
    }));
    m.frustumCulled = false; m.renderOrder = 20; this.group.add(m);
    return m;
  }
}
const HERE = new Vector3();
export const emotes = new Emotes();
