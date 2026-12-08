import { useSyncExternalStore } from 'react';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    listener => {
      const list = window.matchMedia(query);
      list.addEventListener('change', listener);
      return () => list.removeEventListener('change', listener);
    },
    () => window.matchMedia(query).matches,
  );
}

/** Отчёт и активы рядом: хватает места на две полноценные колонки. */
export const SPLIT_QUERY = '(min-width: 1500px)';
/** ПК: калькулятор во всплывающей панели вместо вкладки. */
export const DESKTOP_QUERY = '(min-width: 1024px)';
