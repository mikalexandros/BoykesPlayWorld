import type { GameMeta } from '../types';

export const bounceOut: GameMeta = {
  id: 'bounce-out', kind: '2d', title: 'Stuiterbal', tagline: 'Bewaak je kant', goal: 'Bewaak je kant.', how: ['Bewaak je kant.'],
  modes: { ffa: 'Ieder speelt voor zichzelf.', duel: 'Eén tegen één.', teams: 'Samen tegen het andere team.' },
  controls: { stick: 'sides' }, tie: 'de laatste ronde', colors: ['#22304a', '#2e9ca6', '#fffaf1'],
  emblem: '<circle cx="50" cy="50" r="40" fill="#fffaf1"/>',
};
