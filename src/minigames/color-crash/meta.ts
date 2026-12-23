import type { GameMeta } from '../types';

/** Gestreepte zon boven een vloer van gloeiende tegels; de goede tegel schiet omhoog. */
const TILES: [color: string, d: string][] = [
  ['#1257ff', 'M7.4 91H33.4L36.3 78H14.8z'], ['#ffe72e', 'M37 91H63L60.8 78H39.2z'], ['#22d8ff', 'M66.6 91H92.6L85.2 78H63.7z'],
  ['#22d8ff', 'M15.6 76.5H36.6L38.5 67.7H20.5z'], ['#ff7a12', 'M63.4 76.5H84.4L79.5 67.7H61.5z'],
  ['#8a2bff', 'M21.1 66.7H38.8L40.2 60.4H24.7z'], ['#1fd64f', 'M41.2 66.7H58.8L57.7 60.4H42.3z'], ['#1257ff', 'M61.2 66.7H78.9L75.3 60.4H59.8z'],
];

export const colorCrash: GameMeta = {
  id: 'color-crash', title: 'Color Crash', tagline: 'Ren naar de juiste kleur',
  goal: 'Sta op de kleur van het grote scherm voordat de tijd om is.',
  how: [
    'Elke kleur heeft een eigen teken, op het scherm en op de tegels.',
    'Flikkert een tegel? Dan krijgt hij zo een andere kleur.',
    'Wie fout staat, zakt door de vloer en krijgt geen punten.',
  ],
  modes: {
    ffa: 'Iedereen speelt voor zichzelf. Wie het vaakst goed staat, wint.',
    duel: 'Eén tegen één op dezelfde vloer. Vroeg goed staan telt mee.',
    teams: 'Elk team heeft een eigen kleur op het scherm.',
    onevsthree: 'De uitdager zoekt een zeldzame kleur, maar die is meer waard.',
    coop: 'Op elke tegel past maar één speler. Haal samen genoeg goede landingen.',
  },
  controls: { stick: 'free' },
  colors: ['#1b0b3f', '#ff2e9a', '#4df3ff'],
  emblem: `<defs><linearGradient id="color-crash-sun" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffe45c"/><stop offset=".5" stop-color="#ff8a2b"/><stop offset="1" stop-color="#ff1f8f"/></linearGradient><linearGradient id="color-crash-top" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ff8ac6"/><stop offset="1" stop-color="#ff1f8f"/></linearGradient></defs>
<path d="M50 5a29 29 0 0 1 28.6 24.2H21.4A29 29 0 0 1 50 5zM21 32.2h58a29 29 0 0 1-.7 6.4H21.7a29 29 0 0 1-.7-6.4zM22.8 42.2h54.4a29 29 0 0 1-2.7 5.4H25.5a29 29 0 0 1-2.7-5.4zM28.4 51.6h43.2a29 29 0 0 1-3.8 3.9H32.2a29 29 0 0 1-3.8-3.9z" fill="url(#color-crash-sun)"/>
<g stroke="#1b0b3f" stroke-width="2.6" stroke-linejoin="round"><path d="M2 95.5 20.5 58h59L98 95.5z" fill="#2c1266"/>${TILES.map(([fill, d]) => `<path fill="${fill}" d="${d}"/>`).join('')}<path d="M39.5 76.5h21L59 67.7H41z" fill="#12052e"/></g>
<path d="M36 74V57h28v17z" fill="#ff5cb0" opacity=".45"/>
<g stroke="#1b0b3f" stroke-width="2.6" stroke-linejoin="round"><path d="M34 52v9.5q0 2 2 2h28q2 0 2-2V52z" fill="#b80a63"/><path d="M39.5 34.5h21q2.3 0 2.8 2.2L67 50.5q.8 3.3-2.6 3.3H35.6q-3.4 0-2.6-3.3l3.7-13.8q.5-2.2 2.8-2.2z" fill="url(#color-crash-top)"/></g>
<path d="m50 36.3 2.5 4.7 6.3.4-4.7 3.3 2.2 5.5-6.3-3-6.3 3 2.2-5.5-4.7-3.3 6.3-.4z" fill="#fff"/>
<path d="M13 22l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5zM88 12l1.2 3.3 3.3 1.2-3.3 1.2L88 21l-1.2-3.3-3.3-1.2 3.3-1.2z" fill="#4df3ff"/>`,
};
