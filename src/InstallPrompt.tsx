import { useState } from 'react';
import { Sheet } from './ui';
import { setPref, usePref } from './prefs';
import {
  BANNER_SNOOZE_MS, INSTALL_BANNER_KEY, INSTALL_REMINDER_KEY, REMINDER_SNOOZE_MS, promptInstall, useInstall, type InstallMode,
} from './install';

/** Кнопка «Установить»: системное окно, если браузер умеет, иначе инструкция. */
function useInstallAction() {
  const { mode } = useInstall();
  const [helpOpen, setHelpOpen] = useState(false);
  const run = () => {
    if (mode === 'prompt') void promptInstall();
    else setHelpOpen(true);
  };
  const help = helpOpen ? <InstallHelpSheet mode={mode} onClose={() => setHelpOpen(false)} /> : null;
  return { mode, run, help, label: mode === 'prompt' ? 'Установить' : 'Как установить' };
}

/** Уведомление сверху при запуске: только на телефоне без установленной копии. «Не сейчас» прячет на 3 дня. */
export function InstallPrompt() {
  const { mode, run, help, label } = useInstallAction();
  const { installedNow } = useInstall();
  const [until] = usePref(INSTALL_BANNER_KEY, 0);
  const [thanksHidden, setThanksHidden] = useState(false);

  if (installedNow && !thanksHidden) {
    return (
      <div className="install-banner is-done" role="status">
        <div className="install-content">
          <AppGlyph />
          <div className="install-text">
            <strong>CashPilot установлен</strong>
            <span>Откройте его с главного экрана — работает и без интернета</span>
          </div>
        </div>
        <button type="button" className="btn-close-banner" onClick={() => setThanksHidden(true)} aria-label="Закрыть">✕</button>
      </div>
    );
  }

  if (mode === 'none' || Date.now() < until) return help;

  return (
    <>
      <div className="install-banner" role="region" aria-label="Установка приложения">
        <div className="install-content">
          <AppGlyph />
          <div className="install-text">
            <strong>Установите CashPilot</strong>
            <span>Иконка на главном экране, полный экран и игра без интернета</span>
          </div>
        </div>
        <div className="install-actions">
          <button type="button" className="btn btn-accent btn-sm" onClick={run}>{label}</button>
          <button
            type="button"
            className="btn-close-banner"
            onClick={() => setPref(INSTALL_BANNER_KEY, Date.now() + BANNER_SNOOZE_MS)}
            aria-label="Не сейчас"
            title="Не сейчас"
          >✕</button>
        </div>
      </div>
      {help}
    </>
  );
}

/** Напоминалка во вкладке «Игра». Живёт отдельно от уведомления: скрывается на неделю. */
export function InstallReminder() {
  const { mode, run, help, label } = useInstallAction();
  const [until] = usePref(INSTALL_REMINDER_KEY, 0);

  if (mode === 'none' || Date.now() < until) return help;

  return (
    <>
      <div className="install-reminder">
        <AppGlyph />
        <div className="ir-copy">
          <span className="ir-label">Приложение не установлено</span>
          <span className="ir-hint">
            {mode === 'ios'
              ? 'В Safari партия может стереться, если долго не заходить. С главного экрана данные держатся надёжнее.'
              : 'Установите на телефон: откроется с главного экрана и будет работать за столом без интернета.'}
          </span>
          <div className="ir-actions">
            <button type="button" className="btn btn-accent btn-sm" onClick={run}>{label}</button>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setPref(INSTALL_REMINDER_KEY, Date.now() + REMINDER_SNOOZE_MS)}>
              Скрыть на неделю
            </button>
          </div>
        </div>
      </div>
      {help}
    </>
  );
}

function InstallHelpSheet({ mode, onClose }: { mode: InstallMode; onClose: () => void }) {
  const steps = mode === 'ios'
    ? [
      <>Откройте эту страницу в <b>Safari</b>.</>,
      <>Нажмите <b>«Поделиться»</b> <ShareGlyph /> внизу экрана (на iPad — сверху).</>,
      <>Выберите <b>«На экран «Домой»»</b> и нажмите <b>«Добавить»</b>.</>,
    ]
    : [
      <>Откройте <b>меню браузера</b> — три точки <b>⋮</b> или <b>☰</b>.</>,
      <>Выберите <b>«Установить приложение»</b> или <b>«Добавить на главный экран»</b>.</>,
      <>Подтвердите — иконка CashPilot появится рядом с другими приложениями.</>,
    ];
  return (
    <Sheet
      title="Как установить"
      subtitle="Займёт десять секунд"
      onClose={onClose}
      footer={<button type="button" className="btn btn-accent" onClick={onClose}>Понятно</button>}
    >
      <ol className="install-steps">
        {steps.map((step, index) => <li key={index}>{step}</li>)}
      </ol>
      <p className="muted-line">После установки CashPilot открывается без адресной строки и работает без интернета. Партии остаются на этом телефоне.</p>
    </Sheet>
  );
}

function AppGlyph() {
  return <img className="install-icon" src="./icon-192.png" alt="" width={40} height={40} />;
}

function ShareGlyph() {
  return (
    <svg className="inline-glyph" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-label="значок «Поделиться»">
      <path d="M12 3v12M8 7l4-4 4 4M5 12v7a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-7" />
    </svg>
  );
}

