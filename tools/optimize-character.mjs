// Maakt een Meshy-export (80+ MB) klein genoeg voor het web (< 1 MB) en herstelt de koppeling van de armen.
// De benodigde pakketten horen niet bij het spel; installeer ze los:
//   npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
//   node tools/optimize-character.mjs export.glb src/assets/characters/naam.glb [marge]
// `marge`: hoe ver binnen de pols nog bij de hand hoort. Gebruikt: ember, dollie en buzz 0.09, sprout 0.14.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld, simplify, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [,, src, dst] = process.argv;
const doc = await io.read(src);

/**
 * De automatische rig koppelt ook jaszomen, riemen en slangen naast de arm aan de arm. Gaat die omhoog, dan rekken ze mee.
 * Hoe verder een punt van de armlijn (schouder, elleboog, pols, vingers) ligt, hoe meer het daarom aan de romp vastzit.
 */
function releaseFromArms(margin = 0.09, inner = 0.12, outer = 0.19) {
  const smooth = (a, b, v) => { const u = Math.min(1, Math.max(0, (v - a) / (b - a))); return u * u * (3 - 2 * u); };
  const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a.reduce((s, v, i) => s + v * b[i], 0), at = (n) => n.getWorldTranslation();
  for (const node of doc.getRoot().listNodes()) {
    const skin = node.getSkin();
    if (!skin) continue;
    const joints = skin.listJoints(), find = (n) => joints.findIndex((j) => j.getName() === `mixamorig:${n}`), torso = find('Spine1');
    const arms = ['Left', 'Right'].map((side) => {
      const [a, b, c] = ['Arm', 'ForeArm', 'Hand'].map((n) => at(joints[find(side + n)])), d = sub(c, b), len = Math.hypot(...d);
      return { elbow: b[1], wrist: Math.abs(c[0]), bones: new Set(joints.flatMap((j, i) => (new RegExp(`:${side}(Arm|ForeArm|Hand)`).test(j.getName()) ? [i] : []))), line: [[a, b], [b, c], [c, c.map((v, i) => v + d[i] / len * 0.25)]] };
    });
    for (const p of node.getMesh().listPrimitives()) {
      const P = p.getAttribute('POSITION'), J = p.getAttribute('JOINTS_0'), W = p.getAttribute('WEIGHTS_0');
      for (let i = 0; i < P.getCount(); i++) {
        const q = P.getElement(i, []), j = J.getElement(i, []), w = W.getElement(i, []);
        for (const arm of arms) {
          const dist = Math.min(...arm.line.map(([a, b]) => { const ab = sub(b, a), t = Math.min(1, Math.max(0, dot(sub(q, a), ab) / dot(ab, ab))); return Math.hypot(...sub(q, a.map((v, k) => v + ab[k] * t))); }));
          // Duim en vingers steken ver uit, maar horen wel bij de hand: alles buiten de pols blijft vast.
          const hand = q[1] < arm.elbow ? smooth(arm.wrist - margin, arm.wrist - margin + 0.05, Math.abs(q[0])) : 0, free = smooth(inner, outer, dist) * (1 - hand);
          let moved = 0;
          j.forEach((b, k) => { if (arm.bones.has(b)) { moved += w[k] * free; w[k] *= 1 - free; } });
          if (!moved) continue;
          let slot = j.findIndex((b, k) => b === torso && w[k] > 0);
          if (slot < 0) { slot = w.indexOf(Math.min(...w)); moved += w[slot]; w[slot] = 0; j[slot] = torso; }
          w[slot] += moved;
        }
        J.setElement(i, j); W.setElement(i, w);
      }
    }
  }
}
releaseFromArms(...process.argv.slice(4).map(Number));

// Metaal/ruwheid is niet nodig: het spel gebruikt één klei-achtig toonmateriaal.
for (const m of doc.getRoot().listMaterials()) m.setMetallicRoughnessTexture(null);
await doc.transform(
  weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.002 }), resample(), dedup(), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor/, resize: [1024, 1024], quality: 88 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, resize: [1024, 1024], quality: 82 }),
  // Posities blijven in meters (float), zodat de shader vleugels en voelsprieten op hoogte kan vinden.
  reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)/ }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, doc);
