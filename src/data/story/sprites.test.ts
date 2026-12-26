import { describe, expect, it } from 'vitest';
import { CHARACTERS } from './characters';
import { SPRITES, spriteRects } from './sprites';

describe('character sprites', () => {
  it('exist for every character', () => {
    expect(Object.keys(SPRITES).sort()).toEqual(Object.keys(CHARACTERS).sort());
  });

  it.each(Object.entries(SPRITES))('%s is a 16 × 16 grid using only its palette', (_id, sprite) => {
    expect(sprite.rows).toHaveLength(16);
    for (const [i, row] of sprite.rows.entries()) {
      expect(row, `row ${i}`).toHaveLength(16);
      for (const ch of row) if (ch !== '.') expect(sprite.palette[ch], `row ${i}: '${ch}'`).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it('merges runs of one colour into one rectangle', () => {
    expect(spriteRects({ rows: ['.aab', 'bbb.'], palette: { a: '#111111', b: '#222222' } })).toEqual([
      { x: 1, y: 0, w: 2, fill: '#111111' },
      { x: 3, y: 0, w: 1, fill: '#222222' },
      { x: 0, y: 1, w: 3, fill: '#222222' },
    ]);
  });
});
