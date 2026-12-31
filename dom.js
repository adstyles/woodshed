export const $ = (id) => document.getElementById(id);
export function el(tag, props = {}, ...kids) {
  const e = document.createElement(tag);
  for (const k in props) k in e ? (e[k] = props[k]) : e.setAttribute(k, props[k]);
  e.append(...kids);
  return e;
}
export function svg(tag, attrs = {}, ...kids) {
  const e = document.createElementNS('http://www.w3.org/2000/svg', tag);
  for (const k in attrs) e.setAttribute(k, attrs[k]);
  e.append(...kids);
  return e;
}
export function toggle(btn, on) { btn.classList.toggle('on', on); btn.setAttribute('aria-pressed', on); }
export const hush = () => { if ('speechSynthesis' in window) speechSynthesis.cancel(); };
export function say(text) {
  if (!('speechSynthesis' in window)) return;
  hush();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = navigator.language.startsWith('en') ? navigator.language : 'en-GB';
  speechSynthesis.speak(u);
}
let timer;
export function toast(text) {
  $('toast').textContent = text;
  $('toast').hidden = false;
  clearTimeout(timer);
  timer = setTimeout(() => { $('toast').hidden = true; }, 4000);
}
let lock;
export async function stayAwake(on) {
  try {
    if (on) lock = lock || await navigator.wakeLock.request('screen');
    else { await lock?.release(); lock = null; }
    lock?.addEventListener('release', () => { lock = null; });
  } catch { /* not supported, or the battery is low */ }
}
