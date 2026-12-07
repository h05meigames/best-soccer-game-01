// Kampung Derby — synthesized sound effects (WebAudio, no audio files).
// Every effect is an oscillator and/or a burst of filtered noise created at
// run time, so the game ships no audio assets and makes no network request.
// All volume rides on one envelope shape: attack fast, decay to silence.

let ac = null; // lazily created AudioContext, once the page allows it
let muted = false;
let noiseBuf = null; // one shared white-noise buffer, built on first use

// The context, or null outside a browser (Node, headless test, grader):
// callers must never throw just because there is no sound device.
function context() {
  if (typeof window === 'undefined') return null;
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ac = new AC();
  }
  if (ac.state === 'suspended') void ac.resume();
  return ac;
}

// Call from a user gesture so the browser lets audio start.
export function unlockAudio() {
  context();
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

// Fade a gain node from `peak` at `t0` down to silence over `dur` seconds.
function fade(g, t0, peak, dur) {
  g.gain.setValueAtTime(peak, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
}

// One oscillator blip, optionally sliding from `freq` down/up to `to`.
function blip({ freq, to = null, dur, type = 'sine', vol = 0.2, delay = 0 }) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to != null) osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + dur);
  fade(g, t0, vol, dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
}

// One burst of noise through a filter, fading out over `dur` seconds.
function burst({ dur, vol = 0.2, freq = 1000, kind = 'lowpass', delay = 0 }) {
  if (muted) return;
  const ctx = context();
  if (!ctx) return;
  if (!noiseBuf) {
    const len = ctx.sampleRate; // one second of white noise, reused
    noiseBuf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  const t0 = ctx.currentTime + delay;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuf;
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = kind;
  filter.frequency.value = freq;
  const g = ctx.createGain();
  fade(g, t0, vol, dur);
  src.connect(filter).connect(g).connect(ctx.destination);
  src.start(t0);
  src.stop(t0 + dur + 0.02);
}

// One referee-whistle blast: a square wave wobbling at ~32 Hz.
function blast(t0, dur) {
  const ctx = context();
  if (!ctx) return;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  const wobble = ctx.createOscillator();
  const wobbleGain = ctx.createGain();
  osc.type = 'square';
  osc.frequency.value = 2350;
  wobble.frequency.value = 32;
  wobbleGain.gain.value = 90;
  wobble.connect(wobbleGain).connect(osc.frequency);
  g.gain.setValueAtTime(0.0001, t0);
  g.gain.linearRampToValueAtTime(0.1, t0 + 0.02);
  g.gain.setValueAtTime(0.1, t0 + Math.max(0, dur - 0.03));
  g.gain.linearRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + dur + 0.02);
  wobble.start(t0);
  wobble.stop(t0 + dur + 0.02);
}

export const sfx = {
  // Short boot thump when a foot meets the ball; louder with more power.
  kick(power = 0.5) {
    burst({ dur: 0.09, vol: 0.25 + power * 0.35, freq: 900 });
    blip({ freq: 140, to: 60, dur: 0.1, type: 'sine', vol: 0.3 });
  },
  // A softer tap for a pass.
  pass() {
    burst({ dur: 0.06, vol: 0.18, freq: 1400 });
    blip({ freq: 220, to: 160, dur: 0.07, type: 'triangle', vol: 0.12 });
  },
  // Ball bouncing off a post: a metallic ping plus a tick of noise.
  post() {
    blip({ freq: 620, to: 420, dur: 0.16, type: 'square', vol: 0.14 });
    burst({ dur: 0.05, vol: 0.1, freq: 3000, kind: 'highpass' });
  },
  // Referee whistle: two quick blasts, or one long blast for full time.
  whistle(long = false) {
    if (muted) return;
    const ctx = context();
    if (!ctx) return;
    const blasts = long ? [0.7] : [0.16, 0.16];
    let t = 0;
    for (const dur of blasts) {
      blast(ctx.currentTime + t, dur);
      t += dur + 0.1;
    }
  },
  // Crowd swell when a goal goes in: rising filtered noise plus a cheer chord.
  goalCheer() {
    burst({ dur: 1.4, vol: 0.5, freq: 1100, kind: 'bandpass' });
    blip({ freq: 523, to: 784, dur: 0.5, type: 'triangle', vol: 0.1 });
    blip({ freq: 659, to: 988, dur: 0.5, type: 'triangle', vol: 0.08 });
  },
  // Little click for menu keys.
  click() {
    blip({ freq: 880, dur: 0.05, type: 'triangle', vol: 0.1 });
  },
};
