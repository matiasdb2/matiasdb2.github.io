/**
 * Character portraits as pixel grids: one string per row, one character per pixel, `.` for
 * transparent. Original art, drawn for this site. `spriteRects` turns a grid into SVG rectangles,
 * merging runs of the same colour so a 16 × 16 portrait is a few dozen elements.
 */

export interface Sprite {
  rows: string[];
  palette: Record<string, string>;
}

const FACE = { s: '#f1c27d', d: '#d9a066', e: '#1b1b1b', m: '#b5525c' };

export const SPRITES: Record<string, Sprite> = {
  // Short dark hair, teal jacket, laptop under one arm.
  ada: {
    palette: { ...FACE, h: '#2b2140', j: '#1f9e8f', k: '#157468', w: '#f4f4f4', l: '#9aa5b1', g: '#5c6773' },
    rows: [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '...hhhhhhhhhh...',
      '...hhssssssshh..',
      '...hsssssssssh..',
      '...hssesssessh..',
      '...hsssssssssh..',
      '....sssmmmsss...',
      '.....dsssssd....',
      '......dddd......',
      '...jjjjwwjjjj...',
      '..jjjjkwwkjjjj..',
      '..jjjjkwwkjjllll',
      '..jjjjkwwkjjgggg',
      '..jjjjkwwkjjjj..',
    ],
  },
  // Curly hair, cycling cap, grease on one cheek, orange apron.
  nico: {
    palette: { ...FACE, s: '#e0ac69', d: '#c68642', c: '#3a7bd5', b: '#2a5ca8', h: '#6b3e1f', g: '#4a4a4a', t: '#e8e8e8', k: '#8a4b0f', a: '#f28c28', A: '#c96a12' },
    rows: [
      '................',
      '.....cccccc.....',
      '....cccccccc....',
      '...ccccccccccbb.',
      '..hhhhhhhhhhhh..',
      '..hhsssssssssh..',
      '..hhssesssesshh.',
      '...hsgsssssssh..',
      '....sssmmmsss...',
      '.....dsssssd....',
      '......dddd......',
      '...ttkaaaaktt...',
      '..tttkaaaakttt..',
      '..ttaaaaaaaatt..',
      '..ttaaAAAAaatt..',
      '..ttaaaaaaaatt..',
    ],
  },
  // Glasses on a chain, grey bob, cardigan, calculator.
  marta: {
    palette: { ...FACE, s: '#f3d1b0', d: '#d8ad8a', h: '#b8b8c0', o: '#3a3a3a', L: '#d6e6f2', n: '#d4af37', c: '#7b5ea7', C: '#5e4583', w: '#f4f4f4', k: '#2f3640', y: '#9be39b' },
    rows: [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '...hhhhhhhhhh...',
      '...hhhhhhhhhhh..',
      '..hhsooosoooshh.',
      '..hhsLeLoLeLshh.',
      '..hhnsssssssnhh.',
      '..hhnssmmmssnhh.',
      '....ndsssssdn...',
      '.....nddddn.....',
      '...cccnwwnccc...',
      '..ccccCwwCcccc..',
      '..cckkkkwwCcccc.',
      '..cckyykwwCcccc.',
      '..cckkkkwwCcccc.',
    ],
  },
  // Shaved head (the nickname means "curl"), full beard, hi-vis vest over a dark shirt, clipboard.
  rulo: {
    palette: { ...FACE, s: '#c98f5f', d: '#a8713f', b: '#3b2a1e', v: '#d7e022', r: '#c4c9cf', u: '#2f4858', p: '#8a5a2b', w: '#f4f4f4', g: '#7a828a' },
    rows: [
      '................',
      '.....ssssss.....',
      '....ssssssss....',
      '...ssssssssss...',
      '...ssssssssss...',
      '...sbbssssbbs...',
      '..sssesssesssd..',
      '...ssssddssss...',
      '...bbbbbbbbbb...',
      '...bbbmmmmbbb...',
      '....bbbbbbbb....',
      '...uuubbbbuuu...',
      '..uvvvuuuuvvvu..',
      '..uvvvuuppggpp..',
      '..urrruupwwwwp..',
      '..uvvvuupwwwwp..',
    ],
  },
  // Long copper hair, headset with a microphone, green hoodie, phone in hand.
  vale: {
    palette: { ...FACE, s: '#f0c8a0', d: '#d3a077', h: '#b5532a', H: '#8f3d1c', o: '#2f3640', c: '#4c9a5b', C: '#377544', w: '#f4f4f4', p: '#22303c', q: '#7fd0ff' },
    rows: [
      '................',
      '.....oooooo.....',
      '....ohhhhhho....',
      '...ohhhhhhhho...',
      '...hhhssssshhh..',
      '..ohhsssssssho..',
      '..ohsesssesshoo.',
      '..ohsssssssshoo.',
      '..hhsssmmmssoh..',
      '..hHhdsssssoHh..',
      '..hHh.dddd.hHh..',
      '..hccccwwcccch..',
      '..ccccCwwCcccc..',
      '..cccccCCccppp..',
      '..cccccccccpqp..',
      '..cccccccccpqp..',
    ],
  },
  // White hair combed back, white moustache, dark suit with a burgundy tie, folder under one arm.
  victor: {
    palette: { ...FACE, s: '#e8bf98', d: '#c99b72', h: '#e6e6ea', H: '#c3c5cc', u: '#2b3448', U: '#1d2433', w: '#f4f4f4', t: '#8c2f39', f: '#c79a5b', F: '#a67c3f' },
    rows: [
      '................',
      '.....hhhhhh.....',
      '....hhhhhhhh....',
      '...hhhhhhhhhh...',
      '...hHssssssHh...',
      '...hssssssssh...',
      '...ssHssssHss...',
      '...ssesssesss...',
      '...ssssddssss...',
      '....shhhhhhs....',
      '.....ssmmss.....',
      '......dddd......',
      '...uuuwttwuuu...',
      '..uuuUwttwUfffff',
      '..uuuuUttUufffff',
      '..uuuuuUUuuFFFFF',
    ],
  },
};

export interface SpriteRect {
  x: number;
  y: number;
  w: number;
  fill: string;
}

/** One rectangle per horizontal run of a colour, one pixel tall. */
export function spriteRects(sprite: Sprite): SpriteRect[] {
  const rects: SpriteRect[] = [];
  sprite.rows.forEach((row, y) => {
    let x = 0;
    while (x < row.length) {
      const ch = row[x];
      let end = x + 1;
      while (end < row.length && row[end] === ch) end++;
      if (ch !== '.') rects.push({ x, y, w: end - x, fill: sprite.palette[ch] });
      x = end;
    }
  });
  return rects;
}
