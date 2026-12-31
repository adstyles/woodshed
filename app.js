import { state, save } from './store.js';
import { $ } from './dom.js';
import { initScales, stopScales } from './scalesview.js';
import { initQuiz, stopQuiz } from './quizview.js';
import { initStrum, stopStrum } from './strumview.js';
import { initSongs, draw as drawSongs } from './songsview.js';
import { initPlayer, openPlayer, stopPlayer } from './player.js';

function show(view) {
  stopScales();
  stopQuiz();
  stopStrum();
  stopPlayer();
  state.view = view;
  save();
  for (const v of ['scales', 'strum', 'quiz', 'songs', 'player']) $('v-' + v).hidden = v !== view;
  document.querySelectorAll('nav button').forEach((b) => {
    b.setAttribute('aria-selected', b.dataset.view === view);
  });
  scrollTo(0, 0);
  if (view === 'songs') drawSongs();
  if (view === 'player') openPlayer();
}

initScales();
initQuiz();
initStrum();
initSongs();
initPlayer();
document.querySelectorAll('nav button').forEach((b) => { b.onclick = () => show(b.dataset.view); });
show(state.view);
document.addEventListener('visibilitychange', () => { if (document.hidden) { stopScales(); stopStrum(); } });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.warn);
