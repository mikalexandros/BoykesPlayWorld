import {
  BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DirectionalLight, DoubleSide, Float32BufferAttribute, Fog, Group, HemisphereLight, IcosahedronGeometry,
  InstancedMesh, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, PointLight, SRGBColorSpace, Scene, Vector3, AdditiveBlending, type Material,
} from 'three';
import { noise3 } from '../core/noise';
import { makeRandom } from '../core/rng';
import type { Region } from '../game/board';
import { buildBridges } from './bridges';
import { leaf, merge, part, placed } from './geo';
import { buildWorldMap, type WorldMap } from './islandMap';
import { MAT, shared } from './materials';
import * as P from './props';
import { buildScatter } from './scatter';
import { Sky } from './sky';
import { Terrain } from './terrain';
import { FOG, makeSea, makeWaterfall } from './water';

const TILE_COLORS: Record<Region, number[]> = {
  strand: [0xff7f5c, 0x2fc4c0], jungle: [0xffb52e, 0x38b05c], kloof: [0xff8a3d, 0x8d62d9],
  grot: [0x54d6e8, 0xc46bf0], eilanden: [0xff6f91, 0x3aa9e8], top: [0xffc53a, 0xf0477e],
};
const SPECIAL = { start: 0xfff4dc, split: 0x7a3fd1, boost: 0x12b8a6, slip: 0xe8432f, finish: 0xffd23f } as const;

/** Plek van het podiumeilandje waar de personages in het hoofdmenu staan. */
export const STAGE = new Vector3(-30, 1.5, 68);

export class World {
  readonly scene = new Scene();
  readonly map: WorldMap;
  readonly terrain: Terrain;
  readonly sun = new DirectionalLight(0xffe9c4, 3.5);
  /** 0 = volle zon, 1 = schemer (in de grot). */
  dim = 0;
  private hemi = new HemisphereLight(0xb8e4ff, 0xb58a86, 1.75);
  private sky = new Sky();
  private ambient: ((dt: number, t: number) => void)[] = [];
  private trophy!: Mesh;

  constructor() {
    this.map = buildWorldMap();
    this.terrain = new Terrain(this.map);
    const { scene } = this, h = (x: number, z: number) => this.terrain.height(x, z);
    scene.fog = new Fog(FOG, 95, 330);
    scene.add(this.hemi, this.sun, this.sun.target, this.sky);
    this.sun.castShadow = true;
    const cam = this.sun.shadow.camera;
    cam.left = cam.bottom = -36; cam.right = cam.top = 36; cam.near = 1; cam.far = 170;
    this.sun.shadow.bias = -0.0006; this.sun.shadow.normalBias = 0.05;

    scene.add(this.terrain.mesh, makeSea(this.terrain.depthMap), buildBridges(this.map, h), buildScatter(this.terrain));
    this.buildTiles();
    this.buildCave();
    this.buildLandmarks();
    this.buildWildlife();
  }

  tilePos(id: number) { return this.map.positions[id].clone().setY(this.map.positions[id].y + 0.24); }

  /** Kijkrichting (yaw) op een vakje richting het volgende. */
  tileYaw(from: number, to: number) { const a = this.map.positions[from], b = this.map.positions[to]; return Math.atan2(b.x - a.x, b.z - a.z); }

  private add(geo: BufferGeometry, mat: Material, x: number, z: number, o: { y?: number; ry?: number; s?: number } = {}) {
    const m = new Mesh(geo, mat);
    m.position.set(x, o.y ?? this.terrain.height(x, z), z); m.rotation.y = o.ry ?? 0; m.scale.setScalar(o.s ?? 1);
    m.castShadow = m.receiveShadow = true;
    this.scene.add(m);
    return m;
  }

  private buildTiles() {
    const { board, positions } = this.map, n = board.tiles.length, o = new Object3D(), c = new Color();
    const stones = new InstancedMesh(P.tileStone(), MAT.solid, n), hearts = new InstancedMesh(P.tileHeart(), MAT.solid, n);
    const marks: BufferGeometry[] = [], r = makeRandom(9), chev = P.chevron();
    for (const t of board.tiles) {
      const p = positions[t.id], big = t.kind === 'start' || t.kind === 'finish' ? 1.5 : t.kind === 'split' ? 1.12 : 1;
      o.position.copy(p); o.rotation.set((r() - 0.5) * 0.03, r() * 6, (r() - 0.5) * 0.03); o.scale.set(big, 1, big); o.updateMatrix();
      stones.setMatrixAt(t.id, o.matrix); hearts.setMatrixAt(t.id, o.matrix);
      hearts.setColorAt(t.id, c.setHex(t.kind === 'normal' ? TILE_COLORS[t.region][t.id % 2] : SPECIAL[t.kind]));
      if (t.amount) {
        const k = Math.abs(t.amount), yaw = this.tileYaw(t.id, t.next[0]) - Math.PI / 2 + (t.amount < 0 ? Math.PI : 0);
        for (let i = 0; i < k; i++) { const d = (i - (k - 1) / 2) * 0.36; marks.push(placed(chev, [p.x + Math.cos(yaw) * d, p.y, p.z - Math.sin(yaw) * d], yaw, 0.9)); }
      }
      if (t.kind === 'split') {
        for (let i = 0; i < 8; i++) marks.push(leaf({ at: [p.x, p.y + 0.27, p.z], yaw: i / 8 * Math.PI * 2, length: 0.85, width: 0.13, droop: 0, rise: 0.02, fold: 0, segments: 3, base: 0xffe066, tip: 0xffb32c }));
      }
    }
    stones.castShadow = stones.receiveShadow = hearts.receiveShadow = true;
    this.scene.add(stones, hearts, new Mesh(merge(marks), MAT.solid));
  }

  /** Grottunnel over het pad; het dak lost op rond de actieve speler (zie uCut in materials). */
  private buildCave() {
    const { positions: pos } = this.map, from = 32.6, to = 39.2, rows = 96, cols = 44;
    const at = (t: number) => { const i = Math.floor(t); return pos[i].clone().lerp(pos[i + 1], t - i); };
    const vert: number[] = [], col: number[] = [], sway: number[] = [], idx: number[] = [];
    for (let i = 0; i <= rows; i++) {
      const t = from + (to - from) * i / rows, p = at(t), q = at(Math.min(to, t + 0.2)), a = at(Math.max(from, t - 0.2));
      const d = q.sub(a).setY(0).normalize(), end = Math.min(i, rows - i) < 2 ? 0.7 : 0;
      for (let j = 0; j <= cols; j++) {
        const a2 = j / cols * Math.PI, w = Math.cos(a2) * 6.2, up = Math.sin(a2) ** 0.75 * 7.2;
        const k = noise3(p.x * 0.35 + w * 0.3, up * 0.45, w * 0.35) * 1.3 + end;
        const x = p.x - d.z * (w + Math.cos(a2) * k), y = p.y - 1 + up + Math.sin(a2) * k, z = p.z + d.x * (w + Math.cos(a2) * k);
        vert.push(x, y, z); sway.push(0);
        col.push(1, 1, 1);
        if (i < rows && j < cols) { const v = i * (cols + 1) + j; idx.push(v, v + cols + 1, v + 1, v + 1, v + cols + 1, v + cols + 2); }
      }
    }
    const roof = new BufferGeometry();
    roof.setAttribute('position', new Float32BufferAttribute(vert, 3)); roof.setAttribute('color', new Float32BufferAttribute(col, 3)); roof.setAttribute('sway', new Float32BufferAttribute(sway, 1));
    roof.setIndex(idx); roof.computeVertexNormals();
    const roofMesh = new Mesh(roof, MAT.roof);
    this.scene.add(roofMesh);

    // Kristallen en paddenstoelen langs de grotwand
    const glow: BufferGeometry[] = [], r = makeRandom(77);
    const looks = [P.crystal(0x3a2a78, 0x3fdcf2, 1), P.crystal(0x5a2a78, 0xe26bff, 2), P.crystal(0x2a4a78, 0x6bffd0, 3), P.mushroom(0x5a3fd0, 0x7ae8ff)];
    for (let i = 0; i < 26; i++) {
      const t = from + 0.4 + (to - from - 0.8) * (i / 25), p = at(t), side = i % 2 ? 1 : -1, off = (side > 0 ? 3 : 2.6) + r() * 1.9, d = at(Math.min(to, t + 0.1)).sub(p).setY(0).normalize();
      const x = p.x - d.z * off * -side, z = p.z + d.x * off * -side;
      glow.push(placed(looks[Math.floor(r() * 4)], [x, this.terrain.height(x, z), z], r() * 6, 0.65 + r() * 0.8));
    }
    this.scene.add(new Mesh(merge(glow), MAT.glow));
    for (const [t, col2] of [[34.2, 0x4fd8ff], [36.8, 0xd070ff]] as const) { const p = at(t), l = new PointLight(col2, 26, 10, 1.7); l.position.set(p.x, p.y + 2.8, p.z - 1.5); this.scene.add(l); }
  }

  private buildLandmarks() {
    const { map } = this, end = map.positions[map.board.finish], start = map.positions[0];
    // Strand & start
    this.add(P.beachHut(), MAT.prop, -58.5, 34.5, { ry: 0.55 });
    this.add(P.parasol(0xff6b4a, 0xfff4dc), MAT.prop, -46.5, 47.2, { ry: 0.6 }); this.add(P.parasol(0x18a8a8, 0xfff4dc), MAT.prop, -33.5, 31, { ry: -0.4 }); this.add(P.parasol(0xf0437e, 0xffe066), MAT.prop, -12, 45.6, { ry: 1 });
    const boats = [this.add(P.boat(), MAT.prop, -52, 55, { y: -0.35, ry: 0.5 }), this.add(P.boat(), MAT.prop, 22, 58, { y: -0.35, ry: -0.7, s: 1.2 }), this.add(P.boat(), MAT.prop, -62, -30, { y: -0.35, ry: 1.9 })];
    this.ambient.push((_, t) => boats.forEach((b, i) => { b.position.y = -0.35 + Math.sin(t * 1.1 + i) * 0.12; b.rotation.x = Math.sin(t * 0.9 + i) * 0.06; b.rotation.z = Math.sin(t * 0.7 + i * 2) * 0.05; }));
    this.add(this.banner(), MAT.prop, start.x - 1.2, start.z, { ry: Math.PI / 2 - 0.25 });
    this.sign('START', start.x - 1.2, start.y + 4.5, start.z, Math.PI / 2 - 0.25, 3.6);
    // Totems bij de jungle-ingang, lantaarns langs de richel en de slotklim
    for (const [x, z, k] of [[5.5, 27.6, 0], [18.5, 30, 1], [38.2, 29.4, 2], [-47, -41, 1]] as const) this.add(P.tikiTotem(k), MAT.prop, x, z, { ry: 0.15 - k * 0.2 });
    const lamp = P.lantern();
    for (const id of [84, 86, 88, 90, 92, 57, 59, 61, 63, 65, 67, 69]) {
      const s = map.samples.find((q) => (q.route ? id >= 83 && q.route === 'richel' && q.t === id - 82 : q.t === id));
      if (s) this.add(lamp, MAT.prop, s.x + s.dz * 2.4, s.z - s.dx * 2.4, { ry: id });
    }
    // Wegwijzers bij splitsingen
    for (const b of map.def.branches) {
      const p = map.positions[b.from], a = map.positions[map.board.tiles[b.from].next[1]], x = p.x + (a.x > p.x ? -2 : 2), z = p.z - 2;
      this.add(this.signpost(), MAT.prop, x, z, { ry: 0.2 });
    }
    // Watervallen
    for (const [x, zFrom, y, w, ry] of [[51, 18, 11.5, 6, -0.3], [-30, -18, 5.2, 4.5, 0], [4, -58, 24, 5, 0.05], [-22, -44, 11.4, 3.5, 0.1]] as const) {
      // Zoek vanaf de voet naar het noorden waar de klif de gewenste hoogte bereikt.
      let z: number = zFrom;
      while (this.terrain.height(x, z) < y && z > zFrom - 26) z -= 0.25;
      const base = Math.max(0, this.terrain.height(x + Math.sin(ry) * 4, z + Math.cos(ry) * 4)), drop = y - base + 0.5;
      const f = makeWaterfall(w, drop); f.position.set(x, y + 0.45, z - 0.6); f.rotation.y = ry; this.scene.add(f);
      this.foam(x + Math.sin(ry) * 3, base + 0.1, z - 0.6 + Math.cos(ry) * 3, w, ry);
    }
    // Finish: sokkel, gouden kokosnoot, poort en stralenkrans
    const px = end.x + 1.2, pz = end.z - 6.2, base = this.add(P.pedestal(), MAT.prop, px, pz);
    this.trophy = this.add(P.goldenCoconut(), MAT.glow, px, pz, { y: base.position.y + 2.3 });
    this.ambient.push((dt, t) => { this.trophy.rotation.y += dt * 0.7; this.trophy.position.y = base.position.y + 2.35 + Math.sin(t * 1.6) * 0.18; });
    this.add(P.finishGate(), MAT.prop, end.x - 0.2, end.z + 0.4, { ry: 0.2, y: end.y - 0.3 });
    this.sign('FINISH', end.x - 0.2 + Math.sin(0.2) * 0.8, end.y + 5.25, end.z + 0.4 + Math.cos(0.2) * 0.8, 0.2, 4.6);
    this.rays(px, base.position.y + 4, pz - 1.4);
    // Vulkaan met lavagloed en rook
    const vy = this.terrain.height(14, -92), lava = new Mesh(new CylinderGeometry(6, 5, 1.2, 20), new MeshBasicMaterial({ color: 0xff7a2a, fog: false }));
    this.add(part(new CylinderGeometry(6.4, 11, 7, 22, 5, true), 0x8a4a48, 0x5a2f44, { wob: 1.1, freq: 0.35 }), MAT.solid, 14, -92, { y: vy + 1.5 });
    lava.position.set(14, vy + 4, -92); this.scene.add(lava);
    const smoke = new InstancedMesh(part(new IcosahedronGeometry(1, 3), 0xd9b8c4, 0xfff4ee, { wob: 0.22 }), new MeshBasicMaterial({ vertexColors: true, fog: false }), 9), o = new Object3D();
    smoke.frustumCulled = false; this.scene.add(smoke);
    this.ambient.push((_, t) => {
      for (let i = 0; i < 9; i++) { const k = (t * 0.055 + i / 9) % 1; o.position.set(14 + k * k * 16 + Math.sin(i * 4) * 1.5, vy + 5 + k * 24, -92); o.scale.setScalar((1.6 + k * 5) * Math.min(1, (1 - k) * 3)); o.updateMatrix(); smoke.setMatrixAt(i, o.matrix); }
      smoke.instanceMatrix.needsUpdate = true;
    });
    // Decor op het menupodium
    this.add(P.palm(5.6, 2.4, 11), MAT.prop, STAGE.x - 7.2, STAGE.z - 1.5, { ry: 0.3 }); this.add(P.palm(4.6, -1.8, 12), MAT.prop, STAGE.x + 7, STAGE.z - 2.6, { ry: -0.4 });
    this.add(P.hibiscus(0xff5d8f, 0xd81f5f, 3), MAT.prop, STAGE.x + 5.6, STAGE.z + 0.5, { s: 1.3 }); this.add(P.rock(5), MAT.prop, STAGE.x + 6.8, STAGE.z + 2, { s: 1.3 }); this.add(P.rock(9), MAT.prop, STAGE.x - 6.3, STAGE.z + 1.6, { s: 0.9 });
  }

  private banner(): BufferGeometry {
    const g: BufferGeometry[] = [];
    for (const s of [-1, 1]) g.push(part(new CylinderGeometry(0.16, 0.24, 5.4, 8, 4), 0x7a4a34, 0xc78d58, { p: [s * 2.9, 2.5, 0], wob: 0.1 }), part(new IcosahedronGeometry(0.34, 2), 0xffb32c, 0xffe27a, { p: [s * 2.9, 5.3, 0] }));
    g.push(part(new CylinderGeometry(0.08, 0.08, 6, 6), 0xb57848, 0xe0b078, { p: [0, 4.95, 0], r: [0, 0, Math.PI / 2] }));
    for (let i = 0; i < 12; i++) { const c = [0xff6b4a, 0xffc53a, 0x2fc4c0, 0xf0477e][i % 4]; g.push(part(new ConeGeometry(0.2, 0.5, 3), c, c, { p: [-2.6 + i * 0.47, 3.75 - Math.sin((i + 0.5) / 12 * Math.PI) * 0.2, 0.02], r: [Math.PI, 0, 0], s: [1, 1, 0.2], sway: 0.05 })); }
    return merge(g);
  }

  private signpost(): BufferGeometry {
    const g = [part(new CylinderGeometry(0.1, 0.15, 2.6, 7), 0x7a4a34, 0xb57848, { p: [0, 1.2, 0], wob: 0.07 })];
    for (const [y, s, c, d] of [[2.15, 1, 0xffc53a, 0xe8952c], [1.55, -1, 0x2fc4c0, 0x168f95]] as const) {
      g.push(part(new CylinderGeometry(0.3, 0.3, 1.3, 4, 1), d, c, { p: [s * 0.3, y, 0.1], r: [0, 0, Math.PI / 2 + s * 0.08], s: [1, 1, 0.32], sharp: true }), part(new ConeGeometry(0.42, 0.5, 4), d, c, { p: [s * 1.15, y + s * s * 0.06, 0.1], r: [0, 0, -s * Math.PI / 2], s: [1, 1, 0.3], sharp: true }));
    }
    return merge(g);
  }

  private sign(text: string, x: number, y: number, z: number, ry: number, w: number) {
    const cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    const g = cv.getContext('2d')!;
    g.font = '96px Chango, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.lineWidth = 22; g.strokeStyle = '#2b1b4d'; g.strokeText(text, 256, 68, 480); g.fillStyle = '#fff4dc'; g.fillText(text, 256, 68, 480);
    const tex = new CanvasTexture(cv); tex.colorSpace = SRGBColorSpace; tex.anisotropy = 4;
    const m = new Mesh(new PlaneGeometry(w, w / 4), new MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.1, side: DoubleSide }));
    m.position.set(x, y, z); m.rotation.y = ry; this.scene.add(m);
  }

  private foam(x: number, y: number, z: number, w: number, ry: number) {
    const n = 12, m = new InstancedMesh(part(new IcosahedronGeometry(1, 2), 0xd4f4f4, 0xffffff, { wob: 0.15 }), new MeshBasicMaterial({ vertexColors: true }), n), o = new Object3D();
    m.position.set(x, y, z); m.rotation.y = ry; m.frustumCulled = false;
    this.ambient.push((_, t) => {
      for (let i = 0; i < n; i++) { const k = (t * 0.7 + i * 0.37) % 1; o.position.set((i / (n - 1) - 0.5) * w * 1.15, Math.sin(k * 3.14) * 0.7, k * 1.5); o.scale.setScalar(0.25 + Math.sin(k * 3.14) * 0.65); o.updateMatrix(); m.setMatrixAt(i, o.matrix); }
      m.instanceMatrix.needsUpdate = true;
    });
    this.scene.add(m);
  }

  private rays(x: number, y: number, z: number) {
    const g: BufferGeometry[] = [];
    for (let i = 0; i < 12; i++) g.push(part(new PlaneGeometry(1.5, 9, 1, 1).translate(0, 4.5, 0).scale(1, 1, 1), 0xffe28a, 0x000000, { r: [0, 0, i / 12 * Math.PI * 2] }));
    const m = new Mesh(merge(g), new MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.32, blending: AdditiveBlending, depthWrite: false, side: DoubleSide, fog: false }));
    m.position.set(x, y, z); this.scene.add(m);
    this.ambient.push((dt) => { m.rotation.z += dt * 0.12; });
  }

  /** Papegaaien in de lucht en springende vissen in de lagune. */
  private buildWildlife() {
    const wing = (s: number) => leaf({ yaw: s > 0 ? -0.2 + Math.PI / 2 * 0 : Math.PI + 0.2, length: 1.1, width: 0.26, droop: 0, rise: 0.1, segments: 5, base: s > 0 ? 0xffc53a : 0xffc53a, tip: 0x2f6fe0 });
    const body = merge([part(new IcosahedronGeometry(1, 2), 0xd62f3b, 0xff6b4a, { s: [0.17, 0.17, 0.42] }), part(new ConeGeometry(0.1, 0.25, 6), 0xffe28a, 0xffb32c, { p: [0, 0.02, 0.5], r: [Math.PI / 2, 0, 0] }), part(new ConeGeometry(0.11, 0.8, 5), 0x2f6fe0, 0xd62f3b, { p: [0, 0, -0.65], r: [Math.PI / 2, 0, 0], s: [1, 1, 0.4] })]);
    for (let i = 0; i < 7; i++) {
      const b = new Group(), wings = [1, -1].map((s) => new Mesh(wing(s), MAT.solid)), cx = [-30, -10, 15, 40, -35, 0, 20][i], cz = [48, 30, 30, 10, -8, -35, -45][i], rad = 9 + i * 2.2;
      b.add(new Mesh(body, MAT.solid), ...wings); b.scale.setScalar(1.15); this.scene.add(b);
      this.ambient.push((_, t) => {
        const a = t * (0.22 + i * 0.012) + i * 2; b.position.set(cx + Math.cos(a) * rad, 12 + i % 3 * 3 + Math.sin(t * 0.7 + i) * 1.2 + (cz < -20 ? 9 : 0), cz + Math.sin(a) * rad * 0.7);
        b.rotation.set(0, -a, -0.3); const f = Math.sin(t * 9 + i) * Math.max(0.15, Math.sin(t * 0.8 + i)); wings.forEach((w, k) => { w.rotation.z = (k ? -1 : 1) * f * 0.8; });
      });
    }
    const fish = merge([part(new IcosahedronGeometry(1, 2), 0xffe28a, 0xff8a3c, { s: [0.2, 0.28, 0.5] }), part(new ConeGeometry(0.26, 0.36, 5), 0xff6b4a, 0xffb32c, { p: [0, 0, -0.58], r: [Math.PI / 2, 0, 0], s: [0.3, 1, 1] })]);
    [[-18, 62], [-41, 57], [-28, 3], [46, 9], [-8, 50], [-58, -8]].forEach(([x, z], i) => {
      const f = this.add(fish, MAT.solid, x, z, { y: -2 });
      this.ambient.push((_, t) => { const k = ((t * 0.55 + i * 1.7) % 4); f.visible = k < 1; f.position.set(x + k * 3.4, Math.sin(k * Math.PI) * 2.4 - 0.4, z); f.rotation.set(Math.cos(k * Math.PI) * -1.1, Math.PI / 2, 0, 'YXZ'); });
    });
  }

  /** Kaartweergave: groter schaduwbereik zodat de hele archipel is belicht. */
  setOverview(on: boolean) {
    const c = this.sun.shadow.camera, r = on ? 105 : 36;
    c.left = c.bottom = -r; c.right = c.top = r; c.far = on ? 260 : 170;
    c.updateProjectionMatrix();
    this.reach = on ? 1.7 : 1;
  }
  private reach = 1;

  /** `focus` stuurt de schaduwkaart mee met de camera. */
  update(dt: number, time: number, focus: Vector3) {
    shared.uTime.value = time;
    this.sun.intensity = 3.5 - this.dim * 2.1; this.hemi.intensity = 1.75 - this.dim * 0.65;
    this.sky.update(time);
    for (const fn of this.ambient) fn(dt, time);
    const snap = 2, x = Math.round(focus.x / snap) * snap, z = Math.round(focus.z / snap) * snap;
    this.sun.target.position.set(x, focus.y, z);
    this.sun.position.set(x - 34 * this.reach, focus.y + 62 * this.reach, z + 30 * this.reach);
  }
}
