import { describe, expect, it } from 'vitest';

const code = import.meta.glob<string>('../src/**/*.ts', { query: '?raw', import: 'default', eager: true });
const css = Object.values(import.meta.glob<string>('../src/**/*.css', { query: '?raw', import: 'default', eager: true })).join('\n'), ts = Object.values(code).join('\n');

describe('stijl en geluid', () => {
  it('gebruikt alleen kleuren en maten die bestaan', () => {
    const known = new Set([...`${css}\n${ts}`.matchAll(/(--[\w-]+)['"`]?\s*[:,]/g)].map((m) => m[1]));
    const missing = [...css.matchAll(/var\((--[\w-]+)\)/g)].map((m) => m[1]).filter((name) => !known.has(name));
    expect(known.size).toBeGreaterThan(20);
    expect([...new Set(missing)]).toEqual([]);
  });

  it('kent geen geluid dat nergens klinkt', () => {
    const list = /export type Sound = ([\s\S]*?);/.exec(code['../src/core/audio.ts'])![1].replace(/\/\*\*[\s\S]*?\*\//g, '');
    const names = [...list.matchAll(/'(\w+)'/g)].map((m) => m[1]), used = Object.keys(code).filter((f) => !/core\/(audio|music)/.test(f)).map((f) => code[f]).join('\n');
    expect(names.length).toBeGreaterThan(20);
    expect(names.filter((n) => !used.includes(`'${n}'`))).toEqual([]);
  });
});
