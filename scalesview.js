import { NOTES, OPEN, SCALES, shape, shapeCount, wholeNeck, upAndDown } from './scales.js';
import { audio, pluck, click, kick, snare, hat, sequencer } from './audio.js';
import { state, save } from './store.js';
import { $, el, svg, toggle, stayAwake } from './dom.js';

const ALL = -1;
let notes = [], stop = null, mode = null, queue = [], raf = 0;

const label = (n) => (state.names ? NOTES[n.midi % 12] : n.degree);

function drawNeck() {
  const whole = state.shape === ALL;
  const frets = notes.map((n) => n.fret);
  const open = frets.includes(0);
  let lo = whole ? 1 : Math.max(1, Math.min(...frets.filter(Boolean)));
  const hi = whole ? 15 : Math.max(lo + 4, ...frets);
  const count = hi - lo + 1, left = open || whole ? 34 : 14, W = whole ? 960 : 360;
  const fw = (W - left - 8) / count, sh = 34, top = 24, H = top + sh * 5 + 48;
  const y = (s) => top + (5 - s) * sh;          // low E at the bottom, the same way up as tab
  const x = (f) => (f === 0 ? left / 2 : left + (f - lo + 0.5) * fw);
  const g = svg('svg', { viewBox: `0 0 ${W} ${H}`, width: whole ? W : '100%', role: 'group', 'aria-label': 'Guitar neck, low E string at the bottom' });
  g.append(svg('rect', { x: left, y: 8, width: W - left, height: sh * 5 + 32, fill: '#1d1d1d' }));
  for (let i = 0; i < 14; i++) g.append(svg('rect', { x: left, y: 10 + i * 14.5, width: W - left, height: 3 + (i * 7) % 5, fill: i % 2 ? '#262626' : '#161616', opacity: 0.55 }));
  for (let f = lo; f <= hi; f++) {
    const cy = top + sh * 2.5;
    if ([3, 5, 7, 9, 15, 17, 19, 21].includes(f)) g.append(svg('circle', { cx: x(f), cy, r: 7, fill: '#8c8c8c', opacity: 0.55 }));
    if (f === 12) for (const d of [-1, 1]) g.append(svg('circle', { cx: x(f), cy: cy + d * sh, r: 7, fill: '#8c8c8c', opacity: 0.55 }));
    g.append(svg('line', { x1: left + (f - lo + 1) * fw, x2: left + (f - lo + 1) * fw, y1: 8, y2: sh * 5 + 40, stroke: '#9a9a9a', 'stroke-width': 3 }));
    const t = svg('text', { x: x(f), y: H - 12, fill: '#e6e6e6', 'font-size': 15 });
    t.textContent = f;
    g.append(t);
  }
  g.append(svg('line', { x1: left, x2: left, y1: 8, y2: sh * 5 + 40, stroke: lo === 1 ? '#f2f2f2' : '#9a9a9a', 'stroke-width': lo === 1 ? 7 : 3 }));
  OPEN.forEach((_, s) => g.append(svg('line', { x1: 0, x2: W, y1: y(s), y2: y(s), stroke: s < 3 ? '#8f8f8f' : '#d6d6d6', 'stroke-width': 3.4 - s * 0.45 })));
  notes.forEach((n, i) => {
    const t = svg('text', { x: x(n.fret), y: y(n.string) + 1 });
    t.textContent = label(n);
    const kind = n.degree === 'R' ? ' root' : state.scale === 'blues' && n.degree === '♭5' ? ' blue' : '';
    const d = svg('g', { class: 'dot' + kind, 'data-i': i }, svg('circle', { cx: x(n.fret), cy: y(n.string), r: 14 }), t);
    d.addEventListener('pointerdown', () => { audio(); pluck(n.midi); });
    g.append(d);
  });
  $('neck').replaceChildren(g);
}

function drawTab() {
  $('tab').hidden = state.shape === ALL;
  if (state.shape === ALL) return;
  const W = 360, sh = 17, top = 10, y = (s) => top + (5 - s) * sh, step = (W - 20) / notes.length;
  const g = svg('svg', { viewBox: `0 0 ${W} ${top * 2 + sh * 5}`, role: 'img', 'aria-label': 'Tab for this shape' });
  for (let s = 0; s < 6; s++) g.append(svg('line', { x1: 2, x2: W - 2, y1: y(s), y2: y(s) }));
  notes.forEach((n, i) => {
    const cx = 10 + (i + 0.5) * step, w = Math.min(step, n.fret > 9 ? 17 : 11);
    const t = svg('text', { x: cx, y: y(n.string) + 1 });
    t.textContent = n.fret;
    g.append(svg('g', { 'data-i': i }, svg('rect', { x: cx - w / 2, y: y(n.string) - 8, width: w, height: 16, rx: 3 }), t));
  });
  $('tab').replaceChildren(g);
}

function light(i) {
  document.querySelectorAll('#neck .now, #tab .now').forEach((e) => e.classList.remove('now'));
  if (i != null) document.querySelectorAll(`#neck [data-i="${i}"], #tab [data-i="${i}"]`).forEach((e) => e.classList.add('now'));
}

function follow() {
  const now = audio().currentTime;
  let hit;
  while (queue.length && queue[0].time <= now) hit = queue.shift();
  if (hit) light(hit.i);
  raf = requestAnimationFrame(follow);
}

export function stopScales() {
  if (stop) stop();
  stop = mode = null;
  queue = [];
  cancelAnimationFrame(raf);
  light();
  $('run').textContent = '▶ Play it';
  $('jam').textContent = '▶ Jam along';
  $('run').classList.remove('on');
  $('jam').classList.remove('on');
  stayAwake(false);
}

const beat = () => 60 / state.bpm;

function start(which) {
  stopScales();
  audio();
  mode = which;
  $(which).textContent = '■ Stop';
  $(which).classList.add('on');
  stayAwake(true);
  if (which === 'run') {
    const order = upAndDown(notes);
    stop = sequencer(() => beat() / 2, (n, t) => {
      const i = order[n % order.length];
      pluck(notes[i].midi, t, 0.7, beat() * 0.75);
      queue.push({ i, time: t });
      if (state.click && n % 2 === 0) click(t, n % 8 === 0);
    });
    follow();
  } else {
    stop = sequencer(() => beat() / 2, (n, t) => {
      const s = n % 8, [offset, chord] = SCALES[state.scale].jam[Math.floor(n / 16) % 2];
      const root = 40 + ((state.root + offset - 40) % 12 + 12) % 12;
      if (s === 0 || s === 3 || s === 5) pluck(root, t, 0.55, beat() * 0.8);
      if (s === 0 || s === 4) chord.forEach((c, k) => pluck(root + 12 + c, t + k * 0.012, 0.22, beat() * 1.8));
      if (s === 0 || s === 5) kick(t);
      if (s === 2 || s === 6) snare(t);
      if (state.click) hat(t);
    });
  }
}

function draw() {
  const id = state.scale;
  if (state.shape >= shapeCount(id)) state.shape = 0;
  notes = state.shape === ALL ? wholeNeck(state.root, id) : shape(state.root, id, state.shape);
  const btn = (n, text, wide) => el('button', { className: 'btn amp-btn' + (wide ? ' wide' : '') + (state.shape === n ? ' on' : ''), textContent: text,
    'aria-pressed': state.shape === n, 'aria-label': wide ? 'Whole neck' : 'Shape ' + text, onclick: () => change({ shape: n }) });
  $('shapes').replaceChildren(...Array.from({ length: shapeCount(id) }, (_, n) => btn(n, String(n + 1))), btn(ALL, 'Neck', true));
  $('about').textContent = SCALES[id].about;
  $('bpm').textContent = state.bpm;
  $('run').disabled = state.shape === ALL;
  toggle($('click'), state.click);
  toggle($('names'), state.names);
  drawNeck();
  drawTab();
}

function change(patch) {
  Object.assign(state, patch);
  save();
  const was = mode;
  draw();
  if (was && !('bpm' in patch) && !('click' in patch) && !('names' in patch)) {
    if (was === 'run' && state.shape === ALL) stopScales(); else start(was);
  }
}

export function initScales() {
  NOTES.forEach((n, i) => $('key').append(el('option', { value: i, textContent: n })));
  for (const id in SCALES) $('scale').append(el('option', { value: id, textContent: SCALES[id].name }));
  $('key').value = state.root;
  $('scale').value = state.scale;
  $('key').onchange = (e) => change({ root: +e.target.value });
  $('scale').onchange = (e) => change({ scale: e.target.value, shape: Math.min(state.shape, 0) });
  $('run').onclick = () => (mode === 'run' ? stopScales() : start('run'));
  $('jam').onclick = () => (mode === 'jam' ? stopScales() : start('jam'));
  $('slower').onclick = () => change({ bpm: Math.max(40, state.bpm - 5) });
  $('faster').onclick = () => change({ bpm: Math.min(200, state.bpm + 5) });
  $('click').onclick = () => change({ click: !state.click });
  $('names').onclick = () => change({ names: !state.names });
  draw();
}
