import type { MessageKey } from './en';

/** Rioplatense Spanish, with voseo. Same keys and `{placeholders}` as en.ts. */
export const es: Record<MessageKey, string> = {
  'settings.open': 'Configuración',
  'settings.title': 'Configuración',
  'settings.storage': 'La configuración se guarda en este navegador.',
  'settings.close': 'Cerrar',
  'settings.language': 'Idioma',
  'settings.language.help': 'El resto del sitio está en inglés.',
  'settings.theme': 'Tema',
  'settings.theme.system': 'Sistema',
  'settings.theme.light': 'Claro',
  'settings.theme.dark': 'Oscuro',
  'settings.motion': 'Movimiento',
  'settings.motion.system': 'Según el sistema',
  'settings.motion.reduce': 'Reducir',
  'settings.motion.help': 'Reducir apaga las animaciones y transiciones, igual que la opción del sistema.',

  'save.error.too-large': 'El archivo es demasiado grande para ser una partida del Modo Historia.',
  'save.error.not-json': 'El archivo no es un JSON válido.',
  'save.error.not-a-save': 'Este archivo no es una partida del Modo Historia.',
  'save.error.newer-version': 'Esta partida viene de una versión más nueva del sitio. Recargá la página y probá de nuevo.',
  'save.error.invalid': 'La partida está dañada ({detail}). Tu progreso no cambió.',
};
