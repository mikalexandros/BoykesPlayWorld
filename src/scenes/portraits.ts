import { CanvasTexture, Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, SRGBColorSpace, type WebGLRenderer } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import type { Portraits } from '../ui/screens';
import { makeEnvironment } from '../world/materials';
import { PAL } from '../world/palette';

const SIZE = 256;
/** Tegenkleur achter elk gezicht, zodat het personage loskomt van de achtergrond. */
const BACK: Record<string, readonly [number, number]> = {
  kokko: [PAL.mint[2], PAL.mint[1]], tuka: [PAL.gold[2], PAL.apricot[1]], krabbel: [PAL.sky[2], PAL.sky[1]],
  lavi: [PAL.apricot[2], PAL.rose[1]], axel: [PAL.lilac[2], PAL.lilac[1]], ana: [PAL.rose[2], PAL.orchid[1]],
};

/** Fotografeert elk personage één keer met de echte renderer, zodat UI en spel altijd overeenkomen. */
export function makePortraits(renderer: WebGLRenderer): Portraits {
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 20), sun = new DirectionalLight(0xffe9c4, 2.9), back = new DirectionalLight(0xffd0e8, 1.6), out: Portraits = {};
  sun.position.set(-2.5, 4, 5.5); back.position.set(3, 3, -4); scene.add(sun, back, new HemisphereLight(0xd4e6ff, 0xe0a8b8, 2.1));
  scene.environment = makeEnvironment(renderer);
  cam.position.set(0.7, 1.4, 4.7); cam.lookAt(0, 1.02, 0);
  const ratio = renderer.getPixelRatio(), cv = document.createElement('canvas'), g = cv.getContext('2d')!, css = (c: number) => `#${new Color(c).getHexString()}`;
  cv.width = cv.height = SIZE;
  const backdrop = new CanvasTexture(cv); backdrop.colorSpace = SRGBColorSpace; scene.background = backdrop;
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  for (const def of ROSTER) {
    const [light, full] = BACK[def.id] ?? [PAL.shell, PAL.apricot[1]], fade = g.createRadialGradient(SIZE * 0.5, SIZE * 0.44, SIZE * 0.1, SIZE * 0.5, SIZE * 0.5, SIZE * 0.72);
    fade.addColorStop(0, css(PAL.pearl)); fade.addColorStop(0.45, css(light)); fade.addColorStop(1, css(full));
    g.fillStyle = fade; g.fillRect(0, 0, SIZE, SIZE); backdrop.needsUpdate = true;
    const a = new Actor(def); a.rotation.y = 0.12; a.update(0, 0);
    scene.add(a);
    renderer.render(scene, cam);
    out[def.id] = renderer.domElement.toDataURL('image/webp', 0.92);
    scene.remove(a);
  }
  backdrop.dispose(); scene.environment.dispose();
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  return out;
}
