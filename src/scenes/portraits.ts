import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, type Texture, type WebGLRenderer } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import type { Portraits } from '../ui/screens';

const SIZE = 256;
/** Achter elk gezicht hetzelfde bleke luchtblauw: de portretten horen bij elkaar en alleen het personage heeft kleur. */
const BACK = new Color(0xe6f0f8);

/** Fotografeert elk personage één keer met de echte renderer, zodat UI en spel altijd overeenkomen. */
export function makePortraits(renderer: WebGLRenderer, environment: Texture | null): Portraits {
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 20), sun = new DirectionalLight(0xf9f5ed, 2.9), back = new DirectionalLight(0xfaf2f0, 1.6), out: Portraits = {};
  sun.position.set(-2.5, 4, 5.5); back.position.set(3, 3, -4); scene.add(sun, back, new HemisphereLight(0xe9f2f9, 0xeee3e2, 2.1));
  scene.environment = environment; scene.background = BACK;
  cam.position.set(0.7, 1.72, 3.7); cam.lookAt(0, 1.44, 0);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(SIZE, SIZE, false);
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
