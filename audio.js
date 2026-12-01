// Tiny synthesized sounds, made with the Web Audio API at run time — no
// audio files, no network. Everything is guarded: a browser without audio,
// or a page with no user gesture yet, simply stays silent.
let context = null;

function audio() {
  try {
    if (!context) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (!Ctor) return null;
      context = new Ctor();
    }
    if (context.state === 'suspended') void context.resume();
    return context;
  } catch {
    return null;
  }
}

/** A short tone: frequency slide, gain envelope, then silence. */
function blip(freqFrom, freqTo, duration, type, volume) {
  const ctx = audio();
  if (!ctx) return;
  try {
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freqFrom, now);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, freqTo), now + duration);
    gain.gain.setValueAtTime(volume, now);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  } catch {
    // Sound is garnish: never let it break the game.
  }
}

export const sounds = {
  pickup() { blip(660, 990, 0.12, 'sine', 0.12); },
  chop() { blip(180, 90, 0.09, 'square', 0.08); },
  craft() { blip(392, 587, 0.16, 'triangle', 0.12); },
  hit() { blip(220, 110, 0.1, 'sawtooth', 0.1); },
  hurt() { blip(160, 60, 0.25, 'sawtooth', 0.14); },
  wolfDown() { blip(330, 82, 0.3, 'sawtooth', 0.1); },
  howl() { blip(520, 780, 0.7, 'sine', 0.06); },
  dawn() { blip(392, 784, 0.5, 'triangle', 0.07); },
  gameOver() { blip(392, 98, 0.9, 'triangle', 0.12); },
};
