// ============================================================
// fina - Options stored in localStorage
//
// Written as an external store instead of reading localStorage in useEffect:
// reading in an effect causes a hydration mismatch (server and client render
// differently), and React 19 forbids setState directly in an effect.
//
// useSyncExternalStore handles both: the server uses the default, the client
// reads the real value right after hydration.
// ============================================================

import { BG_DARK, BG_LIGHT, createThemeStore, themeScript, type Theme } from '@/shared/theme/theme';

type Listener = () => void;

function makeFlagStore(key: string, fallback: boolean) {
  const listeners = new Set<Listener>();
  let cache: boolean | null = null;

  const read = (): boolean => {
    if (cache !== null) return cache;
    try {
      const raw = localStorage.getItem(key);
      cache = raw === null ? fallback : raw === '1';
    } catch {
      // Safari private mode blocks localStorage.
      cache = fallback;
    }
    return cache;
  };

  return {
    subscribe(fn: Listener) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get: read,
    getServer: () => fallback,
    set(next: boolean) {
      cache = next;
      try {
        localStorage.setItem(key, next ? '1' : '0');
      } catch {
        // ignore
      }
      listeners.forEach((fn) => fn());
    },
  };
}

/**
 * Stores a string for the SESSION.
 *
 * sessionStorage, not localStorage: switching tabs and back keeps your place,
 * but opening the app the next day starts fresh. Picking August today does
 * not mean you still want August next week.
 */
function makeValueStore(key: string) {
  const listeners = new Set<Listener>();
  let cache: string | null | undefined;

  const read = (): string | null => {
    if (cache !== undefined) return cache;
    try {
      cache = sessionStorage.getItem(key);
    } catch {
      cache = null;
    }
    return cache;
  };

  return {
    subscribe(fn: Listener) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    get: read,
    getServer: (): string | null => null,
    set(next: string | null) {
      cache = next;
      try {
        if (next === null) sessionStorage.removeItem(key);
        else sessionStorage.setItem(key, next);
      } catch {
        // ignore
      }
      listeners.forEach((fn) => fn());
    },
  };
}

/** The Funds section on the Log screen. Collapsed by default; stays open once opened. */
export const fundsOpenStore = makeFlagStore('fina.fundsOpen', false);

/**
 * The cycle being viewed in History.
 *
 * It used to be useState in HistoryView, so switching tabs and back made
 * React unmount the component and jump to the current month - studying
 * August, editing one row, and losing your place.
 */
export const historyCycleStore = makeValueStore('fina.historyCycle');

export { BG_DARK, BG_LIGHT, type Theme };
export const themeStore = createThemeStore('fina.theme');
export const THEME_SCRIPT = themeScript('fina.theme');
