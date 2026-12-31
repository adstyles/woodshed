// Plucked-string sound, click and a small backing band. All made on the phone, no samples.
let ctx, master, noise;
const plucks = new Map();

export function audio() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    const squash = ctx.createDynamicsCompressor();
    master = ctx.createGain();
    master.gain.value = 0.8;
    master.connect(squash).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}

// Karplus-Strong: a burst of noise going round a delay line sounds like a string.
function pluckBuffer(midi) {
  if (plucks.has(midi)) return plucks.get(midi);
  const rate = ctx.sampleRate, freq = 440 * 2 ** ((midi - 69) / 12);
  const size = rate / freq - 0.5, len = Math.floor(size), frac = size - len;
  const buf = ctx.createBuffer(1, Math.floor(rate * 2.2), rate), d = buf.getChannelData(0);
  const line = new Float32Array(len + 1);
  let last = 0;
  for (let i = 0; i <= len; i++) { last = last * 0.45 + (Math.random() * 2 - 1) * 0.55; line[i] = last; }
  let p = 0, prev = 0;
  for (let i = 0; i < d.length; i++) {
    const a = line[p], b = line[(p + 1) % line.length];
    const y = a * (1 - frac) + b * frac;      // fractional delay keeps high notes in tune
    d[i] = a * Math.min(1, (d.length - i) / (rate * 0.2));
    line[p] = 0.997 * 0.5 * (y + prev);
    prev = y;
    p = (p + 1) % line.length;
  }
  let peak = 0;
  for (const v of d) peak = Math.max(peak, Math.abs(v));
  for (let i = 0; i < d.length; i++) d[i] /= peak;
  plucks.set(midi, buf);
  return buf;
}

export function pluck(midi, when = 0, gain = 0.6, length = 2) {
  const t = Math.max(when, ctx.currentTime);
  const src = ctx.createBufferSource(), g = ctx.createGain();
  src.buffer = pluckBuffer(midi);
  g.gain.setValueAtTime(gain, t);
  g.gain.setTargetAtTime(0, t + length, 0.05);
  src.connect(g).connect(master);
  src.start(t);
  src.stop(t + length + 0.4);
  return src;
}

// Makes the string sounds ahead of time, so the first strum isn't late.
export const warm = (midis) => midis.forEach(pluckBuffer);

// Down goes from the low strings to the high ones. Up comes back lighter and only catches the high strings.
export function strum(midis, when, down, length) {
  const strings = down ? midis : midis.slice(-4).reverse();
  strings.forEach((m, k) => pluck(m, when + k * (down ? 0.012 : 0.009), down ? 0.3 : 0.22, length));
}

function hit(when, freq, q, gain, decay) {
  if (!noise) {
    noise = ctx.createBuffer(1, ctx.sampleRate / 2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
  src.buffer = noise;
  f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q;
  g.gain.setValueAtTime(gain, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + decay);
  src.connect(f).connect(g).connect(master);
  src.start(when); src.stop(when + decay);
}
export function tone(when, from, to, gain, decay) {
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.frequency.setValueAtTime(from, when);
  o.frequency.exponentialRampToValueAtTime(to, when + decay * 0.6);
  g.gain.setValueAtTime(gain, when);
  g.gain.exponentialRampToValueAtTime(0.001, when + decay);
  o.connect(g).connect(master);
  o.start(when); o.stop(when + decay);
}
export const click = (t, strong) => tone(t, strong ? 1760 : 1175, strong ? 1700 : 1150, 0.25, 0.05);
// The same strum with the left hand muting the strings.
export function scratch(when, down) {
  for (let k = 0; k < (down ? 5 : 3); k++) hit(when + k * 0.01, down ? 500 + k * 260 : 2300 - k * 300, 1.4, down ? 0.4 : 0.3, 0.07);
}
export const kick = (t) => tone(t, 140, 45, 0.8, 0.22);
export const snare = (t) => hit(t, 1900, 0.6, 0.55, 0.16);
export const hat = (t) => hit(t, 9000, 1.2, 0.18, 0.05);

// Calls step(index, time) a little ahead of each step, so timing never depends on the screen.
export function sequencer(stepLength, step) {
  let i = 0, next = ctx.currentTime + 0.12;
  const tick = () => {
    if (next < ctx.currentTime - 0.3) next = ctx.currentTime + 0.05; // the phone was asleep
    while (next < ctx.currentTime + 0.15) { step(i++, next); next += stepLength(); }
  };
  tick();
  const timer = setInterval(tick, 30);
  return () => clearInterval(timer);
}
