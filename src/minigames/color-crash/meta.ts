import type { GameMeta } from '../types';

export const colorCrash: GameMeta = {
  id: 'color-crash', kind: '3d', title: 'Kleurenklap', tagline: 'Sta op de goede kleur, of val',
  goal: 'Ga op een tegel van de geroepen kleur staan.',
  how: ['Er wordt een kleur geroepen. Loop erheen voor de balk leeg is.', 'De andere tegels klappen weg. Wie valt, landt meteen weer op het plein.', 'Goed staan levert punten op, vroeg staan een beetje extra. Duw anderen van hun tegel.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team. Je maat kun je niet duwen.' },
  controls: { stick: 'free', look: true, a: 'Duwen' }, tie: 'wie er het vroegst stond', colors: ['#24334c', '#2a87d3', '#ffffff'],
  emblem: '<path d="M22 94a12 12 0 0 1 1-24 17 17 0 0 1 32-4 14 14 0 0 1 22 8 10 10 0 0 1 2 20z" fill="#b8d4ea"/><rect x="8" y="17" width="42" height="42" rx="10" fill="#1c5d93"/><rect x="8" y="12" width="42" height="42" rx="10" fill="#2a87d3"/><circle cx="29" cy="33" r="9.5" fill="#ffffff"/><g transform="rotate(22 74 38)"><rect x="56" y="24" width="36" height="36" rx="9" fill="#ca4a3c"/><rect x="56" y="19" width="36" height="36" rx="9" fill="#e65545"/><path d="M74 28v15M67 38l7 7 7-7" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></g>',
};
