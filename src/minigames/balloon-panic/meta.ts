import type { GameMeta } from '../types';

export const balloonPanic: GameMeta = {
  id: 'balloon-panic', title: 'Balloon Panic', tagline: 'Wie houdt het vol?',
  goal: 'Blaas je ballon zo groot mogelijk, maar stop voordat hij knapt.',
  how: [
    'Pomp op de tel: raak je het gele vlak, dan groeit hij het hardst.',
    'Elke ballon heeft een geheim breekpunt.',
    'Stop op tijd om je punten te houden. Knapt hij, dan ben je ze kwijt.',
  ],
  modes: {
    ffa: 'Drie ballonnen de man. De meeste lucht wint.',
    duel: 'Eén tegen één, drie ballonnen.',
    teams: 'De lucht van beide teamgenoten telt samen.',
    onevsthree: 'De uitdager pompt een reuzenballon tegen het gemiddelde van de andere drie.',
    coop: 'Vul samen de meter voordat de ballonnen op zijn.',
  },
  controls: { stick: 'none', a: 'Pompen', b: 'Stoppen' },
  colors: ['#1d2bd8', '#ffde2e', '#ff3b52'],
  emblem: `<path d="M50 10 C74 10 84 30 78 48 C73 64 60 72 50 74 C40 72 27 64 22 48 C16 30 26 10 50 10Z" fill="#ff3b52" stroke="#000" stroke-width="5"/><path d="M50 74 L43 84 H57Z" fill="#ff3b52" stroke="#000" stroke-width="5"/>`,
};
