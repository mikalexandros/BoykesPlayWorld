/** Eén stap van mulberry32: geeft de nieuwe staat en een getal in [0,1). Serialiseerbaar, dus geschikt voor online play. */
export function nextRandom(state: number): [state: number, value: number] {
  const s = (state + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return [s, ((t ^ (t >>> 14)) >>> 0) / 4294967296];
}

export function makeRandom(seed: number): () => number {
  let state = seed | 0;
  return () => {
    const [s, v] = nextRandom(state);
    state = s;
    return v;
  };
}
