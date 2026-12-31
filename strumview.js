import { COUNT, PATTERNS, PROGRESSIONS, CALLS, isDown, letters, fretsOf, chordNotes, chordAt, caller, handAt } from './strum.js';
import { audio, warm, strum, scratch, click, sequencer } from './audio.js';
import { state, save } from './store.js';
import { $, el, svg, toggle, stayAwake, say, hush } from './dom.js';

const MINE = PATTERNS.length;
const COL = 45, MID = 98, SWING = 78, GAP = 20;   // the picture is 360 wide: eight columns
const PICK = 'M-13 -11 Q0 -17 13 -11 Q17 -8 14 -2 L4 14 Q0 19 -4 14 L-14 -2 Q-17 -8 -13 -11Z';

let stop = null, raf = 0, queue = [], now = null, origin = 0, call = null, said = -1, drawn = '', wires = [], hand;

const hitsOf = (p) => (p === MINE ? state.strumMine : PATTERNS[p].hits);
const label = (p) => (p === MINE ? 'Mine' : String(p + 1));
const patternAt = (bar) => (call ? call(bar - origin) : state.strumPattern);
const swing = () => 30 / state.strumBpm;

function arrow(step, hit) {
  const x = (step + 0.5) * COL, dir = isDown(step) ? 1 : -1, reach = hit ? 62 : 50, head = hit ? 9 : 6, tip = MID + dir * reach;
  return svg('g', { class: hit ? 'hit' : 'miss' },
    svg('path', { d: `M${x} ${MID - dir * reach}V${tip}`, class: 'stem' }),
    svg('path', { d: `M${x - head} ${tip - dir * head}L${x} ${tip}L${x + head} ${tip - dir * head}` }));
}

function drawPattern(p) {
  const hits = hitsOf(p), key = p + letters(hits);
  if (key === drawn) return;
  drawn = key;
  $('s-name').textContent = p === MINE ? 'Your own' : PATTERNS[p].name;
  $('s-about').textContent = p === MINE ? `${letters(hits)}. Tap any arrow to make it hit or miss.` : PATTERNS[p].about;
  $('s-arrows').replaceChildren(...hits.map((h, i) => arrow(i, h)));
  [...$('s-taps').children].forEach((b, i) => {
    b.setAttribute('aria-pressed', hits[i]);
    b.setAttribute('aria-label', `${COUNT[i] === '&' ? `and after ${COUNT[i - 1]}` : COUNT[i]}, ${isDown(i) ? 'down' : 'up'}, ${hits[i] ? 'hits' : 'misses'}`);
  });
  [...$('s-patterns').children].forEach((b, i) => toggle(b, i === p));
}

function drawStatus(bar) {
  const chord = chordAt(state.strumChords, bar - origin);
  $('s-chord').textContent = bar < 0 ? 'Count in' : chord ?? 'Muted';
  $('s-frets').textContent = bar < 0 ? 'Start the hand swinging' : chord ? `${fretsOf(chord)}, low E first` : 'Left hand resting on the strings';
  const lines = [];
  if (stop) {
    const nextChord = chordAt(state.strumChords, bar + 1 - origin), next = patternAt(bar + 1);
    if (bar < 0 && chord) lines.push(`First chord: ${chord}`);
    else if (nextChord !== chord) lines.push(`Next bar: ${nextChord}`);
    if (bar >= 0 && next !== patternAt(bar)) {
      lines.push(`Next bar: pattern ${label(next)}`, letters(hitsOf(next)));
      if (said !== bar) { said = bar; say(`Pattern ${label(next)}`); }
    }
  }
  $('s-next').replaceChildren(...lines.map((t) => el('span', { textContent: t })));
}

function place(s) {
  const at = s + 0.5, col = ((Math.floor(at) % 8) + 8) % 8, x = (at - Math.floor(at / 8) * 8) * COL;
  const hits = hitsOf(patternAt(Math.floor(at / 8)))[col];
  hand.setAttribute('transform', `translate(${x} ${MID + SWING * handAt(s)})`);
  hand.classList.toggle('over', !hits || s < -0.5);
  document.querySelectorAll('#s-counts text').forEach((t, i) => t.classList.toggle('now', !!stop && i === col));
}

function follow() {
  raf = requestAnimationFrame(follow);
  const ctx = audio(), t = ctx.currentTime - (ctx.outputLatency || 0);   // show what is being heard, not what is queued
  while (queue.length && (queue[0].time <= t || !now)) now = queue.shift();
  if (!now) return;
  const s = now.s + Math.min(1, (t - now.time) / now.length), bar = Math.floor((s + 0.5) / 8);
  if (bar !== follow.bar) {
    follow.bar = bar;
    drawPattern(patternAt(bar));
    drawStatus(bar);
  }
  place(s);
  const age = now.hit ? (t - now.time) / 0.35 : 1;
  wires.forEach((w) => { w.style.opacity = age >= 0 && age < 1 ? 1 - age : 0; });
}

function step(n, time) {
  const s = n - 8, i = n % 8, bar = Math.floor(s / 8), length = swing();   // the first bar is the count-in
  const hit = bar >= 0 && hitsOf(patternAt(bar))[i];
  queue.push({ s, time, length, hit });
  if (isDown(i) && (state.strumClick || bar < 0)) click(time, i === 0);
  if (!hit || !state.strumSound) return;
  const chord = chordAt(state.strumChords, bar - origin);
  if (!chord) return scratch(time, isDown(i));
  let ring = 1;
  while (ring < 8 && !hitsOf(patternAt(Math.floor((s + ring) / 8)))[(i + ring) % 8]) ring++;
  strum(chordNotes(chord), time, isDown(i), ring * length);
}

// Calls and chords start again from this bar, so a new choice is heard at once.
function plan(bar) {
  const c = CALLS[state.strumCalls];
  origin = Math.max(0, bar);
  said = -1;
  call = c.pool ? caller(c, state.strumPattern) : null;
}

function start() {
  audio();
  hush();
  warm(PROGRESSIONS[state.strumChords].chords.flatMap(chordNotes));
  plan(0);
  follow.bar = null;
  stop = sequencer(swing, step);
  stayAwake(true);
  draw();
  follow();
}

export function stopStrum() {
  if (stop) { stop(); hush(); stayAwake(false); }
  stop = now = null;
  queue = [];
  cancelAnimationFrame(raf);
  plan(0);
  draw();
}

function draw() {
  const bar = stop && follow.bar != null ? follow.bar : stop ? -1 : 0;
  $('s-run').textContent = stop ? 'Stop' : 'Start';
  toggle($('s-run'), !!stop);
  $('s-bpm').textContent = state.strumBpm;
  $('s-slower').disabled = state.strumBpm <= 40;
  $('s-faster').disabled = state.strumBpm >= 160;
  toggle($('s-click'), state.strumClick);
  toggle($('s-sound'), state.strumSound);
  $('s-chords').value = state.strumChords;
  $('s-calls').value = state.strumCalls;
  drawPattern(patternAt(bar));
  drawStatus(bar);
  if (!stop) {
    place(-0.5);
    wires.forEach((w) => { w.style.opacity = 0; });
  }
}

function change(patch) {
  Object.assign(state, patch);
  save();
  if (!stop) plan(0);
  else if ('strumChords' in patch || 'strumCalls' in patch) {
    warm(PROGRESSIONS[state.strumChords].chords.flatMap(chordNotes));
    plan(follow.bar ?? 0);
  }
  draw();
}

export function initStrum() {
  const pic = $('s-pic');
  for (let i = 0; i < 6; i++) {   // thick string at the top, the way it sits when you play
    const at = { x1: 0, x2: COL * 8, y1: MID + (i - 2.5) * GAP, y2: MID + (i - 2.5) * GAP, 'stroke-width': 3 - i * 0.4 };
    const lit = svg('line', { ...at, class: 'lit' });
    wires.push(lit);
    pic.append(svg('line', at), lit);
  }
  hand = svg('g', { class: 'hand' }, svg('path', { d: PICK }));
  pic.append(svg('g', { id: 's-arrows' }), svg('g', { id: 's-counts' }, ...COUNT.map((c, i) => {
    const t = svg('text', { x: (i + 0.5) * COL, y: 204 });
    t.textContent = c;
    return t;
  })), hand);
  // Changing an arrow always edits a copy, so the numbered patterns stay as they are.
  $('s-taps').append(...COUNT.map((_, i) => el('button', { onclick: () => {
    const mine = [...hitsOf(patternAt(stop ? follow.bar ?? 0 : 0))];
    mine[i] = !mine[i];
    change({ strumMine: mine, strumPattern: MINE, strumCalls: 'off' });
  } })));
  $('s-patterns').append(...[...PATTERNS, null].map((p, i) => el('button', { className: 'btn' + (p ? '' : ' wide'), textContent: label(i),
    'aria-label': p ? 'Pattern ' + label(i) : 'Your own pattern', onclick: () => change({ strumPattern: i, strumCalls: 'off' }) })));
  for (const id in PROGRESSIONS) $('s-chords').append(el('option', { value: id, textContent: PROGRESSIONS[id].name }));
  for (const id in CALLS) $('s-calls').append(el('option', { value: id, textContent: CALLS[id].name }));
  $('s-chords').onchange = (e) => change({ strumChords: e.target.value });
  $('s-calls').onchange = (e) => change({ strumCalls: e.target.value });
  $('s-run').onclick = () => (stop ? stopStrum() : start());
  $('s-slower').onclick = () => change({ strumBpm: Math.max(40, state.strumBpm - 5) });
  $('s-faster').onclick = () => change({ strumBpm: Math.min(160, state.strumBpm + 5) });
  $('s-click').onclick = () => change({ strumClick: !state.strumClick });
  $('s-sound').onclick = () => change({ strumSound: !state.strumSound });
  stopStrum();
}
