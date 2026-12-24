import type { MiniId } from '../../game/minigames/list';
import type { Section, Song } from './songs';

/*
 * Vier minigames, vier nummers met hetzelfde motief. Elk nummer heeft een wachtlusje tijdens de uitleg (`hold`), het thema vanaf "Go!",
 * en een rustig laatste deel voor bij de uitslag.
 */
const REST: Section = { chords: 'F69 | Bb69 | Gm9 | C13', reply: '-.16 | c5.3 d5.3 c5.2 a4.8 | -.16 | -.8 g4.2 a4.2 c5.4', comp: [['slag', 'uke', '6...5.3...3.5.3.'], ['pluk', 'kalimba', '1..3..4..3..2...']], bass: ['bass', 'half'], pad: ['strings', 0.7], groove: 'rust' };
const rust = { shaker: '3...4...3...4...', congaHigh: '............4.4.' };

/** Golf: een gitaar uit een surffilm, handgeklap, en een baslijn die van d naar a de golf af glijdt. */
const SURF = 'Dm | Dm | C | C | Bb | Bb | A7 | A7', SURF_B = 'Gm7 | Gm7 | Dm | Dm | Bb | C | A7 | A7';
const SURF_TUNE = 'a4.3 c5.3 a4.2 f4.4 -.2 d4.2 | e4.3 f4.3 a4.2 d5.4 -.4 | g4.3 a4.3 g4.2 e4.4 -.2 c4.2 | d4.3 e4.3 g4.2 c5.4 -.4 | f4.3 g4.3 f4.2 d4.4 -.2 bb3.2 | c4.3 d4.3 f4.2 bb4.4 -.4 | a4.3 bb4.3 a4.2 g4.4 -.2 e4.2 | c#5.2 -.2 c#5.2 -.2 e5.4 a4.4';
const SURF_LIFT = 'd5.6 bb4.2 g4.8 | bb4.4 d5.4 g5.6 f5.2 | f5.6 e5.2 d5.8 | a4.4 d5.4 f5.6 -.2 | d5.4 f5.4 bb5.4 a5.4 | g5.6 e5.2 c5.8 | c#5.4 e5.4 a5.4 g5.4 | e5.6 c#5.2 a4.4 -.4';
const golf: Song = {
  bpm: 152, swing: 0, key: 5, loopFrom: 1, rest: 6, gain: 0.76, rush: 0.08, lift: 0.8, sign: 'twang',
  mix: { nylon: 0.75, twang: 1.1, uke: 1.25, kalimba: 1.25, snare: 1.4, clap: 1.4, hat: 1.5 },
  grooves: {
    rust, wacht: { kick: '8.......6.......', hat: '5.4.5.4.5.4.5.4.', clap: '............6...' },
    surf: { kick: '9.......9.9.....', snare: '....7.7.....7...', clap: '....8.8.....8...', hat: '6.5.6.5.6.5.6.5.', tamb: ['..5...5...5...5.', 0.3], shaker: ['5353535353535353', 0.5], tom: ['8..8..8..8..8.8.', 0.75] },
    vol: { kick: '9.......9.9.....', snare: '....8.8.....8...', clap: '....8.8.....8...', hat: '6.5.6.5.6.5.6.5.', tamb: '4.6.4.6.4.6.4.6.', shaker: ['5353535353535353', 0.5], tom: ['8..8..8..8..8.8.', 0.75] },
    trom: { kick: '9...9...9...9...', tom: '8..8..8.8..8..8.', taiko: '9...............', clap: '....8.......8...', shaker: '5353535353535353' },
  },
  roll: ['77778899', [['snare', 60], ['snare', 60], ['snare', 60], ['snare', 60], ['tom', 65], ['tom', 63], ['tom', 61], ['tom', 58]]],
  sections: [
    { hold: true, chords: 'Dm | Dm | Bb | A7', comp: [['pluk', 'twang', '1.3.2.3.1.3.2.3.'], ['slag', 'nylon', '....4.......4...']], bass: ['bass', 'surf'], groove: 'wacht' },
    { chords: SURF, tune: SURF_TUNE, lead: 'twang', comp: [['slag', 'nylon', '..5...5...5...5.']], bass: ['bass', 'surf'], groove: 'surf', crash: true, fill: true },
    { chords: SURF_B, tune: SURF_LIFT, lead: ['brass', 'whistler'], comp: [['pluk', 'twang', '1.3.2.4.3.4.2.3.'], ['slag', 'nylon', '..5...5...5...5.']], bass: ['bass', 'surf'], pad: ['strings', 0.7], groove: 'vol', crash: true, fill: true },
    { chords: SURF, tune: SURF_TUNE, lead: 'twang', double: ['brass', 0, 0.45], comp: [['slag', 'uke', '..6...6...6...6.']], bass: ['bass', 'surf'], groove: 'vol', crash: true, fill: true },
    // Alleen trommels en een rollende gitaar: de golf bouwt zich op.
    { chords: 'Dm | Dm | Dm | Dm | Bb | Bb | A7 | A7', comp: [['pluk', 'twang', '1.1.2.1.3.1.2.1.'], ['stoot', 'brass', '6..6..6.........................']], bass: ['bass', 'pedal'], groove: 'trom', fill: true, swell: true },
    { chords: SURF_B, up: 2, tune: SURF_LIFT, lead: 'brass', double: ['twang', -12, 0.8], comp: [['slag', 'nylon', '..5...5...5...5.']], bass: ['bass', 'surf'], pad: ['strings', 0.8], groove: 'vol', crash: true, fill: true },
    { ...REST, answer: 'whistler' },
  ],
};

/** Palm: de bas klimt elke maat een tree omhoog, en de marimba klimt mee. */
const KLIM = 'Dm | C/E | F69 | Gm7 | A7 | Bb69 | C9 | A7/C#', HOOG = 'Bb69 | C69 | Dm7 | Dm7 | Bb69 | C69 | F69 | A7';
const KLIM_TUNE = 'a4.3 c5.3 a4.2 f4.4 -.4 | c5.3 d5.3 c5.2 g4.4 -.4 | c5.3 f5.3 c5.2 a4.4 -.4 | d5.3 f5.3 d5.2 bb4.4 -.4 | e5.3 g5.3 e5.2 c#5.4 -.4 | f5.3 g5.3 f5.2 d5.4 -.4 | g5.3 bb5.3 g5.2 e5.4 -.2 g5.2 | a5.2 -.1 a5.1 -.2 g5.2 -.2 e5.2 c#5.4';
const HOOG_TUNE = 'd5.6 f5.2 bb5.8 | g5.6 e5.2 c5.8 | f5.4 e5.4 d5.4 a4.4 | d5.12 -.4 | d5.6 f5.2 bb5.8 | c6.6 g5.2 e5.8 | a5.4 g5.4 f5.4 c5.4 | e5.3 g5.3 e5.2 c#5.4 -.4';
const palm: Song = {
  bpm: 146, swing: 0.06, key: 5, loopFrom: 1, rest: 6, gain: 1, rush: 0.08, lift: 0.8, sign: 'marimba',
  mix: { nylon: 0.65, congaHigh: 1.25, congaLow: 1.2, bongo: 1.5, log: 1.15 },
  grooves: {
    rust, wacht: { kick: '7.......6.......', shaker: '4243424342434243', congaHigh: '..4.....4...5.5.', log: '6..4..5...4.4...' },
    klim: { kick: '9...7...9...7...', shaker: '6354635463546354', congaHigh: '..5.44.5..5.6.66', congaLow: '......6...4...5.', slap: '....7.......7...', log: '7..5..6...5.5...', bongo: '.4.4..44.4.4..44', rim: ['6.5.65.56.5.65.5', 0.25], clap: ['....8.......8...', 0.5], taiko: ['8.....6.8.....6.', 0.7] },
    vol: { kick: '9...8...9...8...', shaker: '6475647564756475', tamb: '..6...6...6...6.', congaHigh: '..5.44.5..5.6.66', congaLow: '......6...4...5.', clap: '....7.......7...', log: '7..5..6...5.5...', bongo: '.4.4..44.4.4..44', snare: ['...6..7....6..7.', 0.4], taiko: ['8.....6.8.....6.', 0.7] },
    trom: { kick: '9.....7...8.....', congaLow: '7..6...67..6..67', congaHigh: '.34.5.5..34.5.5.', bongo: '6..5..6...6.6.55', slap: '....7.......7...', shaker: '5353535353535353', log: '8..8..8...8.8...', taiko: ['9.......9.......', 0.4] },
  },
  sections: [
    { hold: true, chords: 'Dm7 | Dm7 | Bb69 | A7', comp: [['pluk', 'marimba', '1.4.3.4.2.4.3.4.']], bass: ['bass', 'pedal'], groove: 'wacht' },
    { chords: KLIM, tune: KLIM_TUNE, lead: 'marimba', comp: [['slag', 'nylon', '..5...5...5...5.'], ['pluk', 'kalimba', '1.2.3.4.3.2.3.4.', 0.4]], bass: ['bass', 'drive'], groove: 'klim', crash: true, fill: true },
    { chords: HOOG, tune: HOOG_TUNE, lead: ['flute', 'pan'], comp: [['pluk', 'marimba', '1.3.4.3.2.3.4.3.']], bass: ['bass', 'drive'], pad: ['strings', 0.8], groove: 'vol', crash: true, fill: true },
    { chords: KLIM, tune: KLIM_TUNE, lead: 'pan', second: 'marimba', comp: [['pluk', 'marimba', '1.3.2.4.1.3.2.4.'], ['slag', 'nylon', '..5...5...5...5.']], bass: ['bass', 'drive'], groove: 'vol', crash: true, fill: true },
    // Alleen trommels, bas en een marimba die maar niet stilstaat.
    { chords: 'Dm7 | Dm7 | Eb69/D | Dm7 | Dm7 | Dm7 | Eb69/D | A7', comp: [['pluk', 'marimba', '1.4.13.42.4.3.42'], ['stoot', 'brass', '................................6..6..6.........']], bass: ['bass', 'pedal'], groove: 'trom', fill: true, swell: true },
    { chords: HOOG, up: 2, tune: HOOG_TUNE, lead: 'brass', double: ['pan', 0, 0.7], comp: [['pluk', 'marimba', '1.3.4.3.2.3.4.3.']], bass: ['bass', 'drive'], pad: ['strings', 1], groove: 'vol', crash: true, fill: true },
    { ...REST, answer: 'marimba' },
  ],
};

/**
 * Parel: elke ronde duurt 4,5 seconden, precies twee maten. Glas en luchtbellen zweven, terwijl getokkelde violen op hun tenen lopen en een
 * hart steeds sneller klopt. Het tempo ligt vast, anders loopt de muziek uit de pas met de schelpen.
 */
const DIEP = 'Dm9 | Bbmaj7 | Gm9 | A7b9 | Dm9 | Bbmaj7 | Ebmaj7 | A7';
const DIEP_TUNE = 'a4.3 c5.3 a4.2 f4.8 | -.4 a4.4 d5.8 | bb4.3 d5.3 bb4.2 g4.8 | -.4 c#5.4 e5.8 | a5.3 c6.3 a5.2 f5.8 | -.4 d5.4 a5.8 | g5.3 bb5.3 g5.2 eb5.8 | -.4 c#5.4 a4.8';
const HART = { taiko: '6.4.............', kick: ['5.3.....5.3.....', 0.5] as [string, number], rim: ['4..4..4.4..4..4.', 0.3] as [string, number], shaker: ['3232323232323232', 0.15] as [string, number], tom: ['........6.4.....', 0.75] as [string, number] };
const parel: Song = {
  bpm: 60 / (4.5 / 8), swing: 0, key: 5, loopFrom: 1, rest: 5, gain: 1.3, rush: 0, lift: 0.85, sign: 'bubble',
  mix: { bell: 1.4, pizz: 1.1, kalimba: 0.75, choir: 0.75 },
  grooves: { rust, wacht: { taiko: '4.3.............' }, hart: HART, drijf: { ...HART, shaker: '3232323232323232', bongo: ['..4..4....4..4.4', 0.4] } },
  sections: [
    { hold: true, chords: 'Dm9 | Bbmaj7 | Gm9 | A7b9', reply: 'a4.3 c5.3 a4.2 f4.8 | -.16 | bb4.3 d5.3 bb4.2 g4.8 | -.16', answer: 'bubble', comp: [['pluk', 'kalimba', '1..3..2..4..3...'], ['pluk', 'pizz', '1.......2.......']], pad: ['glass', 1.4], groove: 'wacht' },
    { chords: DIEP, tune: DIEP_TUNE, lead: ['bubble', 'bell'], echo: [3, 0.28], comp: [['pluk', 'pizz', '1...3...2...3...'], ['pluk', 'pizz', '..2...4...3...4.', 0.45]], bass: ['bass', 'long'], pad: ['glass', 1], groove: 'hart', crash: true },
    { chords: DIEP, tune: DIEP_TUNE, lead: 'bell', second: 'kalimba', echo: [3, 0.24], comp: [['pluk', 'pizz', '1.3.2.3.1.3.2.3.']], bass: ['bass', 'half'], pad: ['choir', 1], groove: 'drijf' },
    { chords: 'Gm9 | Gm9 | Dm9 | Dm9 | Ebmaj7 | Ebmaj7 | A7 | A7', tune: 'd5.8 bb4.4 g4.4 | a4.12 -.4 | f5.8 e5.4 d5.4 | a4.12 -.4 | g5.8 d5.4 bb4.4 | g5.12 -.4 | e5.8 c#5.4 g5.4 | a5.12 -.4', lead: ['choir', 'glass'], comp: [['pluk', 'kalimba', '1.3.2.4.3.2.4.3.'], ['pluk', 'pizz', '1...2...1...2...']], bass: ['bass', 'pedal'], pad: ['glass', 0.9], groove: 'drijf', swell: true },
    { chords: DIEP, tune: DIEP_TUNE, lead: 'bubble', double: ['bell', 12, 0.4], comp: [['pluk', 'pizz', '1.3.2.3.1.3.2.3.'], ['pluk', 'kalimba', '4..3..2.4..3..2.']], bass: ['bass', 'pedal'], pad: ['choir', 1], groove: 'drijf', crash: true },
    { ...REST, answer: 'bubble' },
  ],
};

/** Vang: het dweilorkest op het dorpsplein speelt een samba. De lage trom valt op de tweede tel, daardoor blijft het dansen. */
const PLEIN = 'F69 | F69 | Gm7 | C9 | Gm7 | C9 | F69 | F69 C9', PLEIN_B = 'Bb69 | Bbm6 | Am7 | D9 | Gm7 | C9 | F69 | C9';
const PLEIN_TUNE = 'c5.3 d5.3 c5.2 a4.4 -.4 | -.16 | d5.3 f5.3 d5.2 bb4.4 -.4 | -.16 | f5.3 g5.3 f5.2 d5.4 bb4.4 | e5.3 g5.3 e5.2 c5.4 bb4.4 | a4.3 c5.3 d5.2 f5.6 -.2 | f5.2 -.1 f5.1 -.2 f5.2 e5.4 c5.4';
const PLEIN_REPLY = '-.16 | -.2 c5.2 d5.2 f5.2 g5.2 f5.2 d5.2 c5.2 | -.16 | -.2 d5.2 e5.2 g5.2 a5.2 g5.2 e5.2 d5.2';
const PLEIN_LIFT = 'd5.4 f5.4 g5.6 f5.2 | db5.6 f5.2 g5.8 | e5.4 g5.4 e5.6 c5.2 | f#5.6 e5.2 d5.8 | d5.4 f5.4 bb5.6 a5.2 | g5.6 e5.2 c5.8 | a5.4 g5.2 f5.2 c5.4 d5.4 | e5.4 g5.4 bb5.4 -.4';
const SURDO = { kick: '5...9...5...9...', agogoHigh: '7.6....66..6....', agogoLow: '...6.6....6.66..', shaker: '6455645564556455' };
const vang: Song = {
  bpm: 132, swing: 0.08, key: 5, loopFrom: 1, rest: 5, gain: 1, rush: 0.08, lift: 0.8, sign: 'brass',
  mix: { kick: 1.15, agogoHigh: 1.3, agogoLow: 1.3, tuba: 0.9 },
  grooves: {
    rust, wacht: { kick: '5...8...5...8...', shaker: '5344534453445344', agogoHigh: '6.5....55..5....', agogoLow: '...5.5....5.55..' },
    samba: { ...SURDO, snare: '5335335353353535', tamb: '4.6.4.6.4.6.4.6.', clap: ['....7.......7...', 0.3], rim: ['6.66.6.66.6.66.6', 0.45], bongo: ['..5..5.5..5..5.5', 0.6], tom: ['........7.7.7.77', 0.75] },
    vol: { ...SURDO, snare: '6346346463463646', tamb: '5.7.5.7.5.7.5.7.', clap: '....8.......8...', rim: ['6.66.6.66.6.66.6', 0.45], bongo: ['..5..5.5..5..5.5', 0.6], tom: ['........7.7.7.77', 0.75] },
  },
  roll: ['8.8.8999', [['snare', 60], ['snare', 60], ['snare', 60], ['snare', 60], ['snare', 60], ['tom', 64], ['tom', 62], ['tom', 60]]],
  sections: [
    { hold: true, chords: 'F69 | F69 | Gm7 | C9', reply: '-.16 | -.8 c5.2 d5.2 c5.4 | -.16 | -.8 g4.2 a4.2 c5.4', answer: 'accordion', comp: [['slag', 'uke', '..7..6..7..6..7.']], bass: ['tuba', 'hoempa'], groove: 'wacht' },
    { chords: PLEIN, tune: PLEIN_TUNE, reply: PLEIN_REPLY, lead: 'brass', second: 'horn', answer: 'pan', comp: [['slag', 'uke', '..6..5..6..5..6.']], bass: ['tuba', 'samba'], groove: 'samba', crash: true, fill: true },
    { chords: PLEIN_B, tune: PLEIN_LIFT, lead: ['pan', 'accordion'], comp: [['stoot', 'brass', '..5..5..........'], ['slag', 'uke', '..6..5..6..5..6.']], bass: ['tuba', 'samba'], pad: ['strings', 0.6], groove: 'samba', fill: true },
    { chords: PLEIN, tune: PLEIN_TUNE, reply: PLEIN_REPLY, lead: 'brass', double: ['pan', 0, 0.6], answer: 'accordion', comp: [['slag', 'uke', '..6..5..6..5..6.']], bass: ['tuba', 'samba'], groove: 'vol', crash: true, fill: true },
    { chords: PLEIN_B, up: 2, tune: PLEIN_LIFT, lead: 'brass', double: ['pan', 0, 0.6], comp: [['stoot', 'accordion', '..5..5..5..5..5.']], bass: ['tuba', 'samba'], pad: ['strings', 0.8], groove: 'vol', crash: true, fill: true },
    { ...REST, answer: 'pan' },
  ],
};

/** Een spel zonder eigen nummer leent dat van het palmklimmen. */
export const MINIS: Partial<Record<MiniId, Song>> & { palm: Song } = { golf, palm, parel, vang };
