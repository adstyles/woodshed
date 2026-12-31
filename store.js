// Small settings live in localStorage, tab files in IndexedDB. Nothing leaves the phone.
const KEY = 'woodshed';
export const state = Object.assign(
  { view: 'scales', root: 9, scale: 'minorPent', shape: 0, bpm: 80, click: true, names: false, quiz: 'first', quizSecs: {}, quizBest: {}, voice: true, quizNames: false,
    strumPattern: 0, strumMine: [true, false, true, true, false, true, true, false], strumBpm: 60, strumChords: 'muted', strumCalls: 'off', strumClick: true, strumSound: true,
    status: {}, mine: [], file: 'demo' },
  JSON.parse(localStorage.getItem(KEY) || '{}'));
export const save = () => localStorage.setItem(KEY, JSON.stringify(state));

const open = new Promise((ok, no) => {
  const r = indexedDB.open('woodshed', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('tabs', { keyPath: 'id', autoIncrement: true });
  r.onsuccess = () => ok(r.result);
  r.onerror = () => no(r.error);
});
const run = async (mode, fn) => {
  const db = await open;
  return new Promise((ok, no) => {
    const r = fn(db.transaction('tabs', mode).objectStore('tabs'));
    r.onsuccess = () => ok(r.result);
    r.onerror = () => no(r.error);
  });
};
export const allTabs = () => run('readonly', (s) => s.getAll());
export const addTab = (tab) => { navigator.storage?.persist?.(); return run('readwrite', (s) => s.add(tab)); };
export const removeTab = (id) => run('readwrite', (s) => s.delete(id));
