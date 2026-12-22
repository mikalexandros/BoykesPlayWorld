export const ease = {
  linear: (t: number) => t,
  out: (t: number) => 1 - (1 - t) ** 3,
  inOut: (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2),
  back: (t: number) => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2,
  bounce: (t: number) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  },
};

interface Job { age: number; duration: number; update: (t: number) => void; done: () => void; ease: (t: number) => number }

/**
 * Tijdlijn per scène. Stopt een scène, dan wordt haar tijdlijn niet meer bijgewerkt en
 * lopen openstaande animaties (en de async-flow die erop wacht) vanzelf nergens meer door.
 */
export class Timeline {
  speed = 1;
  private jobs = new Set<Job>();

  tween(duration: number, update: (t: number) => void, easing = ease.inOut): Promise<void> {
    return new Promise((done) => this.jobs.add({ age: 0, duration: Math.max(duration, 1e-4), update, done, ease: easing }));
  }
  wait(seconds: number) { return this.tween(seconds, () => {}); }

  update(dt: number) {
    for (const j of [...this.jobs]) {
      j.age += dt * this.speed;
      const t = Math.min(1, j.age / j.duration);
      j.update(j.ease(t));
      if (t === 1) { this.jobs.delete(j); j.done(); }
    }
  }
  clear() { this.jobs.clear(); }
}
