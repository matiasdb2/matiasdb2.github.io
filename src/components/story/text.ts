import type { Locale, Text } from '../../types/story';

/**
 * A Text in the active language. In dialogue, the player's name replaces "Ada" (the default
 * name), as the cast notes in LEVELS.md describe; "Ada Delta" as a full name is left alone.
 */
export function say(text: Text, locale: Locale, playerName = 'Ada'): string {
  const s = text[locale];
  return playerName === 'Ada' ? s : s.replace(/\bAda\b(?! Delta)/g, playerName);
}
