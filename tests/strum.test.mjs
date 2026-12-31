import test from 'node:test';
import assert from 'node:assert/strict';
import { PATTERNS, CALLS, PROGRESSIONS, letters, chordNotes, chordAt, caller, handAt, isDown } from '../strum.js';

test('patterns 1 to 3 are the ones AD was given', () => {
  assert.deepEqual(PATTERNS.slice(0, 3).map((p) => letters(p.hits)), ['D – D – D – D –', 'D – D U D – D U', 'D – D U – U D U']);
  assert.ok(PATTERNS.every((p) => p.hits.length === 8));
});
test('the hand crosses the strings on every swing, down on numbers and up between them', () => {
  for (let s = 0; s < 16; s++) {
    assert.ok(Math.abs(handAt(s)) < 1e-9);
    assert.equal(handAt(s + 0.1) > 0, isDown(s));
  }
});
test('chords hold the right notes', () => {
  const want = { Em: [4, 7, 11], G: [2, 7, 11], D: [2, 6, 9], C: [0, 4, 7] };
  for (const c in want) assert.deepEqual([...new Set(chordNotes(c).map((m) => m % 12))].sort((a, b) => a - b), want[c], c);
});
test('chords change on time and come round again', () => {
  const run = (id, n) => Array.from({ length: n }, (_, b) => chordAt(id, b)).join(' ');
  assert.equal(run('slow', 9), 'Em Em Em Em G G G G Em');
  assert.equal(run('four', 5), 'G D Em C G');
  assert.equal(chordAt('muted', 3), null);
  for (const id in PROGRESSIONS) assert.equal(chordAt(id, -1), chordAt(id, 0));
});
test('every call is a new pattern from the pool, held for its bars', () => {
  for (const c of Object.values(CALLS).filter((x) => x.pool)) {
    const at = caller(c, 2);
    assert.equal(at(-1), 2);
    for (let b = 0; b < 200; b++) {
      assert.ok(c.pool.includes(at(b)));
      assert.equal(at(b) !== at(b + 1), (b + 1) % c.every === 0);
    }
  }
  assert.equal(caller(CALLS.three4, 6)(0), 0);
});
