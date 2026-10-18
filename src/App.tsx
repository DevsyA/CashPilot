import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { GameProvider } from './GameContext';
import { useGame } from './useGame';
import { HomeScreen } from './screens/HomeScreen';
import { BalanceScreen } from './screens/BalanceScreen';
import { AssetsScreen } from './screens/AssetsScreen';
import { OptionsScreen } from './screens/OptionsScreen';
import { FastTrackScreen } from './screens/FastTrackScreen';
import { CalculatorScreen } from './screens/CalculatorScreen';
import { GameScreen } from './screens/GameScreen';
import { JournalSheet } from './screens/JournalSheet';
import { InstallPrompt } from './InstallPrompt';
import { DiceRoller } from './DiceRoller';
import { Animations } from './Animations';
import { ConfirmDialogProvider } from './ConfirmDialog';
import { NavContext, type NavIntent, type Tab } from './nav';
import { AssetsIcon, BalanceIcon, CalculatorIcon, GameIcon, HomeIcon, OptionsIcon, TrophyIcon } from './icons';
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
  const { session, animation } = useGame();
  const [activeTab, setActiveTab] = useState<Tab>('home');
  const [intent, setIntent] = useState<NavIntent>(null);
  const [journalOpen, setJournalOpen] = useState(false);
  const isFastTrack = session.fastTrack?.active === true;
  useAccent(session.profile.playerColor, session.usePlayerColorAccent);

  const tabs: { id: Tab; icon: ReactNode; label: string; show: boolean }[] = [
    { id: 'home', icon: <HomeIcon />, label: 'Сводка', show: !isFastTrack },
    { id: 'fasttrack', icon: <TrophyIcon />, label: 'Дорожка', show: isFastTrack },
    { id: 'statement', icon: <BalanceIcon />, label: 'Отчёт', show: !isFastTrack },
    { id: 'assets', icon: <AssetsIcon />, label: 'Активы', show: !isFastTrack },
    { id: 'options', icon: <OptionsIcon />, label: 'Опционы', show: session.gameVersion === '202' && !isFastTrack },
    { id: 'calculator', icon: <CalculatorIcon />, label: 'Счёт', show: session.showCalculatorTab },
    { id: 'game', icon: <GameIcon />, label: 'Игра', show: true },
  ];
  const visibleTabs = tabs.filter(tab => tab.show);
  const current: Tab = visibleTabs.some(tab => tab.id === activeTab) ? activeTab : isFastTrack ? 'fasttrack' : 'home';

  const navigate = useCallback((tab: Tab, nextIntent: NavIntent = null) => {
    setActiveTab(tab);
    setIntent(nextIntent);
    document.querySelector('.app-main')?.scrollTo({ top: 0 });
  }, []);

  const nav = useMemo(() => ({
    navigate,
    intent,
    consumeIntent: () => setIntent(null),
    openJournal: () => setJournalOpen(true),
  }), [navigate, intent]);

  const screens: Record<Tab, ReactNode> = {
    home: <HomeScreen />,
    statement: <BalanceScreen />,
    assets: <AssetsScreen />,
    options: <OptionsScreen />,
    calculator: <CalculatorScreen />,
    fasttrack: <FastTrackScreen />,
    game: <GameScreen />,
  };

  return (
    <NavContext.Provider value={nav}>
      <div className="app">
        <datalist id="asset-name-templates">
          {['MYT4U', 'OK4U', 'ON', 'APP', 'TSL', 'VGC', 'HGM', 'TO', 'TP', 'NV', 'NET'].map(name => <option key={name} value={name} />)}
        </datalist>
        <InstallPrompt />
        <main className="app-main" key={`${session.id}-${current}`}>
          {screens[current]}
        </main>
        <DiceRoller />
        {animation && <Animations type={animation} />}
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
        </nav>
        {journalOpen && <JournalSheet onClose={() => setJournalOpen(false)} />}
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
