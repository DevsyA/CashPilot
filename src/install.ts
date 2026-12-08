import { useSyncExternalStore } from 'react';

/**
 * Установка приложения на телефон.
 *
 * Событие beforeinstallprompt может прийти раньше, чем смонтируется React, поэтому ловим его
 * при загрузке модуля (он импортируется из main.tsx) и храним здесь.
 *
 * Режимы:
 * - 'prompt' — Chrome, Samsung Internet и другие Chromium на Android: системное окно установки по кнопке;
 * - 'ios'    — iPhone и iPad: установка только вручную через «Поделиться → На экран «Домой»»;
 * - 'manual' — прочие мобильные браузеры без события (Firefox): через меню браузера;
 * - 'none'   — ПК, уже установлено, открыто внутри APK или страница не по HTTPS (там офлайн не заработает).
 */

export type InstallMode = 'prompt' | 'ios' | 'manual' | 'none';

interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

type Snapshot = { mode: InstallMode; installedNow: boolean };

const listeners = new Set<() => void>();
let deferred: BeforeInstallPromptEvent | null = null;
let installedNow = false;
let current: Snapshot = { mode: 'none', installedNow: false };

function isStandalone() {
  if (typeof window === 'undefined') return true;
  const nav = navigator as Navigator & { standalone?: boolean };
  const cap = (window as Window & { Capacitor?: { isNativePlatform?: () => boolean } }).Capacitor;
  return ['standalone', 'fullscreen', 'minimal-ui'].some(mode => window.matchMedia(`(display-mode: ${mode})`).matches)
    || nav.standalone === true
    || cap?.isNativePlatform?.() === true;
}

function isIOS() {
  const ua = navigator.userAgent;
  // iPadOS притворяется Mac: отличаем по сенсорному экрану.
  return /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}

function isMobile() {
  return isIOS() || /Android|Mobile|Mobi/i.test(navigator.userAgent);
}

function computeMode(): InstallMode {
  if (installedNow || isStandalone() || !isMobile() || !window.isSecureContext) return 'none';
  if (deferred) return 'prompt';
  if (isIOS()) return 'ios';
  // Chromium присылает событие, только если приложение ещё не установлено. Нет события — значит, ставить нечего.
  if ('onbeforeinstallprompt' in window) return 'none';
  return 'manual';
}

function refresh() {
  const mode = computeMode();
  if (mode === current.mode && installedNow === current.installedNow) return;
  current = { mode, installedNow };
  listeners.forEach(listener => listener());
}

if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    deferred = event as BeforeInstallPromptEvent;
    refresh();
  });
  window.addEventListener('appinstalled', () => {
    deferred = null;
    installedNow = true;
    refresh();
  });
  window.matchMedia('(display-mode: standalone)').addEventListener('change', refresh);
  refresh();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function useInstall() {
  return useSyncExternalStore(subscribe, () => current);
}

/** Открывает системное окно установки. Возвращает true, если пользователь согласился. */
export async function promptInstall(): Promise<boolean> {
  const event = deferred;
  if (!event) return false;
  await event.prompt();
  const { outcome } = await event.userChoice;
  // Событие одноразовое: после ответа браузер пришлёт новое, если снова можно ставить.
  deferred = null;
  if (outcome === 'accepted') installedNow = true;
  refresh();
  return outcome === 'accepted';
}

/** Ключи «не сейчас» в localStorage: до какой метки времени не показывать. */
export const INSTALL_BANNER_KEY = 'cashpilot.install.bannerUntil';
export const INSTALL_REMINDER_KEY = 'cashpilot.install.reminderUntil';
export const BANNER_SNOOZE_MS = 3 * 24 * 60 * 60 * 1000;
export const REMINDER_SNOOZE_MS = 7 * 24 * 60 * 60 * 1000;
