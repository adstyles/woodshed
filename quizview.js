import { CHORDS, LEVELS, TIMES, ROUND, chordShape, findNote, questions, shuffle, spell, spoken } from './quiz.js';
import { audio, pluck } from './audio.js';
import { state, save } from './store.js';
import { $, el, toggle, stayAwake } from './dom.js';
import { neck } from './neck.js';

let round = null, at = 0, missed = [], raf = 0, asking = false, shown = null;

const secs = () => state.quizSecs[state.quiz] ?? LEVELS[state.quiz].secs;
const bestKey = () => `${state.quiz}/${secs()}`;
const STRING = { a: 'A', e: 'low E' };
const title = (q) => (q.type ? q.name + CHORDS[q.type].name : q.name);
const where = (q) => (q.type ? `Root on the ${STRING[q.from]} string` : q.string === null ? 'On all six strings' : `On the ${q.string ? 'A' : 'low E'} string`);

function speak(text) {
  if (!state.voice || !('speechSynthesis' in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = navigator.language.startsWith('en') ? navigator.language : 'en-GB';
  speechSynthesis.speak(u);
}

function screen(name) {
  scrollTo(0, 0);
  for (const s of ['setup', 'ask', 'answer', 'result']) $('q-' + s).hidden = s !== name;
  $('q-prompt').hidden = name !== 'ask' && name !== 'answer';
}

function drawSetup() {
  $('q-about').textContent = LEVELS[state.quiz].about;
  $('q-secs').textContent = secs();
  $('q-less').disabled = secs() === TIMES[0];
  $('q-extra').disabled = secs() === TIMES.at(-1);
  toggle($('q-voice'), state.voice);
  const best = state.quizBest[bestKey()];
  $('q-best').textContent = best == null ? '' : `Your best at ${secs()} seconds is ${best} out of ${ROUND}.`;
}

function halt() {
  cancelAnimationFrame(raf);
  asking = false;
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}

export function stopQuiz() {
  halt();
  round = null;
  stayAwake(false);
  screen('setup');
  drawSetup();
}

function begin(list) {
  audio(); // the first tap lets the phone make sound
  round = list;
  at = 0;
  missed = [];
  stayAwake(true);
  ask();
}

function ask() {
  const q = round[at], total = secs() * 1000, start = performance.now();
  halt();
  asking = true;
  $('q-count').textContent = `${at + 1} of ${round.length}`;
  $('q-name').textContent = title(q);
  $('q-where').textContent = where(q);
  screen('ask');
  speak(spoken(q));
  const tick = () => {
    const left = total - (performance.now() - start);
    if (left <= 0) return reveal();
    $('q-left').textContent = Math.ceil(left / 1000);
    $('q-bar').style.transform = `scaleX(${left / total})`;
    raf = requestAnimationFrame(tick);
  };
  tick();
}

function play() {
  audio();
  const t = audio().currentTime + 0.05, gap = shown.type ? 0.035 : 0.4;
  shown.notes.forEach((n, i) => pluck(n.midi, t + i * gap, shown.type ? 0.4 : 0.6));
}

function showAnswer(from) {
  const q = round[at];
  if (q.type) {
    const c = chordShape(q.root, q.type, from), { recipe, symbol } = CHORDS[q.type];
    shown = { type: q.type, notes: c.notes };
    $('q-where').textContent = where({ ...q, from });
    $('q-neck').replaceChildren(neck(c.notes, { label: (n) => (state.quizNames ? n.name : n.degree), muted: c.muted }));
    $('q-facts').textContent = `${q.name + symbol} is ${c.frets.join(' ')}, low E string first. Its notes are ${spell(q.root, q.type).join(', ')} (${recipe.join(', ')}).`;
    for (const s of ['e', 'a']) toggle($('q-from-' + s), s === from);
  } else {
    shown = { notes: findNote(q.root, q.name, q.string) };
    $('q-neck').replaceChildren(neck(shown.notes, { label: (n) => n.name, lo: 1, hi: 12 }));
    const frets = shown.notes.map((n) => (n.fret ? `fret ${n.fret}` : 'open')).join(' and ');
    $('q-facts').textContent = (q.string === null ? 'The same places repeat 12 frets higher.' : `${q.name} is ${frets}.`)
      + (q.other === q.name ? '' : ` ${q.name} is also called ${q.other}.`);
  }
  $('q-from').hidden = $('q-names').hidden = !q.type;
  toggle($('q-names'), state.quizNames);
}

function reveal() {
  halt();
  showAnswer(round[at].from);
  screen('answer');
  play();
}

function mark(ok) {
  if (!ok) missed.push(round[at]);
  if (++at < round.length) return ask();
  const score = round.length - missed.length;
  if (round.length === ROUND) state.quizBest[bestKey()] = Math.max(score, state.quizBest[bestKey()] ?? 0);
  save();
  stayAwake(false);
  $('q-score').textContent = `${score} out of ${round.length}`;
  $('q-verdict').textContent = !missed.length ? `All of them in ${secs()} seconds each. Try less time, or the next set.` : 'These need another go:';
  $('q-missed').replaceChildren(...missed.map((q) => el('li', {}, el('b', { textContent: title(q) }), el('small', { textContent: where(q) }))));
  $('q-retry').hidden = !missed.length;
  round = null;
  screen('result');
}

export function initQuiz() {
  for (const id in LEVELS) $('q-level').append(el('option', { value: id, textContent: LEVELS[id].name }));
  $('q-level').value = state.quiz;
  const change = (fn) => () => { fn(); save(); drawSetup(); };
  const step = (d) => change(() => { state.quizSecs[state.quiz] = TIMES[TIMES.indexOf(secs()) + d]; });
  $('q-level').onchange = change(() => { state.quiz = $('q-level').value; });
  $('q-less').onclick = step(-1);
  $('q-extra').onclick = step(1);
  $('q-voice').onclick = change(() => { state.voice = !state.voice; });
  $('q-start').onclick = () => begin(questions(state.quiz));
  $('q-again').onclick = () => begin(questions(state.quiz));
  $('q-retry').onclick = () => begin(shuffle(missed));
  $('q-done').onclick = stopQuiz;
  $('q-stop').onclick = stopQuiz;
  $('q-show').onclick = reveal;
  $('q-hear').onclick = play;
  $('q-yes').onclick = () => mark(true);
  $('q-no').onclick = () => mark(false);
  $('q-names').onclick = () => { state.quizNames = !state.quizNames; save(); showAnswer($('q-from-a').classList.contains('on') ? 'a' : 'e'); };
  for (const s of ['e', 'a']) $('q-from-' + s).onclick = () => { showAnswer(s); play(); };
  // Leaving the app mid-question stops the clock; coming back asks it again.
  let paused = false;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { paused = asking; if (asking) halt(); } else if (round) {
      stayAwake(true);
      if (paused) ask();
    }
  });
  stopQuiz();
}
