import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, type Texture, type WebGLRenderer } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import type { Portraits } from '../ui/screens';

const SIZE = 256;
/** Eén rustige achtergrond voor alle vier; de personages zelf brengen de kleur. */
const BACK = 0xd5ecea;

/** Fotografeert elk personage één keer met de echte renderer, zodat UI en spel altijd overeenkomen. */
export function makePortraits(renderer: WebGLRenderer, environment: Texture | null): Portraits {
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 20), sun = new DirectionalLight(0xffe9c4, 2.9), back = new DirectionalLight(0xffd0e8, 1.6), out: Portraits = {};
  sun.position.set(-2.5, 4, 5.5); back.position.set(3, 3, -4); scene.add(sun, back, new HemisphereLight(0xd4e6ff, 0xe0a8b8, 2.1));
  scene.environment = environment;
  cam.position.set(0.7, 1.72, 3.7); cam.lookAt(0, 1.44, 0);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
  scene.background = new Color(BACK);
  for (const def of ROSTER) {
    const a = new Actor(def); a.rotation.y = 0.12; a.update(0, 0);
    scene.add(a);
    renderer.render(scene, cam);
    out[def.id] = renderer.domElement.toDataURL('image/webp', 0.92);
    scene.remove(a); a.dispose();
  }
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  return out;
}
