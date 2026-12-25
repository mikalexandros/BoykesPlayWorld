import { CanvasTexture, Color, InstancedBufferAttribute, InstancedMesh, LatheGeometry, Matrix4, Quaternion, SRGBColorSpace, Vector2, Vector3 } from 'three';
import type { Tile } from '../game/board';
import { lean, settle, wire, type Button } from './feel';
import type { WorldMap } from './islandMap';
import { clay } from './materials';
import { CORAL, CREAM, INK, LEAF, SEA, SUN } from './palette';

/** Straal en hoogte van een vakje. Bovenop staan de spelers: zie `World.tilePos`. */
const R = 1.52, H = 0.24;
const hex = (c: number) => `#${c.toString(16).padStart(6, '0')}`;

/** Alles wat op een vakje kan staan, op één vel van vier bij vier. */
const CELL = 128, COLS = 4;
type Icon = 'leeg' | 'tas' | 'pad' | 'kruising' | 'vlag' | `${number}`;
const DRAW: Record<Exclude<Icon, `${number}`>, (g: CanvasRenderingContext2D) => void> = {
  leeg() {},
  tas(g) { g.beginPath(); g.roundRect(-27, -14, 54, 44, 9); g.fill(); g.lineWidth = 8; g.beginPath(); g.arc(0, -14, 14, Math.PI, 0); g.stroke(); },
  pad(g) {
    g.beginPath(); g.roundRect(-40, -20, 80, 40, 20); g.fill(); g.beginPath(); g.arc(-27, 10, 15, 0, 7); g.arc(27, 10, 15, 0, 7); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.fillRect(-28, -4, 19, 6); g.fillRect(-21.5, -10.5, 6, 19); g.beginPath(); g.arc(15, 2, 4.4, 0, 7); g.arc(26, -6, 4.4, 0, 7); g.fill();
  },
  kruising(g) { g.lineWidth = 10; g.lineCap = g.lineJoin = 'round'; g.beginPath(); g.moveTo(0, 30); g.lineTo(0, 8); g.lineTo(-22, -16); g.moveTo(0, 8); g.lineTo(22, -16); g.moveTo(-24, -2); g.lineTo(-24, -18); g.lineTo(-8, -18); g.moveTo(24, -2); g.lineTo(24, -18); g.lineTo(8, -18); g.stroke(); },
  vlag(g) { g.fillRect(-24, -30, 7, 62); g.beginPath(); g.moveTo(-17, -28); g.lineTo(30, -13); g.lineTo(-17, 2); g.fill(); },
};

interface Look { back: number; icon: Icon; ink: number }
/** Eén vorm, en per soort een eigen kleur met een simpel teken. Gewone vakjes blijven leeg. */
function lookOf(t: Tile): Look {
  if (t.kind === 'shop') return { back: SUN, icon: 'tas', ink: INK };
  if (t.amount) return { back: t.amount > 0 ? LEAF : CORAL, icon: `${t.amount}`, ink: CREAM };
  if (t.kind === 'start' || t.kind === 'finish') return { back: INK, icon: 'vlag', ink: CREAM };
  if (t.kind === 'split') return { back: CREAM, icon: 'kruising', ink: 0x8d8674 };
  return { back: t.gems ? 0xffd9cb : CREAM, icon: 'leeg', ink: INK };
}
const GAME: Look = { back: SEA, icon: 'pad', ink: CREAM };

/** De vakjes van een kaart: één tekenopdracht. `far` (0 tot 1) maakt ze groter voor de kaartweergave. */
export class Tiles {
  readonly mesh: InstancedMesh;
  private readonly sheet: CanvasTexture; private readonly paint: ReturnType<typeof clay>; private readonly far = { value: 0 };

  constructor({ board: { tiles }, positions }: WorldMap) {
    const looks = tiles.map(lookOf), kinds = [...new Map([...looks, GAME].map((l) => [l.icon + l.ink, l])).values()], cellOf = (l: Look) => kinds.findIndex((k) => k.icon === l.icon && k.ink === l.ink);
    const cv = document.createElement('canvas'), g = cv.getContext('2d')!; cv.width = cv.height = CELL * COLS;
    const draw = () => {
      g.clearRect(0, 0, cv.width, cv.height);
      kinds.forEach(({ icon, ink }, i) => {
        g.save(); g.translate((i % COLS + 0.5) * CELL, (Math.floor(i / COLS) + 0.5) * CELL); g.scale(1.12, 1.12); g.fillStyle = g.strokeStyle = hex(ink);
        if (icon in DRAW) { g.beginPath(); g.rect(-CELL / 2.3, -CELL / 2.3, CELL / 1.15, CELL / 1.15); g.clip(); DRAW[icon as keyof typeof DRAW](g); } else { const n = +icon; g.font = '400 62px "Lilita One", sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(n > 0 ? `+${n}` : `\u2212${-n}`, 0, 4); }
        g.restore();
      });
      this.sheet.needsUpdate = true;
    };
    this.sheet = new CanvasTexture(cv); this.sheet.colorSpace = SRGBColorSpace; this.sheet.anisotropy = 8; draw();
    if (!document.fonts.check('40px "Lilita One"')) void document.fonts.load('40px "Lilita One"').then(draw, () => {});

    const n = tiles.length, shape = new LatheGeometry([[0, H], [R - 0.16, H], [R - 0.05, H - 0.045], [R, H - 0.14], [R, -0.12]].map(([x, y]) => new Vector2(x, y)).reverse(), 40);
    const cell = new InstancedBufferAttribute(new Float32Array(n), 1), feel = new InstancedBufferAttribute(new Float32Array(n * 2), 2); shape.setAttribute('aCell', cell); shape.setAttribute('aFeel', feel);
    this.paint = clay({
      textured: true, rim: 0, uniforms: { uSheet: { value: this.sheet }, uFar: this.far },
      attributesGLSL: { vertex: 'attribute float aCell; attribute vec2 aFeel; uniform float uFar; varying vec2 vTop; varying float vCell, vLit;', assign: 'vTop = position.xz; vCell = aCell; vLit = aFeel.y; transformed.xz *= 1. + uFar*.42; transformed.y -= aFeel.x; transformed.y += uFar*.7*step(0., position.y);', fragment: 'uniform sampler2D uSheet; varying vec2 vTop; varying float vCell, vLit;' },
      // Zijkant iets donkerder, bovenop een smalle lichte rand en het teken. Een gekozen vakje kleurt zonnig.
      colorGLSL: /* glsl */ `
        float r = length(vTop); vec3 full = diffuseColor.rgb;
        diffuseColor.rgb = mix(full*.80, full, crisp(${(R - 0.04).toFixed(2)} - r)*smoothstep(.2, .7, vWN.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, mix(full, vec3(1.), .5), crisp(.045 - abs(r - 1.27))*.75*step(.7, vWN.y));
        vec2 at = clamp(vTop/2.5 + .5, .02, .98), q = (vec2(mod(vCell + .01, 4.), floor(vCell/4. + .01)) - vec2(.01, 0.) + at)/4.;
        vec4 sign = texture2D(uSheet, vec2(q.x, 1. - q.y)); diffuseColor.rgb = mix(diffuseColor.rgb, sign.rgb/max(sign.a, .01), sign.a*step(.7, vWN.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.96, .62, .14), vLit*crisp(r - 1.18));`,
    });
    const mesh = this.mesh = new InstancedMesh(shape, this.paint, n), m = new Matrix4(), q = new Quaternion(), up = new Vector3(0, 1, 0), one = new Vector3(1, 1, 1), c = new Color();
    const buttons = tiles.map((tile, i): Button => {
      const p = positions[i], tilt = lean(positions[tile.prev[0] ?? i], positions[tile.next[0] ?? i]);
      mesh.setMatrixAt(i, m.compose(p, q.setFromUnitVectors(up, tilt), one));
      return { tile, at: p.clone().setY(p.y + H), reach: R, feel, i, sink: 0, speed: 0, load: 0, lit: 0, on: false };
    });
    const wear = (i: number, look: Look) => { mesh.setColorAt(i, c.setHex(look.back)); cell.setX(i, cellOf(look)); mesh.instanceColor!.needsUpdate = cell.needsUpdate = true; };
    looks.forEach((l, i) => wear(i, l)); wire(buttons, (b, game) => wear(b.i, game ? GAME : looks[b.i]));
    mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  }
  update(dt: number, far: number) { settle(dt); this.far.value = far; }
  dispose() { wire([], () => {}); this.sheet.dispose(); this.paint.dispose(); this.mesh.geometry.dispose(); this.mesh.dispose(); }
}
