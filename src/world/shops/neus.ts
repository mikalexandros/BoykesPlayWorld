import { Color, InstancedMesh, Object3D, Vector3, type Material } from 'three';
import { audio } from '../../core/audio';
import { clamp } from '../../core/noise';
import { reducedMotion } from '../../core/settings';
import { goods } from '../goods';
import { BLUE, ORANGE, pole, RED, rope, shade, WHITE, WOOD, YELLOW } from '../props';
import { TAU, V } from '../sculpt';
import type { Fit, Joiner } from '../stationKit';
import { blocks, canopy, counter, inside, jar, lamp, packed, shelf, STEP, tin, type Bench, type Works } from './front';

const COBALT = 0x3485c8, SNOW = 0xfdfbff, INK = 0x1f2c41;
/** De kop van de zeehond is het huis: een grote gladde bol boven de luifel, met zijn snuit schuin omhoog. */
const HEAD = V(0, 4.36, -1.05), SNOUT = V(0, 4.88, 0.62);

/** Vis aan zijn staart. Van de laatste heeft het personeel alvast geproefd. */
function fish(j: Joiner, f: Fit, hex: number, eaten = false) {
  j.at(f, () => {
    const skin = () => new Color(hex), head = eaten ? -0.42 : -0.34; for (const s of [-1, 1]) j.blob(V(s * 0.07, -0.02, 0), [0.1, 0.07, 0.03], skin, { n: 4, m: 7 });
    if (eaten) { j.tube((t) => V(0, -0.05 - t * 0.3, 0), () => 0.024, skin, 2, 6); for (let i = 0; i < 4; i++) j.tube((t) => V((t - 0.5) * (0.16 + i * 0.03), -0.11 - i * 0.07 + Math.abs(t - 0.5) * 0.08, 0), () => 0.02, skin, 4, 5); j.blob(V(0, head, 0), [0.12, 0.12, 0.06], skin, { n: 6, m: 9 }); }
    else { j.blob(V(0, -0.27, 0), [0.135, 0.24, 0.07], (t) => new Color(shade(hex, 1.12)).lerp(new Color(shade(hex, 0.9)), t), { n: 8, m: 12 }); j.blob(V(0.13, -0.24, 0), [0.07, 0.09, 0.025], skin, { n: 4, m: 7 }); }
    j.blob(V(-0.045, head - 0.03, 0.06), 0.045, () => new Color(0xffffff), { n: 4, m: 7 }); j.blob(V(-0.045, head - 0.03, 0.095), 0.023, () => new Color(INK), { n: 3, m: 6 });
  });
}

/** Vishuisje op palen in de vorm van een zeehond, die de gem op zijn neus laat balanceren. Uit zijn schoorsteen komen bellen. */
export function neus(b: Bench): Works {
  const { j, lit, root } = b, fur = (hex: number, dark: number) => { const a = new Color(hex), c = new Color(dark); return (t: number) => a.clone().lerp(c, t * t); };
  // Lijf: witte planken, met een kobaltblauwe plint
  for (const s of [-1, 1]) for (let i = 0; i < 8; i++) j.block(0.16, 0.44, 1.55, shade(i ? SNOW : COBALT, i % 2 ? 0.96 : 1), { x: s * (2.32 + 0.03 * Math.sin(i * 0.7)), y: 0.24 + i * 0.46, z: -0.86 }, 0.05, 1);
  j.block(4.7, 3.7, 0.2, SNOW, { y: 1.85, z: -1.62 }, 0.08); inside(b, { hex: 0xf1e9d9, seam: 0xbed6e9, wall: blocks(11, 7, [0xffffff, 0xe5eff7], 0, 0.04) });
  j.blob(HEAD, [2.72, 1.56, 1.62], fur(SNOW, 0xe6eef5), { n: 14, m: 26 });
  // Snuit: twee bolle wangen onder een natte neus
  j.blob(V(0, SNOUT.y - 0.4, 0.05), [1.25, 0.78, 1.05], fur(SNOW, 0xedf4f9), { n: 10, m: 18 });
  for (const s of [-1, 1]) {
    j.blob(V(s * 0.42, SNOUT.y - 0.22, 0.72), [0.52, 0.44, 0.5], fur(SNOW, 0xe9f1f7), { n: 9, m: 14 });
    // Snorharen, elk een andere kant op
    for (let i = 0; i < 3; i++) j.tube((t) => V(s * (0.72 + t * 1.25), SNOUT.y - 0.14 - i * 0.17 + t * (0.28 - i * 0.26) - t * t * 0.16, 0.92 - t * 0.2), (t) => 0.05 - 0.028 * t, () => new Color(COBALT), 6, 6);
    // Grote ogen die naar de gem op zijn neus loeren, met één gespannen wenkbrauw omhoog
    const eye = V(s * 1.36, SNOUT.y + 0.02, 0.26); j.blob(eye, [0.45, 0.5, 0.26], () => new Color(INK), { n: 9, m: 14 }); j.blob(eye.clone().add(V(s * -0.15, 0.19, 0.21)), 0.16, () => new Color(0xffffff), { n: 6, m: 10 }); j.blob(eye.clone().add(V(s * 0.12, -0.16, 0.22)), 0.07, () => new Color(0xdeebf6), { n: 4, m: 7 });
    const up = s > 0 ? 0.12 : 0; j.tube((t) => V(s * (1.02 + t * 0.62), SNOUT.y + 0.68 + up - t * 0.16 + 0.14 * Math.sin(t * Math.PI), 0.2 - t * 0.2), () => 0.07, () => new Color(COBALT), 6, 7);
  }
  j.blob(SNOUT.clone().add(V(0, 0.14, 0.32)), [0.42, 0.3, 0.34], () => new Color(INK), { n: 9, m: 14 }); j.blob(SNOUT.clone().add(V(-0.13, 0.31, 0.56)), [0.13, 0.07, 0.08], () => new Color(0xffffff), { n: 4, m: 8 });
  const tip = SNOUT.clone().add(V(0, 0.68, 0.3)); b.gem.position.copy(tip);
  // Kobaltblauwe muts met schoorsteen
  const cap = HEAD.clone().add(V(0, 0.24, -0.3)); j.blob(cap, [2.6, 1.56, 1.5], () => new Color(COBALT), { n: 9, m: 24, to: 0.28 }); j.tube((t) => cap.clone().add(V(Math.cos(t * TAU) * 2.02, 1, Math.sin(t * TAU) * 1.17)), () => 0.13, () => new Color(WHITE), 28, 8);
  const flue = V(1.3, 5.5, -1.35); j.turned([[0.26, 0], [0.24, 0.62], [0.34, 0.66], [0.34, 0.86], [0.24, 0.88]], [WHITE, WHITE, RED, RED, RED], { x: flue.x, y: flue.y, z: flue.z, rz: -0.08 }, 14);

  shelf(lit, { y: 1.6, z: -1.2 }, 4.1, [jar(0xaed0ec), tin(COBALT), jar(0xfaf2f0), jar(0xb8e2ba), tin(ORANGE), jar(0xaed0ec)]);
  const string = rope(lit, V(-2.1, 2.66, -1.1), V(2.1, 2.66, -1.1), 0.1, 0.025); for (const [t, hex, eaten] of [[0.12, 0xeb7c70, 0], [0.27, 0x5da6e2, 0], [0.42, 0xf7efe0, 0], [0.72, 0xfbf7f3, 1], [0.88, 0xeb7c70, 0]]) { const p = string(t); fish(lit, { x: p.x, y: p.y, z: p.z, rz: (t - 0.5) * 0.12 }, hex, !!eaten); }
  counter(j, { hex: COBALT, wood: 0xdfc29f, front: SNOW }); canopy(lit, COBALT); for (const s of [-1, 1]) pole(j, 2.5, { x: s * 2.2, y: STEP, z: 0.8 }, 0.09, WHITE); lamp(b, { x: 2.52, y: 2.86, z: 0.86 }, ORANGE);
  b.sign('De Natte Neus', { x: 0, y: 3.86, z: 0.72, rx: -0.3 }, 3.1, 0.62, BLUE);

  // Vlonder op palen, om het huisje heen en naar de klant
  for (let i = 0; i < 9; i++) j.block(1.02, 0.12, 3.9, shade(0xebd3b5, [1, 0.94, 1.05][i % 3]), { x: -3.72 + i * 1.04, y: -0.07, z: 0.1 }, 0.03); for (const [x, z] of [[-3.7, 1.7], [-1, 1.75], [1.7, 1.75], [4.4, 1.7], [-3.7, -1.5], [4.4, -1.5], [0.4, -1.6]]) pole(j, 3, { x, y: -3, z }, 0.16, shade(WOOD, 0.8));
  // Reddingsboei, een emmer sop en de huisregel
  const buoy: Fit = { x: -3.05, y: 0.62, z: 1.02, rx: Math.PI / 2 - 0.22, rz: 0 }; j.at(buoy, () => { for (let i = 0; i < 8; i++) { const c = new Color(i % 2 ? WHITE : ORANGE); j.tube((t) => { const a = (i + t) / 8 * Math.PI * 2; return V(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46); }, () => 0.17, () => c, 3, 9); } });
  j.turned([[0.26, 0], [0.36, 0.5], [0.4, 0.52], [0.37, 0.55]], [COBALT, COBALT, YELLOW], { x: -4, z: 0.95 }, 14); for (const [x, y, z, r] of [[-4.08, 0.56, 1, 0.2], [-3.84, 0.6, 0.9, 0.17], [-4.1, 0.7, 0.8, 0.15]]) lit.blob(V(x, y, z), r, () => new Color(0xf3faff), { n: 5, m: 9 });
  pole(j, 1.5, { x: 4.25, z: 0.25 }, 0.06, WHITE); b.note('niet aaien', { x: 4.25, y: 1.45, z: 0.34, rz: -0.05 }, 1.1, 0.42, YELLOW); for (const x of [-4.1, 4.75]) pole(j, 0.8, { x, z: 1.85 }, 0.09, WHITE); rope(j, V(-4.1, 0.72, 1.85), V(-4.1, 0.6, -1.7), 0.2, 0.04);

  // Bellen: drie stuks die om de beurt uit de schoorsteen groeien, loslaten en wegdrijven.
  const film = packed(goods('bel')).find((m) => (m.material as Material).transparent)!, soap = new InstancedMesh(film.geometry, film.material, 3), B = new Object3D(), mouth = flue.clone().add(V(0.07, 0.9, 0)); soap.frustumCulled = false; const pop = new Vector3(), popped = [0, 0, 0];
  return {
    parts: [soap], deck: true, chores: [
      { x: -1.1, act: 'work', for: 6 }, { x: 1.2, yaw: Math.PI, act: 'work', for: 5 }, { x: 0, act: 'clap', for: 4 }, { x: 0.6, act: 'work', hold: 'bezem', for: 6 }, { x: -0.6, act: 'sleep', for: 11 }, { x: -0.6, act: 'idle', for: 3 },
    ],
    run(time, near) {
      const calm = reducedMotion();
      for (let i = 0; i < 3; i++) {
        const span = 9, at = time + i * span / 3, t = calm ? 2 : at % span, grow = clamp(t / 2.2), up = Math.max(0, t - 2.2), r = (0.12 + 0.5 * grow) * (calm && i ? 0 : 1), n = Math.floor(at / span), wob = up > 0 ? Math.exp(-up * 2.2) * Math.sin(up * 16) * 0.16 : 0;
        // Hoog boven het dak knapt hij.
        if (n !== popped[i]) { if (popped[i] && !calm) { b.kit.puffs.burst(root.localToWorld(pop.copy(mouth).add(V(Math.sin(6.8 * 0.9 + i) * 0.5, 0.5 + 6.8 * 0.42, 0))), { count: 4, size: 0.12, speed: 1.6, up: 0.2, life: 0.3, ring: 0.4 }); if (near) audio.play('pop', 0.6); } popped[i] = n; }
        B.position.copy(mouth).add(V(Math.sin(up * 0.9 + i) * 0.5 * clamp(up / 1.5) + up * 0.1, r * 0.9 + up * 0.42, 0)); B.scale.set(r * (1 + wob), r * (1 - wob), r * (1 + wob)); B.updateMatrix(); soap.setMatrixAt(i, B.matrix);
      }
      soap.instanceMatrix.needsUpdate = true;
      // De gem wiebelt op de natte neus, maar valt nooit.
      const w = calm ? 0 : Math.sin(time * 1.3) * 0.07 + Math.sin(time * 2.1) * 0.04; b.gem.rotation.z = w; b.gem.position.x = tip.x - w * 0.5;
    },
  };
}
