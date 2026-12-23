// Maakt een Meshy-export (80+ MB) klein genoeg voor het web (< 1 MB). Haal hem eerst door free-arms.py.
// De benodigde pakketten horen niet bij het spel; installeer ze los:
//   npm i --no-save @gltf-transform/core @gltf-transform/functions @gltf-transform/extensions meshoptimizer sharp
//   python3 tools/free-arms.py export.glb los.glb
//   node tools/optimize-character.mjs los.glb src/assets/characters/naam.glb
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshoptCompression } from '@gltf-transform/extensions';
import { dedup, prune, resample, weld, simplify, textureCompress, reorder, quantize } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const [,, src, dst] = process.argv;
const doc = await io.read(src);

// Metaal/ruwheid is niet nodig: het spel gebruikt één klei-achtig toonmateriaal.
for (const m of doc.getRoot().listMaterials()) m.setMetallicRoughnessTexture(null);
await doc.transform(
  weld(), simplify({ simplifier: MeshoptSimplifier, ratio: 0.55, error: 0.002 }), resample(), dedup(), prune(),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /baseColor/, resize: [1024, 1152], quality: 88 }),
  textureCompress({ encoder: sharp, targetFormat: 'webp', slots: /normal/, resize: [1024, 1152], quality: 82 }),
  // Posities blijven in meters (float), zodat de shader vleugels en voelsprieten op hoogte kan vinden.
  reorder({ encoder: MeshoptEncoder }), quantize({ pattern: /^(NORMAL|TEXCOORD|JOINTS|WEIGHTS)/ }));
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(dst, doc);
