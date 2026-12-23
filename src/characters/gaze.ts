import { Vector3, type Object3D } from 'three';

/** Wat de ogen en het hoofd doen, naast de houding. Hoeken in radialen, blik in oogstralen, `lid` 0-1. */
export interface Look { yaw: number; pitch: number; tilt: number; x: number; y: number; lid: number }

/** Alle helden die er nu zijn: daar kijken ze naar. */
export const cast = new Set<Object3D>();
/** Waar de camera de laatste keer stond toen hij een held tekende. */
export const viewer = new Vector3(0, 6, 14);

const between = (a: number, b: number) => a + Math.random() * (b - a), clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
/** Ooghoogte in de wereld, en hoe ver iemand kan omkijken. */
const EYES = 1.45, WIDE = 1.25, BEHIND = 2.3;
/** Eén knipper: dicht, even dicht, weer open. */
const BLINK = [0.055, 0.04, 0.13], TWICE = 0.29;

/** Eigen aandacht van een held: kijkt naar wat de scène aanwijst, en anders af en toe naar de anderen of naar jou. */
export class Gaze {
  readonly look: Look = { yaw: 0, pitch: 0, tilt: 0, x: 0, y: 0, lid: 0 };
  private told: Vector3 | null = null;
  /** Zelfgekozen doel: een andere held, de camera, of een punt in de buurt. */
  private at: { who: Object3D | null; spot: Vector3; on: boolean } = { who: null, spot: new Vector3(), on: false };
  private next = between(0.6, 2.5); private wait = 0;
  private yawV = 0; private pitchV = 0; private tiltV = 0; private cock = 0;
  private goalYaw = 0; private goalPitch = 0; private v = new Vector3();
  private blinkAt = -1; private twice = false; private nextBlink = between(0.8, 4);

  constructor(private me: Object3D) {}

  watch(target: Vector3 | null) {
    if (!target !== !this.told) this.wait = between(0.06, 0.16);
    if (target) (this.told ??= new Vector3()).copy(target); else { this.told = null; this.next = between(0.8, 2.2); this.at.on = false; }
  }
  blink(twice = false) { if (this.blinkAt < 0) { this.blinkAt = 0; this.twice = twice; } }

  /** Kiest een nieuw kijkdoel, of kijkt weer rustig voor zich uit. */
  private wander() {
    const { at, me } = this;
    if (at.on) { at.on = false; this.next = between(1.6, 4.5); return; }
    const near = [...cast].filter((o) => o !== me && o.visible && o.parent === me.parent && o.position.distanceTo(me.position) < 9), dice = Math.random();
    at.on = true; at.who = null; this.next = between(1, 2.6); this.wait = 0; this.cock = Math.random() < 0.4 ? between(-0.14, 0.14) : 0;
    if (near.length && dice < 0.5) at.who = near[Math.floor(Math.random() * near.length)];
    else if (dice < 0.78) at.spot.copy(viewer);
    else { const a = me.rotation.y + between(-0.9, 0.9); at.spot.set(Math.sin(a) * 6, between(0, 3), Math.cos(a) * 6).add(me.position); }
  }

  /** `facing` = waar het lijf heen wijst, `alert` = hoeveel het personage om zich heen kijkt, `free` = mag zelf een doel kiezen. */
  update(dt: number, facing: number, alert: number, free: boolean) {
    const { look, me, v, at } = this;
    if (!this.told && free && (this.next -= dt) < 0) this.wander();
    if (this.wait > 0) this.wait -= dt;
    else {
      const on = this.told ?? (free && at.on ? (at.who ? v.copy(at.who.position).setY(at.who.position.y + EYES) : at.spot) : null); let yaw = 0, pitch = 0;
      if (on) {
        v.copy(on).sub(me.position); v.y -= EYES;
        const a = Math.atan2(v.x, v.z) - facing; yaw = Math.atan2(Math.sin(a), Math.cos(a)); pitch = -Math.atan2(v.y, Math.hypot(v.x, v.z));
        if (Math.abs(yaw) > BEHIND) yaw = pitch = 0;
      }
      yaw = clamp(yaw, -WIDE, WIDE); pitch = clamp(pitch, -0.55, 0.6);
      // Bij een grote blikwissel knippert iedereen even.
      if (Math.abs(yaw - this.goalYaw) + Math.abs(pitch - this.goalPitch) > 0.7 && Math.random() < 0.6) this.blink();
      this.goalYaw = yaw; this.goalPitch = pitch;
    }
    const spring = (x: number, vel: number, goal: number, w: number, z: number) => (vel + (goal - x) * w * w * dt) / (1 + 2 * z * w * dt + w * w * dt * dt);
    const yaw = this.goalYaw * alert, pitch = this.goalPitch * alert;
    // Het hoofd haalt het doel net niet helemaal; de ogen doen de rest en zijn er als eerste.
    this.yawV = spring(look.yaw, this.yawV, yaw * 0.84, 8.5, 0.78); look.yaw += this.yawV * dt;
    this.pitchV = spring(look.pitch, this.pitchV, pitch * 0.8, 8, 0.8); look.pitch += this.pitchV * dt;
    this.tiltV = spring(look.tilt, this.tiltV, at.on && free ? this.cock * alert : 0, 6, 0.75); look.tilt += this.tiltV * dt;
    const fast = 1 - Math.exp(-26 * dt);
    look.x += (clamp((yaw - look.yaw) * 0.75, -0.3, 0.3) - look.x) * fast; look.y += (clamp((look.pitch - pitch) * 0.75, -0.24, 0.24) - look.y) * fast;

    if ((this.nextBlink -= dt) < 0) { this.blink(Math.random() < 0.2); this.nextBlink = between(1.6, 5.4); }
    look.lid = 0;
    if (this.blinkAt >= 0) {
      this.blinkAt += dt; const [shut, hold, open] = BLINK, whole = shut + hold + open, again = this.twice && this.blinkAt > TWICE, t = again ? this.blinkAt - TWICE : this.blinkAt;
      look.lid = t < shut ? t / shut : t < shut + hold ? 1 : Math.max(0, 1 - (t - shut - hold) / open) ** 1.5;
      if (t > whole && (again || !this.twice)) this.blinkAt = -1;
    }
  }
}
