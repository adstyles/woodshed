import { SONGS, BANDS, tabLink, listenLink } from './songs.js';
import { state, save } from './store.js';
import { $, el, toggle } from './dom.js';

const STATUS = [['want', 'To learn'], ['learning', 'Learning'], ['done', 'Can play']];
const LEVEL = ['', 'Easier', 'Medium', 'Harder'];
let filter = 'all', openId = null;

const link = (text, href) => el('a', { className: 'btn amp-btn', textContent: text, href, target: '_blank', rel: 'noopener' });
const links = (q) => el('div', { className: 'wrap' }, link('Open tab', tabLink(q)), link('Listen', listenLink(q)));

function setStatus(id, s) {
  if (state.status[id] === s) delete state.status[id]; else state.status[id] = s;
  save();
  draw();
}

function songCard(s) {
  const now = state.status[s.id], open = openId === s.id;
  const meta = [s.artist, s.tuning, LEVEL[s.level]].filter(Boolean).join(' · ');
  const said = STATUS.find((x) => x[0] === now)?.[1];
  const card = el('div', { className: 'card' }, el('button', { 'aria-expanded': open, onclick: () => { openId = open ? null : s.id; draw(); } },
    el('span', { className: 'lampdot ' + (now || ''), title: said || 'Not on your list' }),
    el('span', { className: 'grow' }, el('b', { textContent: s.title }), el('small', { textContent: meta })),
    el('small', { textContent: said || '' })));
  if (open) {
    const picks = STATUS.map(([k, text]) => {
      const b = el('button', { className: 'btn amp-btn', textContent: text, onclick: () => setStatus(s.id, k) });
      toggle(b, now === k);
      return b;
    });
    const more = el('div', { className: 'more' }, el('div', { className: 'wrap' }, ...picks), links(s.artist + ' ' + s.title));
    if (s.tip) more.prepend(el('p', { className: 'read', textContent: s.tip }));
    if (s.mine) more.append(el('button', { className: 'btn amp-btn', textContent: 'Remove from my songs', onclick: () => {
      state.mine = state.mine.filter((m) => m.id !== s.id);
      delete state.status[s.id];
      save(); draw();
    } }));
    card.append(more);
  }
  return card;
}

function bandCard(b) {
  const id = 'band|' + b.name, open = openId === id;
  const card = el('div', { className: 'card' }, el('button', { 'aria-expanded': open, onclick: () => { openId = open ? null : id; draw(); } },
    el('span', { className: 'grow' }, el('b', { textContent: b.name }), el('small', { textContent: b.why }))));
  if (open) {
    const song = SONGS.find((s) => s.artist === b.name && s.title === b.start);
    const want = el('button', { className: 'btn amp-btn', textContent: state.status[song.id] ? 'On your list' : 'Add to my list', disabled: !!state.status[song.id], onclick: () => setStatus(song.id, 'want') });
    card.append(el('div', { className: 'more' }, el('p', { className: 'read', textContent: `Start with ${b.start}${/[?!]$/.test(b.start) ? '' : '.'} ${song.tip}` }), links(b.name + ' ' + b.start), want));
  }
  return card;
}

function addForm(q) {
  const title = el('input', { type: 'text', placeholder: 'Song', value: q, 'aria-label': 'Song' });
  const artist = el('input', { type: 'text', placeholder: 'Band', 'aria-label': 'Band' });
  return el('div', { className: 'plate amp-plate view' }, title, artist, el('button', { className: 'btn amp-btn', textContent: 'Add to my list', onclick: () => {
    const t = title.value.trim(), a = artist.value.trim();
    if (!t) return title.focus();
    addSong(a || 'Unknown band', t, 'want');
    openId = (a || 'Unknown band') + '|' + t;
    $('find').value = '';
    filter = 'all';
    draw();
  } }));
}

export function addSong(artist, title, status) {
  const same = (s) => s.title.toLowerCase() === title.toLowerCase() && s.artist.toLowerCase() === artist.toLowerCase();
  let song = [...SONGS, ...state.mine].find(same);
  if (!song) state.mine.push(song = { id: artist + '|' + title, artist, title, mine: true });
  if (!state.status[song.id]) state.status[song.id] = status;
  save();
}

export function draw() {
  const all = [...state.mine, ...SONGS], count = (k) => all.filter((s) => state.status[s.id] === k).length;
  const tabs = [['all', 'All'], ...STATUS.map(([k, t]) => [k, t + (count(k) ? ' ' + count(k) : '')]), ['bands', 'New bands']];
  $('filters').replaceChildren(...tabs.map(([k, t]) => {
    const b = el('button', { className: 'btn amp-btn', textContent: t, onclick: () => { filter = k; openId = null; draw(); } });
    toggle(b, filter === k);
    return b;
  }));
  $('find').hidden = filter === 'bands';
  const out = [];
  if (filter === 'bands') {
    for (const like of [...new Set(BANDS.map((b) => b.like))]) out.push(el('h2', { textContent: 'If you like ' + like }), ...BANDS.filter((b) => b.like === like).map(bandCard));
  } else {
    const q = $('find').value.trim().toLowerCase();
    const shown = all.filter((s) => (filter === 'all' || state.status[s.id] === filter) && (!q || `${s.artist} ${s.title} ${s.tuning || ''} ${LEVEL[s.level] || ''}`.toLowerCase().includes(q)));
    for (const artist of [...new Set(shown.map((s) => s.artist))]) out.push(el('h2', { textContent: artist }), ...shown.filter((s) => s.artist === artist).map(songCard));
    if (!shown.length && !q) out.push(el('p', { className: 'read empty', textContent: 'Nothing here yet. Open a song under All and choose where you are with it.' }));
    if (filter === 'all' || q) out.push(el('h2', { textContent: 'Add your own' }), addForm($('find').value.trim()));
  }
  $('songs').replaceChildren(...out);
}

export function initSongs() {
  $('find').oninput = draw;
  draw();
}
