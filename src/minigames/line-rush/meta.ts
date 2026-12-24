import type { GameMeta } from '../types';

export const lineRush: GameMeta = {
  id: 'line-rush', kind: '2d', title: 'Lijnrace', tagline: 'Raak geen lijn', goal: 'Raak geen lijn.', how: ['Raak geen lijn.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team.' },
  controls: { stick: 'sides' }, tie: 'de laatste ronde', colors: ['#22304a', '#2e9ca6', '#fffaf1'],
  emblem: '<circle cx="50" cy="50" r="40" fill="#fffaf1"/>',
};
