import { useCallback, useState } from 'react';

/** A boolean UI preference kept in sessionStorage for the current browser tab session. */
export function useSessionFlag(key: string, initial: boolean): [boolean, (next: boolean) => void] {
  const [value, setValue] = useState(() => {
    try {
      const raw = sessionStorage.getItem(key);
      return raw === null ? initial : raw === '1';
    } catch {
      return initial;
    }
  });
  const set = useCallback((next: boolean) => {
    setValue(next);
    try { sessionStorage.setItem(key, next ? '1' : '0'); } catch { /* storage unavailable: keep in memory only */ }
  }, [key]);
  return [value, set];
}
