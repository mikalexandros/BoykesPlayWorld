import { Color, DirectionalLight, HemisphereLight, PerspectiveCamera, Scene, type WebGLRenderer } from 'three';
import { Actor } from '../characters/Actor';
import { ROSTER } from '../characters/roster';
import type { Portraits } from '../ui/screens';

/** Fotografeert elk personage één keer met de echte renderer, zodat UI en spel altijd overeenkomen. */
export function makePortraits(renderer: WebGLRenderer): Portraits {
  const scene = new Scene(), cam = new PerspectiveCamera(26, 1, 0.1, 20), sun = new DirectionalLight(0xffe9c4, 3.4), out: Portraits = {};
  sun.position.set(-3, 5, 5); scene.add(sun, new HemisphereLight(0xb8e4ff, 0xb58a86, 1.9));
  cam.position.set(0.7, 1.72, 3.6); cam.lookAt(0, 1.46, 0);
  const ratio = renderer.getPixelRatio();
  renderer.setPixelRatio(1); renderer.setSize(192, 192, false);
  for (const def of ROSTER) {
    const a = new Actor(def); a.rotation.y = 0.12; a.update(0, 0);
    scene.add(a); scene.background = new Color(def.color).lerp(new Color(0xfff4dc), 0.45);
    renderer.render(scene, cam);
    out[def.id] = renderer.domElement.toDataURL('image/webp', 0.9);
    scene.remove(a); a.dispose();
  }
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight);
  return out;
}
