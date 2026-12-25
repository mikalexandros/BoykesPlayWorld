import type { GameMeta } from '../types';

export const bounceOut: GameMeta = {
  id: 'bounce-out', kind: '2d', title: 'Stuiterbal', tagline: 'Hou de bal uit je doel',
  goal: 'Bewaak je kant. Wie als laatste overblijft, wint.',
  how: [
    'Raak je de bal met de punt van je batje, dan gaat hij schuin weg.',
    'Smash vlak voordat de bal er is: dan gaat hij harder. Schuif je erbij, dan krijgt hij een bocht.',
    'Met meer spelers op één scherm is links altijd links op het scherm.',
  ],
  modes: {
    ffa: 'Zijn je levens op? Dan komt er een muur op jouw kant.',
    duel: 'Jullie staan tegenover elkaar. De zijkanten zijn muren.',
    teams: 'Je teamgenoot bewaakt de kant tegenover je.',
  },
  controls: { stick: 'sides', a: 'Smash', move: 'Schuiven' },
  tie: 'wie de bal het vaakst terugsloeg',
  colors: ['#24334c', '#2a87d3', '#ffffff'],
  emblem: '<path d="M32 9h36l25 25v36L68 95H32L7 70V34z" fill="#1c5d93" stroke="#1c5d93" stroke-width="6" stroke-linejoin="round"/><path d="M32 5h36l25 25v36L68 91H32L7 66V30z" fill="#ffffff" stroke="#2a87d3" stroke-width="5" stroke-linejoin="round"/><path d="M36 17h28l17 17v28L64 79H36L19 62V34z" fill="#2a87d3"/><path d="M42 64 56 40" stroke="#ffffff" stroke-width="7" stroke-linecap="round" opacity=".4"/><rect x="26" y="66" width="30" height="9" rx="4.5" fill="#e65545" stroke="#ffffff" stroke-width="3"/><rect x="45" y="21" width="28" height="8" rx="4" fill="#ffffff"/><circle cx="58" cy="37" r="8" fill="#ffffff"/>',
};
