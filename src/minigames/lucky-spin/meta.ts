import type { GameMeta } from '../types';

const polar = (deg: number, r: number) => { const a = (deg - 90) * Math.PI / 180; return `${(50 + Math.cos(a) * r).toFixed(1)} ${(56 + Math.sin(a) * r).toFixed(1)}`; };
/** Vakken van het embleem: om en om de emailkleuren van het echte rad, met bovenaan de diamant onder de wijzer. */
const TILES: [size: number, color: string][] = [[26, '#8ff0ff'], [40, '#d3203c'], [34, '#10a463'], [22, '#131a18'], [38, '#2a62ea'], [30, '#9138dc'], [40, '#d3203c'], [22, '#fff0cf'], [36, '#10a463'], [40, '#2a62ea'], [32, '#131a18']];
function wheel() {
  let at = -13;
  return TILES.map(([size, color]) => { const d = `M50 56L${polar(at, 31)}A31 31 0 0 1 ${polar(at + size, 31)}Z`; at += size; return `<path d="${d}" fill="${color}" stroke="#f7c65c" stroke-width="1.6" stroke-linejoin="round"/>`; }).join('');
}
const rays = [-64, -48, -32, -16, 0, 16, 32, 48, 64].map((a, i) => `<path d="M${polar(a - 4.5, 34)}L${polar(a, i % 2 ? 49 : 54)}L${polar(a + 4.5, 34)}Z" fill="${i % 2 ? '#38e0a8' : 'url(#lucky-spin-gold)'}"/>`).join('');
const bulbs = Array.from({ length: 16 }, (_, i) => { const [x, y] = polar(i * 22.5 + 11.25, 36).split(' '); return `<circle cx="${x}" cy="${y}" r="1.7" fill="${i % 2 ? '#fff6cf' : '#ffb84a'}"/>`; }).join('');

export const luckySpin: GameMeta = {
  id: 'lucky-spin', title: 'Lucky Spin', tagline: 'Durf jij te kiezen?',
  goal: 'Kies waar je op inzet en rem het rad op het goede moment.',
  how: [
    'Zet in op een vak. Hoe zeldzamer het vak, hoe meer punten.',
    'Rem als jouw vak onder de wijzer is: het rad draait dan nog precies één rondje.',
    '×2 verdubbelt je volgende treffer, ? is een verrassing. De laatste ronde telt dubbel.',
  ],
  modes: {
    ffa: 'Ieder draait aan een eigen rad. De meeste punten wint.',
    duel: 'Eén tegen één, elk met een eigen rad.',
    teams: 'De punten van beide teamgenoten tellen samen, en samen raak geeft een bonus.',
    onevsthree: 'De uitdager draait aan een gouden rad met hogere prijzen en meer lege vakken, tegen het gemiddelde van het trio.',
    coop: 'Draai samen genoeg punten bij elkaar. Samen raak geeft een bonus.',
  },
  controls: { stick: 'sides', a: 'Inzetten en remmen' },
  colors: ['#04352a', '#d9a441', '#fff1c4'],
  emblem: `<defs><linearGradient id="lucky-spin-gold" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff2c0"/><stop offset=".5" stop-color="#f0b044"/><stop offset="1" stop-color="#a8691c"/></linearGradient><radialGradient id="lucky-spin-shade"><stop offset=".45" stop-color="#000" stop-opacity=".45"/><stop offset=".7" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".35"/></radialGradient></defs>
    ${rays}<circle cx="50" cy="56" r="41" fill="url(#lucky-spin-gold)"/><circle cx="50" cy="56" r="38.6" fill="#07110e"/>${bulbs}<circle cx="50" cy="56" r="33" fill="url(#lucky-spin-gold)"/>${wheel()}<circle cx="50" cy="56" r="31" fill="url(#lucky-spin-shade)"/>
    <circle cx="50" cy="56" r="13" fill="url(#lucky-spin-gold)"/><circle cx="50" cy="56" r="10.5" fill="#07211a"/><path d="M50 47.5l2.500 5.600 6.100.6-4.600 4.100 1.300 6-5.300-3.100-5.300 3.100 1.300-6-4.600-4.100 6.100-.6Z" fill="url(#lucky-spin-gold)"/>
    <path d="M42 10H58L55.5 17 50 31 44.5 17Z" fill="url(#lucky-spin-gold)" stroke="#3a2206" stroke-width="1.5" stroke-linejoin="round"/><path d="M50 12.500l3 3-3 5-3-5Z" fill="#d3203c"/>`,
};
