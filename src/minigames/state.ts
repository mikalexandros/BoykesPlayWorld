/**
 * Spelstand inpakken voor over de lijn, en weer terugzetten. Terugzetten gebeurt in de bestaande objecten, want het beeld
 * houdt daar verwijzingen naar vast. Dingen met een `id` (zoals ballen) blijven zichzelf, ook als hun plek in de lijst verschuift.
 */
const WORDS: Record<string, number> = { '~+': Infinity, '~-': -Infinity, '~?': NaN };
type Bag = Record<string, unknown>;

/** Gewone JSON-waarde van `v`; functies en `skip` blijven achter. Getallen worden niet afgerond: dan zou een klok die precies op nul uitkomt op het ene apparaat een tel eerder aflopen dan op het andere. */
export function pack(v: unknown, skip?: object): unknown {
  if (typeof v === 'number') return Number.isFinite(v) ? v : Number.isNaN(v) ? '~?' : v > 0 ? '~+' : '~-';
  if (typeof v !== 'object' || v === null) return v;
  if (Array.isArray(v)) return v.map((e) => pack(e, skip));
  if (v instanceof Map) return { '~map': pack([...v], skip) };
  if (v instanceof Set) return { '~set': pack([...v], skip) };
  const out: Bag = {};
  for (const [k, e] of Object.entries(v)) if (e !== undefined && typeof e !== 'function' && e !== skip) out[k] = pack(e, skip);
  return out;
}

/** Zet een ingepakte waarde terug in `old` en geeft wat er nu op die plek hoort. */
export function patch(old: unknown, v: unknown): unknown {
  if (typeof v === 'string') return v in WORDS ? WORDS[v] : v;
  if (typeof v !== 'object' || v === null) return v;
  if (Array.isArray(v)) {
    const list: unknown[] = Array.isArray(old) ? old : [], named = new Map(list.flatMap((e) => (hasId(e) ? [[e.id, e] as const] : [])));
    const from = v.map((e, i) => (hasId(e) ? named.get(e.id) : list[i]));
    v.forEach((e, i) => { list[i] = patch(from[i], e); }); list.length = v.length;
    return list;
  }
  if ('~map' in v) { const m = old instanceof Map ? old : new Map<unknown, unknown>(), all = patch(null, v['~map']) as [unknown, unknown][]; m.clear(); all.forEach(([k, e]) => m.set(k, e)); return m; }
  if ('~set' in v) { const s = old instanceof Set ? old : new Set<unknown>(), all = patch(null, v['~set']) as unknown[]; s.clear(); all.forEach((e) => s.add(e)); return s; }
  const into = (typeof old === 'object' && old !== null && !Array.isArray(old) ? old : {}) as Bag;
  for (const k of Object.keys(into)) if (!(k in v) && typeof into[k] !== 'function') delete into[k];
  for (const [k, e] of Object.entries(v)) if (k !== '__proto__') into[k] = patch(into[k], e);
  return into;
}
const hasId = (e: unknown): e is { id: number } => typeof e === 'object' && e !== null && typeof (e as Bag).id === 'number';
