/**
 * Story Mode sounds: a few short notes made in the browser with the Web Audio API, so there are no
 * sound files. They play only as a response to something the player does. On by default; the choice is
 * saved under `as.sound` and can be changed in Settings or with the button in Story Mode.
 */
import { useSyncExternalStore } from 'react';

export type SoundMode = 'on' | 'off';
export const SOUND_STORAGE_KEY = 'as.sound';

/** One note: frequency in Hz, start and length in seconds. */
export interface Note { hz: number; at: number; len: number }
export type SoundName = 'talk' | 'place' | 'connect' | 'pass' | 'fail' | 'rank';

const run = (len: number, ...hz: number[]): Note[] => hz.map((f, i) => ({ hz: f, at: i * len, len }));
export const SOUNDS: Record<SoundName, Note[]> = {
  talk: run(0.05, 1, 1.12), // multiplied by the speaker's pitch
  place: run(0.06, 392),
  connect: run(0.06, 523, 784),
  pass: run(0.1, 523, 659, 784, 1047),
  fail: run(0.16, 294, 220),
  rank: [...run(0.12, 523, 659, 784), { hz: 1047, at: 0.36, len: 0.4 }],
};

/** Each character talks at their own pitch, in Hz. */
export const VOICES: Record<string, number> = { ada: 440, nico: 523, marta: 370, rulo: 196, vale: 587, victor: 262 };

const VOLUME = 0.05;
const listeners = new Set<() => void>();
let context: AudioContext | null = null;
let memory: SoundMode | null = null;

export function getSoundMode(): SoundMode {
  if (memory) return memory;
  try {
    return localStorage.getItem(SOUND_STORAGE_KEY) === 'off' ? 'off' : 'on';
  } catch {
    return 'on';
  }
}

export function setSoundMode(mode: SoundMode) {
  memory = mode;
  try {
    localStorage.setItem(SOUND_STORAGE_KEY, mode);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  listeners.forEach((l) => l());
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useSoundMode(): SoundMode {
  return useSyncExternalStore(subscribe, getSoundMode, () => 'on');
}

/** Plays a sound, if sound is on and the browser allows it. Never throws: the game works without sound. */
export function play(name: SoundName, voice?: string) {
  if (getSoundMode() === 'off' || typeof AudioContext === 'undefined') return;
  try {
    context ??= new AudioContext();
    const ctx = context;
    if (ctx.state !== 'running') void ctx.resume().catch(() => {});
    const pitch = name === 'talk' ? VOICES[voice ?? ''] ?? 440 : 1;
    for (const { hz, at, len } of SOUNDS[name]) {
      const start = ctx.currentTime + at;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'square';
      osc.frequency.value = hz * pitch;
      gain.gain.setValueAtTime(VOLUME, start);
      gain.gain.exponentialRampToValueAtTime(0.0001, start + len); // fades out, so notes do not click
      osc.connect(gain).connect(ctx.destination);
      osc.start(start);
      osc.stop(start + len);
    }
  } catch {
    /* no audio device, or the browser refused */
  }
}
