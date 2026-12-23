import type { Drum, Tonal, Voice } from './samples';

export type BassStyle = 'calypso' | 'bossa' | 'half' | 'drive' | 'pedal' | 'stap' | 'hoempa' | 'surf' | 'samba' | 'long';
/**
 * Begeleiding: [hoe, instrument, patroon, vanaf welke spanning]. Een patroon heeft één teken per zestiende, 1-9 is de aanslagsterkte en een punt is stil;
 * langere patronen lopen over meer maten. `slag` = akkoord over de snaren, `stoot` = kort akkoord, `grond` = alleen de bastoon,
 * `pluk` = gebroken akkoord waarin het cijfer de toon kiest, van onder (1) naar boven.
 */
export type Comp = [how: 'slag' | 'pluk' | 'stoot' | 'grond', voice: Tonal, pattern: string, from?: number];
/** Slagwerk: patroon per trommel, eventueel met de spanning (0-1) vanaf waar hij meedoet. */
export type Groove = Partial<Record<Drum, string | [pattern: string, from: number]>>;

/** Wát er klinkt: akkoorden, melodie en vorm. */
export interface Score {
  /** Grondtoon van de vijftonige ladder waarin de geluidseffecten meespelen (0 = c). */
  key?: number;
  chords: string; tune?: string;
  /** Tussenzinnetjes die antwoord geven op de melodie. */
  reply?: string;
  /** Alles zoveel halve tonen hoger. */
  up?: number;
  /** Halve maat roffel aan het eind, een bekken op de eerste tel, een aanzwellend bekken naar het volgende deel. */
  fill?: boolean; crash?: boolean; swell?: boolean;
  /** Blijft rondgaan tot iemand het startsein geeft. */
  hold?: boolean;
}
/** Wíe het speelt. */
export interface Look {
  /** Een lijst betekent: elke keer dat het nummer opnieuw begint, speelt een ander instrument de melodie. */
  lead?: Tonal | Tonal[]; level?: number; second?: Tonal; answer?: Tonal;
  /** De melodie kaatst terug: [na zoveel zestienden, zo hard]. */
  echo?: [number, number];
  /** Een instrument dat de melodie meespeelt: [wie, halve tonen hoger, hoe hard]. */
  double?: [Tonal, number, number];
  comp?: Comp[]; pad?: [Tonal, number]; bass?: [Tonal, BassStyle]; groove?: string;
}
export type Section = Score & Look;
export interface Song {
  bpm: number;
  /** Vertraging van elke tweede zestiende, als deel van een zestiende. */
  swing: number;
  key: number;
  /** Bij herhalen begint het nummer hier. */
  loopFrom: number;
  /** Het deel voor na afloop; het hoort niet bij de ronde. */
  rest?: number;
  gain: number;
  /** Harder of zachter dan normaal, per instrument. */
  mix?: Partial<Record<Voice, number>>;
  /** Zoveel sneller gaat het bij volle spanning, en vanaf welke spanning alles een halve toon stijgt. */
  rush?: number; lift?: number;
  roll?: readonly [pattern: string, on: readonly (readonly [Drum | 'timp', number])[]];
  /** Het instrument dat zich als eerste meldt. */
  sign?: Tonal;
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
/** Zo slaat iedereen op het strand zijn ukulele: neer, neer-op, op-neer-op. */
export const EILAND = '7...6.4...4.6.4.';

const menu: Song = {
  bpm: 104, swing: 0.16, key: 5, loopFrom: 1, gain: 1.12, sign: 'marimba',
  mix: { bell: 1.2, uke: 0.85, kick: 0.85, whistler: 1.1 },
  grooves: {
    licht: { shaker: '4263426342634263', congaHigh: '............4.5.', kick: '6...............' },
    zon: { kick: '8.....5.8.....5.', shaker: '5364536453645364', slap: '....6.......5...', congaHigh: '..3......2..6.7.', congaLow: '......4.........', block: '7..6..7...6.5...' },
    feest: { kick: '9.....6.8.....6.', shaker: '6375637563756375', slap: '....6..2....5..2', congaHigh: '..4..3...3..7.7.', congaLow: '......5...4.....', block: '7..6..7...6.6...', clap: '....7.......7...', tamb: '..4...4...4...4.', bongo: '.........3.2...3...........3.2..' },
  },
  sections: [
    { chords: 'F69 | Bb69 | F69 | C9sus C9', reply: '-.32 | c5.3 d5.3 c5.2 a4.8 | -.16', answer: 'whistler', comp: [['pluk', 'kalimba', '1.2.4.3.2.4.3.2.'], ['slag', 'uke', EILAND]], pad: ['strings', 0.5], groove: 'licht', swell: true },
    { chords: MENU_A, tune: MENU_HALF, lead: ['marimba', 'kalimba'], comp: [['slag', 'uke', '7..5..6.3.6.5.4.']], bass: ['bass', 'calypso'], groove: 'zon', fill: true },
    { chords: MENU_A2, tune: MENU_FULL, lead: ['pan', 'marimba'], second: 'marimba', comp: [['slag', 'uke', '7..5..6.3.6.5.4.']], bass: ['bass', 'calypso'], pad: ['strings', 0.5], groove: 'feest', crash: true },
    { chords: MENU_B, tune: MENU_BRIDGE, lead: ['flute', 'whistler'], comp: [['slag', 'uke', '6..5..6...6..5..'], ['pluk', 'kalimba', '1...3...2...4...']], bass: ['bass', 'half'], pad: ['strings', 0.9], groove: 'zon', fill: true },
    { chords: MENU_A2, tune: MENU_FULL, reply: '-.28 a5.2 c6.2 | -.28 f5.2 g5.2 | -.24 bb5.2 -.2 f5.4 | -.32', lead: ['pan', 'flute'], second: 'kalimba', answer: 'bell', comp: [['slag', 'uke', '8..5..7.4.6.5.5.']], bass: ['bass', 'calypso'], pad: ['strings', 0.6], groove: 'feest', crash: true },
    // Even alleen kalimba en strijkers; via Des en Es weer terug naar F.
    { chords: 'Dm9 | Bbmaj7 | F69/A | C69 | Dbmaj7 | Eb69 | Fmaj9 | C7', tune: 'a4.4 d5.4 e5.4 f5.4 | f5.6 d5.10 | c5.4 f5.4 g5.4 a5.4 | g5.6 e5.10 | ab5.4 f5.4 c5.8 | bb4.4 eb5.4 g5.8 | a5.12 g5.4 | e5.4 c5.4 bb4.4 -.4', lead: ['kalimba', 'whistler'], comp: [['pluk', 'nylon', '1.3.2.4.3.2.4.3.']], bass: ['bass', 'long'], pad: ['strings', 1.1], groove: 'licht', fill: true, swell: true },
    { chords: MENU_A, tune: MENU_HALF, lead: ['marimba', 'pan'], second: 'marimba', comp: [['slag', 'uke', '7..5..6.3.6.5.4.']], bass: ['bass', 'calypso'], pad: ['strings', 0.6], groove: 'feest', crash: true },
    { chords: MENU_A2, tune: MENU_FULL, lead: ['flute', 'marimba'], second: 'pan', comp: [['slag', 'uke', '8..5..7.4.6.5.5.'], ['pluk', 'kalimba', '4...3...2...3...']], bass: ['bass', 'calypso'], pad: ['strings', 0.7], groove: 'feest', fill: true },
  ],
};

const win: Song = {
  bpm: 112, swing: 0.14, key: 5, loopFrom: 1, gain: 1.05,
  mix: { bell: 1.2, brass: 1.05 },
  grooves: {
    hoera: { kick: '9.....6.8.....6.', shaker: '6375637563756375', slap: '....6.......6...', congaHigh: '..4..3...3..7.7.', congaLow: '......5...4.....', clap: '....8.......8...', snare: '....5..3....5..3', block: '7..6..7...6.6...', tamb: '4.4.5.4.4.4.5.4.' },
    rust: { shaker: '4253425342534253', kick: '5.......4.......', congaHigh: '............4.4.', rim: '5..4..5.....5..4....5..5..4.....' },
  },
  sections: [
    { chords: 'F69 | Bb69 | Gm7 C9 | Fmaj7 F7 | Bb69 Bbm6 | Am7 D7b9 | Gm9 C9 | F69', tune: 'c5.2 c5.1 c5.1 c5.4 f5.6 g5.2 | f5.3 g5.3 f5.2 d5.4 f5.4 | d5.3 f5.3 g5.2 e5.3 g5.3 bb5.2 | a5.6 g5.2 a5.4 eb5.4 | d5.3 f5.3 d5.2 db5.3 f5.3 g5.2 | a5.3 g5.3 e5.2 f#5.3 a5.3 c6.2 | bb5.3 a5.3 g5.2 e5.2 g5.2 bb5.4 | a5.3 g5.3 f5.8 -.2', lead: 'brass', second: 'horn', double: ['pan', 0, 0.5], comp: [['pluk', 'marimba', '1.3.2.4.3.2.4.3.'], ['slag', 'uke', '8..5..7.4.6.5.5.']], bass: ['tuba', 'calypso'], pad: ['strings', 1], groove: 'hoera', crash: true, fill: true },
    { chords: MENU_A2, tune: MENU_FULL, lead: ['kalimba', 'marimba'], comp: [['slag', 'nylon', '6..4..5...5..4..']], bass: ['bass', 'bossa'], pad: ['strings', 0.6], groove: 'rust', crash: true },
    { chords: MENU_B, tune: MENU_BRIDGE, lead: ['whistler', 'flute'], comp: [['pluk', 'nylon', '1..3..2...4..3..']], bass: ['bass', 'half'], pad: ['strings', 0.9], groove: 'rust' },
    { chords: MENU_A2, tune: MENU_FULL, lead: ['pan', 'kalimba'], second: 'kalimba', comp: [['slag', 'uke', EILAND]], bass: ['bass', 'calypso'], pad: ['strings', 0.6], groove: 'rust' },
    { chords: 'Dm9 | Bbmaj7 | F69/A | C69 | Dbmaj7 | Eb69 | Fmaj9 | C9sus C9', tune: 'a4.4 d5.4 e5.4 f5.4 | f5.6 d5.10 | c5.4 f5.4 g5.4 a5.4 | g5.6 e5.10 | ab5.4 f5.4 c5.8 | bb4.4 eb5.4 g5.8 | a5.12 g5.4 | -.16', lead: ['kalimba', 'flute'], comp: [['pluk', 'nylon', '1.3.2.4.3.2.4.3.']], bass: ['bass', 'long'], pad: ['strings', 1.1], swell: true },
  ],
};

export const SONGS = { menu, win };
