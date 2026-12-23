import type { GameMeta } from '../types';

export const balancePanic: GameMeta = {
  id: 'balance-panic', title: 'Balance Panic', tagline: 'Blijf in evenwicht',
  goal: 'Blijf zo lang mogelijk op de wiebelende plaat staan.',
  how: [
    'De plaat kantelt steeds harder en van richting.',
    'Ontwijk de rollende ballen: die duwen je weg.',
    'Je botst tegen elkaar aan, dus kies je plek.',
  ],
  modes: {
    ffa: 'De laatste die blijft staan wint.',
    duel: 'Eén tegen één: wie valt er het eerst?',
    teams: 'Het team dat samen het langst blijft staan wint.',
    onevsthree: 'De uitdager bestuurt de plaat en probeert de andere drie eraf te schudden.',
    coop: 'Jullie gewicht stuurt de plaat. Houd hem samen recht tot de tijd om is.',
  },
  controls: { stick: 'free' },
  colors: ['#7a1424', '#e8352e', '#ffd98a'],
  emblem: `<circle cx="50" cy="70" r="20" fill="#e8352e" stroke="#ffe9c0" stroke-width="4"/><rect x="8" y="40" width="84" height="12" rx="6" fill="#ffd98a" transform="rotate(-12 50 46)"/>`,
};
