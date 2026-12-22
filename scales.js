// Scale theory. No DOM in here, so it can be tested on its own.
export const NOTES = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const OPEN = [40, 45, 50, 55, 59, 64]; // low E to high E, as MIDI notes

// `jam` is a pair of chords (root offset, chord tones) that suits the scale.
const MIN = [0, 3, 7], MAJ = [0, 4, 7], DOM = [0, 4, 10];
export const SCALES = {
  minorPent: {
    name: 'Minor pentatonic', steps: [0, 3, 5, 7, 10], degrees: ['R', '♭3', '4', '5', '♭7'], jam: [[0, MIN], [10, MAJ]],
    about: 'Start here. Five notes, and the sound of most rock riffs and solos, including a lot of Rage Against the Machine.',
  },
  blues: {
    name: 'Blues', steps: [0, 3, 5, 6, 7, 10], degrees: ['R', '♭3', '4', '♭5', '5', '♭7'], jam: [[0, DOM], [5, DOM]],
    about: 'Minor pentatonic plus one gritty extra note, the ♭5. Pass through it rather than stopping on it. Hear it in Sunshine of Your Love.',
  },
  majorPent: {
    name: 'Major pentatonic', steps: [0, 2, 4, 7, 9], degrees: ['R', '2', '3', '5', '6'], jam: [[0, MAJ], [5, MAJ]],
    about: 'Bright and sweet. The same five shapes as the minor pentatonic with a different home note. Hear it in the Let It Be solo.',
  },
  minor: {
    name: 'Natural minor', steps: [0, 2, 3, 5, 7, 8, 10], degrees: ['R', '2', '♭3', '4', '5', '♭6', '♭7'], jam: [[0, MIN], [8, MAJ]],
    about: 'Darker and fuller than the pentatonic. Good for Radiohead-style picking, such as Street Spirit.',
  },
  major: {
    name: 'Major', steps: [0, 2, 4, 5, 7, 9, 11], degrees: ['R', '2', '3', '4', '5', '6', '7'], jam: [[0, MAJ], [5, MAJ]],
    about: 'The do-re-mi scale that melodies and chords are built from. Hear it in Here Comes the Sun.',
  },
  dorian: {
    name: 'Dorian', steps: [0, 2, 3, 5, 7, 9, 10], degrees: ['R', '2', '♭3', '4', '5', '6', '♭7'], jam: [[0, MIN], [5, MAJ]],
    about: 'Minor with a lift, from its raised 6th. A classic for long solos over one groove.',
  },
  mixolydian: {
    name: 'Mixolydian', steps: [0, 2, 4, 5, 7, 9, 10], degrees: ['R', '2', '3', '4', '5', '6', '♭7'], jam: [[0, MAJ], [10, MAJ]],
    about: 'Major with a bluesy ♭7. Hear it in the verse of Norwegian Wood.',
  },
};

// The blues scale is played in the pentatonic shapes, with the ♭5 added.
const parentOf = (id) => (id === 'blues' ? 'minorPent' : id);
export const shapeCount = (id) => SCALES[parentOf(id)].steps.length;

const mod = (n, m) => ((n % m) + m) % m;
export function degreeOf(midi, root, id) {
  const i = SCALES[id].steps.indexOf(mod(midi - root, 12));
  return i < 0 ? null : SCALES[id].degrees[i];
}

// Shape n (from 0) starts on the scale's nth note on the low E string.
// Five-note scales take two notes a string, seven-note scales take three.
export function shape(root, id, n) {
  const steps = SCALES[parentOf(id)].steps;
  const perString = steps.length === 5 ? 2 : 3;
  const first = OPEN[0] + mod(root + steps[n] - OPEN[0], 12);
  const pitch = (k) => first - steps[n] + steps[mod(n + k, steps.length)] + 12 * Math.floor((n + k) / steps.length);
  const out = [];
  let k = 0;
  OPEN.forEach((open, string) => {
    for (let j = 0; j < perString; j++, k++) {
      const fret = pitch(k) - open;
      out.push({ string, fret, midi: pitch(k) });
      if (id === 'blues' && degreeOf(pitch(k), root, id) === '4') out.push({ string, fret: fret + 1, midi: pitch(k) + 1 });
    }
  });
  const low = Math.min(...out.map((p) => p.fret));
  const shift = low < 0 ? 12 : 0;
  return out.map((p) => ({ string: p.string, fret: p.fret + shift, midi: p.midi + shift, degree: degreeOf(p.midi, root, id) }));
}

export function wholeNeck(root, id, frets = 15) {
  const out = [];
  OPEN.forEach((open, string) => {
    for (let fret = 0; fret <= frets; fret++) {
      const degree = degreeOf(open + fret, root, id);
      if (degree) out.push({ string, fret, midi: open + fret, degree });
    }
  });
  return out;
}

// Up the shape and back down, without repeating the top or bottom note.
export const upAndDown = (notes) => notes.map((_, i) => i).concat(notes.map((_, i) => i).slice(1, -1).reverse());
