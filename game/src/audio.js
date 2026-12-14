// All sound is synthesised with WebAudio — no audio files, no network.

let ctx = null;
let muted = false;

export function setMuted(v) { muted = v; }
export function isMuted() { return muted; }

function ensure() {
  if (!ctx) {
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; }
  }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.12, slideTo = null, delay = 0) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0); osc.stop(t0 + dur + 0.02);
}

function noise(dur, gain = 0.1, delay = 0, low = 400) {
  if (muted || !ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, (ctx.sampleRate * dur) | 0);
  const buf = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = low;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
}

export const sfx = {
  select() { tone(660, 0.07, 'triangle', 0.08); },
  move() { noise(0.12, 0.05, 0, 900); tone(220, 0.1, 'sine', 0.05, 180); },
  sword() { noise(0.16, 0.14, 0, 3200); tone(880, 0.14, 'sawtooth', 0.05, 220); },
  bow() { tone(1200, 0.16, 'sine', 0.07, 500); noise(0.1, 0.05, 0, 2400); },
  magic() { tone(520, 0.3, 'sine', 0.1, 1180); tone(780, 0.26, 'triangle', 0.07, 1560, 0.05); },
  heal() { [523, 659, 784].forEach((f, i) => tone(f, 0.22, 'sine', 0.08, null, i * 0.09)); },
  hurt() { tone(160, 0.18, 'square', 0.08, 90); noise(0.12, 0.1, 0, 700); },
  miss() { noise(0.14, 0.06, 0, 1800); },
  crit() { tone(1320, 0.2, 'square', 0.08, 660); noise(0.2, 0.14, 0, 3600); },
  death() { tone(392, 0.5, 'triangle', 0.1, 98); },
  levelup() { [440, 554, 659, 880].forEach((f, i) => tone(f, 0.24, 'triangle', 0.09, null, i * 0.1)); },
  phase() { tone(392, 0.16, 'triangle', 0.09); tone(587, 0.22, 'triangle', 0.09, null, 0.12); },
  enemyPhase() { tone(233, 0.2, 'triangle', 0.1); tone(174, 0.3, 'triangle', 0.1, null, 0.14); },
  victory() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.4, 'triangle', 0.1, null, i * 0.16)); },
  defeat() { [392, 349, 311, 262].forEach((f, i) => tone(f, 0.45, 'triangle', 0.1, null, i * 0.2)); },
  deny() { tone(180, 0.12, 'square', 0.06, 140); },
};
