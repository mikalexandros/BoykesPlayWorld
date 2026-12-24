import type { Meta } from '../../minigames/catalog';

/*
 * Teksten, kleuren en emblemen van de vier strandspellen. Elk embleem is een emaillen speld: een dikke inktrand, een witte
 * rand en vlakke kleuren met één donkere kant. Het onderwerp steekt over de rand heen, zodat het in de loting naar je toe komt.
 */
const INK = '#1d2b53', at = (a: number, r: number, x = 50, y = 50) => `${(x + Math.cos(a) * r).toFixed(1)} ${(y + Math.sin(a) * r).toFixed(1)}`;
const ring = (n: number, f: (i: number, a: number) => string, from = 0, turn = Math.PI * 2) => Array.from({ length: n }, (_, i) => f(i, from + (i / n) * turn)).join('');
const badge = (id: string, sky: string, inside: string) => `<defs><clipPath id="${id}-rond"><circle cx="50" cy="51" r="40"/></clipPath></defs>
    <circle cx="50" cy="52.5" r="47.5" fill="${INK}"/><circle cx="50" cy="51" r="45" fill="#fff"/><circle cx="50" cy="51" r="41.5" fill="${INK}"/>
    <g clip-path="url(#${id}-rond)"><path d="M0 0h100v100H0z" fill="${sky}"/>${inside}</g>`;

/** Kokko in de lucht: pootjes gespreid, scharen omhoog. */
const leg = (side: number, i: number) => `M${36 + side * 9} ${38 + i * 2.4}q${side * 6} ${-2 + i * 2.2} ${side * (9.5 - i * 1.3)} ${3.5 + i * 2.6}`;
const claw = (s: number) => `<g transform="translate(${36 + s * 18.5} 22) scale(${s} 1) rotate(-14)"><path d="M-6 13C-3 11-1 9 0 6" fill="none" stroke="${INK}" stroke-width="6.5" stroke-linecap="round"/><path d="M-6 13C-3 11-1 9 0 6" fill="none" stroke="#ef3e36" stroke-width="2.6" stroke-linecap="round"/><path d="M-1 7.5c-7-1-8.5-10-3-15 .5 3 1.5 5 3.5 6.5C1-3.5 3-6 6.5-7c3.5 5.5.5 13.5-7.5 14.5Z" fill="#ef3e36" stroke="${INK}" stroke-width="2.2" stroke-linejoin="round"/></g>`;
const crab = `<g stroke-linecap="round" fill="none"><path d="${[-1, 1].flatMap((s) => [0, 1, 2].map((i) => leg(s, i))).join('')}" stroke="${INK}" stroke-width="5.6"/><path d="${[-1, 1].flatMap((s) => [0, 1, 2].map((i) => leg(s, i))).join('')}" stroke="#ef3e36" stroke-width="2"/></g>${claw(-1)}${claw(1)}
    <path d="M31 27v-6M41 27v-6" stroke="${INK}" stroke-width="4.5"/><path d="M22.5 35c0-7 6-10.5 13.5-10.5S49.5 28 49.5 35 44 45.5 36 45.5 22.5 42 22.5 35Z" fill="#ef3e36" stroke="${INK}" stroke-width="2.4"/><path d="M24.5 38.5c3 4 8 4.2 11.5 4.2s8.5-.2 11.5-4.2c-1.5 4-6 5.8-11.5 5.8s-10-1.8-11.5-5.8Z" fill="#b3262a"/>
    <g fill="#fff" stroke="${INK}" stroke-width="2.2"><circle cx="31" cy="20" r="4.4"/><circle cx="41" cy="20" r="4.4"/></g><g fill="${INK}"><circle cx="32" cy="20.6" r="1.9"/><circle cx="40" cy="20.6" r="1.9"/></g><path d="M31.5 33.5c1 4.6 8 4.6 9 0Z" fill="#fff6e0" stroke="${INK}" stroke-width="1.8" stroke-linejoin="round"/><g fill="#ff8f86"><circle cx="27.5" cy="34.5" r="1.9"/><circle cx="44.5" cy="34.5" r="1.9"/></g>`;
/** De golf krult van rechts over het embleem heen; het schuim is een rij bolletjes langs de lip. */
const WAVE = 'M3 86C22 88 42 84 52 71 58 63 60 54 54 49 49 45 43 47 41 52 37 42 46 30 62 29 83 28 97 47 97 70c0 7-2 12-5 16-10 8-25 11-42 11S13 95 3 86Z';
const foam = [[41, 51, 4.2], [42.5, 43.5, 4.8], [48, 36.5, 5.4], [56, 31.5, 5.8], [65.5, 29.5, 6], [75, 32, 5.8], [83.5, 37.5, 5.2], [90, 45.5, 4.4]];

export const golf: Meta = {
  id: 'golf', title: 'Golfspringen', tagline: 'De zee doet mee',
  goal: 'Spring over elke golf. Wie als laatste droog staat, wint.',
  how: ['Op je knop druk je om te springen. Eén sprong per golf is genoeg.', 'Spring vlak voordat de golf bij je is, niet te vroeg.', 'De golven komen steeds sneller. Eén keer raak en je ligt eruit.'],
  modes: { ffa: 'De laatste die droog blijft, wint.', duel: 'Eén tegen één: wie het eerst nat wordt, verliest.' },
  controls: { stick: 'none', a: 'Spring' }, unit: ['golf', 'golven'], logo: ['Golf', 'springen'],
  colors: ['#0b5563', '#14b3b4', '#c6f5ea'],
  emblem: `${badge('golf', '#7fdcea', `<path d="${ring(12, (_, a) => `M36 33L${at(a - .1, 70, 36, 33)}L${at(a + .1, 70, 36, 33)}Z`)}" fill="#b6eef2"/><circle cx="36" cy="33" r="23.5" fill="#fff3c4"/><circle cx="36" cy="33" r="19.5" fill="#ffc61a"/><path d="M0 74q8-6 16 0t16 0 16 0 16 0v30H0Z" fill="#0f8680"/>`)}
    <path d="${WAVE}" fill="${INK}" stroke="${INK}" stroke-width="5" stroke-linejoin="round"/><g stroke="${INK}" stroke-width="5">${foam.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>
    <path d="${WAVE}" fill="#17b8b0"/><path d="M92 86c-10 8-25 11-42 11S13 95 3 86c22 8 54 6 72-10 8-8 12-16 12-27 7 7 10 14 10 21 0 7-2 12-5 16Z" fill="#0f8680"/><path d="M57 48c10 5 9 22-9 31M66 42c14 9 12 30-7 40" fill="none" stroke="#8fe9e0" stroke-width="3" stroke-linecap="round"/>
    <g fill="#fff">${foam.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g><path d="M46 44c4-6 10-9 17-9.5 9-.5 17 4 22 11" fill="none" stroke="#c6f5ea" stroke-width="2.6" stroke-linecap="round"/>
    <g fill="#fff" stroke="${INK}" stroke-width="1.8"><circle cx="19" cy="68" r="3.2"/><circle cx="30" cy="63" r="2.3"/><circle cx="11" cy="60" r="2"/></g>${crab}`,
};

/** Palmblad als veer: een boog met inkepingen aan de onderkant. */
const frond = (turn: number, size: number, fill: string) => `<g transform="translate(57 34) rotate(${turn}) scale(${size} ${Math.abs(turn) > 90 ? -size : size})"><path d="M0 0C9-9 24-11 37 1 32 0 30 1 29 4 26 1 23 1 21 5 18 1 15 2 13 5 10 2 7 3 5 5Z" fill="${fill}" stroke="${INK}" stroke-width="${(2.3 / size).toFixed(2)}" stroke-linejoin="round"/><path d="M4-1C14-7 23-7 31-2" fill="none" stroke="#7bdc7a" stroke-width="1.7" stroke-linecap="round"/></g>`;
const TRUNK = 'M31 92C33 75 41 55 53 36l8 4C52 57 47 75 47 92 42 95 36 95 31 92Z';
const BELL = 'M62 52c0-8 5-13 12-13s12 5 12 13c0 9 2 13 5 16 1.5 1.5.5 4-1.5 4h-31c-2 0-3-2.5-1.5-4 3-3 5-7 5-16Z';

export const palm: Meta = {
  id: 'palm', title: 'Palmklimmen', tagline: 'Wie luidt de bel?',
  goal: 'Klim zo snel je kunt naar de bel. Trilt je palm? Handen stil!',
  how: ['Tik zo snel je kunt: elke tik is een stukje klimmen.', 'Trilt je palm? Even niet tikken, anders zak je weg.', 'Wie het eerst de bel luidt, wint. Anders telt wie het hoogst hangt.'],
  modes: { ffa: 'Wie het eerst de bel luidt, wint.', duel: 'Eén tegen één: wie luidt als eerste de bel?' },
  controls: { stick: 'none', a: 'Klim' }, unit: ['%', '%'], logo: ['Palm', 'klimmen'],
  colors: ['#8a2f0c', '#ff8a1f', '#ffe08a'],
  emblem: `${badge('palm', '#f0651c', `<circle cx="33" cy="55" r="46" fill="#ff8a1f"/><circle cx="33" cy="55" r="33" fill="#ffab2e"/><circle cx="33" cy="55" r="21" fill="#ffe08a"/><path d="M0 74h100v30H0Z" fill="#0f8680"/><path d="M6 80h18M12 86h26M60 79h26M66 86h22" stroke="#ffc65a" stroke-width="2.2" stroke-linecap="round"/><path d="M8 100c4-13 22-17 36-15 12 1 24 6 28 15Z" fill="#f2c877"/><path d="M20 100c6-5 36-6 48 0Z" fill="#c98a3a"/>`)}
    <path d="${TRUNK}" fill="#b56a2e" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M41 94c1-18 7-35 17-55l3 1C52 57 47 75 47 92c-2 1-4 2-6 2Z" fill="#7d431a"/><path d="M33.5 82q6.5 3 14 0M37 71.5q6 3 13 0M41 64.5q5 3 11 .5M46 53q4.5 3 10 1.2" fill="none" stroke="${INK}" stroke-width="2" stroke-linecap="round"/>
    ${frond(-172, .92, '#1f8440')}${frond(-8, .98, '#1f8440')}${frond(-126, .86, '#2fb457')}${frond(-52, .9, '#2fb457')}${frond(150, 1, '#2fb457')}
    <path d="M58 38q14-6 16 2" fill="none" stroke="${INK}" stroke-width="3"/><g transform="rotate(-9 74 40)"><circle cx="74" cy="75.5" r="4.8" fill="#c98a0a" stroke="${INK}" stroke-width="2.3"/><path d="${BELL}" fill="#ffc61a" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><path d="M80 41c4 2 6 6 6 11 0 9 2 13 5 16 1.5 1.5.5 4-1.5 4H78c5-8 6-22 2-31Z" fill="#c98a0a"/><path d="M66.5 53c0-4 1.5-7 4-8" fill="none" stroke="#fff6e0" stroke-width="2.8" stroke-linecap="round"/><path d="M60.5 66.5h27" stroke="${INK}" stroke-width="2" stroke-linecap="round"/></g>
    <g fill="#7d431a" stroke="${INK}" stroke-width="2.2"><circle cx="50.5" cy="42" r="5"/><circle cx="59" cy="44.5" r="5.2"/></g><path d="M95 45q3 7 1 14M54.5 63q-1 6 1 11" fill="none" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/>`,
};

/** Reuzenschelp: een waaier van vijf lobben, van binnen koraalroze. De onderschelp is dezelfde waaier, platgedrukt en op zijn kop. */
const fan = (r: number, sy = 1) => `M${ring(5, (i, a) => { const b = a + Math.PI / 5, p = (t: number, k: number) => `${(50 + Math.cos(t) * r * k).toFixed(1)} ${(62 + Math.sin(t) * r * k * sy).toFixed(1)}`; return `${i ? '' : p(a, 1)}Q${p(a + .12, 1.2)} ${p((a + b) / 2, 1.13)}T${p(b, 1)}`; }, Math.PI, Math.PI)}Z`;
const ribs = (r: number, sy: number) => ring(4, (_, a) => `M${(50 + Math.cos(a) * 12).toFixed(1)} ${(62 + Math.sin(a) * 12 * sy).toFixed(1)}L${(50 + Math.cos(a) * r).toFixed(1)} ${(62 + Math.sin(a) * r * sy).toFixed(1)}`, Math.PI * 1.2, Math.PI * .8);
const coral = (x: number, y: number, s: number, fill: string) => `<g transform="translate(${x} ${y}) scale(${s} ${Math.abs(s)})" fill="none" stroke-linecap="round" stroke-linejoin="round">${[[INK, 9], [fill, 4.6]].map(([c, w]) => `<path d="M0 0C1-12-1-20 0-34M0-12C8-14 10-20 10-28M-1-18C-8-20-10-25-10-31" stroke="${c}" stroke-width="${w}"/>`).join('')}</g>`;

export const parel: Meta = {
  id: 'parel', title: 'Parelmikken', tagline: 'Recht in de roos',
  goal: 'Stop de parel in het gouden midden. Vijf rondes, meeste punten wint.',
  how: ['De parel zwaait heen en weer. Druk één keer om hem te stoppen.', 'Het gouden midden levert de meeste punten op.', 'Er zijn vijf rondes en de parel gaat steeds sneller.'],
  modes: { ffa: 'De meeste punten na vijf rondes wint.', duel: 'Eén tegen één: vijf rondes mikken.' },
  controls: { stick: 'none', a: 'Stop' }, unit: ['punt', 'punten'], logo: ['Parel', 'mikken'],
  colors: ['#0a3d57', '#1281a6', '#a5efe4'],
  emblem: `${badge('parel', '#1281a6', `<path d="M22-6L-8 60 6 78 40-6ZM52-6L40 90h22L66-6ZM80-6l14 80 16-8L98-6Z" fill="#2ba3bf"/><path d="M0 80c14-6 28-5 44-2 18 3 36 1 56-6v32H0Z" fill="#0a5f7d"/><g fill="none" stroke="#a5efe4" stroke-width="1.8"><circle cx="20" cy="30" r="3.4"/><circle cx="27" cy="20" r="2"/><circle cx="81" cy="29" r="2.8"/><circle cx="75" cy="19" r="1.8"/></g>`)}
    ${coral(13, 80, .9, '#ff8a1f')}${coral(86, 81, -.94, '#ef3e36')}
    <path d="${fan(35)}" fill="#fff6e0" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/><path d="${fan(29.5)}" fill="#ff7f6e"/><path d="${ribs(31, 1)}" stroke="#ffb9aa" stroke-width="3.6" stroke-linecap="round"/><path d="${ring(24, (i, a) => `${i ? 'L' : 'M'}${at(a, i % 2 ? 17 : 23, 50, 51)}`)}Z" fill="#ffc61a"/>
    <path d="${fan(37, -.72)}" fill="#fff6e0" stroke="${INK}" stroke-width="2.8" stroke-linejoin="round"/><path d="M87 62c1 11-6 25-15 26-6 4-12 5-17 2-6 3-14 2-19-1-8 1-15-5-18-12 14 6 57 8 69-15Z" fill="#d6bf92"/><path d="${ribs(33, -.72)}" stroke="${INK}" stroke-width="1.9" stroke-linecap="round" opacity=".5"/>
    <ellipse cx="50" cy="62.5" rx="37" ry="7.5" fill="#fff6e0" stroke="${INK}" stroke-width="2.6"/><ellipse cx="50" cy="62.5" rx="31" ry="4.6" fill="#c9414a"/>
    <circle cx="50" cy="51" r="14" fill="#fff" stroke="${INK}" stroke-width="2.6"/><path d="M59.5 42.5c4.5 9 .5 19-9.5 20.5-5 .7-9-1-11.5-4.4 11.2 3 20.3-4.1 21-16.1Z" fill="#c9bdf0"/><path d="M42 49c.7-3.6 2.7-6 6-7" fill="none" stroke="#a5efe4" stroke-width="3" stroke-linecap="round"/>
    <path d="M77 26l2.2 6 6 2.2-6 2.2-2.2 6-2.2-6-6-2.2 6-2.2ZM25 21l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5Z" fill="#fff" stroke="${INK}" stroke-width="1.7" stroke-linejoin="round"/>`,
};

const lantern = (x: number, y: number, s: number, fill: string, side: string) => `<g transform="translate(${x} ${y}) scale(${s})"><circle r="16" fill="#ffd98a" opacity=".3"/><path d="M0-17v6" stroke="${INK}" stroke-width="2.4"/><path d="M-10 0c0-6.5 4-9 10-9s10 2.5 10 9-4 9-10 9-10-2.5-10-9Z" fill="${fill}" stroke="${INK}" stroke-width="2.4"/><path d="M4-8.2c4 1.2 5.8 4 5.8 8.2S8 7 4 8.2C6 3 6-3 4-8.2Z" fill="${side}"/><path d="M-4.5-6.5c-1.5 4-1.5 9 0 13" fill="none" stroke="#fff6e0" stroke-width="2" stroke-linecap="round"/><path d="M-4-9.5h8M-4 9.5h8M0 10v5" stroke="${INK}" stroke-width="3" stroke-linecap="round"/></g>`;
const weave = [0, 1, 2].map((r) => ring(6, (i) => ((i + r) % 2 || (r && i > 4) ? '' : `<path d="M${24 + i * 8.4 + r * 1.4} ${70.5 + r * 7}h${7.6 - r * .3}v5.4h${r * .3 - 7.6}Z"/>`))).join('');
const spikes = `M${ring(20, (i, a) => `${at(a, i % 2 ? 9 : 14, 0, 0)}${i < 19 ? 'L' : ''}`)}Z`;

export const vang: Meta = {
  id: 'vang', title: 'Kokosvangen', tagline: 'Laat ze niet vallen',
  goal: 'Vang de kokosnoten in je mand en ontwijk de egels.',
  how: ['Je loopt vanzelf heen en weer. Druk om je om te draaien.', 'Een kokosnoot is een punt, een gouden is er drie waard.', 'Een egel in je mand kost twee punten.'],
  modes: { ffa: 'Wie de meeste kokosnoten vangt, wint.', duel: 'Eén tegen één: wie heeft de volste mand?' },
  controls: { stick: 'none', a: 'Draai' }, unit: ['punt', 'punten'], logo: ['Kokos', 'vangen'],
  colors: ['#161b52', '#3b45c4', '#ffd98a'],
  emblem: `${badge('vang', '#2a3192', `<path d="M0 62c18-9 32-8 50-4s34 3 50-4v50H0Z" fill="#161b52"/><g fill="#ffe9a8"><circle cx="20" cy="44" r="1.3"/><circle cx="33" cy="54" r="1"/><circle cx="80" cy="50" r="1.3"/><circle cx="68" cy="57" r="1"/><circle cx="87" cy="38" r="1"/></g><path d="M6 21Q30 38 50 27T96 24" fill="none" stroke="${INK}" stroke-width="1.8"/>`)}
    ${lantern(20, 45, .8, '#ff8a1f', '#c4620c')}
    <g stroke="${INK}" stroke-width="2.3" stroke-linejoin="round">${ring(7, (i) => `<path d="M${10.5 + i * 11.3} 10h11.3v13a5.65 6 0 0 1-11.3 0Z" fill="${i % 2 ? '#fff' : '#ef3e36'}"/>`)}<rect x="7" y="4.5" width="86" height="8.5" rx="4.2" fill="#fff6e0"/></g>
    <g transform="translate(78 46) rotate(16)"><path d="${spikes}" fill="#9b80ff" stroke="${INK}" stroke-width="2" stroke-linejoin="round"/><circle r="7.4" cy="1" fill="#ffe3bd" stroke="${INK}" stroke-width="1.7"/><path d="M-4-1.5l3 1.2M4-1.5l-3 1.2" stroke="${INK}" stroke-width="1.7" stroke-linecap="round"/><circle cy="2.8" r="1.7" fill="${INK}"/></g>
    <path d="M37 35v-7M48 31v-7M78 30v-5" stroke="#fff" stroke-width="3" stroke-linecap="round"/>
    <circle cx="47" cy="53" r="15.5" fill="#9a5a2a" stroke="${INK}" stroke-width="2.6"/><path d="M58 43c7 10 3 23-9 25.2-6 1-11-1-14-5 13 3 23-6 23-20.2Z" fill="#6b3a17"/><path d="M37 47q3-5 8-6" fill="none" stroke="#d79a5c" stroke-width="2.8" stroke-linecap="round"/><g fill="${INK}"><circle cx="43" cy="51" r="2.3"/><circle cx="52" cy="51" r="2.3"/><ellipse cx="47.5" cy="57.5" rx="2.4" ry="3"/></g>
    <path d="M20 65h55l-6 26c-1 4-4 6-8 6H34c-4 0-7-2-8-6Z" fill="#e5a13c" stroke="${INK}" stroke-width="2.6" stroke-linejoin="round"/><g fill="#b5721c">${weave}</g><path d="M66 68h7l-5 22c-1 3-3 5-6 5h-6c5-6 9-16 10-27Z" fill="#8a4f10" opacity=".55"/><rect x="16" y="61" width="63" height="9" rx="4.5" fill="#ffc65a" stroke="${INK}" stroke-width="2.6"/><path d="M24 65.5h4M34 65.5h4M44 65.5h4M54 65.5h4M64 65.5h4" stroke="#b5721c" stroke-width="2.6" stroke-linecap="round"/>`,
};
