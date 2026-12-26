/**
 * Interface language for the translated parts of the site. No dependency: two message tables, a
 * `t()` helper and a `useLocale()` hook, built like src/theme.ts.
 *
 * The choice is saved under `as.lang`. Until the visitor picks one, the browser language decides
 * (`es-*` gives Spanish). Free Mode is English-only, so the choice does not change `<html lang>`:
 * translated parts carry their own `lang` attribute.
 */
import { useSyncExternalStore } from 'react';
import type { Locale } from '../types/story';
import { en, type MessageKey } from './en';
import { es } from './es';

export type { Locale, MessageKey };
export const LOCALE_STORAGE_KEY = 'as.lang';
export const LOCALES: Locale[] = ['en', 'es'];
/** Each language named in itself, as a language picker shows it. */
export const LOCALE_NAMES: Record<Locale, string> = { en: 'English', es: 'Español' };

const MESSAGES: Record<Locale, Record<MessageKey, string>> = { en, es };

/** The language a browser asks for. Pure. */
export function detectLocale(languages: readonly string[]): Locale {
  const first = languages.find(Boolean)?.toLowerCase() ?? '';
  return first === 'es' || first.startsWith('es-') ? 'es' : 'en';
}

/** Text for a key, with `{name}` placeholders filled from `vars`. */
export function t(locale: Locale, key: MessageKey, vars: Record<string, string | number> = {}): string {
  return MESSAGES[locale][key].replace(/\{(\w+)\}/g, (m, name: string) => (name in vars ? String(vars[name]) : m));
}

const listeners = new Set<() => void>();
/** The choice made on this page when storage is unavailable. */
let memoryLocale: Locale | null = null;

function savedLocale(): Locale | null {
  try {
    const v = localStorage.getItem(LOCALE_STORAGE_KEY);
    return v === 'en' || v === 'es' ? v : null;
  } catch {
    return null;
  }
}

export function getLocale(): Locale {
  if (typeof navigator === 'undefined') return 'en';
  return savedLocale() ?? detectLocale(navigator.languages?.length ? navigator.languages : [navigator.language]);
}

export function setLocale(locale: Locale) {
  try {
    localStorage.setItem(LOCALE_STORAGE_KEY, locale);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
    memoryLocale = locale;
  }
  listeners.forEach((l) => l());
}

const currentLocale = () => memoryLocale ?? getLocale();

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** The active language and a `t` bound to it. */
export function useLocale(): { locale: Locale; t: (key: MessageKey, vars?: Record<string, string | number>) => string } {
  const locale = useSyncExternalStore(subscribe, currentLocale, () => 'en' as Locale);
  return { locale, t: (key, vars) => t(locale, key, vars) };
}
