import { NOTES, SCALES, shape, shapeCount, wholeNeck, upAndDown } from './scales.js';
import { audio, pluck, click, kick, snare, hat, sequencer } from './audio.js';
import { state, save } from './store.js';
import { $, el, svg, toggle, stayAwake } from './dom.js';
import { neck } from './neck.js';

const ALL = -1;
let notes = [], stop = null, mode = null, queue = [], raf = 0;

const label = (n) => (state.names ? NOTES[n.midi % 12] : n.degree);

function drawNeck() {
  $('neck').replaceChildren(neck(notes, {
    label, kind: (n) => (state.scale === 'blues' && n.degree === '♭5' ? 'blue' : ''),
    ...(state.shape === ALL && { lo: 1, hi: 15, width: 960 }),
  }));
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
  $('run').textContent = 'Play';
  $('jam').textContent = 'Jam along';
  $('run').classList.remove('on');
  $('jam').classList.remove('on');
  stayAwake(false);
}

const beat = () => 60 / state.bpm;

function start(which) {
  stopScales();
  audio();
  mode = which;
  $(which).textContent = 'Stop';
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
  const btn = (n, text, wide) => el('button', { className: 'btn' + (wide ? ' wide' : '') + (state.shape === n ? ' on' : ''), textContent: text,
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
