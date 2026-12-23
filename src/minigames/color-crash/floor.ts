import { AdditiveBlending, Color, DataTexture, DynamicDrawUsage, Euler, Group, InstancedBufferAttribute, InstancedMesh, LinearFilter, Matrix4, Mesh, PlaneGeometry, Quaternion, ShaderMaterial, UniformsLib, UniformsUtils, Vector3, CylinderGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { HASH, OUT, SYMBOLS, type Shared } from './glsl';
import { TINTS } from './palette';
import { SIZE, SOLID, TILE, tileX, tileY, WARN, type CrashState } from './sim';

const N = SIZE * SIZE, THICK = 0.46, WIDE = 1.38;
const clamp01 = (v: number) => Math.min(1, Math.max(0, v)), smooth = (v: number) => { const t = clamp01(v); return t * t * (3 - 2 * t); };
/** Vast toevalsgetal per tegel en ronde, zodat elk beeld van dezelfde val er hetzelfde uitziet. */
const rnd = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
const back = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/** Wat er aan de vloer te zien is buiten de spelstand om. */
interface FloorMood { /** Dansvloer na afloop: seconden sinds het einde, of -1. */ party: number; /** Rustiger flikkeren. */ still: boolean }

/** Dansvloer van glazen lichtblokken. Elke stand volgt uit de spelstand en de tijd, dus ook na doorspoelen klopt het beeld. */
export class Floor extends Group {
  /** Hoogte van elke tegel; de spelers staan erop. */
  readonly lift = new Float32Array(N);
  private tiles: InstancedMesh; private pillars: InstancedMesh; private carpet: Mesh;
  private look = new InstancedBufferAttribute(new Float32Array(N * 4), 4); private fx = new InstancedBufferAttribute(new Float32Array(N * 4), 4);
  private beam = new InstancedBufferAttribute(new Float32Array(N * 2), 2);
  private spill = new Uint8Array((SIZE + 2) ** 2 * 4); private spillMap = new DataTexture(this.spill, SIZE + 2, SIZE + 2);
  private before = Array<number>(N).fill(-1);
  private m = new Matrix4(); private q = new Quaternion(); private e = new Euler(); private p = new Vector3(); private s = new Vector3();
  private tints = TINTS.map((t) => new Color(t.hex)); private c = new Color();

  constructor(shared: Shared) {
    super();
    const g = new RoundedBoxGeometry(WIDE, THICK, WIDE, 3, 0.11); g.translate(0, -THICK / 2, 0); g.deleteAttribute('uv');
    this.look.setUsage(DynamicDrawUsage); this.fx.setUsage(DynamicDrawUsage); this.beam.setUsage(DynamicDrawUsage);
    g.setAttribute('aLook', this.look); g.setAttribute('aFx', this.fx);
    const glass = new ShaderMaterial({
      lights: true, uniforms: { ...UniformsUtils.clone(UniformsLib.lights) as typeof UniformsLib.lights, uTime: shared.uTime, uPulse: shared.uPulse, uTint: shared.uTint, uInk: shared.uInk },
      vertexShader: /* glsl */ `#include <common>
        #include <shadowmap_pars_vertex>
        attribute vec4 aLook, aFx; uniform vec3 uTint[8], uInk[8]; varying vec3 vP, vN, vV, vTint, vInk, vWP; varying vec4 vFx; varying vec2 vSym;
        void main(){
          int i = int(mix(aLook.x, aLook.y, step(.5, aLook.z)) + .5); vTint = mix(uTint[int(aLook.x + .5)], uTint[int(aLook.y + .5)], aLook.z); vInk = uInk[i]; vSym = vec2(float(i), aLook.w); vFx = aFx;
          vP = position; vN = normal; mat3 r = mat3(instanceMatrix);
          vec3 transformed = position, objectNormal = normal, transformedNormal = normalMatrix * (r * normal);
          vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.); vWP = worldPosition.xyz; vV = (cameraPosition - worldPosition.xyz) * r;
          gl_Position = projectionMatrix * viewMatrix * worldPosition;
          #include <shadowmap_vertex>
        }`,
      fragmentShader: /* glsl */ `#include <common>
        #include <packing>
        #include <lights_pars_begin>
        #include <shadowmap_pars_fragment>
        #include <shadowmask_pars_fragment>
        varying vec3 vP, vN, vV, vTint, vInk, vWP; varying vec4 vFx; varying vec2 vSym; uniform float uTime, uPulse; ${HASH} ${SYMBOLS}
        // Barsten: grenzen tussen willekeurige cellen
        float cracks(vec2 p){ vec2 i = floor(p), f = fract(p); float a = 8., b = 8.; for (int y = -1; y < 2; y++) for (int x = -1; x < 2; x++) { vec2 o = vec2(x, y), q = o + vec2(hash(i + o), hash(i + o + 19.)) - f; float d = dot(q, q); if (d < a) { b = a; a = d; } else if (d < b) b = d; } return sqrt(b) - sqrt(a); }
        void main(){
          vec3 N = normalize(vN), V = normalize(vV); float glow = vSym.y, up = smoothstep(.4, .9, N.y), NV = max(dot(N, V), 0.);
          // De lichtlaag ligt onder het glas: door breking schuift hij mee met de kijkhoek
          vec3 R = refract(-V, N, .68); vec2 q = vP.xz + (N.y > .3 ? R.xz/max(-R.y, .35)*.2 : vec2(0.)); float r = length(q);
          vec3 deep = vTint*vTint*.30 + vTint*.10, hot = mix(vTint, vec3(1.), .38);
          vec3 c = mix(deep, vTint*.88, .36 + .58*exp(-r*r*2.1));
          vec2 g = q*7.25; float aa = fwidth(g.x) + fwidth(g.y), led = smoothstep(.5, .12, length(fract(g) - .5)); c *= mix(1., .80 + .42*led, clamp(1.2 - aa*1.6, 0., 1.));
          float tube = abs(box2(q, vec2(.40)) - .14); c += hot*(exp(-tube*30.)*.62 + exp(-tube*8.)*.10)*up;
          // Symbool, net onder het oppervlak, met een donkere of lichte zoom
          float s = symbol(vP.xz*vec2(1., -1.)/.40, vSym.x), w = fwidth(s) + .01, lum = dot(vInk, vec3(.33));
          c = mix(c, mix(hot*1.05, vTint*.32, step(.4, lum)), smoothstep(.20 + w, .20 - w, s)*up*.62);
          c = mix(c, vInk*(lum > .4 ? 1.02 : 1.), smoothstep(w, -w, s)*up);
          // Zijkanten: licht dat naar onderen wegloopt
          vec3 side = mix(deep*.5, vTint*1.05, smoothstep(-.46, .02, vP.y)); side += hot*exp(-abs(vP.y + .10)*22.)*.5; c = mix(side, c, up);
          c *= glow*(1. - .25*smoothstep(.45, 1., dot(vTint, vec3(.3,.55,.15)))); c += hot*vFx.y*.85;
          // Hier staat iemand goed: een witte lichtrand
          float rim = abs(box2(vP.xz, vec2(.46)) - .13); c = mix(c, vec3(1.05), (smoothstep(.05, .03, rim) + .25*exp(-rim*14.))*vFx.w*up);
          // Glans op de schuine randen en een langzame lichtveeg over het glas
          float fres = pow(1. - NV, 4.), bevel = smoothstep(.98, .72, N.y)*smoothstep(.15, .5, N.y);
          c += (hot*.35 + vec3(.10,.12,.20))*bevel*(.45 + .55*max(dot(N, normalize(vec3(-.5,.6,-.6))), 0.)); c += vec3(.30,.26,.70)*fres*.35;
          float sweep = vWP.x*.8 + vWP.z*.45 - uTime*2.4; c += vec3(.9,.95,1.)*up*pow(max(0., sin(sweep*.35)), 40.)*.10;
          if (vFx.x < 0.) {
            // Waarschuwing: storingsstrepen en een witte rand die feller wordt
            float n = hash(vec2(floor(vP.z*13.), floor(uTime*22.))); c *= mix(1., .62 + .75*n, .8*up); c = mix(c, vec3(1.), smoothstep(.055, .03, abs(box2(vP.xz, vec2(.46)) - .14))*up*-vFx.x*(.55 + .45*sin(uTime*24.)));
          } else if (vFx.x > 0.) {
            float k = cracks(vP.xz*3.1 + 7.)*.7, far = length(vP.xz)*.9, on = smoothstep(vFx.x*1.5, vFx.x*1.5 - .3, far);
            c = mix(c, vec3(.02,.0,.06), smoothstep(.10, .03, k)*on*.95*up); c += hot*smoothstep(.16, .09, k)*smoothstep(.05,.09,k)*on*.7*(1. - vFx.z);
          }
          c *= mix(1., .46 + .54*getShadowMask(), up);
          c = mix(c, vec3(.03,.006,.09), vFx.z);
          gl_FragColor = vec4(c, 1.);${OUT}
        }`,
    });
    this.tiles = new InstancedMesh(g, glass, N); this.tiles.receiveShadow = true; this.tiles.frustumCulled = false; this.tiles.instanceMatrix.setUsage(DynamicDrawUsage);

    // Lichtzuilen boven goede tegels
    const tube = new CylinderGeometry(0.93, 0.93, 1, 4, 1, true); tube.rotateY(Math.PI / 4); tube.translate(0, 0.5, 0); tube.setAttribute('aBeam', this.beam);
    this.pillars = new InstancedMesh(tube, new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2, uniforms: { uTint: shared.uTint, uTime: shared.uTime },
      vertexShader: /* glsl */ `attribute vec2 aBeam; uniform vec3 uTint[8]; varying vec3 vC; varying float vY, vA; void main(){ vC = uTint[int(aBeam.x + .5)]; vA = aBeam.y; vY = position.y; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec3 vC; varying float vY, vA; uniform float uTime; void main(){ float a = pow(1. - vY, 2.2)*(.75 + .25*sin(vY*26. - uTime*16.)); gl_FragColor = vec4(mix(vC, vec3(1.), .12)*a*vA*.62, 1.);${OUT} }`,
    }), N); this.pillars.frustumCulled = false; this.pillars.renderOrder = 4; this.pillars.instanceMatrix.setUsage(DynamicDrawUsage);

    // Zacht licht tussen en rond de tegels, uit een heel klein plaatje van de vloer
    this.spillMap.magFilter = this.spillMap.minFilter = LinearFilter;
    this.carpet = new Mesh(new PlaneGeometry((SIZE + 2) * TILE, (SIZE + 2) * TILE).rotateX(-Math.PI / 2), new ShaderMaterial({
      transparent: true, depthWrite: false, blending: AdditiveBlending, uniforms: { uMap: { value: this.spillMap }, uPulse: shared.uPulse },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = vec2(uv.x, uv.y); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }`,
      fragmentShader: /* glsl */ `varying vec2 vUv; uniform sampler2D uMap; uniform float uPulse; void main(){ const float n = ${SIZE + 2}.; vec2 p = vUv*n - .5, i = floor(p), f = fract(p); f = f*f*(3. - 2.*f); gl_FragColor = vec4(texture2D(uMap, (i + f + .5)/n).rgb*(.085 + .04*uPulse), 1.);${OUT} }`,
    })); this.carpet.position.y = 0.012; this.carpet.renderOrder = 1;
    this.add(this.tiles, this.pillars, this.carpet);
  }

  update(state: CrashState, pulse: number, beat: number, { party, still }: FloorMood) {
    const { phase, t, tiles, gone, round, runners } = state, disco = party >= 0;
    for (let i = 0; i < N; i++) {
      const x = tileX(i), y = tileY(i), far = Math.hypot(x, y);
      let a = tiles[i], b = a, mix = 0, glow = 0.84 + 0.13 * pulse * (0.5 + 0.5 * Math.sin(far * 0.9 - beat * 1.57)), crack = 0, heat = 0, fade = 0, h = 0, rx = 0, rz = 0, sx = 0, scale = 1, ray = 0, tall = 2.6;
      if (disco) {
        // Na afloop: de vloer komt terug en danst in ringen van kleur
        const k = clamp01((party - 0.1 - far * 0.035) / 0.42), ring = Math.floor(far / 1.5 - beat * 0.5 + 800), old = this.before[i] < 0 ? a : this.before[i];
        a = k > 0.5 || gone[i] ? ((ring % 8) + 8) % 8 : old; b = a;
        if (gone[i]) { h = -9 * (1 - back(k)); rx = (1 - k) * 3.14; fade = 1 - smooth(k * 1.3); }
        heat = 0.5 * Math.exp(-Math.max(0, party - 0.5 - far * 0.035) * 6) * (k >= 1 ? 1 : 0);
      } else if (phase === 'shuffle') {
        const at = far * 0.018, k = clamp01((t - at) / (SOLID - 0.17));
        if (gone[i]) { h = -8 * (1 - back(k)); rx = (1 - k) * 3.6; fade = 1 - smooth(k * 1.4); }
        else if (round > 0 && t < SOLID && this.before[i] >= 0) { b = a; a = this.before[i]; mix = t > 0.12 + at ? 1 : 0; heat = Math.exp(-Math.abs(t - 0.12 - at) * 14) * 0.9; }
        if (t >= SOLID) heat = 0.35 * Math.exp(-(t - SOLID) * 9);
      } else if (phase === 'show') {
        const f = state.flips.find((q) => q.tile === i && t >= q.at - WARN && t < q.at + 0.5);
        if (f && !f.done) {
          // Waarschuwing: steeds sneller heen en weer tussen oud en nieuw, met een zenuwachtige trilling
          const k = (t - f.at + WARN) / WARN, wave = Math.sin((k * (still ? 1.5 : 2.6) + k * k * (still ? 0.5 : 1.4)) * 6.283);
          b = f.to; mix = smooth(0.5 - wave * (still ? 2 : 5)); crack = -0.35 - 0.65 * k; h = still ? 0.05 : 0.05 + Math.sin(t * 90 + i) * 0.03 * k; rx = still ? 0 : Math.sin(t * 71 + i * 3) * 0.035 * k; rz = still ? 0 : Math.cos(t * 83 + i) * 0.035 * k;
        } else if (f) { const u = t - f.at; heat = 0.95 * Math.exp(-u * 9); h = 0.2 * Math.exp(-u * 8) * Math.cos(u * 22); scale = 1 + 0.06 * Math.exp(-u * 8); }
        if (t < 0.3) glow += 0.25 * Math.exp(-t * 10);
        // Bezet bij samenwerken: een laag krachtveld houdt anderen tegen
        if (state.owner[i] >= 0) { ray = 1.5 + 0.3 * pulse; tall = 0.8; }
      } else if (!gone[i]) {
        h = 0.3 * Math.sin(Math.min(1, t / 0.34) * Math.PI) + 0.1 * smooth(t * 3); glow = 1.1 + 0.25 * Math.exp(-t * 2.5); heat = 0.75 * Math.exp(-t * 5); ray = Math.exp(-t * 1.9) * smooth(t * 14); tall *= Math.min(1, t * 6);
      } else {
        // Fout: barsten, schudden, en dan kantelend de diepte in
        const at = 0.3 + rnd(i, round) * 0.26, u = Math.max(0, t - at), shake = Math.min(1, t / 0.2) * (u > 0 ? 0 : 1) * (still ? 0.2 : 1);
        crack = Math.min(1, t / 0.24); glow *= 1 - 0.35 * crack; h = -1.2 * u - 13 * u * u + Math.sin(t * 95 + i) * 0.035 * shake; sx = Math.sin(t * 80 + i * 2) * 0.03 * shake;
        rx = (rnd(i, round + 11) - 0.5) * 9 * u; rz = (rnd(i, round + 23) - 0.5) * 9 * u; fade = smooth((u - 0.12) * 1.7);
      }
      if (phase === 'judge' && !disco) this.before[i] = tiles[i];
      const drop = h < -30 ? 0 : scale;
      this.lift[i] = h;
      this.tiles.setMatrixAt(i, this.m.compose(this.p.set(x + sx, h, -y), this.q.setFromEuler(this.e.set(rx, 0, rz)), this.s.setScalar(drop)));
      this.look.setXYZW(i, a, b, mix, glow); this.fx.setXYZW(i, crack, heat, fade, phase === 'show' && runners.some((p) => p.ok && p.tile === i) ? 1 : 0);
      this.pillars.setMatrixAt(i, this.m.compose(this.p.set(x, h, -y), this.q.identity(), this.s.set(ray > 0.01 ? WIDE / 1.32 : 0, tall, ray > 0.01 ? WIDE / 1.32 : 0))); this.beam.setXY(i, a, ray);
      const o = ((Math.floor(i / SIZE) + 1) * (SIZE + 2) + i % SIZE + 1) * 4, v = (1 - fade) * (glow + heat) * 200;
      this.c.copy(this.tints[a]).lerp(this.tints[b], mix);
      this.spill[o] = Math.min(255, this.c.r * v); this.spill[o + 1] = Math.min(255, this.c.g * v); this.spill[o + 2] = Math.min(255, this.c.b * v); this.spill[o + 3] = 255;
    }
    this.tiles.instanceMatrix.needsUpdate = this.pillars.instanceMatrix.needsUpdate = this.look.needsUpdate = this.fx.needsUpdate = this.beam.needsUpdate = this.spillMap.needsUpdate = true;
    this.pillars.visible = phase !== 'shuffle' && !disco;
  }
}
