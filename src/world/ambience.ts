import { AdditiveBlending, BufferGeometry, Color, DynamicDrawUsage, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Mesh, Object3D, Points, ShaderMaterial, Vector3 } from 'three';
import { clamp, lerp } from '../core/noise';
import { makeRandom } from '../core/rng';
import { reducedMotion } from '../core/settings';
import type { Kit } from './kit';
import { clay, MAT, shared, sized } from './materials';
import { ORANGE, RED, shade, TEAL, WHITE, YELLOW } from './props';
import { Sculpt, V } from './sculpt';

const flat = (hex: number) => { const c = new Color(hex); return () => c; };

/** Vuurvliegjes: een paar per plek, in groepjes, en alleen als het donker is. Elk brandt even, dooft, en wacht dan een tijd. */
function fireflies(kit: Kit): Points {
  const r = makeRandom(63), pos: number[] = [], look: number[] = [];
  let next = 0; for (const s of kit.map.samples) {
    if ((s.region !== 'grot' && s.region !== 'top' && s.region !== 'jungle') || next-- > 0) continue;
    next = 9; const side = r() > 0.5 ? 1 : -1;
    for (let i = 0; i < 3; i++) { const off = side * (2.4 + r() * 2.4), x = s.x - s.dz * off + s.dx * (i - 1) * 1.3, z = s.z + s.dx * off + s.dz * (i - 1) * 1.3; pos.push(x, Math.max(kit.terrain.height(x, z), s.y - 1) + 0.7 + r() * 1.4, z); look.push(s.region === 'grot' ? 1 : 0, r()); }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(pos, 3)); g.setAttribute('look', new Float32BufferAttribute(look, 2));
  return sized(new Points(g, new ShaderMaterial({
    transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uTime: shared.uTime, uHalf: shared.uHalf, uDusk: shared.uDusk },
    vertexShader: /* glsl */ `attribute vec2 look; uniform float uTime, uHalf, uDusk; varying float vA; varying vec3 vC;
      void main(){ float t = uTime*(.5+look.y*.3) + look.y*60.;
        vec3 w = position + vec3(sin(t)*.6, sin(t*1.3)*.3, cos(t*.8)*.6); vec4 mv = viewMatrix*vec4(w,1.); gl_Position = projectionMatrix*mv;
        vA = smoothstep(.1,.7,sin(t*1.4)) * smoothstep(80.,45.,-mv.z) * max(look.x, smoothstep(.45,.85,uDusk)); vC = mix(vec3(1.,.80,.34), vec3(.45,.95,1.), look.x);
        gl_PointSize = vA > .01 ? .7 * projectionMatrix[1][1] * uHalf / max(-mv.z, 1.) : 0.; }`,
    fragmentShader: /* glsl */ `varying float vA; varying vec3 vC;
      void main(){ float d = length(gl_PointCoord*2.-1.), a = (exp(-d*d*7.)*.4 + smoothstep(.26,.2,d)) * smoothstep(1.,.6,d) * vA; if (a < .004) discard;
        gl_FragColor = vec4(mix(vC, vec3(1.), smoothstep(.2,.02,d)*.5), a);
        #include <tonemapping_fragment>
        #include <colorspace_fragment> }`,
  })));
}

/** Waar de vlinders wonen: naast deze vakjes, aan deze kant van het pad, in een pol bloemen van deze kleur. */
const PATCHES: readonly (readonly [tile: number, side: number, petals: number, wings: number])[] = [[5, -1, WHITE, ORANGE], [17, 1, RED, YELLOW], [42, 1, YELLOW, 0x71b2e8], [54, -1, WHITE, RED], [63, 1, YELLOW, TEAL]];

/** Pollen van vijf dikke bloemen, met drie vlinders die om de beurt van bloem wisselen en verder gewoon zitten. */
function butterflies(kit: Kit) {
  const beds = new Sculpt(), wing = new Sculpt(), n = PATCHES.length * 3, fold = new InstancedBufferAttribute(new Float32Array(n), 1), leaf = flat(shade(0x4f9c5d, 0.92)), heart = flat(0xf7efe0);
  wing.blob(V(0, 0, 0), [0.035, 0.035, 0.17], flat(0x2e3b51), { n: 5, m: 7 });
  for (const s of [-1, 1]) { wing.blob(V(s * 0.21, 0, 0.1), [0.2, 0.022, 0.17], flat(0xffffff), { n: 4, m: 11, sway: 1 }); wing.blob(V(s * 0.16, 0, -0.13), [0.14, 0.022, 0.13], flat(0xd9d9d9), { n: 4, m: 10, sway: 1 }); wing.blob(V(s * 0.25, 0.012, 0.12), [0.07, 0.02, 0.065], flat(0xfcf9f5), { n: 3, m: 8, sway: 1 }); }
  // De vleugels vangen altijd licht van boven, ook dichtgevouwen: dan houden ze hun eigen kleur
  const geo = wing.build(), { sway, normal } = geo.attributes; for (let i = 0; i < sway.count; i++) if (sway.getX(i)) normal.setXYZ(i, 0, 1, 0);
  fold.setUsage(DynamicDrawUsage); geo.setAttribute('fold', fold);
  const flies = new InstancedMesh(geo, clay({ rim: 0.2, attributesGLSL: { vertex: 'attribute float sway, fold;', fragment: '', assign: 'if (sway > .5) transformed = vec3(position.x*cos(fold), position.y+abs(position.x)*sin(fold), position.z);' } }), n); flies.frustumCulled = false; flies.instanceMatrix.setUsage(DynamicDrawUsage);
  const swarm = PATCHES.flatMap(([tile, side, petals, hue], k) => {
    const p = kit.map.positions[tile], yaw = kit.tileYaw(tile, tile + 1), blooms = [[0, 3.3, 0.62], [0.72, 3, 0.46], [-0.66, 3.1, 0.5], [0.3, 4, 0.74], [-0.42, 4.1, 0.56]].map(([along, off, high]) => {
      const x = p.x + Math.sin(yaw) * along + Math.cos(yaw) * off * side, z = p.z + Math.cos(yaw) * along - Math.sin(yaw) * off * side, y = kit.terrain.height(x, z), top = V(x, y + high, z), lean = V(Math.sin(yaw + along) * 0.1, 0, Math.cos(yaw + along) * 0.1);
      beds.tube((t) => V(x, y - 0.05 + t * high, z).addScaledVector(lean, t * t), () => 0.045, leaf, 4, 6); top.add(lean);
      for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + off * 7; beds.blob(V(top.x + Math.cos(a) * 0.13, top.y, top.z + Math.sin(a) * 0.13), [0.105, 0.045, 0.105], flat(petals), { n: 5, m: 8 }); }
      beds.blob(V(top.x, top.y + 0.03, top.z), [0.085, 0.06, 0.085], heart, { n: 5, m: 9 }); beds.blob(V(x + 0.1, y + 0.12, z + 0.05), [0.17, 0.07, 0.09], leaf, { n: 5, m: 8 });
      return top.setY(top.y + 0.1);
    });
    return [0, 1, 2].map((i) => { flies.setColorAt(k * 3 + i, new Color(hue)); return { blooms, on: i, from: blooms[i], at: blooms[i].clone(), yaw: i * 2, fly: 9, wait: 2 + i * 3.1 + k }; });
  });
  const patch = new Mesh(beds.build(), MAT.prop), o = new Object3D(), q = new Vector3(); patch.castShadow = patch.receiveShadow = true; kit.scene.add(patch, flies);
  kit.animate((dt, time) => {
    patch.visible = flies.visible = !kit.wide; if (kit.wide) return;
    swarm.forEach((b, i) => {
      b.wait -= dt; b.fly += dt;
      if (b.wait < 0 && !reducedMotion()) { const mates = swarm.filter((m) => m.blooms === b.blooms), free = b.blooms.map((_, j) => j).filter((j) => !mates.some((m) => m.on === j)); b.from = b.blooms[b.on]; b.on = free[Math.floor(Math.random() * free.length)]; b.fly = 0; b.wait = lerp(5, 12, Math.random()); }
      const u = clamp(b.fly / 1.9), k = u * u * (3 - 2 * u), up = Math.sin(u * Math.PI), to = b.blooms[b.on]; q.copy(b.at); b.at.lerpVectors(b.from, to, k); b.at.y += up * (0.75 + 0.2 * Math.sin(time * 7 + i)); b.at.x += up * 0.5 * Math.sin(u * 7 + i); b.at.z += up * 0.4 * Math.cos(u * 6 + i);
      if (u < 1 && dt) { const turn = Math.atan2(b.at.x - q.x, b.at.z - q.z) - b.yaw; b.yaw += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-dt * 6)); }
      o.position.copy(b.at); o.rotation.set(-0.3 * up, b.yaw, 0, 'YXZ'); o.updateMatrix(); flies.setMatrixAt(i, o.matrix);
      // Zittend gaan de vleugels traag open en dicht, met een rust ertussen
      fold.setX(i, u < 1 ? 0.45 + 0.85 * Math.sin(time * 26 + i) : 1.25 - 0.95 * Math.max(0, Math.sin(time * 0.9 + i * 2.2)) ** 3);
    });
    flies.instanceMatrix.needsUpdate = fold.needsUpdate = true;
  });
}

/** Klein leven langs het pad: vlinders op hun bloemen, en in het donker vuurvliegjes. */
export function buildAmbience(kit: Kit) {
  const glow = fireflies(kit); kit.scene.add(glow); kit.animate(() => { glow.visible = !kit.wide; });
  butterflies(kit);
}
