// Tiny synthesized sound: no audio files, just WebAudio tones shaped like
// struck glass and harbour bells. Sound starts only after a user gesture,
// and M (or the top button) silences it.

let context = null;
let muted = false;

function ensureContext() {
  if (!context) {
    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) return null;
    context = new AudioCtor();
  }
  if (context.state === 'suspended') context.resume();
  return context;
}

function tone(freq, start, length, type = 'sine', gainValue = 0.08) {
  const ctx = ensureContext();
  if (!ctx || muted) return;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  const t0 = ctx.currentTime + start;
  gain.gain.setValueAtTime(gainValue, t0);
  gain.gain.exponentialRampToValueAtTime(0.0001, t0 + length);
  osc.connect(gain).connect(ctx.destination);
  osc.start(t0);
  osc.stop(t0 + length + 0.02);
}

export function isMuted() {
  return muted;
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

/** A card leaves the hand: a soft paper-and-glass plink. */
export function soundPlay(kindled) {
  tone(kindled ? 880 : 660, 0, 0.18, 'triangle');
  if (kindled) tone(1320, 0.07, 0.24, 'triangle', 0.07);
}

/** A creature lunges: low thump with a bright edge. */
export function soundAttack() {
  tone(160, 0, 0.2, 'sawtooth', 0.05);
  tone(520, 0.03, 0.12, 'square', 0.03);
}

/** Healing and bloom: a rising pair. */
export function soundHeal() {
  tone(523, 0, 0.22, 'sine', 0.06);
  tone(784, 0.1, 0.3, 'sine', 0.06);
}

/** Turn bell, win chime and loss toll. */
export function soundBell() {
  tone(1046, 0, 0.4, 'sine', 0.05);
}

export function soundWin() {
  [523, 659, 784, 1046].forEach((freq, i) => tone(freq, i * 0.13, 0.5, 'triangle', 0.08));
}

export function soundLoss() {
  [392, 330, 262].forEach((freq, i) => tone(freq, i * 0.22, 0.6, 'sine', 0.08));
}
