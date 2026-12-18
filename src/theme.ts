/**
 * Light / dark theme ("Paper + Forest" / "Dark Forest"). The CSS palette lives in
 * styles/index.css (light in @theme, `[data-theme='dark']` overrides it); `PALETTE` mirrors it
 * for code that needs concrete colour values (React Flow markers, Recharts, PNG export).
 *
 * index.html applies the theme before first paint: the saved choice if there is one, otherwise
 * the system preference (`prefers-color-scheme`). Without a saved choice the page keeps following
 * the system setting; choosing a theme in the UI saves it.
 */
import { useSyncExternalStore } from 'react';
import type { ComponentCategory } from './types';

export type Theme = 'dark' | 'light';
export const THEME_STORAGE_KEY = 'as.theme';

/** Component categories share six colours, by function rather than importance. */
export type CategoryGroup = 'source' | 'processing' | 'storage' | 'governance' | 'orchestration' | 'analytics';
export const CATEGORY_GROUP: Record<ComponentCategory, CategoryGroup> = {
  sources: 'source',
  ingestion: 'source',
  processing: 'processing',
  storage: 'storage',
  governance: 'governance',
  security: 'governance',
  network: 'governance',
  orchestration: 'orchestration',
  devops: 'orchestration',
  analytics: 'analytics',
  ai: 'analytics',
};
/** CSS variable for a category's colour (follows the active theme). */
export const categoryColor = (category: ComponentCategory) => `var(--color-cat-${CATEGORY_GROUP[category]})`;

export const PALETTE = {
  light: {
    ink: '#f0efe8', page: '#f8f7f2', panel: '#ffffff', raised: '#f0efe8', line: '#e2e1d9', fg: '#242b27', soft: '#626d65', muted: '#6a7268',
    primary: '#183c35', accent: '#d99b54', err: '#be4a3f', warn: '#94672b', rec: '#4c7396', ok: '#357c61',
    cat: { source: '#547fa5', processing: '#8271a6', storage: '#c58a3a', governance: '#398568', orchestration: '#b47760', analytics: '#4f8a70' },
    edge: { data: '#4f8a70', control: '#b47760', deploy: '#8271a6', other: '#a3a89f', invalid: '#c65d53' },
    edgeLabel: { text: '#242b27', bg: '#ffffff' },
    chart: ['#4f8a70', '#547fa5', '#c58a3a', '#8271a6', '#b47760', '#398568', '#d99b54', '#929990', '#183c35'],
  },
  dark: {
    ink: '#151c19', page: '#151c19', panel: '#1d2923', raised: '#26352d', line: '#35443a', fg: '#f0f2ec', soft: '#b4beb5', muted: '#829087',
    primary: '#8fbba2', accent: '#e4b477', err: '#e18a7f', warn: '#e4b477', rec: '#83acd0', ok: '#76b99a',
    cat: { source: '#83acd0', processing: '#b3a0d8', storage: '#e4b477', governance: '#76b99a', orchestration: '#d79c83', analytics: '#8fbba2' },
    edge: { data: '#8fbba2', control: '#d79c83', deploy: '#b3a0d8', other: '#5f6e64', invalid: '#e18a7f' },
    edgeLabel: { text: '#f0f2ec', bg: '#1d2923' },
    chart: ['#8fbba2', '#83acd0', '#e4b477', '#b3a0d8', '#d79c83', '#76b99a', '#6fad8b', '#829087', '#f0f2ec'],
  },
} as const;

export type Palette = (typeof PALETTE)[Theme];

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

export function getTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function savedTheme(): Theme | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'dark' || v === 'light' ? v : null;
  } catch {
    return null;
  }
}

export function setTheme(theme: Theme) {
  document.documentElement.dataset.theme = theme;
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  notify();
}

// Until the user picks a theme, follow changes to the system setting.
if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (savedTheme()) return;
    document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    notify();
  });
}

export function useTheme(): Theme {
  return useSyncExternalStore(
    (cb) => {
      listeners.add(cb);
      return () => listeners.delete(cb);
    },
    getTheme,
    () => 'light',
  );
}

export function usePalette(): Palette {
  return PALETTE[useTheme()];
}
