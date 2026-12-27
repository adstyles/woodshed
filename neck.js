import { OPEN } from './scales.js';
import { audio, pluck } from './audio.js';
import { svg } from './dom.js';

// Draws notes on the neck. Shows just the frets they need, unless `lo` and `hi` are given.
// `label` gives each dot's text, `kind` an extra class, `muted` the strings to mark with a cross.
export function neck(notes, { label, kind = () => '', lo, hi, width = 360, muted = [] }) {
  const frets = notes.map((n) => n.fret), fixed = lo != null;
  if (!fixed) { lo = Math.max(1, Math.min(...frets.filter(Boolean))); hi = Math.max(lo + 4, ...frets); }
  const count = hi - lo + 1, left = frets.includes(0) || fixed || muted.length ? 34 : 14, W = width;
  const fw = (W - left - 8) / count, sh = 34, top = 24, H = top + sh * 5 + 48;
  const y = (s) => top + (5 - s) * sh;          // low E at the bottom, the same way up as tab
  const x = (f) => (f === 0 ? left / 2 : left + (f - lo + 0.5) * fw);
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: W > 360 ? W : '100%', role: 'group', 'aria-label': 'Guitar neck, low E string at the bottom' });
  for (let f = lo; f <= hi; f++) {
    const cy = top + sh * 2.5;
    if ([3, 5, 7, 9, 15, 17, 19, 21].includes(f)) g.append(svg('circle', { cx: x(f), cy, r: 7, fill: '#222' }));
    if (f === 12) for (const d of [-1, 1]) g.append(svg('circle', { cx: x(f), cy: cy + d * sh, r: 7, fill: '#222' }));
    g.append(svg('line', { x1: left + (f - lo + 1) * fw, x2: left + (f - lo + 1) * fw, y1: 8, y2: sh * 5 + 40, stroke: '#333', 'stroke-width': 1.5 }));
    const t = svg('text', { x: x(f), y: H - 12, class: 'fretno' });
    t.textContent = f;
    g.append(t);
  }
  g.append(svg('line', { x1: left, x2: left, y1: 8, y2: sh * 5 + 40, stroke: lo === 1 ? '#f5f5f5' : '#333', 'stroke-width': lo === 1 ? 4 : 1.5 }));
  OPEN.forEach((_, s) => g.append(svg('line', { x1: muted.includes(s) ? left : 0, x2: W, y1: y(s), y2: y(s), stroke: '#6b6b6b', 'stroke-width': 2.6 - s * 0.35 })));
  for (const s of muted) {
    const t = svg('text', { x: left / 2, y: y(s) + 1, class: 'fretno' });
    t.textContent = '✕';
    g.append(t);
  }
  notes.forEach((n, i) => {
    const t = svg('text', { x: x(n.fret), y: y(n.string) + 1 });
    t.textContent = label(n);
    const d = svg('g', { class: `dot ${n.degree === 'R' ? 'root' : kind(n)}`, 'data-i': i }, svg('circle', { cx: x(n.fret), cy: y(n.string), r: 14 }), t);
    d.addEventListener('pointerdown', () => { audio(); pluck(n.midi); });
    g.append(d);
  });
  return g;
}
