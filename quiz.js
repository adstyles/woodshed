// Quiz theory: chord shapes, note spelling and the questions. No DOM in here, so it can be tested on its own.
import { OPEN, wholeNeck } from './scales.js';

// Frets are counted from the root, low E to high E; null is a string you don't play.
// `a` has its root on the A string, `e` on the low E string.
const X = null;
export const CHORDS = {
  major: { name: ' major', symbol: '', recipe: ['1', '3', '5'], a: [X, 0, 2, 2, 2, 0], e: [0, 2, 2, 1, 0, 0] },
  minor: { name: ' minor', symbol: 'm', recipe: ['1', '♭3', '5'], a: [X, 0, 2, 2, 1, 0], e: [0, 2, 2, 0, 0, 0] },
  dom7: { name: '7', symbol: '7', recipe: ['1', '3', '5', '♭7'], a: [X, 0, 2, 0, 2, 0], e: [0, 2, 0, 1, 0, 0] },
  min7: { name: ' minor 7', symbol: 'm7', recipe: ['1', '♭3', '5', '♭7'], a: [X, 0, 2, 0, 1, 0], e: [0, 2, 0, 0, 0, 0] },
  dim: { name: ' diminished', symbol: 'dim', recipe: ['1', '♭3', '♭5'], a: [X, 0, 1, 2, 1, X], e: [0, 1, 2, 0, X, X] },
  aug: { name: ' augmented', symbol: 'aug', recipe: ['1', '3', '♯5'], a: [X, 0, 3, 2, 2, X], e: [0, X, 2, 1, 1, X] },
  sus4: { name: ' sus4', symbol: 'sus4', recipe: ['1', '4', '5'], a: [X, 0, 2, 2, 3, 0], e: [0, 2, 2, 2, 0, 0] },
  maj7: { name: ' major 7', symbol: 'maj7', recipe: ['1', '3', '5', '7'], a: [X, 0, 2, 1, 2, 0], e: [0, X, 1, 1, 0, X] },
  half: { name: ' minor 7♭5', symbol: 'm7♭5', recipe: ['1', '♭3', '♭5', '♭7'], a: [X, 0, 1, 0, 1, X], e: [0, X, 0, 0, -1, X] },
};

const STAGE1 = ['major', 'minor', 'dom7', 'min7'], STAGE3 = [...STAGE1, 'dim', 'aug', 'sus4'];
export const LEVELS = {
  strings: { name: 'Notes: low E and A strings', secs: 5, about: 'Find the note on the string it names. Chord shapes start from these two strings, so learn them first.' },
  neck: { name: 'Notes: the whole neck', secs: 15, about: 'Find the note on all six strings before the time runs out.' },
  first: { name: 'Chords: major and minor', secs: 5, chords: ['major', 'minor'], about: 'Play the chord with its root on the string it names.' },
  stage1: { name: 'Chords: add 7 and m7', secs: 5, chords: STAGE1, about: 'Major, minor, 7 and minor 7, with the root on either string.' },
  stage3: { name: 'Chords: add dim, aug, sus4', secs: 5, chords: STAGE3, about: 'Adds diminished, augmented and sus4. Try saying the notes before you play.' },
  all: { name: 'Chords: all nine types', secs: 5, chords: Object.keys(CHORDS), about: 'Everything so far, plus major 7 and minor 7♭5.' },
};
export const TIMES = [3, 5, 8, 10, 15, 20, 30];
export const ROUND = 10;

const LETTERS = 'CDEFGAB', NATURAL = [0, 2, 4, 5, 7, 9, 11];
const SHARPS = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
const FLATS = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
const mod = (n, m) => ((n % m) + m) % m;
const bend = (s) => (s.includes('♯') ? 1 : s.includes('♭') ? -1 : 0);
export const semitones = (degree) => NATURAL[+degree.replace(/\D/g, '') - 1] + bend(degree);

// A third is always two letters up, a fifth four, and so on, whichever sharps or flats that takes.
function spellFrom(rootName, recipe) {
  const letter = LETTERS.indexOf(rootName[0]), pc = NATURAL[letter] + bend(rootName);
  let cost = 0;
  const notes = recipe.map((d) => {
    const l = mod(letter + +d.replace(/\D/g, '') - 1, 7), want = mod(pc + semitones(d), 12);
    const off = mod(want - NATURAL[l] + 6, 12) - 6;
    cost += Math.abs(off) > 1 ? 10 : Math.abs(off);
    return Math.abs(off) > 1 ? SHARPS[want] : LETTERS[l] + (off ? (off > 0 ? '♯' : '♭') : ''); // plain name, not a double sharp
  });
  return { notes, cost };
}
// Names the root whichever way gives the fewest sharps and flats: D♭ major, but C♯ minor.
export function spell(root, type) {
  const flat = spellFrom(FLATS[root], CHORDS[type].recipe), sharp = spellFrom(SHARPS[root], CHORDS[type].recipe);
  return sharp.cost < flat.cost ? sharp.notes : flat.notes;
}

export function chordShape(root, type, from) {
  const { recipe } = CHORDS[type], shape = CHORDS[type][from], names = spell(root, type);
  let base = mod(root - OPEN[from === 'a' ? 1 : 0], 12);
  if (shape.some((f) => f !== X && base + f < 0)) base += 12;
  const notes = [];
  shape.forEach((f, string) => {
    if (f === X) return;
    const midi = OPEN[string] + base + f, i = recipe.findIndex((d) => mod(root + semitones(d) - midi, 12) === 0);
    notes.push({ string, fret: base + f, midi, degree: i ? recipe[i] : 'R', name: names[i] });
  });
  return { notes, frets: shape.map((f) => (f === X ? 'x' : base + f)), muted: shape.flatMap((f, s) => (f === X ? [s] : [])) };
}

// Every place a note appears up to fret 12, on one string or all of them.
export const findNote = (root, name, string = null) => wholeNeck(root, 'major', 12)
  .filter((n) => n.degree === 'R' && (string === null || n.string === string)).map((n) => ({ ...n, name }));

export function shuffle(list) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

export function questions(level) {
  const { chords } = LEVELS[level], out = [];
  for (let root = 0; root < 12; root++) {
    const name = (Math.random() < 0.5 ? SHARPS : FLATS)[root], other = (name === SHARPS[root] ? FLATS : SHARPS)[root];
    if (chords) for (const type of chords) for (const from of ['e', 'a']) out.push({ root, type, from, name: spell(root, type)[0] });
    else if (level === 'neck') out.push({ root, name, other, string: null });
    else for (const string of [0, 1]) out.push({ root, name, other, string });
  }
  return shuffle(out).slice(0, ROUND);
}

// Words for the phone's voice. "ay" stops it reading the note A as "uh".
const say = (note) => note.replace('A', 'ay').replace('♯', ' sharp').replace('♭', ' flat');
export function spoken(q) {
  if (!q.type) return q.string === null ? `Every ${say(q.name)}` : `${say(q.name)}, on the ${q.string ? 'ay' : 'low E'} string`;
  const name = CHORDS[q.type].name.replace('sus4', 'suss 4').replace('♭', ' flat ').trim();
  return `${say(q.name)} ${name}, on the ${q.from === 'a' ? 'ay' : 'low E'} string`;
}
