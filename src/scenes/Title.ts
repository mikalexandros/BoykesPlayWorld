import { ExtrudeGeometry, Group, Mesh, MeshToonMaterial, Raycaster, Vector2, type PerspectiveCamera } from 'three';
import { Font, type FontData } from 'three/addons/loaders/FontLoader.js';
import { ease, type Timeline } from '../core/tween';
import fontData from '../assets/title-font.json';

const font = new Font(fontData as unknown as FontData);
const WORDS: { text: string; face: number; side: number; size: number }[] = [
  { text: 'boykes', face: 0xfff4dc, side: 0xf0437e, size: 1 },
  { text: 'Play', face: 0xffc02e, side: 0xe0482c, size: 1.28 },
  { text: 'World', face: 0x3fdcc4, side: 0x2a4fb0, size: 1.12 },
];
interface Letter { mesh: Group; x: number; y: number; hop: number; tilt: number; i: number }

/** 3D-titel die aan de camera hangt. Letters vallen binnen, deinen mee en springen op als je ze aanraakt. */
export class Title extends Group {
  private letters: Letter[] = [];
  private words: { group: Group; width: number; size: number }[] = [];
  private ray = new Raycaster();
  private shown = 0;

  constructor() {
    super();
    let i = 0;
    for (const w of WORDS) {
      const group = new Group(), face = new MeshToonMaterial({ color: w.face, fog: false, emissive: w.face, emissiveIntensity: 0.28 }), side = new MeshToonMaterial({ color: w.side, fog: false, emissive: w.side, emissiveIntensity: 0.35 });
      let x = 0;
      for (const ch of w.text) {
        const geo = new ExtrudeGeometry(font.generateShapes(ch, w.size), { depth: 0.34 * w.size, curveSegments: 7, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.06, bevelSegments: 3 });
        geo.computeBoundingBox();
        const b = geo.boundingBox!, width = b.max.x - b.min.x;
        geo.translate(-b.min.x - width / 2, 0, 0);
        const letter = new Group();
        letter.add(new Mesh(geo, [face, side]));
        this.letters.push({ mesh: letter, x: x + width / 2, y: Math.sin(i * 1.9) * 0.05, hop: 0, tilt: Math.sin(i * 2.7) * 0.055, i: i++ });
        x += width + 0.045 * w.size;
        group.add(letter);
      }
      for (const l of this.letters.slice(-w.text.length)) l.x -= x / 2;
      this.words.push({ group, width: x, size: w.size });
      this.add(group);
    }
    this.visible = false;
  }

  /** Eén regel op brede schermen, drie gestapelde regels op smalle. */
  layout(camera: PerspectiveCamera) {
    const d = 12, h = 2 * d * Math.tan((camera.fov * Math.PI) / 360), w = h * camera.aspect, [a, b, c] = this.words, stacked = camera.aspect < 1.15;
    if (stacked) {
      a.group.position.set(-0.3, 2.15, 0); b.group.position.set(0.15, 0.72, 0); c.group.position.set(0.1, -0.62, 0);
      const s = Math.min((w * 0.9) / (Math.max(a.width, c.width) + 0.9), (h * 0.3) / 3.9);
      this.scale.setScalar(s); this.position.set(0, h * 0.5 - s * 3.65 - h * 0.035, -d);
    } else {
      const gap = 0.2, total = a.width + b.width + c.width + gap * 2;
      a.group.position.set(-total / 2 + a.width / 2, 0.1, 0); b.group.position.set(a.group.position.x + a.width / 2 + gap + b.width / 2, -0.08, 0.25); c.group.position.set(total / 2 - c.width / 2, 0, 0);
      const s = Math.min((w * 0.84) / total, (h * 0.21) / 1.3);
      this.scale.setScalar(s); this.position.set(0, h * 0.5 - s * 1.45 - h * 0.05, -d);
    }
    this.rotation.x = 0.1;
  }

  async show(tl: Timeline) {
    this.visible = true; this.shown = 1;
    await Promise.all(this.letters.map(async (l) => {
      l.mesh.position.y = 9;
      await tl.wait(0.055 * l.i);
      await tl.tween(0.85, (t) => { l.hop = (1 - t) * 9; }, ease.bounce);
    }));
  }
  async hide(tl: Timeline) {
    if (!this.shown) return;
    this.shown = 0;
    await tl.tween(0.45, (t) => { for (const l of this.letters) l.hop = t * 9; }, (t) => t * t * t);
    if (!this.shown) this.visible = false;
  }

  /** Aanraking (NDC). Geeft true als er een letter is geraakt. */
  poke(p: Vector2, camera: PerspectiveCamera, tl: Timeline) {
    if (!this.shown) return false;
    this.ray.setFromCamera(p, camera);
    const hit = this.ray.intersectObjects(this.letters.map((l) => l.mesh), true)[0], l = hit && this.letters.find((k) => k.mesh === hit.object.parent);
    if (!l || l.hop > 0.01) return false;
    tl.tween(0.55, (t) => { l.hop = Math.sin(t * Math.PI) * 0.55 * (1 - t * 0.3); l.mesh.rotation.y = ease.out(t) * Math.PI * 2; }, ease.linear);
    return true;
  }

  update(time: number) {
    if (!this.visible) return;
    for (const l of this.letters) {
      l.mesh.position.set(l.x, l.y + l.hop + Math.sin(time * 1.5 + l.i * 0.55) * 0.045, 0);
      l.mesh.rotation.z = l.tilt + Math.sin(time * 1.1 + l.i) * 0.018;
      l.mesh.rotation.x = Math.sin(time * 1.3 + l.i * 0.4) * 0.05;
    }
  }
}
