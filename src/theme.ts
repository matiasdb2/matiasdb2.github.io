/**
 * Light / dark theme. The CSS palette lives in styles/index.css (`[data-theme='light']`
 * overrides the @theme tokens); `PALETTE` mirrors it for code that needs concrete colour
 * values (React Flow markers, Recharts, PNG export). index.html applies the saved theme
 * before first paint to avoid a flash.
 */
import { useSyncExternalStore } from 'react';

export type Theme = 'dark' | 'light';
export const THEME_STORAGE_KEY = 'as.theme';

export const PALETTE = {
  dark: {
    ink: '#0a0d13', panel: '#121822', raised: '#18202c', line: '#232c3a', fg: '#e7eaf0', soft: '#b6bdc9', muted: '#7d8696',
    accent: '#c5f04a', azure: '#4aa3ff', databricks: '#ff5f46', err: '#f26d78', warn: '#f3b54a', rec: '#82a8ff', ok: '#3fd5b0',
    edge: { data: '#c5f04a', control: '#82a8ff', deploy: '#b48cff', other: '#5d6a7e', invalid: '#f26d78' },
    edgeLabel: { text: '#e6e9ef', bg: '#11151c' },
    chart: ['#c5f04a', '#4aa3ff', '#ff5f46', '#82a8ff', '#3fd5b0', '#f3b54a', '#b48cff', '#7d8696', '#e7eaf0'],
  },
  light: {
    ink: '#f3f1ec', panel: '#ffffff', raised: '#f1eee8', line: '#e2ddd4', fg: '#161b22', soft: '#3f4752', muted: '#6b7380',
    accent: '#4d7c0f', azure: '#1f6fd1', databricks: '#dc4a2f', err: '#cf3a48', warn: '#b26b00', rec: '#3b62d6', ok: '#13866a',
    edge: { data: '#5b8c12', control: '#3b62d6', deploy: '#7c4ddb', other: '#8a929e', invalid: '#cf3a48' },
    edgeLabel: { text: '#161b22', bg: '#ffffff' },
    chart: ['#5b8c12', '#1f6fd1', '#dc4a2f', '#3b62d6', '#13866a', '#b26b00', '#7c4ddb', '#6b7380', '#161b22'],
  },
} as const;

export type Palette = (typeof PALETTE)[Theme];

const listeners = new Set<() => void>();

export function getTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  listeners.forEach((l) => l());
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getTheme,
    () => 'dark',
  );
}

export function usePalette(): Palette {
  return PALETTE[useTheme()];
}
