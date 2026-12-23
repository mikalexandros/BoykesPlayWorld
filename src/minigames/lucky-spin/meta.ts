import type { GameMeta } from '../types';

export const luckySpin: GameMeta = {
  id: 'lucky-spin', title: 'Lucky Spin', tagline: 'Durf jij te kiezen?',
  goal: 'Kies waar je op inzet en rem het rad op het goede moment.',
  how: [
    'Kies eerst op welk vak je inzet. Zeldzame vakken betalen meer.',
    'Rem daarna zelf: goed getimed komt jouw vak onder de wijzer.',
    'Elke ronde draait het rad sneller. De laatste telt dubbel.',
  ],
  modes: {
    ffa: 'Ieder draait aan een eigen rad. De meeste punten wint.',
    duel: 'Eén tegen één, elk een eigen rad.',
    teams: 'De punten van beide teamgenoten tellen samen.',
    onevsthree: 'De uitdager draait een gouden rad met hogere prijzen en meer lege vakken.',
    coop: 'Draai samen genoeg punten bij elkaar.',
  },
  controls: { stick: 'sides', a: 'Inzetten' },
  colors: ['#06382f', '#d9a441', '#fff1c4'],
  emblem: `<circle cx="50" cy="54" r="36" fill="#0b5a4a" stroke="#f0c35a" stroke-width="6"/><path d="M50 54 V18 M50 54 L81 72 M50 54 L19 72" stroke="#f0c35a" stroke-width="4"/><path d="M50 26 L42 8 H58Z" fill="#fff1c4"/>`,
};
