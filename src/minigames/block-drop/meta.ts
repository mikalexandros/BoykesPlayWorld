import type { GameMeta } from '../types';

/** Kleine verdieping voor het embleem: muur, lichte vloer en ramen. */
const floor = (x: number, y: number, w: number, wall: string, lit: string, tilt = 0) => {
  const n = Math.round(w / 11), step = (w - 5) / n;
  return `<g transform="rotate(${tilt} ${x + w / 2} ${y + 8})"><rect x="${x}" y="${y}" width="${w}" height="15" rx="2.5" fill="${wall}"/><rect x="${x - 1.5}" y="${y + 13}" width="${w + 3}" height="4" rx="2" fill="#fff0da"/>${Array.from({ length: n }, (_, i) => `<rect x="${(x + 2.5 + i * step + step / 2 - 2.6).toFixed(1)}" y="${y + 3.5}" width="5.2" height="7" rx="1.4" fill="${lit}"/>`).join('')}</g>`;
};

export const blockDrop: GameMeta = {
  id: 'block-drop', title: 'Block Drop', tagline: 'Bouw de hoogste toren',
  goal: 'Laat elk blok op het juiste moment vallen en bouw de hoogste toren.',
  how: [
    'Het blok zwaait aan de kraan. Laat het los als het recht boven de toren hangt.',
    'Precies recht geeft extra punten en maakt de toren rustig.',
    'Scheef bouwen laat de toren wiebelen. Te scheef en hij valt om!',
  ],
  modes: {
    ffa: 'Ieder bouwt een eigen toren. De hoogste en netste toren wint.',
    duel: 'Eén tegen één, elk een eigen toren.',
    teams: 'Teamgenoten bouwen om de beurt aan één toren.',
    onevsthree: 'De uitdager bouwt alleen met een snelle kraan, de andere drie bouwen om de beurt.',
    coop: 'Bouw om de beurt aan één toren en haal samen de vlag.',
  },
  controls: { stick: 'none', a: 'Laat vallen' },
  colors: ['#27325c', '#ff8536', '#ffe0ad'],
  emblem: `<defs><linearGradient id="block-drop-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f5fc4"/><stop offset=".55" stop-color="#f3a27c"/><stop offset="1" stop-color="#ffd79a"/></linearGradient><clipPath id="block-drop-clip"><circle cx="50" cy="50" r="46"/></clipPath></defs>
<circle cx="50" cy="50" r="48.5" fill="#fffaf2"/><g clip-path="url(#block-drop-clip)"><rect width="100" height="100" fill="url(#block-drop-sky)"/><circle cx="74" cy="57" r="11" fill="#fff0c4"/>
<g fill="#b8708c" opacity=".55"><rect x="4" y="58" width="12" height="42"/><rect x="18" y="66" width="9" height="34"/><rect x="74" y="64" width="11" height="36"/><rect x="87" y="56" width="10" height="44"/></g>
<g fill="none" stroke="#27325c" stroke-width="3" stroke-linecap="round"><path d="M14 9H92M22 9V100M30 9V100M22 22 30 34 22 46 30 58 22 70 30 82 22 94M57 9V17M57 17 46 25M57 17 68 25"/></g><rect x="50" y="5.5" width="14" height="7" rx="2.5" fill="#ff8536"/>
${floor(41, 24, 32, '#3f8fe0', '#ffe9a8', -5)}${floor(37, 52, 37, '#f7b02f', '#fff6d8')}${floor(43, 69, 30, '#e8573f', '#ffe9a8')}${floor(37, 86, 40, '#5fb556', '#fff6d8')}
<g fill="#fffaf2"><circle cx="14" cy="97" r="12"/><circle cx="30" cy="101" r="11"/><circle cx="84" cy="98" r="13"/><circle cx="66" cy="103" r="9"/></g></g>`,
};
