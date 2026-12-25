import type { GameMeta } from '../types';

export const paintClash: GameMeta = {
  id: 'paint-clash', kind: '3d', title: 'Verfclash', tagline: 'Paintball in een spierwitte arena',
  goal: 'Raak de anderen met verf. Drie treffers en ze zijn even uit!',
  how: ['Houd schieten ingedrukt om door te vuren.', 'Een verfbom geeft iedereen dichtbij twee treffers. Daarna moet je zes tellen laden.', 'Iemand uitschakelen is 50 punten, elke treffer 5.'],
  modes: { ffa: 'Iedereen is je tegenstander.', duel: 'Eén tegenstander, één arena.', teams: 'Jullie verf gaat dwars door je teamgenoot heen.' },
  controls: { stick: 'free', look: true, a: 'Schieten', b: 'Verfbom' }, tie: 'wie het minst geraakt is', colors: ['#22304a', '#e9a13b', '#fffaf1'],
  emblem: '<path d="M50 9c9 0 9 10 17 13s15-5 20 2-3 13-2 21 12 9 10 17-13 5-18 11 0 16-8 18-10-8-19-8-13 10-21 7-1-14-7-20S7 65 6 57s11-8 13-16-8-14-2-21 13 1 20-3S41 9 50 9Z" fill="#f26b4e"/><circle cx="50" cy="51" r="22" fill="none" stroke="#fffaf1" stroke-width="7"/><path d="M50 21v16M50 65v16M20 51h16M64 51h16" stroke="#fffaf1" stroke-width="7" stroke-linecap="round"/><circle cx="50" cy="51" r="5" fill="#22304a"/>',
};
