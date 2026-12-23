import type { GameMeta } from '../types';

/** Embleem: tentstralen, een gestreepte bal en daarop de scheve plaat met lampjes, een rollende bal en een ster. */
const ID = 'balance-panic', at = (a: number, r: number, x = 50, y = 50) => `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
const rays = Array.from({ length: 10 }, (_, i) => `M50 78L${at((i + 0.25) / 5 * Math.PI, 90, 50, 78)}L${at((i + 0.75) / 5 * Math.PI, 90, 50, 78)}Z`).join('');
const star = (x: number, y: number, r: number) => `M${Array.from({ length: 10 }, (_, i) => at((i / 5 - 0.5) * Math.PI, i % 2 ? r * 0.44 : r, x, y)).join('L')}Z`;
const scallops = Array.from({ length: 8 }, (_, i) => `<path d="M${10 + i * 10} 49h10v3a5 6 0 0 1-10 0Z" fill="${i % 2 ? '#fbe9c2' : '#d3222e'}"/>`).join('');
const bulbs = Array.from({ length: 9 }, (_, i) => `<circle cx="${10 + i * 10}" cy="45.5" r="2.1"/>`).join('');

export const balancePanic: GameMeta = {
  id: ID, title: 'Balance Panic', tagline: 'Blijf in evenwicht',
  goal: 'Blijf langer op de wiebelende plaat staan dan de rest.',
  how: [
    'Ren omhoog als de plaat kantelt. Sta je stil, dan glijd je.',
    'Knippert de rand rood? Dan gaat die kant zo omlaag.',
    'Ontwijk de rollende ballen en bots niet tegen elkaar.',
  ],
  modes: {
    ffa: 'De laatste die blijft staan wint.',
    duel: 'Eén tegen één: wie het eerst valt, verliest.',
    teams: 'Het team dat als laatste nog iemand op de plaat heeft, wint.',
    onevsthree: 'De uitdager kantelt de plaat met het stuur. Staat er na 40 seconden nog iemand, dan wint het trio.',
    coop: 'Jullie gewicht kantelt de plaat mee, dus verdeel je goed. Er mag er in 40 seconden maar één vallen.',
  },
  controls: { stick: 'free', boss: 'Plaat kantelen' },
  colors: ['#5a1220', '#c4202b', '#ffd675'],
  emblem: `<defs><clipPath id="${ID}-round"><circle cx="50" cy="50" r="45"/></clipPath><clipPath id="${ID}-ball"><circle cx="50" cy="80" r="26"/></clipPath><radialGradient id="${ID}-glow" cx=".5" cy=".3" r=".75"><stop offset="0" stop-color="#ffe9ad"/><stop offset=".45" stop-color="#ffd675" stop-opacity=".25"/><stop offset="1" stop-color="#3a0a14" stop-opacity=".6"/></radialGradient><linearGradient id="${ID}-gold" x2="0" y2="1"><stop offset="0" stop-color="#fff0b8"/><stop offset=".5" stop-color="#f0b03c"/><stop offset="1" stop-color="#a8661a"/></linearGradient></defs>
    <circle cx="50" cy="50" r="49" fill="#3a0a14"/><circle cx="50" cy="50" r="47" fill="url(#${ID}-gold)"/>
    <g clip-path="url(#${ID}-round)"><path d="M0 0h100v100H0z" fill="#f8e2b0"/><path d="${rays}" fill="#c4202b"/><path d="M0 0h100v100H0z" fill="url(#${ID}-glow)"/>
      <circle cx="50" cy="80" r="28.500" fill="#3a0a14"/><g clip-path="url(#${ID}-ball)"><path d="M20 50h60v60H20z" fill="#fbe9c2"/><path d="M33 50c-9 12-9 40 0 52h11c-5-14-5-38 0-52ZM56 50c5 14 5 38 0 52h11c9-12 9-40 0-52Z" fill="#d3222e"/><path d="M20 82c18 7 42 7 60 0v30H20z" fill="#17505c"/><path d="${star(50, 93, 6)}${star(35, 91, 5)}${star(65, 91, 5)}" fill="#ffd675"/><path d="M20 82c18 7 42 7 60 0" fill="none" stroke="#f0b03c" stroke-width="2.500"/></g></g>
    <g transform="rotate(-13 50 50)"><rect x="4" y="40" width="92" height="12" rx="5" fill="#3a0a14"/>${scallops}<rect x="6" y="42" width="88" height="7.500" rx="3.700" fill="url(#${ID}-gold)"/><g fill="#fffbe0">${bulbs}</g>
      <path d="${star(69, 27, 15.5)}" fill="#3a0a14"/><path d="${star(69, 27, 12)}" fill="#ffd675"/><path d="${star(69, 27.6, 6.5)}" fill="#fff3c4"/>
      <circle cx="30" cy="30" r="12.500" fill="#3a0a14"/><circle cx="30" cy="30" r="10.500" fill="#fbe9c2"/><path d="M30 19.500a10.500 10.500 0 0 0-9 5.200l9 5.300ZM40.500 30a10.500 10.500 0 0 0-5.200-9L30 30ZM30 40.500a10.500 10.500 0 0 0 9-5.200L30 30ZM19.500 30a10.500 10.500 0 0 0 5.200 9L30 30Z" fill="#2f7fc4"/><circle cx="30" cy="30" r="2.800" fill="#d3222e"/></g>`,
};
