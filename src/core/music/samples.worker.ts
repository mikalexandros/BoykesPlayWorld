import { compute, type Job } from './samples';

/** Rekent opnamen uit op een andere processorkern, zodat het spel er niets van merkt. */
onmessage = ({ data: job }: MessageEvent<Job>) => {
  const work = compute(job);
  let step = work.next();
  while (!step.done) step = work.next();
  postMessage([job, step.value], { transfer: step.value.map((o) => o.buffer) });
};
