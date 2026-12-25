import type { GameMeta } from '../types';

export const lineRush: GameMeta = {
  id: 'line-rush', kind: '2d', title: 'Lijnrace', tagline: 'Wie blijft het langst rijden?',
  goal: 'Raak geen lijn en blijf van de rand.',
  how: ['Je rijdt vanzelf en trekt een lijn achter je aan. In elke lijn zitten gaten.', 'Een sprong gaat over één lijn heen. Daarna laadt hij weer op.', 'De gum veegt alle lijnen weg.'],
  modes: { ffa: 'Elke tegenstander die je overleeft levert punten op.', duel: 'Wie als laatste rijdt wint de ronde.', teams: 'Overleef het andere team. Let op: ook de lijn van je maat telt.' },
  controls: { stick: 'sides', move: 'Sturen', a: 'Sprong' }, tie: 'wie het langst reed', colors: ['#24334c', '#2c4265', '#ffffff'],
  emblem: '<circle cx="50" cy="53" r="45" fill="#1c5d93"/><circle cx="50" cy="49" r="45" fill="#2a87d3"/><circle cx="50" cy="49" r="41" fill="#ffffff"/><circle cx="50" cy="49" r="33" fill="#1f3a5c"/><g fill="none" stroke-width="8" stroke-linecap="round"><path d="M27 59c13 12 26 9 26-5 0-13-11-15-7-26" stroke="#73b3e8"/><path d="M73 36c-9-3-13 6-10 14 3 9 5 9 1 19" stroke="#e65545"/></g><circle cx="46" cy="28" r="7" fill="#73b3e8" stroke="#ffffff" stroke-width="3.5"/><circle cx="63" cy="70" r="7" fill="#e65545" stroke="#ffffff" stroke-width="3.5"/>',
};
