import { useSyncExternalStore } from 'react';

/** Настройки устройства (не партии): живут в localStorage и общие для всех партий на этом телефоне или ПК. */

const listeners = new Set<() => void>();

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? fallback : JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function write<T>(key: string, value: T) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Приватный режим или переполнение: настройка просто не запомнится.
  }
  cache.delete(key);
  listeners.forEach(listener => listener());
}

// useSyncExternalStore требует стабильный снимок: кешируем разобранные значения.
const cache = new Map<string, unknown>();

function snapshot<T>(key: string, fallback: T): T {
  if (!cache.has(key)) cache.set(key, read(key, fallback));
  return cache.get(key) as T;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  const onStorage = () => { cache.clear(); listener(); };
  window.addEventListener('storage', onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener('storage', onStorage);
  };
}

export function usePref<T>(key: string, fallback: T): [T, (value: T) => void] {
  const value = useSyncExternalStore(subscribe, () => snapshot(key, fallback));
  return [value, (next: T) => write(key, next)];
}

export const getPref = <T,>(key: string, fallback: T) => snapshot(key, fallback);
export const setPref = <T,>(key: string, value: T) => write(key, value);

/* ---------- вибрация ---------- */

export const VIBRATION_KEY = 'cashpilot.vibration';

export const canVibrate = () => typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function';

/** Короткий отклик телефона. Ничего не делает на ПК, на iPhone и если вибрация выключена в настройках. */
export function vibrate(pattern: number | number[]) {
  if (!canVibrate() || !getPref(VIBRATION_KEY, true)) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Браузер может запретить вибрацию без жеста пользователя.
  }
}
