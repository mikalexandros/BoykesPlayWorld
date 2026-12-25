import type { GameMeta } from '../types';

export const colorCrash: GameMeta = {
  id: 'color-crash', kind: '3d', title: 'Kleurenklap', tagline: 'Sta op de goede kleur, of val',
  goal: 'Ga op een tegel van de geroepen kleur staan.',
  how: ['Er wordt een kleur geroepen. Loop erheen voor de balk leeg is.', 'De andere tegels klappen weg. Wie valt, landt meteen weer op het plein.', 'Goed staan levert punten op, vroeg staan een beetje extra. Duw anderen van hun tegel.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team. Je maat kun je niet duwen.' },
  controls: { stick: 'free', look: true, a: 'Duwen' }, tie: 'wie er het vroegst stond', colors: ['#24334c', '#2a87d3', '#ffffff'],
  // Een vaste tegel op een wolk, en een tegel die wegklapt.
  emblem: '<rect x="10" y="16" width="38" height="38" rx="8" fill="#ffffff"/><circle cx="29" cy="35" r="9" fill="#ffffff"/><rect x="55" y="25" width="34" height="34" rx="8" fill="#e65545" transform="rotate(24 72 42)"/><path d="M72 31 L81 48 H63Z" fill="#ffffff" transform="rotate(24 72 42)"/><path d="M22 90 a12 12 0 0 1 1 -24 a17 17 0 0 1 32 -4 a14 14 0 0 1 22 8 a10 10 0 0 1 2 20Z" fill="#bcdbe6"/>',
};
