import type { GameMeta } from '../types';

export const blockDrop: GameMeta = {
  id: 'block-drop', title: 'Block Drop', tagline: 'Bouw de hoogste toren',
  goal: 'Laat elk blok op het juiste moment vallen en bouw de hoogste toren.',
  how: [
    'Elk blok heeft een andere breedte.',
    'Valt het scheef, dan gaat de toren wiebelen en wordt het volgende blok lastiger.',
    'Je hebt maar beperkt de tijd.',
  ],
  modes: {
    ffa: 'Ieder bouwt een eigen toren.',
    duel: 'Eén tegen één, elk een eigen toren.',
    teams: 'Teamgenoten bouwen om de beurt aan één toren.',
    onevsthree: 'De uitdager bouwt alleen, de andere drie om de beurt aan één toren.',
    coop: 'Bouw om de beurt samen één toren tot voorbij de vlag.',
  },
  controls: { stick: 'none', a: 'Laat vallen' },
  colors: ['#2b3a67', '#ff9b54', '#ffe0b0'],
  emblem: `<g stroke="#fff4dc" stroke-width="3"><rect x="24" y="68" width="52" height="20" rx="4" fill="#ff9b54"/><rect x="29" y="46" width="46" height="20" rx="4" fill="#ffd27a"/><rect x="38" y="16" width="36" height="20" rx="4" fill="#6fb7ff"/></g>`,
};
