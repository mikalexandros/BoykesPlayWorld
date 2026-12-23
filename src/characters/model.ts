import { Bone, Quaternion, SkinnedMesh, Vector3, Vector4, type AnimationClip, type Interpolant, type KeyframeTrack, type MeshToonMaterial, type Object3D, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { clay } from '../world/materials';
import { FACE_NORMAL, FACE_PARS, FACE_VERTEX, faceGLSL, FacePhoto, type FaceUniforms } from './face';
import { BONES, PAIRED, POSES, type Joint, type PoseDef, type PoseName } from './poses';
import { ROSTER, type CharacterDef, type Flex } from './roster';

/** Een houding in botruimte: per bot een draaiing (null = blijft zoals hij was) en de verschuiving van de heup. */
interface Pose { rotations: (Quaternion | null)[]; hipDrop: number | null }
interface Gait { duration: number; rotations: (Interpolant | null)[]; hips: Interpolant | null }

/** Alles wat exemplaren van hetzelfde personage delen. */
export interface Template {
  scene: Object3D;
  names: string[];
  rest: Quaternion[];
  /** Stand van de ouder in rust, om draaiingen rond de assen van het personage om te rekenen naar het bot. */
  parent: Quaternion[];
  joints: Record<Joint, number>;
  hips: number; restHips: Vector3;
  poses: Record<PoseName, Pose>;
  walk: Gait; run: Gait;
}
const templates = new Map<string, Template>(), photos = new Map<string, FacePhoto>();

const FLEX: Record<Flex, string> = {
  wings: `{ float w = smoothstep(.3,.5,abs(position.x)) * smoothstep(-.12,-.17,position.z) * smoothstep(.62,.72,position.y);
    float r = abs(position.x) - .3, a = uFlap * w; transformed.x -= sign(position.x) * r * (1. - cos(a)); transformed.z -= r * sin(a); }`,
  tail: `{ float w = smoothstep(-.22,-.46,position.z) * smoothstep(.62,.42,position.y); transformed.x += (sin(uLife*2.6)*.09 + uBend.x*.5) * w; transformed.y += uBend.z * .4 * w; }`,
  gills: `{ float w = smoothstep(.46,.67,abs(position.x)) * smoothstep(1.15,1.25,position.y); transformed.y += (sin(uLife*2.2 + position.y*7.)*.03 + uBend.z*.5) * w; transformed.z += sin(uLife*1.7 + position.y*5.)*.035 * w; }`,
  bubbles: `{ float w = step(1.63,position.y) * step(.19,position.x); float k = floor(position.x*14.); transformed.y += (sin(uLife*2.+k)*.03 + uBend.z*.7) * w; transformed.x += (cos(uLife*1.6+k)*.02 + uBend.x*.6) * w; }`,
  top: `{ float w = smoothstep(1.66,1.9,position.y); transformed.x += (sin(uLife*2.3)*.025 + uBend.x) * w; transformed.z += (cos(uLife*1.9)*.02 + uBend.y) * w; transformed.y += uBend.z * .35 * w; }`,
};

/** Bewegende onderdelen per exemplaar. */
export interface FlexUniforms { uFlap: { value: number }; uLife: { value: number }; uBend: { value: Vector3 } }

function readGait(clip: AnimationClip, names: string[], hips: number): Gait {
  // `createInterpolant` hoort bij three, maar ontbreekt in de typedefinities.
  const find = (name: string) => (clip.tracks.find((t) => t.name === name) as (KeyframeTrack & { createInterpolant(): Interpolant }) | undefined)?.createInterpolant() ?? null;
  return { duration: clip.duration, rotations: names.map((n) => find(`${n}.quaternion`)), hips: find(`${names[hips]}.position`) };
}

function buildTemplate(scene: Object3D, clips: AnimationClip[]): Template {
  scene.updateMatrixWorld(true);
  const bones: Bone[] = [];
  scene.traverse((o) => { if ((o as Bone).isBone) bones.push(o as Bone); });
  const names = bones.map((b) => b.name), index = (n: string) => { const i = names.indexOf(`mixamorig${n}`); if (i < 0) throw new Error(`Bot ${n} ontbreekt in het skelet`); return i; };
  const joints = Object.fromEntries(Object.entries(BONES).map(([j, n]) => [j, index(n)])) as Record<Joint, number>;
  const rest = bones.map((b) => b.quaternion.clone()), parent = bones.map((b) => b.parent!.getWorldQuaternion(new Quaternion()));
  const hips = index('Hips'), restHips = bones[hips].position.clone();
  const feet = [bones[joints.footL], bones[joints.footR]], sole = () => { scene.updateMatrixWorld(true); return Math.min(...feet.map((f) => new Vector3().setFromMatrixPosition(f.matrixWorld).y)); };
  const floor = sole();

  const compile = (def: PoseDef): Pose => {
    const rotations: (Quaternion | null)[] = bones.map(() => null), delta = new Quaternion(), axis = new Vector3();
    const set = (j: Joint, [x, y, z]: [number, number, number]) => {
      const i = joints[j]; delta.identity();
      for (const [ax, angle] of [[[1, 0, 0], x], [[0, 1, 0], y], [[0, 0, 1], z]] as const) delta.premultiply(new Quaternion().setFromAxisAngle(axis.set(...ax as [number, number, number]), angle));
      rotations[i] = parent[i].clone().invert().multiply(delta).multiply(parent[i]).multiply(rest[i]);
    };
    for (const p of PAIRED) { const a = def[p]; if (a) { set(`${p}L`, a); set(`${p}R`, [a[0], -a[1], -a[2]]); } }
    for (const j of Object.keys(BONES) as Joint[]) { const a = def[j]; if (a) set(j, a); }
    let hipDrop: number | null = null;
    if (def.grounded) {
      bones.forEach((b, i) => b.quaternion.copy(rotations[i] ?? rest[i]));
      hipDrop = floor - sole();
      bones.forEach((b, i) => b.quaternion.copy(rest[i]));
    }
    return { rotations, hipDrop };
  };
  const poses = Object.fromEntries(Object.entries(POSES).map(([k, d]) => [k, compile(d)])) as Record<PoseName, Pose>;
  const clip = (n: string) => { const c = clips.find((a) => a.name === n); if (!c) throw new Error(`Animatie ${n} ontbreekt`); return readGait(c, names, hips); };
  scene.updateMatrixWorld(true);
  return { scene, names, rest, parent, joints, hips, restHips, poses, walk: clip('Walking'), run: clip('Running') };
}

function material(def: CharacterDef, map: Texture, normalMap: Texture | null): MeshToonMaterial {
  map.anisotropy = 8;
  const m = clay({ rim: 0.55, glow: 0.34, textured: true, colorGLSL: faceGLSL(def.face), attributesGLSL: { vertex: `uniform float uFlap; uniform float uLife; uniform vec3 uBend; ${FACE_VERTEX.pars}`, assign: FACE_VERTEX.assign + def.flex.map((f) => FLEX[f]).join('\n'), fragment: FACE_PARS } });
  m.map = map; m.normalMap = normalMap;
  const base = m.onBeforeCompile;
  m.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${FACE_NORMAL}`); };
  return m;
}

/** Laadt alle modellen vooraf, zodat menu en wedstrijd meteen personages kunnen neerzetten. */
export async function loadCharacters() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(ROSTER.map(async (def) => {
    const gltf = await loader.loadAsync(def.model);
    gltf.scene.traverse((o) => {
      if (!(o instanceof SkinnedMesh)) return;
      const old = o.material;
      o.material = material(def, old.map, old.normalMap);
      old.dispose();
      photos.set(def.id, new FacePhoto(o.geometry, old.map, def.face.lid));
    });
    templates.set(def.id, buildTemplate(gltf.scene, gltf.animations));
  }));
}

/** Nieuw exemplaar: eigen skelet en materiaal, gedeelde geometrie en texturen. */
export function spawn(def: CharacterDef) {
  const template = templates.get(def.id);
  if (!template) throw new Error(`Model van ${def.name} is nog niet geladen`);
  const model = clone(template.scene), flex: FlexUniforms = { uFlap: { value: 0 }, uLife: { value: 0 }, uBend: { value: new Vector3() } };
  const photo = photos.get(def.id)!, face: FaceUniforms = { uFace: { value: photo.texture }, uLids: { value: new Vector4(0, 0, 0, 0) }, uGaze: { value: new Vector4(0, 0, 0, 0) }, uLips: { value: new Vector4(0, 0, 0, 0) } };
  const bones = template.names.map((n) => model.getObjectByName(n) as Bone), owned: { dispose(): void }[] = [];
  model.traverse((o) => {
    if (!(o instanceof SkinnedMesh)) return;
    const src = o.material as MeshToonMaterial, m = src.clone();
    m.onBeforeCompile = (s, r) => { src.onBeforeCompile(s, r); Object.assign(s.uniforms, flex, face); };
    m.customProgramCacheKey = src.customProgramCacheKey;
    o.material = m; o.castShadow = o.receiveShadow = true;
    // De houding verandert voortdurend; de vaste omhullende van het model klopt dan niet.
    o.frustumCulled = false;
    o.onBeforeRender = (gl) => photo.take(gl);
    owned.push(m, o.skeleton);
  });
  return { template, model, bones, flex, face, dispose: () => owned.forEach((o) => o.dispose()) };
}
