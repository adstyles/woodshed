import test from 'node:test';
import assert from 'node:assert/strict';
import { shape, wholeNeck, shapeCount, SCALES, OPEN, upAndDown } from '../scales.js';
const frets = (s) => OPEN.map((_, i) => s.filter((n) => n.string === i).map((n) => n.fret).join('-')).join(' ');
const A = 9, G = 7;
test('A minor pentatonic boxes match the standard shapes', () => {
  assert.equal(frets(shape(A, 'minorPent', 0)), '5-8 5-7 5-7 5-7 5-8 5-8');
  assert.equal(frets(shape(A, 'minorPent', 1)), '8-10 7-10 7-10 7-9 8-10 8-10');
  assert.equal(frets(shape(A, 'minorPent', 2)), '10-12 10-12 10-12 9-12 10-13 10-12');
  assert.equal(frets(shape(A, 'minorPent', 3)), '0-3 0-3 0-2 0-2 1-3 0-3');
  assert.equal(frets(shape(A, 'minorPent', 4)), '3-5 3-5 2-5 2-5 3-5 3-5');
});
test('A blues box 1 adds the flat five', () => assert.equal(frets(shape(A, 'blues', 0)), '5-8 5-6-7 5-7 5-7-8 5-8 5-8'));
test('G major pentatonic starts on the root', () => assert.equal(frets(shape(G, 'majorPent', 0)), '3-5 2-5 2-5 2-4 3-5 3-5'));
test('G major three notes a string', () => assert.equal(frets(shape(G, 'major', 0)), '3-5-7 3-5-7 4-5-7 4-5-7 5-7-8 5-7-8'));
test('every shape in every key is in the scale, playable and rising', () => {
  for (const id in SCALES) for (let r = 0; r < 12; r++) for (let n = 0; n < shapeCount(id); n++) {
    const s = shape(r, id, n), f = s.map((p) => p.fret);
    assert.ok(s.every((p) => p.degree && OPEN[p.string] + p.fret === p.midi), `${id} ${r} ${n}`);
    assert.ok(s.every((p, i) => !i || p.midi > s[i - 1].midi), `${id} ${r} ${n} rising`);
    assert.ok(Math.min(...f) >= 0 && Math.max(...f) <= 20 && Math.max(...f) - Math.min(...f) <= 6, `${id} ${r} ${n} ${f}`);
  }
});
test('whole neck and run order', () => {
  assert.ok(wholeNeck(A, 'minorPent').every((p) => p.degree));
  assert.deepEqual(upAndDown([0, 0, 0, 0]), [0, 1, 2, 3, 2, 1]);
});
