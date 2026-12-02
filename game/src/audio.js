// Tiny WebAudio synth for SPELLBLADE: every sound is a few oscillators, no audio
// files and no network. The context is created on the first player gesture;
// until then every call is a silent no-op, so staged screenshots stay quiet.

let context = null;
let muted = false;

/** Create (or reuse) the audio context; call from a user gesture. */
export function ensureAudio() {
  if (context !== null) return;
  try {
    const AudioContext = window.AudioContext ?? window.webkitAudioContext;
    if (!AudioContext) return;
    context = new AudioContext();
  } catch {
    context = null;
  }
}

/** Silence every later sound (used by the self-test, which must stay quiet). */
export function muteAudio() {
  muted = true;
}

function tone(freq, seconds, type, volume, when = 0, slideTo = 0) {
  if (context === null || muted) return;
  try {
    const start = context.currentTime + when;
    const osc = context.createOscillator();
    const gain = context.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, start);
    if (slideTo > 0) osc.frequency.exponentialRampToValueAtTime(slideTo, start + seconds);
    gain.gain.setValueAtTime(0.0001, start);
    gain.gain.exponentialRampToValueAtTime(volume, start + 0.015);
    gain.gain.exponentialRampToValueAtTime(0.0001, start + seconds);
    osc.connect(gain);
    gain.connect(context.destination);
    osc.start(start);
    osc.stop(start + seconds + 0.05);
  } catch {
    // A sound that cannot play is never worth crashing the game over.
  }
}

/** A tile is picked: a short bright blip. */
export function sfxPick() {
  ensureAudio();
  tone(660, 0.07, 'triangle', 0.12);
}

/** A tile is unpicked. */
export function sfxUnpick() {
  ensureAudio();
  tone(420, 0.06, 'triangle', 0.08);
}

/** A word is cast: a rising three-note slash. */
export function sfxCast() {
  ensureAudio();
  tone(523, 0.09, 'square', 0.1);
  tone(659, 0.09, 'square', 0.1, 0.07);
  tone(880, 0.16, 'square', 0.12, 0.14);
}

/** A word is not in the list: a low dull buzz. */
export function sfxMiss() {
  ensureAudio();
  tone(160, 0.18, 'sawtooth', 0.1, 0, 110);
}

/** The monster lands its attack: a heavy thud. */
export function sfxMonsterHit() {
  ensureAudio();
  tone(90, 0.3, 'sine', 0.22, 0, 45);
  tone(55, 0.35, 'triangle', 0.16, 0.02, 30);
}

/** A monster falls: a short descending fanfare. */
export function sfxKill() {
  ensureAudio();
  tone(784, 0.1, 'triangle', 0.14);
  tone(988, 0.1, 'triangle', 0.14, 0.08);
  tone(1175, 0.22, 'triangle', 0.16, 0.16);
}

/** Coins change hands in the shop. */
export function sfxCoin() {
  ensureAudio();
  tone(1319, 0.07, 'sine', 0.12);
  tone(1760, 0.12, 'sine', 0.12, 0.06);
}

/** The run is won: a bright little victory run. */
export function sfxVictory() {
  ensureAudio();
  [523, 659, 784, 1047, 1319].forEach((freq, index) => {
    tone(freq, 0.18, 'triangle', 0.13, index * 0.1);
  });
}

/** The run is lost: two low notes. */
export function sfxDefeat() {
  ensureAudio();
  tone(330, 0.25, 'sine', 0.14, 0, 220);
  tone(220, 0.45, 'sine', 0.14, 0.2, 110);
}
