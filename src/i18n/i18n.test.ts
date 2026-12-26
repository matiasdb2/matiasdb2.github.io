import { describe, expect, it } from 'vitest';
import { en } from './en';
import { es } from './es';
import { detectLocale, t } from './index';

const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();

describe('translations', () => {
  it('Spanish has exactly the English keys, none empty', () => {
    expect(Object.keys(es).sort()).toEqual(Object.keys(en).sort());
    for (const [key, text] of Object.entries({ ...en, ...es })) expect(text.trim(), key).not.toBe('');
    for (const key of Object.keys(en)) expect(es[key as keyof typeof en].trim(), key).not.toBe('');
  });

  it('both languages use the same placeholders', () => {
    for (const key of Object.keys(en) as (keyof typeof en)[]) expect(placeholders(es[key]), key).toEqual(placeholders(en[key]));
  });

  it('has a message for every save error code', () => {
    for (const code of ['too-large', 'not-json', 'not-a-save', 'newer-version', 'invalid']) expect(`save.error.${code}` in en, code).toBe(true);
  });
});

describe('t()', () => {
  it('fills placeholders and leaves unknown ones as written', () => {
    expect(t('en', 'save.error.invalid', { detail: 'levels.L01' })).toBe('The save file is damaged (levels.L01). Your progress was not changed.');
    expect(t('es', 'save.error.invalid')).toContain('{detail}');
    expect(t('es', 'settings.title')).toBe('Configuración');
  });
});

describe('detectLocale', () => {
  it('gives Spanish for es and es-*, English otherwise', () => {
    expect(detectLocale(['es-AR', 'en'])).toBe('es');
    expect(detectLocale(['es'])).toBe('es');
    expect(detectLocale(['ES-419'])).toBe('es');
    expect(detectLocale(['en-US', 'es-AR'])).toBe('en');
    expect(detectLocale(['pt-BR'])).toBe('en');
    expect(detectLocale(['estonian-ish'])).toBe('en');
    expect(detectLocale([])).toBe('en');
  });
});
