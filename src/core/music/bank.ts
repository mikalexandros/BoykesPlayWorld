import { loops, RATE, record, rootOf, type Voice, type Work } from './samples';

export interface Sample { buffer: AudioBuffer; root: number; loop: boolean }

/** Zoveel opnamen liggen tegelijk bij de worker: hij hoeft dan niet op een druk beeld te wachten, en iets dringends kan nog voor. */
const AHEAD = 6;

/** Bewaart alle opnamen en laat ontbrekende uitrekenen, de dringendste eerst. */
export class Bank {
  private ready = new Map<string, Sample>();
  private queue: [Voice, number][] = [];
  private busy = new Map<string, [Voice, number]>();
  /** `null` = deze browser kan het niet; dan rekenen we zelf tussen de beelden door. */
  private worker: Worker | null | undefined;
  private work: { job: [Voice, number]; steps: Work } | null = null;

  /** Geeft de opname, of niets als die nog niet klaar is. */
  get(voice: Voice, midi = 60): Sample | undefined { return this.ready.get(voice + rootOf(voice, midi)); }

  /** Zet opnamen vooraan in de rij. */
  want(list: Iterable<[Voice, number]>) {
    const keys = new Set<string>(), fresh: [Voice, number][] = [];
    for (const [v, m] of list) {
      const root = rootOf(v, m), key = v + root;
      if (keys.has(key) || this.ready.has(key) || this.busy.has(key)) continue;
      keys.add(key); fresh.push([v, root]);
    }
    this.queue = [...fresh, ...this.queue.filter(([v, r]) => !keys.has(v + r))];
    this.next();
  }

  private next() {
    if (this.worker === undefined && this.queue.length) this.hire();
    while (this.queue.length && this.busy.size < (this.worker ? AHEAD : 1)) {
      const job = this.queue.shift()!;
      this.busy.set(job[0] + job[1], job);
      if (this.worker) this.worker.postMessage(job); else { this.work = { job, steps: record(...job) }; setTimeout(this.slice, 8); }
    }
  }
  private hire() {
    try {
      const w = this.worker = new Worker(new URL('./samples.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = ({ data: [voice, root, channels] }: MessageEvent<[Voice, number, Float32Array[]]>) => this.store(voice, root, channels);
      w.onerror = () => { w.terminate(); this.worker = null; this.queue.unshift(...this.busy.values()); this.busy.clear(); this.next(); };
    } catch { this.worker = null; }
  }
  private slice = () => {
    const { job, steps } = this.work!, end = performance.now() + 5;
    let step = steps.next();
    while (!step.done && performance.now() < end) step = steps.next();
    if (step.done) this.store(...job, step.value); else setTimeout(this.slice, 8);
  };
  private store(voice: Voice, root: number, data: Float32Array[]) {
    const buffer = new AudioBuffer({ length: data[0].length, numberOfChannels: data.length, sampleRate: RATE });
    data.forEach((o, i) => buffer.copyToChannel(o as Float32Array<ArrayBuffer>, i));
    this.ready.set(voice + root, { buffer, root, loop: loops(voice) }); this.busy.delete(voice + root);
    this.next();
  }
}
