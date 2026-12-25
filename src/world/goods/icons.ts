import { BackSide, type BufferGeometry, Color, DirectionalLight, Group, HemisphereLight, Mesh, MeshBasicMaterial, OrthographicCamera, Scene, SRGBColorSpace, WebGLRenderTarget, type Object3D, type WebGLRenderer } from 'three';
import { GEM } from './gem';
import { SOAP } from './powers';
import { bounds } from './toy';

/** Maat van een plaatje in pixels, kolommen op het vel, en de dikte van de contour in delen van een plaatje. */
const SIZE = 192, COLS = 5, LINE = 0.021;

/** Contour in een donkere tint: de achterkant van het model, een haar naar buiten en iets naar achteren geduwd. Zo staan grote delen onderling los en blijven kleine naden schoon. Bij een zeepbel (`opacity` 0) blijft alleen de rand over. */
function outline(color: number, opacity = 1): MeshBasicMaterial {
  const m = new MeshBasicMaterial({ color, side: BackSide, transparent: true, opacity });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vFace;').replace('#include <project_vertex>', `#include <project_vertex>
      vec3 push = normalize(mat3(modelViewMatrix) * normal); vFace = -push.z; mvPosition.xyz += push * ${LINE} - vec3(0., 0., .07); gl_Position = projectionMatrix * mvPosition;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vFace;').replace('#include <color_fragment>', 'diffuseColor.a = max(opacity, smoothstep(.5, .3, vFace));');
  };
  m.customProgramCacheKey = () => 'contour';
  return m;
}

/** Een steen heeft losse vlakken; voor een gesloten contour wijst elk punt gewoon van het midden af. */
const round = (g: BufferGeometry) => { const c = g.clone(); c.setAttribute('normal', g.getAttribute('position').clone()); return c; };

/** Eén voorwerp op het vel: het model, de stand (links-rechts, op-neer, kantelen), de kleur van de contour en hoeveel van het vak het vult. */
export interface Shot { model: Object3D; pose: readonly [yaw: number, pitch: number, roll: number]; line: number; size?: number }

/** Tekent alle modellen in één keer op één vel en knipt daar de plaatjes uit. Laat de renderer achter zoals hij was. */
export function drawIcons<K extends string>(gl: WebGLRenderer, shots: Record<K, Shot>): Record<K, string> {
  const names = Object.keys(shots) as K[], rows = Math.ceil(names.length / COLS), scene = new Scene(), camera = new OrthographicCamera(0, COLS, rows, 0, 1, 100), materials: MeshBasicMaterial[] = [];
  const key = new DirectionalLight(0xfcf9f5, 2.7); key.position.set(-0.55, 0.85, 0.75); scene.add(key, new HemisphereLight(0xf1f7fb, 0xdfe6eb, 1.85)); camera.position.z = 50;
  names.forEach((name, i) => {
    const { model, pose: [yaw, pitch, roll], line, size = 1 } = shots[name], g = new Group(), ink = outline(line), film = outline(line, 0), parts: Mesh[] = [];
    g.add(model); g.rotation.set(pitch, yaw, roll); materials.push(ink, film);
    const { min, max } = bounds(g), k = size * (1 - 2 * LINE - 0.015) / Math.max(max.x - min.x, max.y - min.y);
    g.scale.setScalar(k); g.position.set(i % COLS + 0.5 - (min.x + max.x) / 2 * k, rows - Math.floor(i / COLS) - 0.5 - (min.y + max.y) / 2 * k, 0);
    model.traverse((o) => { if (o instanceof Mesh) parts.push(o); });
    for (const m of parts) { const shell = new Mesh(m.material === GEM ? round(m.geometry) : m.geometry, m.material === SOAP ? film : ink); shell.renderOrder = -1; m.add(shell); }
    scene.add(g);
  });

  const w = SIZE * COLS, h = SIZE * rows, sheet = new WebGLRenderTarget(w, h, { samples: 4, colorSpace: SRGBColorSpace, internalFormat: 'RGBA8' });
  // Zo tekent three met dezelfde kleurverwerking als op het scherm.
  Object.assign(sheet, { isXRRenderTarget: true });
  const target = gl.getRenderTarget(), clear = gl.getClearColor(new Color()), alpha = gl.getClearAlpha(), auto = gl.autoClear, data = new Uint8ClampedArray(w * h * 4);
  gl.setClearColor(0, 0); gl.autoClear = true; gl.setRenderTarget(sheet); gl.render(scene, camera); gl.readRenderTargetPixels(sheet, 0, 0, w, h, data);
  gl.setRenderTarget(target); gl.setClearColor(clear, alpha); gl.autoClear = auto; sheet.dispose(); materials.forEach((m) => m.dispose());

  // De randen komen vermenigvuldigd met hun dekking terug; een plaatje wil de zuivere kleur.
  for (let i = 3; i < data.length; i += 4) { const a = data[i]; if (a && a < 255) { data[i - 3] *= 255 / a; data[i - 2] *= 255 / a; data[i - 1] *= 255 / a; } }
  const paper = document.createElement('canvas'), cut = document.createElement('canvas'), pen = cut.getContext('2d')!;
  paper.width = w; paper.height = h; paper.getContext('2d')!.putImageData(new ImageData(data, w, h), 0, 0); cut.width = cut.height = SIZE; pen.scale(1, -1);
  return Object.fromEntries(names.map((name, i) => {
    pen.clearRect(0, 0, SIZE, -SIZE); pen.drawImage(paper, i % COLS * SIZE, (rows - 1 - Math.floor(i / COLS)) * SIZE, SIZE, SIZE, 0, -SIZE, SIZE, SIZE);
    return [name, cut.toDataURL()];
  })) as Record<K, string>;
}
