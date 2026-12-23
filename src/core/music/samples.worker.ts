import { record, type Voice } from './samples';

/** Rekent opnamen uit op een andere processorkern, zodat het spel er niets van merkt. */
onmessage = ({ data: [voice, root] }: MessageEvent<[Voice, number]>) => {
  const work = record(voice, root);
  let step = work.next();
  while (!step.done) step = work.next();
  postMessage([voice, root, step.value], { transfer: step.value.map((o) => o.buffer) });
};
