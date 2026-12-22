import { useCallback, useEffect, useState } from 'react';

const EVENT = 'as:session-flag';

/**
 * A boolean UI preference kept in sessionStorage for the current browser tab session. Every
 * component using the same key stays in step: setting it in one place updates the others.
 */
export function useSessionFlag(key: string, initial: boolean): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw === null ? initial : raw === '1';
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    const onChange = (e: Event) => {
      const { detail } = e as CustomEvent<{ key: string; value: boolean }>;
      if (detail.key === key) setValue(detail.value);
    };
    window.addEventListener(EVENT, onChange);
    return () => window.removeEventListener(EVENT, onChange);
  }, [key]);
  const set = useCallback((next: boolean) => {
    setValue(next);
    try { sessionStorage.setItem(key, next ? '1' : '0'); } catch { /* storage unavailable: keep in memory only */ }
    window.dispatchEvent(new CustomEvent(EVENT, { detail: { key, value: next } }));
  }, [key]);
  return [value, set];
}
