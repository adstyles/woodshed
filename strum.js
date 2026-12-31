// Strumming patterns and what happens in each bar. No DOM in here, so it can be tested on its own.
import { OPEN } from './scales.js';

// The hand swings down on every number and up on every "&" and never stops.
// So a pattern only says which of the eight swings hit the strings.
export const COUNT = ['1', '&', '2', '&', '3', '&', '4', '&'];
export const isDown = (step) => step % 2 === 0;
const read = (text) => [...text.replace(/ /g, '')].map((c) => c !== '-');

export const PATTERNS = [
  { name: 'Downs only', hits: read('D - D - D - D -'), about: 'Down, down, down, down. The hand still comes up on every “&”. It just misses the strings.' },
  { name: 'Down, down up', hits: read('D - D U D - D U'), about: 'Down, down up, down, down up. The up on “&” comes free, because the hand is on its way back anyway.' },
  { name: 'Miss the down on 3', hits: read('D - D U - U D U'), about: 'Down, down up, up down up. It fits countless songs. Swing down on 3, but miss.' },
  { name: 'Every swing', hits: read('D U D U D U D U'), about: 'Down up, all the way through. Keep the wrist loose and the ups light.' },
  { name: 'Miss the downs on 2 and 3', hits: read('D - - U - U D U'), about: 'Down, up, up down up. Two misses, so trust the swing to keep the time.' },
  { name: 'Ups only', hits: read('- U - U - U - U'), about: 'Miss every down and catch every up. This is the choppy reggae and ska sound.' },
];
export const letters = (hits) => hits.map((h, i) => (h ? (isDown(i) ? 'D' : 'U') : '–')).join(' ');

const FRETS = { Em: '022000', G: '320003', D: 'xx0232', C: 'x32010' };
export const fretsOf = (chord) => [...FRETS[chord]].join(' ');
export const chordNotes = (chord) => [...FRETS[chord]].flatMap((f, s) => (f === 'x' ? [] : OPEN[s] + +f));

export const PROGRESSIONS = {
  muted: { name: 'Muted strings, no chords', chords: [], bars: 1 },
  em: { name: 'Em all the way', chords: ['Em'], bars: 1 },
  slow: { name: 'Em and G, four bars each', chords: ['Em', 'G'], bars: 4 },
  quick: { name: 'Em and G, one bar each', chords: ['Em', 'G'], bars: 1 },
  four: { name: 'G, D, Em, C, one bar each', chords: ['G', 'D', 'Em', 'C'], bars: 1 },
};
export function chordAt(id, bar) {
  const { chords, bars } = PROGRESSIONS[id];
  return chords.length ? chords[Math.floor(Math.max(0, bar) / bars) % chords.length] : null;
}

export const CALLS = {
  off: { name: 'Stay on one pattern' },
  three4: { name: 'Call out 1, 2, 3, every four bars', pool: [0, 1, 2], every: 4 },
  three2: { name: 'Call out 1, 2, 3, every two bars', pool: [0, 1, 2], every: 2 },
  all2: { name: 'Call out all six, every two bars', pool: [0, 1, 2, 3, 4, 5], every: 2 },
};
// Returns bar => pattern number. A call is always a different pattern from the one before.
export function caller({ pool, every }, first, random = Math.random) {
  const list = [pool.includes(first) ? first : pool[0]];
  return (bar) => {
    const n = Math.floor(Math.max(0, bar) / every);
    while (list.length <= n) {
      const others = pool.filter((p) => p !== list.at(-1));
      list.push(others[Math.floor(random() * others.length)]);
    }
    return list[n];
  };
}

// Where the hand is, `s` swings into the music: -1 is the top of the swing, 1 the bottom.
// It crosses the strings exactly on the beat, going down on even swings and up on odd ones.
export const handAt = (s) => Math.sin(Math.PI * s);
