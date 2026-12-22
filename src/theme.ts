/**
 * Light / dark theme ("Arctic Blueprint" / "Midnight Observatory"). The CSS palette lives in
 * styles/index.css (light in @theme, `[data-theme='dark']` overrides it); `PALETTE` mirrors it
 * for code that needs concrete colour values (React Flow markers, Recharts, PNG export).
 *
 * index.html applies the theme before first paint: the saved choice if there is one, otherwise
 * the system preference (`prefers-color-scheme`). The saved choice is a mode: `system`, `light`
 * or `dark`. In `system` mode the page follows the system setting and reacts to changes to it;
 * choosing Light or Dark saves that mode and stops following the system.
 */
import { useSyncExternalStore } from 'react';
import type { ComponentCategory } from './types';

export type Theme = 'light' | 'dark';
/** What the user chose: follow the system, or pin one theme. */
export type ThemeMode = 'system' | Theme;
export const THEME_STORAGE_KEY = 'as.theme';

/** Component categories share seven colours, by function rather than importance. */
export type CategoryGroup = 'source' | 'ingestion' | 'processing' | 'storage' | 'governance' | 'orchestration' | 'analytics';
export const CATEGORY_GROUP: Record<ComponentCategory, CategoryGroup> = {
  sources: 'source',
  ingestion: 'ingestion',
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
    ink: '#f8fafd', page: '#f5f7fa', panel: '#ffffff', raised: '#edf3fa', line: '#dce4ee', fg: '#172b4d', soft: '#506580', muted: '#5c6f86',
    primary: '#0067c0', accent: '#6554c0', err: '#c83545', warn: '#995c00', rec: '#0067c0', ok: '#16794b',
    cat: { source: '#526680', ingestion: '#0067c0', processing: '#6554c0', storage: '#007f83', governance: '#ac386b', orchestration: '#a55012', analytics: '#16794b' },
    edge: { data: '#0067c0', control: '#a55012', deploy: '#6554c0', other: '#647c99', invalid: '#c83545' },
    edgeLabel: { text: '#172b4d', bg: '#ffffff' },
    chart: ['#0067c0', '#007f83', '#6554c0', '#16794b', '#a55012', '#ac386b', '#526680', '#806000', '#8242b8'],
  },
  dark: {
    ink: '#0e1728', page: '#0b1120', panel: '#121e32', raised: '#1a2940', line: '#293b55', fg: '#e8eef8', soft: '#b0c0d7', muted: '#91a4bf',
    primary: '#60afff', accent: '#b5a0ff', err: '#ff818d', warn: '#f5bd60', rec: '#60afff', ok: '#4ed6a1',
    cat: { source: '#a1b4ce', ingestion: '#60afff', processing: '#b5a0ff', storage: '#43d4c5', governance: '#f38fb8', orchestration: '#f5ad66', analytics: '#4ed6a1' },
    edge: { data: '#60afff', control: '#f5ad66', deploy: '#b5a0ff', other: '#8299b9', invalid: '#ff818d' },
    edgeLabel: { text: '#e8eef8', bg: '#121e32' },
    chart: ['#60afff', '#43d4c5', '#b5a0ff', '#4ed6a1', '#f5ad66', '#f38fb8', '#a1b4ce', '#f5cd70', '#cd9dff'],
  },
} as const;

export type Palette = (typeof PALETTE)[Theme];

const listeners = new Set<() => void>();
const notify = () => listeners.forEach((l) => l());

function prefersDark(): boolean {
  return typeof window !== 'undefined' && !!window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
}

/** The theme a mode resolves to. Pure, so it can be tested without a browser. */
export function resolveTheme(mode: ThemeMode, systemPrefersDark: boolean): Theme {
  return mode === 'system' ? (systemPrefersDark ? 'dark' : 'light') : mode;
}

export function getTheme(): Theme {
  return typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light';
}

function savedMode(): ThemeMode | null {
  try {
    const v = localStorage.getItem(THEME_STORAGE_KEY);
    return v === 'dark' || v === 'light' || v === 'system' ? v : null;
  } catch {
    return null;
  }
}

/** The saved mode, or `system` when nothing was chosen yet. */
export function getThemeMode(): ThemeMode {
  return savedMode() ?? 'system';
}

export function setThemeMode(mode: ThemeMode) {
  document.documentElement.dataset.theme = resolveTheme(mode, prefersDark());
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  notify();
}

/** Pin one theme. Kept for callers that only offer light and dark. */
export function setTheme(theme: Theme) {
  setThemeMode(theme);
}

// In system mode, follow changes to the system setting. A pinned theme ignores them.
if (typeof window !== 'undefined' && window.matchMedia) {
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (getThemeMode() !== 'system') return;
    document.documentElement.dataset.theme = e.matches ? 'dark' : 'light';
    notify();
  });
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, getTheme, () => 'light');
}

export function useThemeMode(): ThemeMode {
  return useSyncExternalStore(subscribe, getThemeMode, () => 'system');
}

export function usePalette(): Palette {
  return PALETTE[useTheme()];
}
