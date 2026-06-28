import { createAudioPlayer, setAudioModeAsync, type AudioPlayer, type AudioMode } from 'expo-audio';

// Soundtrack-preview playback, ported from the web app's audio engine.
// One player at a time; fade in on play, hard-stop + dispose on swap.

let current: AudioPlayer | null = null;
let fadeTimer: ReturnType<typeof setInterval> | null = null;
let muted = false;
let configured = false;

const TARGET_VOLUME = 0.4;

async function ensureConfigured() {
  if (configured) return;
  configured = true;
  try {
    await setAudioModeAsync({
      playsInSilentMode: true,
      interruptionMode: 'mixWithOthers',
      allowsRecording: false,
      shouldPlayInBackground: false,
      shouldRouteThroughEarpiece: false,
    } as AudioMode);
  } catch {
    // non-fatal
  }
}

function clearFade() {
  if (fadeTimer) {
    clearInterval(fadeTimer);
    fadeTimer = null;
  }
}

function disposeCurrent() {
  clearFade();
  if (current) {
    try {
      current.pause();
    } catch {}
    try {
      current.remove();
    } catch {}
    current = null;
  }
}

export function setMuted(value: boolean) {
  muted = value;
  if (current) {
    try {
      current.volume = muted ? 0 : TARGET_VOLUME;
    } catch {}
  }
}

export function isMuted() {
  return muted;
}

export function stopPreview() {
  disposeCurrent();
}

// Returns true if playback actually started (used to drive the music-bar UI).
export async function playPreview(url: string | null): Promise<boolean> {
  disposeCurrent();
  if (!url) return false;
  await ensureConfigured();

  try {
    const player = createAudioPlayer({ uri: url });
    current = player;
    player.volume = 0;
    player.play();

    if (muted) {
      player.volume = 0;
      return true;
    }

    // fade 0 -> TARGET over ~1s
    const steps = 15;
    const dur = 1000;
    const delta = TARGET_VOLUME / steps;
    let step = 0;
    clearFade();
    fadeTimer = setInterval(() => {
      if (player !== current) {
        clearFade();
        return;
      }
      step++;
      try {
        player.volume = Math.min(TARGET_VOLUME, delta * step);
      } catch {}
      if (step >= steps) clearFade();
    }, dur / steps);

    return true;
  } catch {
    current = null;
    return false;
  }
}
