import { SkinnedMesh, Vector3, Vector4, type Bone, type MeshToonMaterial, type Texture } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { clone } from 'three/addons/utils/SkeletonUtils.js';
import { clay } from '../world/materials';
import { FACE_NORMAL, FACE_PARS, FACE_VERTEX, faceGLSL, FacePhoto, type FaceUniforms } from './face';
import { viewer } from './gaze';
import { measure, type Template } from './rig';
import { ROSTER, type CharacterDef, type Flex } from './roster';

const templates = new Map<string, Template>(), photos = new Map<string, FacePhoto>();

const FLEX: Record<Flex, string> = {
  bubbles: `{ float w = step(1.63,position.y) * step(.19,position.x); float k = floor(position.x*14.); transformed.y += (sin(uLife*1.6+k)*.018 + uBend.z*.7) * w; transformed.x += (cos(uLife*1.3+k)*.012 + uBend.x*.6) * w; }`,
  top: `{ float w = smoothstep(1.66,1.9,position.y); transformed.x += uBend.x * w; transformed.z += uBend.y * w; transformed.y += uBend.z * .35 * w; }`,
};

/** Zwaai van de losse onderdelen per exemplaar: opzij, naar voren, omhoog. */
export interface FlexUniforms { uLife: { value: number }; uBend: { value: Vector3 } }

/** De textuur is wat donker en grijzig: iets meer licht in het midden en vollere kleuren. */
const PAINT = `{ float y = max(dot(diffuseColor.rgb, vec3(.3, .59, .11)), 1e-4); diffuseColor.rgb = max(mix(vec3(y), diffuseColor.rgb, 1.1), 0.) * pow(y, -.06); }`;
/** Zacht licht van schuin boven de camera, alleen voor de helden: zo blijven ze helder en rond, ook met de zon in hun rug. */
const LAMP = `{ vec3 lamp = normalize(normalize(vViewPosition) + .75 * (viewMatrix * vec4(0., 1., 0., 0.)).xyz); float soft = .5 + .5 * dot(normal, lamp);
  reflectedLight.indirectDiffuse += diffuseColor.rgb * mix(-.1, .56, soft * soft); }`;
/** Slagschaduw van wat vlak voor hem zit, ook van zijn eigen lijf, vangt een held niet: op een gezicht worden dat vlekken. */
const UNSPOTTED = `#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
  { mat4 m = directionalShadowMatrix[0]; vDirectionalShadowCoord[0].z -= 1.4 * length(vec3(m[0].z, m[1].z, m[2].z)); }
#endif`;

function material(def: CharacterDef, map: Texture, normalMap: Texture | null): MeshToonMaterial {
  map.anisotropy = 8;
  const m = clay({ rim: 0.55, glow: 0.34, textured: true, colorGLSL: faceGLSL(def.face), attributesGLSL: { vertex: `uniform float uLife; uniform vec3 uBend; ${FACE_VERTEX.pars}`, assign: FACE_VERTEX.assign + def.flex.map((f) => FLEX[f]).join('\n'), fragment: FACE_PARS } });
  m.map = map; m.normalMap = normalMap; m.normalScale.setScalar(0.42);
  const base = m.onBeforeCompile, after = (src: string, chunk: string, code: string) => src.replace(`#include <${chunk}>`, `#include <${chunk}>\n${code}`);
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    s.vertexShader = after(s.vertexShader, 'shadowmap_vertex', UNSPOTTED);
    s.fragmentShader = after(after(after(s.fragmentShader, 'normal_fragment_maps', FACE_NORMAL), 'alphamap_fragment', PAINT), 'aomap_fragment', LAMP);
  };
  return m;
}

/** Laadt alle modellen vooraf, zodat menu en wedstrijd meteen personages kunnen neerzetten. */
export async function loadCharacters() {
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  await Promise.all(ROSTER.map(async (def) => {
    const gltf = await loader.loadAsync(def.model);
    const bones: Bone[] = []; let skin: SkinnedMesh | null = null;
    gltf.scene.updateMatrixWorld(true);
    gltf.scene.traverse((o) => {
      if ((o as Bone).isBone) bones.push(o as Bone);
      if (!(o instanceof SkinnedMesh)) return;
      skin = o;
      const old = o.material;
      o.material = material(def, old.map, old.normalMap);
      old.dispose();
      photos.set(def.id, new FacePhoto(o.geometry, old.map, def.face.lid));
    });
    if (skin) templates.set(def.id, measure(gltf.scene, skin, bones, def));
  }));
}

/** Nieuw exemplaar: eigen skelet en materiaal, gedeelde geometrie en texturen. */
export function spawn(def: CharacterDef) {
  const template = templates.get(def.id);
  if (!template) throw new Error(`Model van ${def.name} is nog niet geladen`);
  const model = clone(template.scene), flex: FlexUniforms = { uLife: { value: 0 }, uBend: { value: new Vector3() } };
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
    o.onBeforeRender = (gl, _scene, camera) => { photo.take(gl); viewer.setFromMatrixPosition(camera.matrixWorld); };
    owned.push(m, o.skeleton);
  });
  return { template, model, bones, flex, face, dispose: () => owned.forEach((o) => o.dispose()) };
}
