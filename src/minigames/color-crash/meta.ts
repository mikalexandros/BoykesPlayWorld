import type { GameMeta } from '../types';

export const colorCrash: GameMeta = {
  id: 'color-crash', title: 'Color Crash', tagline: 'De juiste kleur',
  goal: 'Sta op de kleur van het grote scherm voordat de tijd om is.',
  how: [
    'Elke ronde gaat sneller en er komen kleuren bij.',
    'Let op: sommige tegels verspringen op het laatste moment.',
    'Wie fout staat, krijgt die ronde geen punten.',
  ],
  modes: {
    ffa: 'Iedereen speelt voor zichzelf. De meeste goede rondes wint.',
    duel: 'Eén tegen één op dezelfde vloer.',
    teams: 'Elk team krijgt zijn eigen kleur op het scherm.',
    onevsthree: 'De uitdager krijgt een zeldzame kleur, maar die telt dubbel zo zwaar.',
    coop: 'Haal samen genoeg goede landingen voor de laatste ronde voorbij is.',
  },
  controls: { stick: 'free' },
  colors: ['#1b0b3f', '#ff2e9a', '#4df3ff'],
  emblem: `<g stroke="#fff" stroke-width="3"><rect x="14" y="14" width="34" height="34" rx="7" fill="#ff2e9a"/><rect x="52" y="14" width="34" height="34" rx="7" fill="#4df3ff"/><rect x="14" y="52" width="34" height="34" rx="7" fill="#ffe14d"/><rect x="52" y="52" width="34" height="34" rx="7" fill="#7cff6b"/></g>`,
};
