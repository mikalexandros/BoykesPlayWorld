import type { Drum, Tonal } from './samples';

/** Een begeleidingspatroon: één teken per zestiende, 1-9 is de aanslagsterkte, een punt is stil. Langere patronen lopen over meer maten. */
type Pattern = string;
export type BassStyle = 'calypso' | 'bossa' | 'half' | 'drive' | 'pedal' | 'long';
export type Groove = Partial<Record<Drum, Pattern>>;

export interface Section {
  /** Grondtoon van de vijftonige ladder waarin de geluidseffecten meespelen (0 = c). */
  key?: number;
  chords: string;
  /** Een lijst betekent: elke keer dat het nummer opnieuw begint, speelt een ander instrument de melodie. */
  lead?: { on: Tonal | Tonal[]; notes: string; second?: Tonal; level?: number };
  /** Tussenzinnetjes die antwoord geven op de melodie. */
  answer?: { on: Tonal; notes: string };
  strum?: [Tonal, Pattern];
  /** Gebroken akkoord: elk cijfer is een toon uit de ligging, van onder (1) naar boven. */
  picking?: [Tonal, Pattern];
  stabs?: [Tonal, Pattern];
  pad?: number;
  bass?: BassStyle;
  groove?: string;
  /** Halve maat slagwerkroffel aan het eind, en een bekken op de eerste tel. */
  fill?: boolean; crash?: boolean; swell?: boolean;
  /** Alles zoveel halve tonen hoger. */
  up?: number;
}
export interface Song {
  bpm: number;
  /** Vertraging van elke tweede zestiende, als deel van een zestiende. */
  swing: number;
  key: number;
  /** Bij herhalen begint het nummer hier. */
  loopFrom: number;
  gain: number;
  mix: Partial<Record<Tonal | Drum, number>>;
  grooves: Record<string, Groove>;
  sections: Section[];
}

/*
 * Alle nummers delen één motief: so-la-so-mi in het ritme 3+3+2 ("c d c a" in F). Het menu zingt het zonnig, het bord speelt het traag
 * en met rust ertussen, de minigames draaien het naar mineur en de winnaar krijgt het van de blazers.
 */
const MENU_A = 'F69 | Am7 D7b9 | Gm9 | C13 | Fmaj7 F7 | Bb69 Bbm6 | Am7 D9 | Gm7 C9';
const MENU_A2 = 'F69 | Am7 D7b9 | Gm9 | C13 | Fmaj7 F7 | Bb69 Bbm6 | Gm7 C9 | F69';
const MENU_HOOK = 'c5.3 d5.3 c5.2 a4.4 -.2 f4.2 | g4.3 a4.3 c5.2 d5.6 -.2 | d5.3 f5.3 d5.2 bb4.4 -.2 g4.2 | a4.3 bb4.3 d5.2 c5.6 -.2 | c5.3 d5.3 c5.2 f5.4 eb5.4 | d5.3 f5.3 d5.2 db5.6 c5.2';
const MENU_HALF = `${MENU_HOOK} | c5.3 a4.3 c5.2 d5.2 c5.2 a4.4 | bb4.3 a4.3 g4.2 g4.2 a4.2 bb4.2 g4.2`;
const MENU_FULL = `${MENU_HOOK} | d5.3 bb4.3 g4.2 e4.2 g4.2 bb4.2 g4.2 | a4.3 g4.3 f4.6 -.4`;
const MENU_B = 'Bbmaj9 | C9/Bb | Am7 | Dm9 | Gm9 | G9 | C9sus | C7';
const MENU_BRIDGE = 'f5.6 d5.2 c5.2 d5.6 | e5.6 c5.2 bb4.2 c5.6 | c5.3 e5.3 g5.4 e5.2 c5.4 | d5.8 -.2 a4.2 c5.2 d5.2 | f5.6 d5.2 bb4.2 d5.6 | f5.3 d5.3 b4.4 d5.2 g5.4 | g5.3 f5.3 d5.4 c5.6 | bb4.2 c5.2 d5.2 e5.2 g5.4 -.4';

const menu: Song = {
  bpm: 104, swing: 0.16, key: 5, loopFrom: 1, gain: 1,
  mix: { marimba: 0.69, kalimba: 0.48, pan: 0.63, bell: 0.18, uke: 0.38, nylon: 0.38, bass: 0.53, flute: 0.44, strings: 0.16, kick: 0.4, congaLow: 0.33, congaHigh: 0.29, slap: 0.13, block: 0.08, rim: 0.09, shaker: 0.23, hat: 0.1, clap: 0.17, bongo: 0.18, crash: 0.14, swell: 0.14 },
  grooves: {
    licht: { shaker: '4263426342634263', congaHigh: '............4.5.', kick: '6...............' },
    zon: { kick: '8.....5.8.....5.', shaker: '5364536453645364', slap: '....6.......5...', congaHigh: '..3......2..6.7.', congaLow: '......4.........', block: '7..6..7...6.5...' },
    feest: { kick: '9.....6.8.....6.', shaker: '6375637563756375', slap: '....6..2....5..2', congaHigh: '..4..3...3..7.7.', congaLow: '......5...4.....', block: '7..6..7...6.6...', clap: '....7.......7...', hat: '..5...5...5...5.', bongo: '.........3.2...3...........3.2..' },
  },
  sections: [
    { chords: 'F69 | Bb69 | F69 | C9sus C9', picking: ['kalimba', '1.2.4.3.2.4.3.2.'], strum: ['uke', '7..5..6...5.4...'], pad: 0.5, groove: 'licht', swell: true, answer: { on: 'marimba', notes: '-.32 | c5.3 d5.3 c5.2 a4.8 | -.16' } },
    { chords: MENU_A, lead: { on: ['marimba', 'kalimba'], notes: MENU_HALF }, strum: ['uke', '7..5..6.3.6.5.4.'], bass: 'calypso', groove: 'zon', fill: true },
    { chords: MENU_A2, lead: { on: ['pan', 'marimba'], notes: MENU_FULL, second: 'marimba' }, strum: ['uke', '7..5..6.3.6.5.4.'], bass: 'calypso', pad: 0.5, groove: 'feest', crash: true },
    { chords: MENU_B, lead: { on: ['flute', 'pan'], notes: MENU_BRIDGE }, strum: ['uke', '6..5..6...6..5..'], picking: ['kalimba', '1...3...2...4...'], bass: 'half', pad: 0.9, groove: 'zon', fill: true },
    { chords: MENU_A2, lead: { on: ['pan', 'flute'], notes: MENU_FULL, second: 'kalimba' }, strum: ['uke', '8..5..7.4.6.5.5.'], bass: 'calypso', pad: 0.6, groove: 'feest', crash: true, answer: { on: 'bell', notes: '-.28 a5.2 c6.2 | -.28 f5.2 g5.2 | -.24 bb5.2 -.2 f5.4 | -.32' } },
    // Even alleen kalimba en strijkers; via Des en Es weer terug naar F.
    { chords: 'Dm9 | Bbmaj7 | F69/A | C69 | Dbmaj7 | Eb69 | Fmaj9 | C7', lead: { on: ['kalimba', 'flute'], notes: 'a4.4 d5.4 e5.4 f5.4 | f5.6 d5.10 | c5.4 f5.4 g5.4 a5.4 | g5.6 e5.10 | ab5.4 f5.4 c5.8 | bb4.4 eb5.4 g5.8 | a5.12 g5.4 | e5.4 c5.4 bb4.4 -.4' }, picking: ['nylon', '1.3.2.4.3.2.4.3.'], bass: 'long', pad: 1.1, groove: 'licht', fill: true, swell: true },
    { chords: MENU_A, lead: { on: ['marimba', 'pan'], notes: MENU_HALF, second: 'marimba' }, strum: ['uke', '7..5..6.3.6.5.4.'], bass: 'calypso', pad: 0.6, groove: 'feest', crash: true },
    { chords: MENU_A2, lead: { on: ['flute', 'marimba'], notes: MENU_FULL, second: 'pan' }, strum: ['uke', '8..5..7.4.6.5.5.'], picking: ['kalimba', '4...3...2...3...'], bass: 'calypso', pad: 0.7, groove: 'feest', fill: true },
  ],
};

const BOARD_A = 'C69 | C69 | Dm9 | G13 | Em7 | A7b9 | Dm9 | G9sus G9';
const BOARD_A2 = 'C69 | C69 | Dm9 | G13 | Em7 | A7b9 | Dm9 G13 | C69';
const BOARD_HOOK = '-.4 g4.3 a4.3 g4.2 e4.4 | d4.3 e4.3 g4.6 -.4 | -.4 a4.3 c5.3 a4.2 f4.4 | e4.3 f4.3 a4.2 b4.4 -.4 | -.4 g4.3 b4.3 d5.2 b4.4 | c#5.3 e5.3 c#5.2 bb4.4 a4.4';
const BOARD_HALF = `${BOARD_HOOK} | f5.3 e5.3 c5.2 a4.4 -.4 | c5.3 a4.3 f4.2 g4.4 -.4`;
const BOARD_FULL = `${BOARD_HOOK} | f4.3 a4.3 c5.2 b4.3 a4.3 g4.2 | e4.8 -.8`;

const board: Song = {
  bpm: 96, swing: 0.12, key: 0, loopFrom: 1, gain: 1.12,
  mix: { marimba: 0.67, kalimba: 0.51, pan: 0.45, bell: 0.13, uke: 0.29, nylon: 0.53, bass: 0.5, flute: 0.35, strings: 0.15, kick: 0.32, congaLow: 0.26, congaHigh: 0.22, slap: 0.1, block: 0.06, rim: 0.08, shaker: 0.19, bongo: 0.13, crash: 0.1, swell: 0.11, hat: 0.08, clap: 0.1 },
  grooves: {
    zee: { shaker: '3...4...3...4...' },
    bries: { shaker: '4253425342534253', rim: '6..5..6.....6..5....6..6..5.....', kick: '6.....3.5.......' },
    bossa: { shaker: '4253425342534253', rim: '6..5..6.....6..5....6..6..5.....', kick: '7.....4.6.....4.', congaHigh: '............5.5.', congaLow: '......4.........' },
    dans: { shaker: '5364536453645364', kick: '7.....5.7.....5.', slap: '....5.......5...', congaHigh: '..3......2..6.6.', congaLow: '......5...3.....', block: '6..5..6...5.5...' },
  },
  sections: [
    { chords: 'C69 | Fmaj9 | C69 | G9sus', picking: ['nylon', '1..2..4..3.2..4.'], pad: 0.6, groove: 'zee' },
    { chords: BOARD_A, lead: { on: ['marimba', 'kalimba', 'pan'], notes: BOARD_HALF }, strum: ['nylon', '6..4..5...5..4..'], bass: 'bossa', groove: 'bries' },
    { chords: BOARD_A2, lead: { on: ['kalimba', 'marimba', 'flute'], notes: BOARD_FULL }, strum: ['nylon', '6..4..5...5..4..'], bass: 'bossa', groove: 'bossa', pad: 0.5 },
    // Fluit over een mineur-subdominant: het stukje strand waar de zon achter een wolk gaat.
    { chords: 'Fmaj9 | Bb13 | Em7 | A7 | Dm9 | G13 | C69 | C9', lead: { on: ['flute', 'pan', 'kalimba'], notes: 'c5.8 -.2 a4.2 b4.2 c5.2 | d5.6 c5.2 ab4.8 | g4.4 b4.4 e5.4 d5.4 | c#5.10 -.6 | d5.6 e5.2 f5.4 a5.4 | g5.3 e5.3 d5.2 b4.8 | c5.3 d5.3 e5.2 g5.8 | bb4.4 d5.4 c5.6 -.2' }, picking: ['nylon', '1..3..2...4..3..'], bass: 'half', groove: 'bossa', pad: 0.9 },
    // Refrein zonder melodie: alleen het bandje. Ruimte om na te denken over je beurt.
    { chords: 'Fmaj9 | Bb13 | Em7 | A7b9 | Dm9 | G9sus G9 | C69 | C69', strum: ['nylon', '6..4..5...5..4..'], bass: 'bossa', groove: 'dans', pad: 0.5, answer: { on: 'kalimba', notes: '-.24 f5.3 g5.3 f5.2 | -.24 g5.3 e5.3 c#5.2 | -.32 | -.8 g5.3 a5.3 g5.2 | e5.8 -.8' } },
    { key: 7, chords: 'C69 | Fmaj9 | G13 | C69 | C69 E7 | Am7 D9 | Dm7 G13 | C69', lead: { on: ['pan', 'marimba', 'marimba'], notes: 'e5.2 -.1 g5.1 e5.2 c5.2 -.2 d5.2 e5.4 | -.16 | g5.3 f5.3 d5.2 b4.4 -.4 | -.16 | e5.2 -.1 g5.1 e5.2 c5.2 -.2 b4.2 g#4.4 | a4.3 c5.3 e5.2 f#5.4 e5.4 | f5.3 d5.3 a4.2 b4.3 d5.3 b4.2 | c5.6 -.10' }, answer: { on: 'marimba', notes: '-.16 | -.4 a4.2 c5.2 f5.2 e5.2 c5.4 | -.16 | -.4 g4.2 c5.2 e5.2 d5.2 g4.4' }, strum: ['uke', '6..4..5...5.4...'], bass: 'calypso', groove: 'dans' },
    { chords: 'Abmaj7 | Bb69 | C69 | C69 | Abmaj7 | Bb69 | G9sus | G7', lead: { on: ['kalimba', 'flute', 'bell'], notes: 'eb5.4 c5.4 g4.8 | f5.4 d5.4 bb4.8 | e5.4 d5.4 g4.8 | -.16 | c5.4 eb5.4 g5.8 | f5.4 d5.4 g5.8 | c5.4 d5.4 g4.8 | b4.4 d5.4 f5.4 -.4' }, picking: ['nylon', '1.2.3.4.3.2.4.3.'], bass: 'long', groove: 'zee', pad: 1.1, swell: true },
    { chords: BOARD_A2, lead: { on: ['pan', 'flute', 'marimba'], notes: BOARD_FULL, second: 'kalimba' }, strum: ['nylon', '6..4..5...5..4..'], bass: 'calypso', groove: 'dans', pad: 0.6 },
  ],
};

const MINI_A = 'Dm9 | Dm9 | Gm7 | Gm7 | Bbmaj7 | C9 | A7 | A7';
const MINI_A2 = 'Dm9 | Dm9 | Gm7 | Gm7 | Bbmaj7 | C9 | Gm7 A7 | Dm9';
const MINI_HOOK = 'a4.3 c5.3 a4.2 f4.4 -.2 d4.2 | e4.3 f4.3 a4.2 d5.4 -.4 | bb4.3 d5.3 bb4.2 g4.4 -.2 d4.2 | f4.3 g4.3 bb4.2 d5.4 -.4 | d5.3 f5.3 d5.2 a4.4 -.2 bb4.2 | e5.3 g5.3 e5.2 c5.4 -.2 d5.2';
const MINI_HALF = `${MINI_HOOK} | c#5.2 -.1 c#5.1 -.2 e5.2 -.2 e5.2 g5.4 | g5.2 e5.2 c#5.2 g4.2 a4.4 -.4`;
const MINI_FULL = `${MINI_HOOK} | g4.3 bb4.3 d5.2 c#5.3 e5.3 g5.2 | f5.3 e5.3 d5.6 -.4`;
const MINI_B = 'F69 | C69/E | Dm7 | Bb69 | F69/A | C69 | Gm9 | A7';
const MINI_LIFT = 'c5.4 f5.4 a5.6 g5.2 | g5.6 e5.2 c5.8 | d5.4 f5.4 a5.6 c6.2 | bb5.6 f5.2 d5.8 | c5.4 f5.4 a5.6 bb5.2 | c6.6 g5.2 e5.8 | bb5.4 a5.4 g5.4 f5.4 | e5.3 g5.3 e5.2 c#5.4 -.4';

const mini: Song = {
  bpm: 138, swing: 0.06, key: 5, loopFrom: 1, gain: 0.9,
  mix: { marimba: 0.58, kalimba: 0.39, pan: 0.63, bell: 0.16, uke: 0.29, nylon: 0.33, bass: 0.54, flute: 0.37, strings: 0.2, brass: 0.44, kick: 0.58, congaLow: 0.35, congaHigh: 0.31, slap: 0.13, bongo: 0.2, block: 0.09, rim: 0.1, shaker: 0.19, hat: 0.12, clap: 0.2, snare: 0.17, crash: 0.18, swell: 0.2 },
  grooves: {
    sluip: { kick: '8...7...8...7...', shaker: '5253525352535253', congaHigh: '..4.....4...5.5.', bongo: '6..5..6...5.5...' },
    ren: { kick: '9...8...9...8...', shaker: '6364636463646364', hat: '..6...6...6...6.', congaHigh: '..5..4....5.6.6.', congaLow: '......6...4...5.', slap: '....6.......6...', snare: '...5..6....5..6.', rim: '6.5.65.56.5.65.5' },
    knal: { kick: '9...8...9...8...', shaker: '6475647564756475', hat: '..7...7...7...7.', congaHigh: '..5..4....5.6.6.', congaLow: '......6...4...5.', clap: '....8.......8...', snare: '...6..7....6..7.', rim: '7.5.75.57.5.75.5', bongo: '.4.4...4.4.4..44' },
    trom: { kick: '9.....7...8.....', congaLow: '7..6...67..6..67', congaHigh: '.34.5.5..34.5.5.', bongo: '6..5..6...6.6.55', slap: '....7.......7...', shaker: '5353535353535353', block: '7..7..7...7.7...' },
  },
  sections: [
    { chords: 'Dm7 | Dm7 | Dm7 | A7', picking: ['marimba', '1.4.3.4.2.4.3.4.'], bass: 'pedal', groove: 'sluip', fill: true, swell: true },
    { chords: MINI_A, lead: { on: ['marimba', 'pan'], notes: MINI_HALF }, strum: ['nylon', '..6...6...6...6.'], bass: 'drive', groove: 'ren', crash: true, fill: true },
    { chords: MINI_A2, lead: { on: ['pan', 'marimba'], notes: MINI_FULL, second: 'marimba' }, strum: ['nylon', '..6...6...6...6.'], stabs: ['brass', '................6..6............................6..6............'], bass: 'drive', groove: 'ren', pad: 0.6 },
    { chords: MINI_B, lead: { on: ['brass', 'pan'], notes: MINI_LIFT, second: 'pan' }, picking: ['marimba', '1.3.4.3.2.3.4.3.'], bass: 'drive', groove: 'knal', pad: 1, crash: true, fill: true },
    // Alleen trommels, bas en een marimba die maar niet stilstaat: spanning opbouwen.
    { chords: 'Dm7 | Dm7 | Eb69/D | Dm7 | Dm7 | Dm7 | Eb69/D | A7', picking: ['marimba', '1.4.13.42.4.3.42'], stabs: ['brass', '................................6..6..6.........'], bass: 'pedal', groove: 'trom', fill: true, swell: true },
    { chords: MINI_A2, up: 2, lead: { on: ['pan', 'flute'], notes: MINI_FULL, second: 'brass' }, strum: ['nylon', '..6...6...6...6.'], picking: ['marimba', '1.3.2.4.1.3.2.4.'], bass: 'drive', groove: 'knal', pad: 0.7, crash: true },
    { chords: MINI_B, up: 2, lead: { on: ['flute', 'brass'], notes: MINI_LIFT, second: 'pan' }, picking: ['marimba', '1.3.4.3.2.3.4.3.'], bass: 'drive', groove: 'knal', pad: 1, crash: true, fill: true },
  ],
};

const win: Song = {
  bpm: 112, swing: 0.14, key: 5, loopFrom: 1, gain: 1.05,
  mix: { marimba: 0.58, kalimba: 0.51, pan: 0.58, bell: 0.21, uke: 0.35, nylon: 0.43, bass: 0.5, flute: 0.35, strings: 0.2, brass: 0.46, kick: 0.4, congaLow: 0.31, congaHigh: 0.26, slap: 0.11, block: 0.07, rim: 0.08, shaker: 0.19, hat: 0.1, clap: 0.21, snare: 0.17, bongo: 0.15, crash: 0.18, swell: 0.11 },
  grooves: { hoera: { kick: '9.....6.8.....6.', shaker: '6375637563756375', slap: '....6.......6...', congaHigh: '..4..3...3..7.7.', congaLow: '......5...4.....', clap: '....8.......8...', snare: '....5..3....5..3', block: '7..6..7...6.6...' }, rust: { shaker: '4253425342534253', kick: '5.......4.......', congaHigh: '............4.4.', rim: '5..4..5.....5..4....5..5..4.....' } },
  sections: [
    { chords: 'F69 | Bb69 | Gm7 C9 | Fmaj7 F7 | Bb69 Bbm6 | Am7 D7b9 | Gm9 C9 | F69', lead: { on: 'brass', notes: 'c5.2 c5.1 c5.1 c5.4 f5.6 g5.2 | f5.3 g5.3 f5.2 d5.4 f5.4 | d5.3 f5.3 g5.2 e5.3 g5.3 bb5.2 | a5.6 g5.2 a5.4 eb5.4 | d5.3 f5.3 d5.2 db5.3 f5.3 g5.2 | a5.3 g5.3 e5.2 f#5.3 a5.3 c6.2 | bb5.3 a5.3 g5.2 e5.2 g5.2 bb5.4 | a5.3 g5.3 f5.8 -.2', second: 'brass' }, picking: ['marimba', '1.3.2.4.3.2.4.3.'], strum: ['uke', '8..5..7.4.6.5.5.'], bass: 'calypso', pad: 1, groove: 'hoera', crash: true, fill: true },
    { chords: MENU_A2, lead: { on: ['kalimba', 'marimba'], notes: MENU_FULL }, strum: ['nylon', '6..4..5...5..4..'], bass: 'bossa', pad: 0.6, groove: 'rust', crash: true },
    { chords: MENU_B, lead: { on: ['flute', 'pan'], notes: MENU_BRIDGE }, picking: ['nylon', '1..3..2...4..3..'], bass: 'half', pad: 0.9, groove: 'rust' },
    { chords: MENU_A2, lead: { on: ['pan', 'kalimba'], notes: MENU_FULL, second: 'kalimba' }, strum: ['nylon', '6..4..5...5..4..'], bass: 'calypso', pad: 0.6, groove: 'rust' },
    { chords: 'Dm9 | Bbmaj7 | F69/A | C69 | Dbmaj7 | Eb69 | Fmaj9 | C9sus C9', lead: { on: ['kalimba', 'flute'], notes: 'a4.4 d5.4 e5.4 f5.4 | f5.6 d5.10 | c5.4 f5.4 g5.4 a5.4 | g5.6 e5.10 | ab5.4 f5.4 c5.8 | bb4.4 eb5.4 g5.8 | a5.12 g5.4 | -.16' }, picking: ['nylon', '1.3.2.4.3.2.4.3.'], bass: 'long', pad: 1.1, swell: true },
  ],
};

export const SONGS = { menu, board, mini, win };
