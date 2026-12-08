import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { GameProvider } from './GameContext';
import { useGame } from './useGame';
import { ReportScreen } from './screens/ReportScreen';
import { AssetsScreen } from './screens/AssetsScreen';
import { OptionsScreen } from './screens/OptionsScreen';
import { FastTrackScreen } from './screens/FastTrackScreen';
import { Calculator, CalculatorScreen } from './screens/CalculatorScreen';
import { GameScreen } from './screens/GameScreen';
import { InstallPrompt } from './InstallPrompt';
import { DiceRoller } from './DiceRoller';
import { Animations } from './Animations';
import { ConfirmDialogProvider } from './ConfirmDialog';
import { UndoToast } from './UndoToast';
import { HotkeysSheet } from './HotkeysSheet';
import { hasOpenLayer, isTyping } from './layers';
import { NavContext, type NavIntent, type Tab } from './nav';
import { DESKTOP_QUERY, SPLIT_QUERY, useMediaQuery } from './useMediaQuery';
import { AssetsIcon, BalanceIcon, CalculatorIcon, GameIcon, OptionsIcon, TrophyIcon } from './icons';
import './App.css';

/** Перекрашивает акцент интерфейса в цвет фишки (на корне — чтобы доставало и до выезжающих панелей). */
function useAccent(color: string, enabled: boolean) {
  useEffect(() => {
    const root = document.documentElement;
    const names = ['--accent', '--accent-light', '--accent-strong', '--accent-ink', '--accent-soft', '--accent-glow', '--border-focus'];
    names.forEach(name => root.style.removeProperty(name));
    if (!enabled || !color) return;
    const accent = color === '#111827' ? '#f8fafc' : color;
    const hex = accent.replace('#', '');
    const [r, g, b] = [0, 2, 4].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
    const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    const values = [
      accent,
      `color-mix(in srgb, ${accent} 70%, white)`,
      `color-mix(in srgb, ${accent} 70%, white)`,
      luminance > 0.55 ? '#14110a' : '#ffffff',
      `color-mix(in srgb, ${accent} 14%, transparent)`,
      `color-mix(in srgb, ${accent} 26%, transparent)`,
      `color-mix(in srgb, ${accent} 60%, transparent)`,
    ];
    names.forEach((name, index) => root.style.setProperty(name, values[index]));
  }, [color, enabled]);
}

function AppContent() {
  const { session, animation, undo, undoLast } = useGame();
  const [activeTab, setActiveTab] = useState<Tab>('statement');
  const [intent, setIntent] = useState<NavIntent>(null);
  const [calcOpen, setCalcOpen] = useState(false);
  const [hotkeysOpen, setHotkeysOpen] = useState(false);
  const calcInput = useRef<HTMLInputElement>(null);
  const mainRef = useRef<HTMLElement>(null);
  const scrollByTab = useRef<Partial<Record<Tab, number>>>({});
  const split = useMediaQuery(SPLIT_QUERY);
  const desktop = useMediaQuery(DESKTOP_QUERY);
  const isFastTrack = session.fastTrack?.active === true;
  useAccent(session.profile.playerColor, session.usePlayerColorAccent);

  const tabs: { id: Tab; icon: ReactNode; label: string; show: boolean }[] = [
    { id: 'game', icon: <GameIcon />, label: 'Игра', show: true },
    { id: 'fasttrack', icon: <TrophyIcon />, label: 'Дорожка', show: isFastTrack },
    { id: 'statement', icon: <BalanceIcon />, label: split ? 'Отчёт и активы' : 'Отчёт', show: !isFastTrack },
    { id: 'assets', icon: <AssetsIcon />, label: 'Активы', show: !isFastTrack && !split },
    { id: 'options', icon: <OptionsIcon />, label: 'Опционы', show: session.gameVersion === '202' && !isFastTrack },
    { id: 'calculator', icon: <CalculatorIcon />, label: 'Счёт', show: session.showCalculatorTab && !desktop },
  ];
  const visibleTabs = tabs.filter(tab => tab.show);
  // На широком экране «Активы» живут справа от отчёта.
  const wanted: Tab = split && activeTab === 'assets' ? 'statement' : activeTab;
  const current: Tab = visibleTabs.some(tab => tab.id === wanted) ? wanted : isFastTrack ? 'fasttrack' : 'statement';

  // Открытые вкладки остаются смонтированными (скрытыми): ввод, раздел и история калькулятора не сбрасываются.
  const [visited, setVisited] = useState<{ sessionId: string; tabs: Tab[] }>({ sessionId: session.id, tabs: [current] });
  const visitedTabs = visited.sessionId === session.id ? visited.tabs : [current];
  if (visited.sessionId !== session.id || !visited.tabs.includes(current)) {
    setVisited({ sessionId: session.id, tabs: visitedTabs.includes(current) ? visitedTabs : [...visitedTabs, current] });
  }

  const navigate = useCallback((tab: Tab, nextIntent: NavIntent = null) => {
    if (mainRef.current) scrollByTab.current[current] = mainRef.current.scrollTop;
    setActiveTab(tab);
    setIntent(nextIntent);
  }, [current]);

  // Каждая вкладка помнит свою прокрутку.
  useLayoutEffect(() => {
    mainRef.current?.scrollTo({ top: scrollByTab.current[current] ?? 0 });
  }, [current]);

  const nav = useMemo(() => ({
    navigate,
    intent,
    consumeIntent: () => setIntent(null),
  }), [navigate, intent]);

  const toggleCalculator = useCallback(() => {
    if (!desktop) {
      if (session.showCalculatorTab) navigate('calculator');
      return;
    }
    setCalcOpen(open => !open);
  }, [desktop, navigate, session.showCalculatorTab]);

  useEffect(() => {
    if (calcOpen) {
      calcInput.current?.focus();
      return;
    }
    // Скрытая панель не должна держать фокус, иначе горячие клавиши решат, что пользователь печатает.
    const focused = document.activeElement;
    if (focused instanceof HTMLElement && focused.closest('.calc-float')) focused.blur();
  }, [calcOpen]);

  /* ---------- горячие клавиши ---------- */
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.defaultPrevented || event.repeat) return;
      if ((event.ctrlKey || event.metaKey) && !event.shiftKey && event.code === 'KeyZ') {
        if (isTyping(event.target) || hasOpenLayer() || !undo) return;
        event.preventDefault();
        undoLast();
        return;
      }
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.key === 'Escape' && calcOpen && !hasOpenLayer()) {
        setCalcOpen(false);
        return;
      }
      if (isTyping(event.target) || hasOpenLayer()) return;
      const digit = /^Digit([1-9])$/.exec(event.code);
      if (digit) {
        const tab = visibleTabs[Number(digit[1]) - 1];
        if (tab) { event.preventDefault(); navigate(tab.id); }
        return;
      }
      if (event.code === 'KeyN' && !isFastTrack) { event.preventDefault(); navigate('assets', 'add-asset'); return; }
      if (event.code === 'KeyC') { event.preventDefault(); toggleCalculator(); return; }
      if (event.code === 'KeyH' || event.key === '?') { event.preventDefault(); setHotkeysOpen(true); }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [calcOpen, isFastTrack, navigate, toggleCalculator, undo, undoLast, visibleTabs]);

  const screens: Record<Tab, ReactNode> = {
    statement: split
      ? <div className="split-view"><ReportScreen /><AssetsScreen /></div>
      : <ReportScreen />,
    assets: <AssetsScreen />,
    options: <OptionsScreen />,
    calculator: <CalculatorScreen />,
    fasttrack: <FastTrackScreen />,
    game: <GameScreen onShowHotkeys={desktop ? () => setHotkeysOpen(true) : undefined} />,
  };

  return (
    <NavContext.Provider value={nav}>
      <div className="app">
        <datalist id="asset-name-templates">
          {['MYT4U', 'OK4U', 'ON', 'APP', 'TSL', 'VGC', 'HGM', 'TO', 'TP', 'NV', 'NET'].map(name => <option key={name} value={name} />)}
        </datalist>
        <InstallPrompt />
        <main className="app-main" ref={mainRef} key={session.id}>
          {visitedTabs.filter(tab => visibleTabs.some(item => item.id === tab)).map(tab => (
            <div key={tab} className="tab-pane" hidden={tab !== current}>
              {screens[tab]}
            </div>
          ))}
        </main>
        <DiceRoller />
        {desktop && (
          <div className="calc-float" hidden={!calcOpen} role="dialog" aria-label="Калькулятор">
            <div className="calc-float-head">
              <h3>Калькулятор</h3>
              <button type="button" className="icon-btn" onClick={() => setCalcOpen(false)} aria-label="Закрыть калькулятор">✕</button>
            </div>
            <Calculator inputRef={calcInput} />
          </div>
        )}
        <UndoToast />
        {animation && <Animations type={animation} />}
        {hotkeysOpen && <HotkeysSheet onClose={() => setHotkeysOpen(false)} />}
        <nav className="tab-bar" aria-label="Разделы">
          <div className="brand" aria-hidden="true">
            <span className="brand-mark">$</span>
            <span className="brand-name">CashPilot</span>
          </div>
          {visibleTabs.map(tab => (
            <button
              key={tab.id}
              type="button"
              className={`tab-item ${current === tab.id ? 'active' : ''}`}
              onClick={() => navigate(tab.id)}
              aria-current={current === tab.id ? 'page' : undefined}
            >
              <span className="tab-icon">{tab.icon}</span>
              <span className="tab-label">{tab.label}</span>
            </button>
          ))}
          {desktop && session.showCalculatorTab && (
            <button
              type="button"
              className={`tab-item tab-calc ${calcOpen ? 'active' : ''}`}
              onClick={toggleCalculator}
              aria-expanded={calcOpen}
              title="Калькулятор (C)"
            >
              <span className="tab-icon"><CalculatorIcon /></span>
              <span className="tab-label">Калькулятор</span>
            </button>
          )}
        </nav>
      </div>
    </NavContext.Provider>
  );
}

function App() {
  return (
    <GameProvider>
      <ConfirmDialogProvider>
        <AppContent />
      </ConfirmDialogProvider>
    </GameProvider>
  );
}

export default App;
