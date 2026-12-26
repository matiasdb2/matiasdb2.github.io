/**
 * English interface text for the translated parts of the site (Settings, and Story Mode later).
 * Free Mode stays English-only and keeps its text in its components. Keys are flat; `{name}`
 * marks a value filled in by `t()`. es.ts must have every key, or the build fails.
 */
export const en = {
  'settings.open': 'Settings',
  'settings.title': 'Settings',
  'settings.storage': 'Settings are saved in this browser.',
  'settings.close': 'Close',
  'settings.language': 'Language',
  'settings.language.help': 'The rest of the site is in English.',
  'settings.theme': 'Theme',
  'settings.theme.system': 'System',
  'settings.theme.light': 'Light',
  'settings.theme.dark': 'Dark',
  'settings.motion': 'Motion',
  'settings.motion.system': 'Follow the system',
  'settings.motion.reduce': 'Reduce',
  'settings.motion.help': 'Reduce turns off animations and transitions, the same as the system setting does.',

  'save.error.too-large': 'The file is too large to be a Story Mode save.',
  'save.error.not-json': 'The file is not valid JSON.',
  'save.error.not-a-save': 'This file is not a Story Mode save.',
  'save.error.newer-version': 'This save comes from a newer version of the site. Reload the page and try again.',
  'save.error.invalid': 'The save file is damaged ({detail}). Your progress was not changed.',
} as const;

export type MessageKey = keyof typeof en;
