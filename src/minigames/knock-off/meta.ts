import type { GameMeta } from '../types';

export const knockOff: GameMeta = {
  id: 'knock-off', kind: '3d', title: 'Bokseiland', tagline: 'Sla ze het water in',
  goal: 'Sla de anderen van de ring af.',
  how: ['Houd stoten vast voor een harde uithaal.', 'Hoe vaker je geraakt bent, hoe verder je vliegt.', 'Eraf slaan is +100, eraf vallen is −50.'],
  modes: { ffa: 'Alleen je eigen punten tellen.', duel: 'Eén tegen één op een kleinere ring.', teams: 'Twee tegen twee. Je teamgenoot kun je niet raken.' },
  controls: { stick: 'free', look: true, a: 'Stoten', b: 'Duiken' }, tie: 'wie de meeste klappen uitdeelde', colors: ['#24334c', '#1c5d93', '#ffffff'],
  emblem: '<g transform="rotate(16 50 50)"><path d="M32 64C21 58 16 46 17 34 19 17 33 7 50 7c19 0 32 12 32 30 0 11-5 20-12 27z" fill="#e65545"/><path d="M43 60c-13-1-25-9-27-19-1-8 6-11 12-6 6 6 13 7 21 6 10-1 14 6 10 13-3 5-8 7-16 6z" fill="#ca4a3c"/><path d="M38 17c4-3 10-4 16-3" fill="none" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/><rect x="28" y="65" width="46" height="24" rx="8" fill="#1c5d93"/><rect x="28" y="62" width="46" height="22" rx="8" fill="#2a87d3"/><path d="M35 73h32" stroke="#ffffff" stroke-width="6" stroke-linecap="round"/></g>',
};
