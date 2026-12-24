import { state, save, allTabs, addTab, removeTab } from './store.js';
import { addSong } from './songsview.js';
import { $, el, toggle, toast, stayAwake } from './dom.js';

// An original exercise, so there is something to play before you add a file.
const DEMO = String.raw`
\title "Pentatonic warm-up" \artist "Woodshed" \tempo 90
\track "Guitar" \staff {tabs} \instrument 27
:8 5.6 8.6 5.5 7.5 5.4 7.4 5.3 7.3 | 5.2 8.2 5.1 8.1 8.1 5.1 8.2 5.2 |
7.3 5.3 7.4 5.4 7.5 5.5 8.6 5.6 | 5.6 5.6 8.6 5.5 r 7.5{h} 5.5 8.6 |
5.6 5.6 8.6 5.5 r 5.4 7.5 5.5 | 5.3{h} 7.3 5.2 8.2 7.3 5.3 7.4 5.4 |
7.3{b (0 4)} 5.2 8.2 5.2 7.3 5.3 7.4{v} r | :1 5.6{v}`;

let api, ready, tabs = [], bars = 1, speed = 1, looping = false, building = false, from = 1, to = 4, muted = false, title = '';

const script = (src) => new Promise((ok, no) => document.head.append(el('script', { src, onload: ok, onerror: no })));

async function boot() {
  await script('vendor/alphatab/alphaTab.min.js');
  const at = window.alphaTab;
  api = new at.AlphaTabApi($('sheet'), {
    core: { fontDirectory: new URL('vendor/alphatab/font/', location).href, scriptFile: new URL('vendor/alphatab/alphaTab.min.js', location).href },
    display: { layoutMode: 'page', staveProfile: 'Tab', scale: 0.95, resources: { mainGlyphColor: '#f5f5f5', secondaryGlyphColor: '#9a9a9a', staffLineColor: '#4a4a4a', barSeparatorColor: '#6b6b6b', barNumberColor: '#a3a3a3', scoreInfoColor: '#a3a3a3' } },
    notation: { rhythmMode: 'ShowWithBars', elements: { scoreTitle: false, scoreSubTitle: false, scoreArtist: false, scoreAlbum: false, scoreWords: false, scoreMusic: false, scoreWordsAndMusic: false, scoreCopyright: false, guitarTuning: true } },
    player: { playerMode: 'EnabledSynthesizer', soundFont: new URL('vendor/alphatab/soundfont/sonivox.sf3', location).href, scrollElement: document.documentElement, scrollOffsetY: -80, scrollMode: 'Off', enableUserInteraction: true },
  });
  window.woodshedApi = api; // for the tests
  api.scoreLoaded.on(onScore);
  api.playerReady.on(() => { $('play').disabled = false; applyLoop(); });
  api.playerStateChanged.on((e) => {
    const on = e.state === 1;
    $('play').textContent = on ? '❚❚' : '▶';
    $('play').setAttribute('aria-label', on ? 'Pause' : 'Play');
    $('play').classList.toggle('on', on);
    stayAwake(on);
    follow(on);
  });
  api.playerFinished.on(() => { if (looping && building && speed < 1) setSpeed(speed + 0.05); });
  api.error.on((e) => { console.error(e); toast("That file couldn't be opened. Try another version of the tab."); });
}

// Only scroll the page while it plays, so opening a tab starts at the top.
function follow(on) {
  api.settings.player.scrollMode = on ? 1 : 0;
  api.updateSettings();
}

function onScore(score) {
  bars = score.masterBars.length;
  title = score.title;
  from = 1; to = Math.min(4, bars);
  muted = false;
  toggle($('mute'), false);
  $('track').replaceChildren(...score.tracks.map((t, i) => el('option', { value: i, textContent: t.name || 'Track ' + (i + 1) })));
  showSpeed();
  showLoop();
}

function showSpeed() {
  $('pspeed').textContent = Math.round(speed * 100) + '%';
  $('pbpm').textContent = api?.score ? Math.round(api.score.tempo * speed) + ' bpm' : 'speed';
}
function setSpeed(v) {
  speed = Math.round(Math.min(1.5, Math.max(0.25, v)) * 100) / 100;
  if (api) api.playbackSpeed = speed;
  showSpeed();
}

function showLoop() {
  $('looprow').hidden = $('build').hidden = !looping;
  toggle($('loop'), looping);
  toggle($('build'), building);
  $('from').replaceChildren(el('small', { textContent: 'from bar' }), String(from));
  $('to').replaceChildren(el('small', { textContent: 'to bar' }), String(to));
}
function applyLoop() {
  showLoop();
  if (!api?.score || !api.tickCache) return;
  api.isLooping = looping;
  const mb = api.score.masterBars;
  if (!looping) { api.playbackRange = null; return; }
  const last = mb[to - 1];
  const range = { startTick: api.tickCache.getMasterBarStart(mb[from - 1]), endTick: api.tickCache.getMasterBarStart(last) + last.calculateDuration() };
  api.playbackRange = range;
  api.tickPosition = range.startTick;
}

async function list() {
  tabs = await allTabs();
  $('file').replaceChildren(el('option', { value: 'demo', textContent: 'Pentatonic warm-up' }),
    ...tabs.map((t) => el('option', { value: t.id, textContent: t.artist ? `${t.title} (${t.artist})` : t.title })));
  if (state.file !== 'demo' && !tabs.some((t) => t.id === state.file)) state.file = 'demo';
  $('file').value = state.file;
  $('remove').hidden = state.file === 'demo';
}

async function load(id) {
  state.file = id;
  save();
  await list();
  api.stop();
  $('play').disabled = true;
  looping = building = false;
  setSpeed(1);
  const tab = tabs.find((t) => t.id === state.file);
  if (tab) api.load(new Uint8Array(tab.data), [0]); else api.tex(DEMO);
}

async function addFile(file) {
  const data = await file.arrayBuffer();
  let score;
  try {
    score = window.alphaTab.importer.ScoreLoader.loadScoreFromBytes(new Uint8Array(data));
  } catch (e) {
    return toast("That doesn't look like a Guitar Pro or MusicXML file.");
  }
  const name = score.title.trim() || file.name.replace(/\.[^.]+$/, ''), artist = score.artist.trim();
  const id = await addTab({ title: name, artist, data });
  if (artist) addSong(artist, name, 'learning');
  await load(id);
  toast(`Added ${name}.`);
}

export function stopPlayer() { if (api) api.pause(); }

export async function openPlayer() {
  if (!ready) {
    ready = boot().then(() => load(state.file)).catch((e) => {
      console.error(e);
      ready = null;
      toast("The player couldn't load. Go online once, then try again.");
    });
  }
  return ready;
}

export function initPlayer() {
  $('play').disabled = true;
  $('play').onclick = () => api.playPause();
  $('pslow').onclick = () => setSpeed(speed - 0.05);
  $('pfast').onclick = () => setSpeed(speed + 0.05);
  $('loop').onclick = () => { looping = !looping; applyLoop(); };
  $('build').onclick = () => {
    building = !building;
    if (building && speed >= 1) setSpeed(0.6);
    showLoop();
  };
  $('looprow').onclick = (e) => {
    const b = e.target.closest('[data-loop]');
    if (!b) return;
    const d = +b.dataset.d;
    if (b.dataset.loop === 'from') { from = Math.min(bars, Math.max(1, from + d)); to = Math.max(to, from); }
    else { to = Math.min(bars, Math.max(1, to + d)); from = Math.min(from, to); }
    applyLoop();
  };
  $('pclick').onclick = () => { const on = !api.metronomeVolume; api.metronomeVolume = on ? 1 : 0; toggle($('pclick'), on); };
  $('track').onchange = (e) => { if (muted) $('mute').click(); api.renderTracks([api.score.tracks[+e.target.value]]); };
  $('mute').onclick = () => { muted = !muted; api.changeTrackMute([api.score.tracks[+$('track').value]], muted); toggle($('mute'), muted); };
  $('file').onchange = (e) => load(e.target.value === 'demo' ? 'demo' : +e.target.value);
  $('add').onclick = () => $('picker').click();
  $('picker').onchange = async (e) => { const f = e.target.files[0]; e.target.value = ''; if (f) { await openPlayer(); await addFile(f); } };
  let sure = 0;
  $('remove').onclick = async () => {
    if (Date.now() - sure > 4000) { sure = Date.now(); return toast(`Tap ✕ again to remove ${title || 'this tab'} from this phone.`); }
    await removeTab(state.file);
    load('demo');
  };
}
