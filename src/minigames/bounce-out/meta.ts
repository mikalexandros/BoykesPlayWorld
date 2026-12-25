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
  colors: ['#22304a', '#2e8f92', '#fffaf1'],
  emblem: `<path d="M31 8h38l23 23v38L69 92H31L8 69V31z" fill="#c08a56" stroke="#c08a56" stroke-width="8" stroke-linejoin="round"/><path d="M34 16h32l18 18v32L66 84H34L16 66V34z" fill="#1f6f75"/>
<circle cx="50" cy="50" r="13" fill="none" stroke="#fffaf1" stroke-width="3" opacity=".45"/><path d="M40 74 60 42" stroke="#fffaf1" stroke-width="7" stroke-linecap="round" opacity=".35"/>
<rect x="24" y="72" width="32" height="9" rx="4.5" fill="#f26b4e"/><rect x="44" y="19" width="32" height="9" rx="4.5" fill="#f4b942"/><circle cx="62" cy="39" r="8.5" fill="#fffaf1"/>`,
};
