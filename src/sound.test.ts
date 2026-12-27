import { afterEach, describe, expect, it, vi } from 'vitest';
import { CHARACTERS } from './data/story/characters';
import { SOUNDS, VOICES, getSoundMode, play, setSoundMode } from './sound';

describe('Story Mode sounds', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('are short, and every character has a voice', () => {
    for (const [name, notes] of Object.entries(SOUNDS)) for (const n of notes) expect(n.at + n.len, name).toBeLessThanOrEqual(1);
    expect(Object.keys(VOICES).sort()).toEqual(Object.keys(CHARACTERS).sort());
  });

  it('are on by default; off means no audio is created', () => {
    const made = vi.fn();
    vi.stubGlobal('AudioContext', class { constructor() { made(); throw new Error('no device'); } });
    expect(getSoundMode()).toBe('on');
    setSoundMode('off');
    play('pass');
    expect(made).not.toHaveBeenCalled();
    setSoundMode('on');
    // A browser that refuses audio does not break the game.
    expect(() => play('pass')).not.toThrow();
    expect(made).toHaveBeenCalledTimes(1);
  });
});
