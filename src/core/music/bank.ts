import { stereo } from './mixer';
import { echoes, type RoomName } from './rooms';
import { loops, record, rootOf, type Voice } from './samples';
import { RATE, type Work } from './synth';

export interface Sample { buffer: AudioBuffer; root: number; loop: boolean; used: number }
/** Eén klank op één toonhoogte, of de galm van een ruimte op een bemonsteringssnelheid. */
export type Job = [what: Voice | RoomName, root: number];
export const isRoom = (what: Job[0]): what is RoomName => what === 'hal' || what === 'grot';
export const compute = ([what, root]: Job): Work => isRoom(what) ? echoes(what, root) : record(what, root);

/** Zoveel opnamen liggen tegelijk bij de worker: hij hoeft dan niet op een druk beeld te wachten, en iets dringends kan nog voor. */
const AHEAD = 6;
/** Boven zoveel bytes gaan de opnamen weg die het langst niet klonken. Terug op die plek zijn ze zo weer uitgerekend. */
const ROOM = 72e6;

/** Bewaart alle opnamen en laat ontbrekende uitrekenen, de dringendste eerst. */
export class Bank {
  private ready = new Map<string, Sample>(); private rooms = new Map<string, Float32Array[]>(); private kept = new Set<string>(); private bytes = 0;
  private queue: Job[] = [];
  private busy = new Map<string, Job>();
  /** `null` = deze browser kan het niet; dan rekenen we zelf tussen de beelden door. */
  private worker: Worker | null | undefined;
  private work: { job: Job; steps: Work } | null = null;

  /** Geeft de opname. Is die er nog niet, dan een buur: liever een tikje te licht of te donker dan een gat in de melodie. */
  get(voice: Voice, midi = 60): Sample | undefined {
    const root = rootOf(voice, midi), s = this.ready.get(voice + root) ?? this.ready.get(voice + (root + 3)) ?? this.ready.get(voice + (root - 3));
    if (s) s.used = performance.now();
    return s;
  }
  has(voice: Voice, midi = 60) { return this.ready.has(voice + rootOf(voice, midi)); }
  /** De galm van een ruimte, of niets zolang die nog wordt uitgerekend. */
  room(name: RoomName, rate: number) { const r = this.rooms.get(name + rate); if (!r) this.ask([[name, rate]], true); return r; }

  /** Vraagt opnamen aan: dringend = vooraan in de rij. `keep` = blijft altijd klaarliggen. */
  want(list: Iterable<readonly [Voice, number]>, urgent = true, keep = false) { this.ask([...list].map(([v, m]): Job => [v, rootOf(v, m)]), urgent, keep); }
  private ask(list: Job[], urgent: boolean, keep = false) {
    const keys = new Set<string>(), fresh: Job[] = [];
    for (const [v, r] of list) {
      const key = v + r;
      if (keep) this.kept.add(key);
      if (keys.has(key) || this.ready.has(key) || this.rooms.has(key) || this.busy.has(key)) continue;
      keys.add(key); fresh.push([v, r]);
    }
    if (!fresh.length) return;
    if (urgent) this.queue = [...fresh, ...this.queue.filter(([v, r]) => !keys.has(v + r))];
    else { const waiting = new Set(this.queue.map(([v, r]) => v + r)); this.queue.push(...fresh.filter(([v, r]) => !waiting.has(v + r))); }
    this.next();
  }

  private next() {
    if (this.worker === undefined && this.queue.length) this.hire();
    while (this.queue.length && this.busy.size < (this.worker ? AHEAD : 1)) {
      const job = this.queue.shift()!;
      this.busy.set(job[0] + job[1], job);
      if (this.worker) this.worker.postMessage(job); else { this.work = { job, steps: compute(job) }; setTimeout(this.slice, 8); }
    }
  }
  private hire() {
    try {
      const w = this.worker = new Worker(new URL('./samples.worker.ts', import.meta.url), { type: 'module' });
      w.onmessage = ({ data: [job, channels] }: MessageEvent<[Job, Float32Array[]]>) => this.store(job, channels);
      w.onerror = () => { w.terminate(); this.worker = null; this.queue.unshift(...this.busy.values()); this.busy.clear(); this.next(); };
    } catch { this.worker = null; }
  }
  private slice = () => {
    const { job, steps } = this.work!, end = performance.now() + 5;
    let step = steps.next();
    while (!step.done && performance.now() < end) step = steps.next();
    if (step.done) this.store(job, step.value); else setTimeout(this.slice, 8);
  };
  private store([what, root]: Job, data: Float32Array[]) {
    const key = what + root;
    if (isRoom(what)) this.rooms.set(key, data);
    else {
      this.ready.set(key, { buffer: stereo(data, RATE), root, loop: loops(what), used: performance.now() });
      this.bytes += data.length * data[0].length * 4; if (this.bytes > ROOM) this.tidy();
    }
    this.busy.delete(key); this.next();
  }
  private tidy() {
    const idle = [...this.ready].filter(([key, s]) => !this.kept.has(key) && performance.now() - s.used > 20000).sort(([, a], [, b]) => a.used - b.used);
    for (const [key, { buffer }] of idle) { if (this.bytes < ROOM * 0.85) break; this.ready.delete(key); this.bytes -= buffer.length * buffer.numberOfChannels * 4; }
  }
}
