import type { GameMeta } from '../types';

export const knockOff: GameMeta = {
  id: 'knock-off', kind: '3d', title: 'Bokseiland', tagline: 'Sla iedereen eraf', goal: 'Sla iedereen eraf.', how: ['Sla iedereen eraf.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team.' },
  controls: { stick: 'free', look: true }, tie: 'de laatste ronde', colors: ['#22304a', '#2e9ca6', '#fffaf1'],
  emblem: '<circle cx="50" cy="50" r="40" fill="#fffaf1"/>',
};
