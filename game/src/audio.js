// audio.js — all sound is synthesised in the browser with WebAudio: no audio
// files, no network, nothing to load. A short blip language: scan pings,
// mining ticks, coin chimes, alarms. Silent until the player first presses a
// key or clicks, as browsers require.

let ctx = null;
let muted = false;

function ensure() {
  if (ctx) return ctx;
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC();
  } catch {
    return null;
  }
  return ctx;
}

export function unlockAudio() {
  const c = ensure();
  if (c && c.state === 'suspended') c.resume().catch(() => {});
}

export function toggleMute() {
  muted = !muted;
  return muted;
}

export function isMuted() {
  return muted;
}

function blip(freq, dur, type, gain, when = 0) {
  if (muted) return;
  const c = ensure();
  if (!c) return;
  try {
    const t = c.currentTime + when;
    const osc = c.createOscillator();
    const g = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(c.destination);
    osc.start(t);
    osc.stop(t + dur + 0.02);
  } catch {
    // Audio is decoration: a failure never breaks the game.
  }
}

export const sfx = {
  thrust() {
    blip(70, 0.12, 'sawtooth', 0.03);
  },
  scanTick() {
    blip(880, 0.08, 'sine', 0.05);
  },
  scanDone() {
    blip(660, 0.12, 'sine', 0.07);
    blip(990, 0.18, 'sine', 0.07, 0.1);
  },
  mine() {
    blip(1320, 0.05, 'triangle', 0.04);
  },
  coin() {
    blip(1046, 0.1, 'sine', 0.06);
    blip(1568, 0.16, 'sine', 0.06, 0.08);
  },
  alarm() {
    blip(220, 0.2, 'square', 0.05);
    blip(180, 0.22, 'square', 0.05, 0.18);
  },
  jump() {
    blip(330, 0.3, 'sine', 0.06);
    blip(495, 0.35, 'sine', 0.05, 0.12);
    blip(740, 0.4, 'sine', 0.05, 0.24);
  },
  click() {
    blip(520, 0.05, 'sine', 0.04);
  },
};
