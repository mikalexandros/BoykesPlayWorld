import type { Place } from '../audio';
import { EILAND, type Look, type Score, type Song } from './songs';

/*
 * Het bordlied: één lied, en op elke plek van het eiland een ander bandje dat het speelt. Akkoorden, melodie, tempo en lengte liggen vast in SCORE;
 * een bandje kiest per deel wie er meedoet. Daardoor kan op elke maatstreep het ene bandje het van het andere overnemen.
 */
type Part = 'open' | 'vers' | 'vol' | 'brug' | 'band' | 'dans' | 'stil' | 'slot';
interface Band extends Pick<Song, 'mix' | 'grooves' | 'roll'> {
  sign: NonNullable<Song['sign']>; gain?: number;
  /** Geldt voor elk deel waar niets anders staat. */
  every: Look; looks: Record<Part, Look>;
}

const BOARD_A2 = 'C69 | C69 | Dm9 | G13 | Em7 | A7b9 | Dm9 G13 | C69';
const BOARD_HOOK = '-.4 g4.3 a4.3 g4.2 e4.4 | d4.3 e4.3 g4.6 -.4 | -.4 a4.3 c5.3 a4.2 f4.4 | e4.3 f4.3 a4.2 b4.4 -.4 | -.4 g4.3 b4.3 d5.2 b4.4 | c#5.3 e5.3 c#5.2 bb4.4 a4.4';
const BOARD_FULL = `${BOARD_HOOK} | f4.3 a4.3 c5.2 b4.3 a4.3 g4.2 | e4.8 -.8`;
const SCORE: (Score & { part: Part })[] = [
  { part: 'open', chords: 'C69 | Fmaj9 | C69 | G9sus', reply: '-.32 | g4.3 a4.3 g4.2 e4.8 | -.16', swell: true },
  { part: 'vers', chords: 'C69 | C69 | Dm9 | G13 | Em7 | A7b9 | Dm9 | G9sus G9', tune: `${BOARD_HOOK} | f5.3 e5.3 c5.2 a4.4 -.4 | c5.3 a4.3 f4.2 g4.4 -.4` },
  { part: 'vol', chords: BOARD_A2, tune: BOARD_FULL, fill: true },
  // Over een mineur-subdominant: het stukje eiland waar de zon achter een wolk gaat.
  { part: 'brug', chords: 'Fmaj9 | Bb13 | Em7 | A7 | Dm9 | G13 | C69 | C9', tune: 'c5.8 -.2 a4.2 b4.2 c5.2 | d5.6 c5.2 ab4.8 | g4.4 b4.4 e5.4 d5.4 | c#5.10 -.6 | d5.6 e5.2 f5.4 a5.4 | g5.3 e5.3 d5.2 b4.8 | c5.3 d5.3 e5.2 g5.8 | bb4.4 d5.4 c5.6 -.2' },
  // Refrein zonder melodie: alleen het bandje. Ruimte om na te denken over je beurt.
  { part: 'band', chords: 'Fmaj9 | Bb13 | Em7 | A7b9 | Dm9 | G9sus G9 | C69 | C69', reply: '-.24 f5.3 g5.3 f5.2 | -.24 g5.3 e5.3 c#5.2 | -.32 | -.8 g5.3 a5.3 g5.2 | e5.8 -.8', fill: true },
  { part: 'dans', key: 7, chords: 'C69 | Fmaj9 | G13 | C69 | C69 E7 | Am7 D9 | Dm7 G13 | C69', tune: 'e5.2 -.1 g5.1 e5.2 c5.2 -.2 d5.2 e5.4 | -.16 | g5.3 f5.3 d5.2 b4.4 -.4 | -.16 | e5.2 -.1 g5.1 e5.2 c5.2 -.2 b4.2 g#4.4 | a4.3 c5.3 e5.2 f#5.4 e5.4 | f5.3 d5.3 a4.2 b4.3 d5.3 b4.2 | c5.6 -.10', reply: '-.16 | -.4 a4.2 c5.2 f5.2 e5.2 c5.4 | -.16 | -.4 g4.2 c5.2 e5.2 d5.2 g4.4' },
  { part: 'stil', chords: 'Abmaj7 | Bb69 | C69 | C69 | Abmaj7 | Bb69 | G9sus | G7', tune: 'eb5.4 c5.4 g4.8 | f5.4 d5.4 bb4.8 | e5.4 d5.4 g4.8 | -.16 | c5.4 eb5.4 g5.8 | f5.4 d5.4 g5.8 | c5.4 d5.4 g4.8 | b4.4 d5.4 f5.4 -.4', swell: true },
  { part: 'slot', chords: BOARD_A2, tune: BOARD_FULL, crash: true, fill: true },
];

// Steelpan en ukulele, met de voeten in het zand.
const strand: Band = {
  sign: 'pan', gain: 1.2,
  grooves: {
    zee: { shaker: '3...4...3...4...' },
    bries: { shaker: '4253425342534253', kick: '7.....4.6.......', rim: '6..5..6...5.5...', congaHigh: '............5.5.' },
    dans: { shaker: '5364536453645364', kick: '8.....5.7.....5.', slap: '....6.......5...', congaHigh: '..3......2..6.7.', congaLow: '......5...3.....', block: '6..6..6...6.6...', clap: '....5.......5...' },
  },
  every: { comp: [['slag', 'uke', EILAND]], bass: ['bass', 'calypso'], groove: 'dans' },
  looks: {
    open: { answer: 'pan', comp: [['slag', 'uke', '6...5.3...3.5.3.'], ['pluk', 'kalimba', '1..3..4..3..2...']], pad: ['strings', 0.5], groove: 'zee', bass: undefined },
    vers: { lead: ['pan', 'marimba'], groove: 'bries' },
    vol: { lead: ['marimba', 'pan'], second: 'kalimba', pad: ['strings', 0.5] },
    brug: { lead: ['pan', 'flute'], comp: [['pluk', 'uke', '1..3..2...4..3..']], bass: ['bass', 'half'], pad: ['strings', 0.9], groove: 'bries' },
    band: { answer: 'pan', comp: [['slag', 'uke', EILAND], ['pluk', 'marimba', '1..2..4...3.2...']], pad: ['strings', 0.4] },
    dans: { lead: 'pan', answer: 'marimba' },
    stil: { lead: ['kalimba', 'pan'], comp: [['pluk', 'uke', '1.2.3.4.3.2.4.3.']], bass: ['bass', 'long'], pad: ['strings', 1.1], groove: 'zee' },
    slot: { lead: 'pan', second: 'marimba', double: ['bell', 12, 0.3], pad: ['strings', 0.6] },
  },
};
// Marimba, conga's en een houten fluit: alles is hier van hout, en overal tikt iets.
const jungle: Band = {
  sign: 'marimba', gain: 1.2,
  grooves: {
    stil: { log: '6.......4..3....', shaker: '2.3.2.3.2.3.2.3.' },
    pad: { log: '7..4..6...4.5...', shaker: '4253425342534253', congaHigh: '..3.........6.6.', congaLow: '......5...4.....', guiro: '6.......6.......' },
    dicht: { log: '8..5..7..45..45.', shaker: '4253425342534253', congaHigh: '..5.4..5.4..6.66', congaLow: '7.....6...5.....', slap: '....7.......6...', bongo: '.....3.4.....3.5...3.4.....3.443', guiro: '6...3.3.6...3.3.', kick: '7.......6.......' },
  },
  roll: ['5.567.89', [['log', 60], ['log', 60], ['bongo', 60], ['bongo', 60], ['congaHigh', 60], ['congaHigh', 60], ['congaLow', 60], ['log', 60]]],
  every: { comp: [['pluk', 'kalimba', '1..3..2..4..3.2.']], bass: ['bass', 'bossa'], groove: 'dicht' },
  looks: {
    open: { answer: 'flute', comp: [['pluk', 'kalimba', '1..3..2..4..3.2.'], ['pluk', 'marimba', '1.......2...3...']], pad: ['choir', 0.5], groove: 'stil', bass: undefined },
    vers: { lead: ['marimba', 'flute'], groove: 'pad' },
    vol: { lead: ['flute', 'marimba'], second: 'marimba', pad: ['strings', 0.4] },
    brug: { lead: 'flute', echo: [3, 0.2], comp: [['pluk', 'marimba', '1..3..2...4..3..']], bass: ['bass', 'half'], pad: ['choir', 0.8], groove: 'pad' },
    band: { answer: 'flute', comp: [['pluk', 'marimba', '1.3.2.4.1.3.2.3.'], ['pluk', 'kalimba', '4.....3.....2...']] },
    dans: { lead: 'marimba', answer: 'flute', comp: [['pluk', 'kalimba', '1..3..2..4..3.2.'], ['slag', 'nylon', '..5...4...5...4.']] },
    stil: { lead: ['flute', 'kalimba'], comp: [['pluk', 'marimba', '1...2...3...2...']], bass: ['bass', 'long'], pad: ['choir', 1], groove: 'stil' },
    slot: { lead: 'marimba', double: ['flute', 12, 0.5], pad: ['strings', 0.5] },
  },
};
// Iemand fluit tussen de rotswanden en zijn wijsje komt terug. Eronder een gitaar, een treintje van kwasten en grote trommels.
const kloof: Band = {
  sign: 'twang', gain: 0.95,
  grooves: {
    stil: { taiko: '6.........3.....', brush: '3.2.3.2.3.2.3.2.' },
    trein: { brush: '4353745344537453', kick: '7.......6.......', clap: '....6.......6...', taiko: '6...............' },
    groot: { brush: '5363846355638463', kick: '8.....5.7.......', taiko: '9.......7..5....', tom: '..........4..5.6', clap: '....8.......8...', tamb: '..4...4...4...4.' },
  },
  roll: ['6.6.7789', [['tom', 64], ['tom', 64], ['tom', 62], ['tom', 62], ['tom', 60], ['tom', 60], ['taiko', 62], ['taiko', 60]]],
  every: { comp: [['pluk', 'twang', '1.3.2.3.1.3.2.4.'], ['slag', 'nylon', '....5.......5.3.']], bass: ['bass', 'stap'], groove: 'groot' },
  looks: {
    open: { answer: 'whistler', comp: [['pluk', 'twang', '1..2..4..3.2..4.']], pad: ['strings', 0.6], groove: 'stil', bass: undefined },
    vers: { lead: ['whistler', 'twang'], echo: [8, 0.24], comp: [['pluk', 'nylon', '1.3.2.3.1.3.2.4.'], ['slag', 'uke', '....4.......4.2.']], groove: 'trein' },
    vol: { lead: ['twang', 'whistler'], second: 'nylon', comp: [['slag', 'nylon', '..5.5.3...5.5.3.']], pad: ['strings', 0.5] },
    brug: { lead: ['whistler', 'flute'], echo: [8, 0.2], comp: [['pluk', 'twang', '1..3..2...4..3..']], bass: ['bass', 'half'], pad: ['strings', 0.9], groove: 'trein' },
    band: { answer: 'twang' },
    dans: { lead: 'twang', answer: 'whistler', comp: [['slag', 'nylon', '..5.5.3...5.5.3.']] },
    stil: { lead: 'whistler', echo: [8, 0.3], comp: [['pluk', 'nylon', '1.2.3.4.3.2.4.3.']], bass: ['bass', 'long'], pad: ['strings', 1.1], groove: 'stil' },
    slot: { lead: 'whistler', double: ['twang', -12, 0.8], comp: [['slag', 'nylon', '..5.5.3...5.5.3.']], pad: ['strings', 0.7] },
  },
};
// In de grot fluistert iedereen: kalimba, belletjes en getokkelde violen, en de wanden zingen mee. Bijna geen trommels.
const grot: Band = {
  sign: 'bell', gain: 1.3, mix: { kalimba: 0.85, bell: 1.5, bass: 0.85 },
  grooves: { stil: {}, sluip: { rim: '3.....3.....2...', shaker: '2...3...2...3...', taiko: '4...............' } },
  roll: ['....3.45', [['rim', 60], ['rim', 60], ['rim', 60], ['rim', 60], ['rim', 60], ['rim', 60], ['rim', 60], ['rim', 60]]],
  every: { comp: [['pluk', 'pizz', '1...3...2...4...']], bass: ['bass', 'half'], pad: ['glass', 0.8], groove: 'sluip' },
  looks: {
    open: { answer: 'bell', comp: [['pluk', 'kalimba', '1.....3.....2...']], groove: 'stil', bass: undefined },
    vers: { lead: ['kalimba', 'bell'], echo: [3, 0.3] },
    vol: { lead: ['bell', 'kalimba'], echo: [3, 0.24], second: 'kalimba', comp: [['pluk', 'pizz', '1..3..2...4..3..']] },
    brug: { lead: ['choir', 'glass'], comp: [['pluk', 'kalimba', '1..3..2...4..3..']] },
    band: { answer: 'bell', comp: [['pluk', 'pizz', '1..3..2...4..3..'], ['pluk', 'kalimba', '4.....3.....2...']] },
    dans: { lead: 'pizz', double: ['bell', 12, 0.35], answer: 'kalimba', comp: [['stoot', 'pizz', '....3.......3...']] },
    stil: { lead: 'bell', echo: [6, 0.35], comp: [['pluk', 'kalimba', '1...2...3...2...']], bass: ['bass', 'long'], pad: ['choir', 0.9], groove: 'stil' },
    slot: { lead: 'kalimba', double: ['bell', 12, 0.35], comp: [['pluk', 'pizz', '1..3..2...4..3..']], pad: ['choir', 0.8] },
  },
};
// Matrozen op een steiger: trekzak, ukulele en een fluiter, en iedereen stampt mee.
const eilanden: Band = {
  sign: 'accordion', gain: 1.15,
  grooves: {
    stil: { stomp: '4...............', tamb: '2...3...2...3...' },
    dek: { stomp: '8.......7.......', clap: '....6.......6...', tamb: '4.3.4.3.4.3.4.3.', rim: '..4...4...4...4.' },
    dans: { stomp: '9.......8.....5.', clap: '....8.......8...', tamb: '5.4.6.4.5.4.6.4.', snare: '..3...3...3...35', kick: '7.......7.......', rim: '..5...5...5...55' },
  },
  roll: ['6.6.6.89', [['stomp', 62], ['stomp', 62], ['stomp', 62], ['stomp', 62], ['stomp', 62], ['stomp', 62], ['clap', 60], ['clap', 60]]],
  every: { comp: [['stoot', 'accordion', '..5...5...5...5.'], ['slag', 'uke', EILAND]], bass: ['bass', 'stap'], groove: 'dans' },
  looks: {
    open: { answer: 'whistler', comp: [['pluk', 'uke', '1..3..4..3..2...']], pad: ['accordion', 0.55], groove: 'stil', bass: undefined },
    vers: { lead: ['whistler', 'accordion'], comp: [['slag', 'uke', EILAND], ['pluk', 'pizz', '1...2...1...3...']], groove: 'dek' },
    vol: { lead: ['accordion', 'whistler'], second: 'uke', comp: [['slag', 'uke', '..6...6...6...64']] },
    brug: { lead: ['accordion', 'flute'], comp: [['pluk', 'uke', '1..3..2...4..3..']], bass: ['bass', 'half'], pad: ['strings', 0.8], groove: 'dek' },
    band: { answer: 'whistler' },
    dans: { lead: 'accordion', answer: 'whistler', comp: [['slag', 'uke', '..6...6...6...64']] },
    stil: { lead: 'whistler', comp: [['pluk', 'uke', '1.2.3.4.3.2.4.3.']], bass: ['bass', 'long'], pad: ['accordion', 0.6], groove: 'stil' },
    slot: { lead: 'accordion', double: ['whistler', 12, 0.55], comp: [['slag', 'uke', '..6...6...6...64']], pad: ['strings', 0.5] },
  },
};
// Boven op de berg speelt het grote orkest, en hoe dichter bij de finish, hoe meer mensen meedoen.
const top: Band = {
  sign: 'horn', gain: 0.95,
  grooves: {
    stil: { taiko: '4...............' },
    mars: { taiko: '7.......5.......', snare: '4..3..4.3.4..344', tamb: ['..4...4...4...4.', 0.5], clap: ['....6.......6...', 0.7] },
    groot: { kick: '8.......7.....5.', taiko: '9.....5.8..5..5.', snare: '5..4..5.4.5.4455', tamb: '..4...4...4...4.', clap: ['....8.......8...', 0.4], tom: ['..........5.5.55', 0.6] },
  },
  roll: ['56677889', [['snare', 60], ['snare', 60], ['snare', 60], ['snare', 60], ['taiko', 64], ['taiko', 64], ['taiko', 62], ['taiko', 60]]],
  every: { comp: [['stoot', 'violins', '5.4.5.4.5.4.5.4.'], ['grond', 'timp', '8.......6.....4.']], bass: ['bass', 'stap'], groove: 'groot' },
  looks: {
    open: { answer: 'horn', comp: [['grond', 'timp', '6.............34'], ['pluk', 'pizz', '1...2...3...2...']], pad: ['strings', 1.1], groove: 'stil', bass: undefined },
    vers: { lead: ['horn', 'violins'], comp: [['pluk', 'pizz', '1.3.2.3.1.3.2.4.'], ['grond', 'timp', '6.......4.......'], ['stoot', 'violins', '4.3.4.3.4.3.4.3.', 0.35]], pad: ['strings', 0.6], groove: 'mars' },
    vol: { lead: ['brass', 'horn'], double: ['violins', 12, 0.5], comp: [['stoot', 'violins', '5.4.5.4.5.4.5.4.'], ['grond', 'timp', '8.......6.....4.']] },
    brug: { lead: ['violins', 'flute'], double: ['horn', -12, 0.7], comp: [['pluk', 'pizz', '1..3..2...4..3..'], ['grond', 'timp', '6...............']], bass: ['bass', 'half'], pad: ['strings', 0.9], groove: 'mars' },
    band: { answer: 'brass', pad: ['strings', 0.6] },
    dans: { lead: 'brass', answer: 'flute' },
    stil: { lead: ['choir', 'horn'], comp: [['grond', 'timp', '5.............34'], ['pluk', 'pizz', '1...2...3...2...']], bass: ['bass', 'long'], pad: ['strings', 1.2], groove: 'stil' },
    slot: { lead: 'brass', second: 'horn', double: ['violins', 12, 0.6], pad: ['choir', 0.7] },
  },
};
// Dorpsfeest: het dweilorkest is er, en iedereen heeft iets om op te slaan.
const feest: Band = {
  sign: 'brass', gain: 1.02,
  grooves: {
    plein: { kick: '7.....5.7.....5.', shaker: '4253425342534253', tamb: '3.4.3.4.3.4.3.4.', clap: '....6.......6...', agogoHigh: '6.5....55..5....', agogoLow: '...4.4....4.44..' },
    dans: { kick: '8.....6.8.....6.', shaker: '5364536453645364', tamb: '4.5.4.5.4.5.4.5.', clap: '....8.......8...', snare: '..4..4.5..4..455', agogoHigh: '7.6....66..6....', agogoLow: '...5.5....5.55..', congaHigh: '..4..3...3..6.7.', congaLow: '......5...4.....' },
  },
  every: { comp: [['slag', 'uke', EILAND], ['stoot', 'brass', '................5..5............']], bass: ['tuba', 'calypso'], groove: 'dans' },
  looks: {
    open: { answer: 'pan', comp: [['slag', 'uke', EILAND]], groove: 'plein', bass: undefined },
    vers: { lead: ['pan', 'accordion'], comp: [['slag', 'uke', EILAND]], groove: 'plein' },
    vol: { lead: ['brass', 'pan'], second: 'pan', comp: [['slag', 'uke', EILAND]] },
    brug: { lead: ['accordion', 'flute'], comp: [['slag', 'uke', EILAND]], bass: ['tuba', 'half'], pad: ['strings', 0.8], groove: 'plein' },
    band: { answer: 'pan' },
    dans: { lead: 'brass', answer: 'pan', comp: [['slag', 'uke', EILAND]] },
    stil: { lead: ['pan', 'flute'], comp: [['pluk', 'uke', '1.2.3.4.3.2.4.3.']], bass: ['tuba', 'long'], pad: ['strings', 1], groove: 'plein' },
    slot: { lead: 'brass', second: 'horn', double: ['pan', 0, 0.5], comp: [['slag', 'uke', EILAND]] },
  },
};
// Onder water zingen de luchtbellen de melodie van de grot.
const onderwater: Band = { ...grot, sign: 'bubble', looks: { ...grot.looks, vers: { lead: ['bubble', 'kalimba'], echo: [3, 0.3] }, vol: { lead: ['bubble', 'bell'], echo: [3, 0.24], second: 'kalimba', comp: [['pluk', 'pizz', '1..3..2...4..3..']] }, dans: { lead: 'bubble', answer: 'bell', comp: [['pluk', 'pizz', '1..3..2...4..3..']] } } };

const cast = ({ every, looks, ...band }: Band): Song => ({ bpm: 96, swing: 0.12, key: 0, loopFrom: 1, gain: 1, rush: 0.03, ...band, sections: SCORE.map(({ part, ...score }) => ({ ...score, ...every, ...looks[part] })) });
export const BANDS: Record<Place, Song> = { strand: cast(strand), jungle: cast(jungle), kloof: cast(kloof), grot: cast(grot), eilanden: cast(eilanden), top: cast(top), onderwater: cast(onderwater), feest: cast(feest) };
