import { AdditiveBlending, BufferGeometry, DoubleSide, DynamicDrawUsage, Float32BufferAttribute, InstancedMesh, Mesh, Object3D, PlaneGeometry, ShaderMaterial, type BufferGeometry as Geometry } from 'three';
import { smoothstep } from '../core/noise';
import { reducedMotion } from '../core/settings';
import { merge, placed } from './geo';
import type { Kit } from './kit';
import { GLSL_NOISE, shared } from './materials';
import { PORCELAIN } from './models/craft';
import { balloon, dolphin, hammock, LIGHT_Y, lighthouse, sandcastle, spout, treasure, waterLily, whale } from './models/scenery';

/** Vaste blikvangers: [x, z, vrije straal]. Het strooiwerk houdt hier afstand, en ze staan nooit tussen camera en pad. */
export const SPOTS = { tower: [8, 58, 5], castle: [-6.8, 42.7, 3.4], chest: [-25.5, 40.7, 2.2], hammock: [-43.6, 27.6, 3.4] } as const;
const OUT = '\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n';

/** Blikvangers op de lege plekken van de kaart: aan land vast, op en boven het water langzaam in beweging. */
export function buildSetPieces(kit: Kit) {
  const { scene, terrain } = kit, o = new Object3D(), h = (x: number, z: number) => terrain.height(x, z);
  const land = (g: Geometry, [x, z]: readonly [number, number, number], ry: number, s = 1, sink = 0.05) => placed(g, [x, h(x, z) - sink, z], ry, s);
  const fixed = new Mesh(merge([land(lighthouse(), SPOTS.tower, 0.1, 1, 0.2), land(sandcastle(), SPOTS.castle, 0.2, 0.95), land(treasure(), SPOTS.chest, 0.45, 0.88, 0.1), land(hammock(), SPOTS.hammock, 0.12, 1)]), PORCELAIN);
  fixed.castShadow = fixed.receiveShadow = true; scene.add(fixed);

  // Lichtbundel van de vuurtoren
  const [tx, tz] = SPOTS.tower, beam = lightBeam(); beam.position.set(tx, h(tx, tz) - 0.2 + LIGHT_Y, tz); scene.add(beam);
  /** Bij verminderde beweging staan alle blikvangers stil in een nette houding. */
  const calm = (time: number) => (reducedMotion() ? 3 : time);
  kit.animate((_, time) => { beam.rotation.y = calm(time) * 0.35; });

  // Luchtballonnen aan de randen, waar ze op de kaart alleen water bedekken
  const float = new InstancedMesh(balloon(), PORCELAIN, 2), skies = [[-77, 19, 22, 1.5], [52, 30, -44, 1.7]] as const;
  float.instanceMatrix.setUsage(DynamicDrawUsage); float.frustumCulled = false; scene.add(float);

  // Waterlelies in de luwe baaien
  const pads = [[-23, -14, 1.1], [-20.5, -15.5, 0.8], [-25.5, -16, 0.9], [-9.5, -20, 1.0], [-12, -21.5, 0.75], [-38.5, -17.5, 0.9], [-40.5, -19, 0.7], [-25.5, 47, 0.85], [-23, 48.3, 0.7], [-1.5, 24, 0.9], [-28.5, 2.4, 0.8], [-31, 3.6, 0.65], [30, 12, 0.9], [27.6, 13.2, 0.7]] as const;
  const lilies = new InstancedMesh(waterLily(), PORCELAIN, pads.length); lilies.instanceMatrix.setUsage(DynamicDrawUsage); lilies.frustumCulled = false; scene.add(lilies);

  // Walvis die rustig rondjes zwemt in de grote lagune en af en toe spuit
  const body = new Mesh(whale(), PORCELAIN), jet = new Mesh(spout(), PORCELAIN), ring = foam(); jet.position.set(0.75, 1.12, 0); body.add(jet); scene.add(body, ring);
  body.castShadow = false;

  // Dolfijnen: twee groepjes die om de beurt een boog springen
  const pods = [[-74, -34, 0], [-74, -34, 0.5], [-74, -34, 0.9], [42, 70, 0.2], [42, 70, 0.75]] as const, school = new InstancedMesh(dolphin(), PORCELAIN, pods.length);
  school.instanceMatrix.setUsage(DynamicDrawUsage); school.frustumCulled = false; scene.add(school);

  kit.animate((_, time) => {
    const t = calm(time);
    skies.forEach(([x, y, z, s], i) => {
      o.position.set(x + Math.sin(t * 0.11 + i * 3) * 3, y + Math.sin(t * 0.35 + i * 2) * 0.7, z + Math.cos(t * 0.09 + i) * 2.5);
      o.rotation.set(Math.sin(t * 0.4 + i) * 0.03, t * 0.06 + i, Math.cos(t * 0.33 + i) * 0.03); o.scale.setScalar(s); o.updateMatrix(); float.setMatrixAt(i, o.matrix);
    });
    float.instanceMatrix.needsUpdate = true;
    pads.forEach(([x, z, s], i) => {
      o.position.set(x + Math.sin(t * 0.3 + i) * 0.12, 0.02 + Math.sin(t * 0.9 + i * 1.7) * 0.03, z + Math.cos(t * 0.26 + i) * 0.12); o.rotation.set(Math.sin(t * 0.8 + i) * 0.03, i * 1.9 + Math.sin(t * 0.2 + i) * 0.15, 0); o.scale.setScalar(s); o.updateMatrix(); lilies.setMatrixAt(i, o.matrix);
    });
    lilies.instanceMatrix.needsUpdate = true;

    const w = t * 0.09, k = t % 15 / 15, dive = Math.sin(t * 0.42);
    body.position.set(-7 + Math.cos(w) * 7, -0.12 + dive * 0.16, 16 + Math.sin(w) * 2.2);
    body.rotation.set(0, Math.atan2(-Math.cos(w) * 2.2, -Math.sin(w) * 7), Math.cos(t * 0.42) * 0.07, 'YXZ');
    const up = smoothstep(0.02, 0.08, k) * smoothstep(0.34, 0.24, k); jet.visible = up > 0.01; jet.scale.set(0.7 + up * 0.3 + Math.sin(t * 9) * 0.03, up * (1 + Math.sin(t * 7) * 0.05), 0.7 + up * 0.3);
    ring.position.set(body.position.x, 0.06, body.position.z); ring.rotation.y = body.rotation.y;

    pods.forEach(([x, z, lag], i) => {
      // Elke dolfijn volgt een cirkel; tweemaal per ronde springt hij, de rest zwemt hij onder water
      const q = t * 0.16 + lag * 0.42 + i * 0.05, a = q * Math.PI * 2 / 3, j = (q * 3) % 1, r = 6 + (i % 2) * 1.2, leap = j < 0.42 ? j / 0.42 : -1;
      o.position.set(x + Math.cos(a) * r, leap < 0 ? -4 : Math.sin(leap * Math.PI) * 2.5 - 0.9, z + Math.sin(a) * r);
      o.rotation.set(0, Math.atan2(-Math.cos(a), -Math.sin(a)), leap < 0 ? 0 : Math.cos(leap * Math.PI) * 0.95, 'YXZ'); o.scale.setScalar(1.35); o.updateMatrix(); school.setMatrixAt(i, o.matrix);
    });
    school.instanceMatrix.needsUpdate = true;
  });
}

/** Twee tegenover elkaar liggende lichtbundels die naar het eind toe oplossen. */
function lightBeam(): Mesh {
  const pos: number[] = [], look: number[] = [], idx: number[] = [];
  for (const s of [-1, 1]) for (const tilt of [0, 1]) {
    const b = pos.length / 3;
    for (const [x, w] of [[0.5, 0.35], [26, 4.2]]) for (const k of [-1, 1]) { pos.push(s * x, tilt ? k * w * 0.7 : 0, tilt ? 0 : k * w); look.push(k, x / 26); }
    idx.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
  }
  const g = new BufferGeometry(); g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('look', new Float32BufferAttribute(look, 2)); g.setIndex(idx);
  const m = new Mesh(g, new ShaderMaterial({
    transparent: true, depthWrite: false, side: DoubleSide, blending: AdditiveBlending,
    vertexShader: 'attribute vec2 look; varying vec3 vL; void main(){ vec4 v=modelViewMatrix*vec4(position,1.); vL=vec3(look,-v.z); gl_Position=projectionMatrix*v; }',
    // Vlak bij de camera lost de bundel op, zodat hij nooit over het pad heen schijnt
    fragmentShader: `varying vec3 vL; void main(){ float a=smoothstep(28.,60.,vL.z)*pow(max(0.,1.-vL.x*vL.x),1.6)*pow(1.-vL.y,1.7)*.085; gl_FragColor=vec4(vec3(1.,.96,.86)*a,1.);${OUT}}`,
  }));
  m.renderOrder = 4; m.frustumCulled = false;
  return m;
}

/** Schuimkraag op de waterlijn van de walvis. */
function foam(): Mesh {
  const m = new Mesh(new PlaneGeometry(9.4, 5).rotateX(-Math.PI / 2), new ShaderMaterial({
    transparent: true, depthWrite: false, uniforms: { uTime: shared.uTime },
    vertexShader: 'varying vec2 vQ; void main(){ vQ=uv*2.-1.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec2 vQ; uniform float uTime; ${GLSL_NOISE}
      void main(){ float r=length(vQ), n=vn(vQ*vec2(9.,5.)+uTime*.5)*.6+vn(vQ*vec2(17.,9.)-uTime*.4)*.4;
        float e=smoothstep(.56,.66,r+n*.12)*(1.-smoothstep(.70,.80,r+n*.2)), wave=smoothstep(.06,.0,abs(fract(r*1.6-uTime*.22)-.5))*smoothstep(1.,.7,r)*smoothstep(.6,.8,r)*.5;
        gl_FragColor=vec4(1.,.99,.96,max(e*.9,wave));${OUT}}`,
  }));
  m.renderOrder = 2;
  return m;
}
