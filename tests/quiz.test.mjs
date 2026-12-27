import test from 'node:test';
import assert from 'node:assert/strict';
import { CHORDS, LEVELS, ROUND, chordShape, findNote, questions, semitones, spell } from '../quiz.js';
const D = 2;
const frets = (root, type, from) => chordShape(root, type, from).frets.join(' ');
test('D chords match the learning plan', () => {
  const plan = {
    major: ['x 5 7 7 7 5', '10 12 12 11 10 10', 'D F♯ A'], minor: ['x 5 7 7 6 5', '10 12 12 10 10 10', 'D F A'],
    dim: ['x 5 6 7 6 x', '10 11 12 10 x x', 'D F A♭'], aug: ['x 5 8 7 7 x', '10 x 12 11 11 x', 'D F♯ A♯'],
    sus4: ['x 5 7 7 8 5', '10 12 12 12 10 10', 'D G A'], dom7: ['x 5 7 5 7 5', '10 12 10 11 10 10', 'D F♯ A C'],
    min7: ['x 5 7 5 6 5', '10 12 10 10 10 10', 'D F A C'], maj7: ['x 5 7 6 7 5', '10 x 11 11 10 x', 'D F♯ A C♯'],
    half: ['x 5 6 5 6 x', '10 x 10 10 9 x', 'D F A♭ C'],
  };
  assert.deepEqual(Object.keys(plan).sort(), Object.keys(CHORDS).sort());
  for (const [type, [a, e, notes]] of Object.entries(plan)) {
    assert.deepEqual([frets(D, type, 'a'), frets(D, type, 'e'), spell(D, type).join(' ')], [a, e, notes], type);
  }
});
test('every shape in every key holds exactly the notes of its chord, root lowest', () => {
  for (const type in CHORDS) for (let r = 0; r < 12; r++) for (const from of ['a', 'e']) {
    const { notes } = chordShape(r, type, from), id = `${r} ${type} ${from}`;
    const want = CHORDS[type].recipe.map((d) => (r + semitones(d)) % 12).sort();
    assert.deepEqual([...new Set(notes.map((n) => n.midi % 12))].sort(), want, id);
    assert.equal(notes[0].midi % 12, r, id);
    assert.ok(notes.every((n) => n.degree && n.name && n.fret >= 0 && n.fret <= 15), id);
  }
});
test('names use the simpler spelling', () => {
  assert.deepEqual(spell(1, 'major'), ['D♭', 'F', 'A♭']);
  assert.deepEqual(spell(1, 'minor'), ['C♯', 'E', 'G♯']);
  assert.deepEqual(spell(10, 'major'), ['B♭', 'D', 'F']);
  assert.deepEqual(spell(11, 'aug'), ['B', 'D♯', 'G']);
});
test('notes are found on one string or all six', () => {
  assert.deepEqual(findNote(4, 'E', 0).map((n) => n.fret), [0, 12]);
  assert.deepEqual(findNote(D, 'D').map((n) => [n.string, n.fret]), [[0, 10], [1, 5], [2, 0], [2, 12], [3, 7], [4, 3], [5, 10]]);
});
test('each level gives ten different questions', () => {
  for (const id in LEVELS) assert.equal(new Set(questions(id).map((q) => [q.root, q.type, q.from, q.string].join())).size, ROUND, id);
});
