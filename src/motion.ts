/**
 * Reduced motion. By default the site follows the system setting (`prefers-reduced-motion`, in
 * styles/index.css); choosing Reduce applies the same CSS rules whatever the system says.
 * The choice is saved under `as.motion` and applied before first paint (index.html) as
 * `<html data-motion="reduce">`.
 */
import { useSyncExternalStore } from 'react';

export type MotionMode = 'system' | 'reduce';
export const MOTION_STORAGE_KEY = 'as.motion';

const listeners = new Set<() => void>();

export function getMotionMode(): MotionMode {
  if (typeof document !== 'undefined' && document.documentElement.dataset.motion === 'reduce') return 'reduce';
  return 'system';
}

export function setMotionMode(mode: MotionMode) {
  if (mode === 'reduce') document.documentElement.dataset.motion = 'reduce';
  else delete document.documentElement.dataset.motion;
  try {
    localStorage.setItem(MOTION_STORAGE_KEY, mode);
  } catch {
    /* storage unavailable: the choice lasts for this page only */
  }
  listeners.forEach((l) => l());
}

/** Whether movement should be left out, by the setting here or by the system's. For motion that CSS does not control. */
export function reducedMotion(): boolean {
  return getMotionMode() === 'reduce' || (typeof matchMedia !== 'undefined' && matchMedia('(prefers-reduced-motion: reduce)').matches);
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

export function useMotionMode(): MotionMode {
  return useSyncExternalStore(subscribe, getMotionMode, () => 'system');
}
