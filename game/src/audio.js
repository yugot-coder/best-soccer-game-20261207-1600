// audio.js — every sound is synthesized with WebAudio, so the game ships
// no audio files and makes no network request. Sounds start only after a
// user gesture, which is also what browsers require.

let ctx = null;
let master = null;
let muted = false;

export function ensureAudio() {
  if (ctx) {
    if (ctx.state === 'suspended') void ctx.resume();
    return;
  }
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    ctx = new AC();
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);
  } catch {
    ctx = null;
  }
}

export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type, vol, slideTo) {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type || 'sine';
  osc.frequency.setValueAtTime(freq, t);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  osc.connect(g); g.connect(master);
  osc.start(t); osc.stop(t + dur + 0.02);
}

function noise(dur, vol, filterFreq, sweepTo) {
  if (!ctx || !master || muted) return;
  const t = ctx.currentTime;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buf;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(filterFreq, t);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t + dur);
  filter.Q.value = 0.8;
  const g = ctx.createGain();
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start(t);
}

export function playKick(power) {
  tone(150 + power * 60, 0.09, 'sine', 0.5, 60);
  noise(0.06, 0.25, 900);
}

export function playWhistle(long) {
  // A pea whistle: two quick blasts, or one long blast for full time.
  tone(2350, long ? 0.9 : 0.16, 'square', 0.12);
  tone(2470, long ? 0.9 : 0.16, 'square', 0.08);
  if (!long) {
    setTimeout(() => { tone(2350, 0.16, 'square', 0.12); tone(2470, 0.16, 'square', 0.08); }, 220);
  }
}

export function playCheer() {
  // Crowd roar: rising filtered noise, twice over.
  noise(1.6, 0.55, 700, 1600);
  setTimeout(() => noise(1.2, 0.35, 900, 1800), 250);
}

export function playClick() {
  tone(880, 0.05, 'triangle', 0.2);
}

export function playBounce() {
  tone(110, 0.06, 'sine', 0.25, 70);
}
