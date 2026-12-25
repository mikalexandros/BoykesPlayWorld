import type { GameMeta } from '../types';

export const lineRush: GameMeta = {
  id: 'line-rush', kind: '2d', title: 'Lijnrace', tagline: 'Wie blijft het langst rijden?',
  goal: 'Raak geen lijn en blijf van de rand.',
  how: ['Je rijdt vanzelf en trekt een lijn achter je aan. In elke lijn zitten gaten.', 'Een sprong gaat over één lijn heen. Daarna laadt hij weer op.', 'De gum veegt alle lijnen weg.'],
  modes: { ffa: 'Elke tegenstander die je overleeft levert punten op.', duel: 'Wie als laatste rijdt wint de ronde.', teams: 'Overleef het andere team. Let op: ook de lijn van je maat telt.' },
  controls: { stick: 'sides', move: 'Sturen', a: 'Sprong' }, tie: 'wie het langst reed', colors: ['#1d2942', '#2f3f60', '#fffaf1'],
  emblem: '<circle cx="50" cy="50" r="46" fill="#1d2942"/><g fill="none" stroke-width="8" stroke-linecap="round"><path d="M14 62 C30 78 48 76 50 58 C52 40 36 34 42 22" stroke="#4aa3ee"/><path d="M84 34 C70 26 62 36 66 50 C70 64 82 62 78 74" stroke="#ef5241"/><path d="M28 84 C44 92 62 88 66 80" stroke="#f7b733"/></g><circle cx="42" cy="21" r="9" fill="#4aa3ee" stroke="#fffaf1" stroke-width="4"/><circle cx="78" cy="75" r="9" fill="#ef5241" stroke="#fffaf1" stroke-width="4"/>',
};
