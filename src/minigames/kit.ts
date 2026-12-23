import { AdditiveBlending, BackSide, CanvasTexture, CircleGeometry, Color, Group, Mesh, MeshBasicMaterial, PlaneGeometry, Sprite, SpriteMaterial, SRGBColorSpace, Vector3, type BufferGeometry, type Material, type Object3D, type PerspectiveCamera, type Texture } from 'three';
import { Actor } from '../characters/Actor';
import type { Cast } from './types';

/** Gereedschap dat alle minigames delen. Bewust zonder kleuren of vormen van de spelwereld: elke game heeft een eigen stijl. */

/** Tekent op een canvas en maakt er een textuur van. `redraw` tekent opnieuw. */
export function drawn(w: number, h: number, draw: (g: CanvasRenderingContext2D, w: number, h: number) => void) {
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const g = cv.getContext('2d')!, map = new CanvasTexture(cv);
  map.colorSpace = SRGBColorSpace; map.anisotropy = 8;
  const redraw = (fn = draw) => { g.clearRect(0, 0, w, h); fn(g, w, h); map.needsUpdate = true; };
  redraw();
  return { map, redraw };
}

let softMap: CanvasTexture | undefined;
/** Zachte ronde vlek: wit in het midden, doorzichtig aan de rand. Gedeeld, dus nooit opruimen. */
export const softDot = () => (softMap ??= (() => { const { map } = drawn(128, 128, (g) => { const f = g.createRadialGradient(64, 64, 0, 64, 64, 64); f.addColorStop(0, '#fff'); f.addColorStop(0.35, 'rgb(255 255 255 / .55)'); f.addColorStop(1, 'rgb(255 255 255 / 0)'); g.fillStyle = f; g.fillRect(0, 0, 128, 128); }); map.userData.keep = true; return map; })());

/** Lichtgloed die altijd naar de camera kijkt. */
export function glow(color: number | string, size: number, opacity = 0.7) {
  const s = new Sprite(new SpriteMaterial({ map: softDot(), color, opacity, blending: AdditiveBlending, depthWrite: false, transparent: true }));
  s.scale.setScalar(size);
  return s;
}

/** Ronde vlek als schaduw, zodat je ook zonder echte schaduwen ziet waar iemand staat. */
export function blob(size = 1.2, color: number | string = 0x000000, opacity = 0.4) {
  const m = new Mesh(new CircleGeometry(size / 2, 24), new MeshBasicMaterial({ map: softDot(), color, opacity, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = 1;
  return m;
}

/** Zwarte of gekleurde omlijning rond een vorm (omgekeerde schil). Verwacht een geometrie met gladde normalen. */
export function outline(g: BufferGeometry, thickness: number, color: number | string = 0x000000) {
  const mat = new MeshBasicMaterial({ color, side: BackSide });
  mat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed += normalize(normal) * ${thickness.toFixed(4)};`); };
  mat.customProgramCacheKey = () => `outline${thickness}`;
  return new Mesh(g, mat);
}

/**
 * Personage met een schaduw en een naamplaatje, zodat je jezelf altijd terugvindt. Mensen krijgen een gevuld plaatje met een pijl, bots een kleiner plaatje.
 * De scène verplaatst `Player`, en stuurt `actor` aan voor stemming, looppas en sprongen.
 */
export class Player extends Group {
  readonly actor: Actor;
  readonly tag: Sprite;
  readonly shadow: Mesh;
  constructor(readonly cast: Cast, o: { font?: string; shadow?: number; tagY?: number } = {}) {
    super();
    this.actor = new Actor(cast.def);
    this.shadow = blob(1.5, 0x000000, o.shadow ?? 0.38); this.shadow.position.y = 0.02;
    const { map } = drawn(320, 128, (g, w) => {
      g.font = `400 ${cast.human ? 54 : 44}px ${o.font ?? '"Cherry Bomb One", sans-serif'}`; g.textAlign = 'center'; g.textBaseline = 'middle';
      const text = cast.def.name, tw = Math.min(w - 24, g.measureText(text).width + 52), x = (w - tw) / 2, y = cast.human ? 8 : 20, hh = cast.human ? 78 : 62;
      g.fillStyle = cast.teamColor; g.strokeStyle = '#fff'; g.lineWidth = cast.human ? 7 : 4;
      if (cast.human) { g.beginPath(); g.moveTo(w / 2 - 20, y + hh - 2); g.lineTo(w / 2, y + hh + 32); g.lineTo(w / 2 + 20, y + hh - 2); g.closePath(); g.stroke(); g.fill(); }
      g.globalAlpha = cast.human ? 1 : 0.82; g.beginPath(); g.roundRect(x, y, tw, hh, hh / 2); g.stroke(); g.fill(); g.globalAlpha = 1;
      if (cast.human) { g.beginPath(); g.moveTo(w / 2 - 18, y + hh - 5); g.lineTo(w / 2, y + hh + 24); g.lineTo(w / 2 + 18, y + hh - 5); g.fill(); }
      g.fillStyle = '#fff'; g.strokeStyle = 'rgb(0 0 0 / .55)'; g.lineWidth = 8; g.lineJoin = 'round'; g.strokeText(text, w / 2, y + hh / 2 + 3, tw - 20); g.fillText(text, w / 2, y + hh / 2 + 3, tw - 20);
    });
    this.tag = new Sprite(new SpriteMaterial({ map, transparent: true, depthTest: false, depthWrite: false }));
    this.tag.scale.set(2, 0.8, 1); this.tag.position.y = o.tagY ?? 2.95; this.tag.renderOrder = 20;
    this.add(this.actor, this.shadow, this.tag);
  }
  /** Draait vloeiend naar een looprichting. */
  face(yaw: number, dt: number, rate = 12) { const d = Math.atan2(Math.sin(yaw - this.actor.rotation.y), Math.cos(yaw - this.actor.rotation.y)); this.actor.rotation.y += d * (1 - Math.exp(-dt * rate)); }
  dispose() { this.actor.dispose(); (this.tag.material as SpriteMaterial).map?.dispose(); (this.tag.material as Material).dispose(); this.shadow.geometry.dispose(); (this.shadow.material as Material).dispose(); }
}

/** Camerageschud dat vanzelf uitdooft. Tel `offset` op bij de cameraplek. */
export class Shake {
  readonly offset = new Vector3(); private power = 0; private t = 0;
  constructor(private still: boolean) {}
  hit(power: number) { if (!this.still) this.power = Math.max(this.power, power); }
  update(dt: number) {
    this.t += dt; this.power *= Math.exp(-dt * 6);
    const p = this.power, t = this.t;
    this.offset.set(Math.sin(t * 47) * p, Math.sin(t * 61 + 1) * p, Math.sin(t * 53 + 2) * p * 0.5);
  }
}

/** Afstand waarop een vlak van `w` bij `h` helemaal in beeld past, met `margin` ruimte eromheen. Werkt voor liggend en staand. */
export function fitDistance(cam: PerspectiveCamera, w: number, h: number, margin = 1.08) {
  const t = Math.tan(cam.fov * Math.PI / 360);
  return Math.max(h / 2 / t, w / 2 / (t * cam.aspect)) * margin;
}

/** Ruimt een hele scène op: geometrie, materialen en texturen. Personages ruimen zichzelf op via `Player.dispose`. */
export function disposeTree(root: Object3D) {
  const seen = new Set<object>(), drop = (o: { dispose(): void } | null | undefined) => { if (o && !seen.has(o)) { seen.add(o); o.dispose(); } };
  const visit = (o: Object3D) => {
    if (o instanceof Player) { o.dispose(); return; }
    if (o instanceof Actor) { o.dispose(); return; }
    const m = o as Mesh;
    if (m.geometry && !(o as Sprite).isSprite) drop(m.geometry);
    for (const mat of m.material ? (Array.isArray(m.material) ? m.material : [m.material]) : []) {
      for (const v of Object.values(mat)) if ((v as Texture | null)?.isTexture && !(v as Texture).userData.keep) drop(v as Texture);
      for (const u of Object.values((mat as { uniforms?: Record<string, { value: unknown }> }).uniforms ?? {})) if ((u.value as Texture | null)?.isTexture && !(u.value as Texture).userData.keep) drop(u.value as Texture);
      drop(mat);
    }
    const own = o as { dispose?: () => void; isInstancedMesh?: boolean; isLight?: boolean };
    if (own.isInstancedMesh || own.isLight) own.dispose?.();
    for (const c of o.children) visit(c);
  };
  visit(root);
}

/** Paneel dat naar de camera wijst met een getekende afbeelding, bijvoorbeeld "+100". */
export function plate(map: Texture, w: number, h: number) { return new Mesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, transparent: true })); }
export const mix = (a: number | string, b: number | string, t: number) => new Color(a).lerp(new Color(b), t);
