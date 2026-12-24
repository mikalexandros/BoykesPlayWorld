import type { GameMeta } from '../types';

export const paintClash: GameMeta = {
  id: 'paint-clash', kind: '3d', title: 'Verfclash', tagline: 'Paintball in de baai', goal: 'Paintball in de baai.', how: ['Paintball in de baai.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team.' },
  controls: { stick: 'free', look: true }, tie: 'de laatste ronde', colors: ['#22304a', '#2e9ca6', '#fffaf1'],
  emblem: '<circle cx="50" cy="50" r="40" fill="#fffaf1"/>',
};
