// The nova's audio telegraph, synthesised with WebAudio so the game ships no sound
// files: a low two-note cue when the clock crosses 60 s, a sharper three-note cue at
// 30 s, and a short tick on each second's boundary under 10 s. A browser keeps an
// AudioContext suspended until a gesture, so the first key or click resumes it; with
// no audio support, or a context a browser refuses, every cue is silently skipped and
// the pulse, vignette and big timer still carry the warning.

const FIRST_CUE = 60;
const SECOND_CUE = 30;
const TICK_UNDER = 10;

let context = null;
let failed = false;

function audio() {
  if (failed) return null;
  try {
    if (context === null) {
      const Ctor = window.AudioContext ?? window.webkitAudioContext;
      if (typeof Ctor !== 'function') {
        failed = true;
        return null;
      }
      context = new Ctor();
    }
    if (context.state === 'suspended') context.resume().catch(() => {});
    return context;
  } catch {
    failed = true;
    return null;
  }
}

/** One short synthesised note: `slide` bends the pitch down over its length. */
function note(freq, duration, gain = 0.16, type = 'triangle', slide = null, delay = 0) {
  const ctx = audio();
  if (ctx === null) return;
  try {
    const start = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const amp = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slide !== null) osc.frequency.exponentialRampToValueAtTime(slide, start + duration);
    amp.gain.setValueAtTime(0.0001, start);
    amp.gain.exponentialRampToValueAtTime(gain, start + 0.012);
    amp.gain.exponentialRampToValueAtTime(0.0001, start + duration);
    osc.connect(amp);
    amp.connect(ctx.destination);
    osc.start(start);
    osc.stop(start + duration + 0.03);
  } catch {
    // A context a browser blocks: the visual telegraph is still complete.
  }
}

/** A gesture resumed the context, so a cue made right after it is audible. */
function unlock() {
  audio();
  window.removeEventListener('keydown', unlock);
  window.removeEventListener('pointerdown', unlock);
}

if (typeof window !== 'undefined') {
  window.addEventListener('keydown', unlock);
  window.addEventListener('pointerdown', unlock);
}

/** The cues for a clock that fell from `before` to `after` this frame. */
export function novaCrossed(before, after) {
  if (before <= after) return;
  if (before > FIRST_CUE && after <= FIRST_CUE) {
    note(392, 0.24, 0.2, 'triangle', 294);
    note(294, 0.34, 0.18, 'triangle', null, 0.2);
  }
  if (before > SECOND_CUE && after <= SECOND_CUE) {
    note(523, 0.14, 0.2, 'triangle');
    note(415, 0.14, 0.18, 'triangle', null, 0.15);
    note(523, 0.22, 0.2, 'triangle', 494, 0.3);
  }
}

/** A tick as the clock crosses a second boundary; only heard under 10 s. */
export function novaTick(second) {
  if (second <= 0 || second > TICK_UNDER) return;
  note(880, 0.05, 0.11, 'sine', null);
}
