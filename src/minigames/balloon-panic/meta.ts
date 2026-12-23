import type { GameMeta } from '../types';

export const balloonPanic: GameMeta = {
  id: 'balloon-panic', title: 'Balloon Panic', tagline: 'Wie houdt het vol?',
  goal: 'Pomp je ballon zo groot mogelijk, maar stop voordat hij knalt.',
  how: [
    'Pomp als de wijzer in het gele vlak staat. Raak je het vaak achter elkaar, dan groeit je ballon extra hard.',
    'Elke ballon heeft een geheim breekpunt. Trillen, piepen en barstjes waarschuwen je, maar je weet nooit precies wanneer.',
    'Stop op tijd: dan is de lucht van jou. Knalt hij, dan krijg je niks voor die ballon.',
  ],
  modes: {
    ffa: 'Drie ballonnen per speler. De meeste lucht wint.',
    duel: 'Eén tegen één, drie ballonnen. Wie durft het langst?',
    teams: 'De lucht van jou en je maatje telt samen.',
    onevsthree: 'De uitdager heeft een reuzenballon met een klein geel vlak. De andere drie tellen als gemiddelde.',
    coop: 'Pomp samen de zeppelin vol in drie rondes.',
  },
  controls: { stick: 'none', a: 'Pompen', b: 'Stoppen' },
  colors: ['#1d2bd8', '#ffd91a', '#f4213b'],
  emblem: `<defs><pattern id="balloon-panic-dot" width="5" height="5" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2.5" cy="2.5" r="1.25" fill="#ff9a14"/></pattern><pattern id="balloon-panic-ink" width="4" height="4" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><circle cx="2" cy="2" r="1.2" fill="#a10a3a"/></pattern><clipPath id="balloon-panic-skin"><path d="M50 13C70 13 81 28 78 45C75 60 62 70 50 74C38 70 25 60 22 45C19 28 30 13 50 13Z"/></clipPath></defs>
<path d="M52 1L59 18L72 10L71 26L89 22L81 37L93 42L83 52L97 63L80 66L84 80L68 76L68 93L56 83L48 99L41 82L28 90L29 74L11 78L19 63L7 58L17 48L3 37L20 34L16 20L32 24L32 7L44 17Z" transform="translate(2.5 3)" fill="#120d1c"/><path d="M52 1L59 18L72 10L71 26L89 22L81 37L93 42L83 52L97 63L80 66L84 80L68 76L68 93L56 83L48 99L41 82L28 90L29 74L11 78L19 63L7 58L17 48L3 37L20 34L16 20L32 24L32 7L44 17Z" fill="#ffd91a" stroke="#120d1c" stroke-width="3" stroke-linejoin="round"/><path d="M52 1L59 18L72 10L71 26L89 22L81 37L93 42L83 52L97 63L80 66L84 80L68 76L68 93L56 83L48 99L41 82L28 90L29 74L11 78L19 63L7 58L17 48L3 37L20 34L16 20L32 24L32 7L44 17Z" fill="url(#balloon-panic-dot)"/>
<g transform="translate(5 6.5) scale(.9)"><path d="M39 90H61V84H57V78H43V84H39Z" fill="#fff" stroke="#120d1c" stroke-width="3" stroke-linejoin="round"/><path d="M43 73H57L60 80H40Z" fill="#f4213b" stroke="#120d1c" stroke-width="3" stroke-linejoin="round"/>
<path d="M50 13C70 13 81 28 78 45C75 60 62 70 50 74C38 70 25 60 22 45C19 28 30 13 50 13Z" fill="#f4213b" stroke="#120d1c" stroke-width="4"/>
<g clip-path="url(#balloon-panic-skin)"><path d="M80 14C84 44 70 64 34 72L60 84L92 60Z" fill="url(#balloon-panic-ink)"/><path d="M26 58l5-4 1 6 6-3M74 26l-5 3 3 5-6 2M30 25l3 5 4-4" fill="none" stroke="#fff" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round"/></g>
<path d="M29 36C29 27 34 21 41 19" fill="none" stroke="#fff" stroke-width="4.5" stroke-linecap="round"/>
<g stroke="#120d1c" stroke-width="2.4"><circle cx="41" cy="40" r="8" fill="#fff"/><circle cx="60" cy="40" r="8" fill="#fff"/><path d="M37 57C41 53 59 53 63 57C62 65 38 65 37 57Z" fill="#fff" stroke-linejoin="round"/><path d="M44 54.6V62.4M50 54V63M56 54.6V62.4M37.4 58.4H62.6" stroke-width="1.6"/><path d="M33 29L43 27M68 29L58 27" fill="none" stroke-width="3" stroke-linecap="round"/></g><circle cx="42.5" cy="41" r="2.7" fill="#120d1c"/><circle cx="58.5" cy="41" r="2.7" fill="#120d1c"/>
<path d="M85 22C89 28 90 33 85.5 33.5C81 33 82 28 85 22ZM13 24C16 29 17 33 13 33.5C9.5 33 10.5 29 13 24Z" fill="#18c1f2" stroke="#120d1c" stroke-width="2.2" stroke-linejoin="round"/></g>`,
};
