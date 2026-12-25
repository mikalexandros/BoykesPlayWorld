import type { GameMeta } from '../types';

export const knockOff: GameMeta = {
  id: 'knock-off', kind: '3d', title: 'Bokseiland', tagline: 'Sla ze het water in',
  goal: 'Sla de anderen van de ring af.',
  how: ['Houd stoten vast voor een harde uithaal.', 'Hoe vaker je geraakt bent, hoe verder je vliegt.', 'Eraf slaan is +100, eraf vallen is −50.'],
  modes: { ffa: 'Alleen je eigen punten tellen.', duel: 'Eén tegen één op een kleinere ring.', teams: 'Twee tegen twee. Je teamgenoot kun je niet raken.' },
  controls: { stick: 'free', look: true, a: 'Stoten', b: 'Duiken' }, tie: 'wie de meeste klappen uitdeelde', colors: ['#24334c', '#1c5d93', '#ffffff'],
  emblem: '<circle cx="50" cy="50" r="46" fill="#dfecf6"/><g transform="rotate(16 50 50)"><path d="M34 60C25 55 22 46 23 36 25 22 36 14 50 14c15 0 26 10 26 25 0 9-4 16-10 21z" fill="#e65545"/><path d="M42 58c-10-1-20-7-22-15-1-6 5-9 10-5 5 5 10 6 17 5 8-1 11 5 8 10-2 4-7 6-13 5z" fill="#ca4a3c"/><rect x="32" y="62" width="36" height="17" rx="6" fill="#ffffff"/></g>',
};
