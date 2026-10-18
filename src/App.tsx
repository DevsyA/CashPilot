import { useState, type CSSProperties } from 'react';
import { GameProvider } from './GameContext';
import { useGame } from './useGame';
import { ProfileScreen } from './screens/ProfileScreen';
import { BalanceScreen } from './screens/BalanceScreen';
import { AssetsScreen } from './screens/AssetsScreen';
import { OptionsScreen } from './screens/OptionsScreen';
import { FastTrackScreen } from './screens/FastTrackScreen';
import { CalculatorScreen } from './screens/CalculatorScreen';
import { InstallPrompt } from './InstallPrompt';
import { DiceRoller } from './DiceRoller';
import { Animations } from './Animations';
import { ConfirmDialogProvider } from './ConfirmDialog';
import './App.css';

type Tab = 'profile' | 'balance' | 'assets' | 'options' | 'calculator' | 'fasttrack';

function getAccentStyle(color: string): CSSProperties {
  if (!color) return {};
  const accent = color === '#111827' ? '#f8fafc' : color;
  return {
    '--accent': accent,
    '--accent-light': accent,
    '--accent-strong': accent,
    '--accent-soft': `color-mix(in srgb, ${accent} 14%, transparent)`,
    '--accent-glow': `color-mix(in srgb, ${accent} 24%, transparent)`,
    '--border-focus': `color-mix(in srgb, ${accent} 52%, transparent)`,
  } as CSSProperties;
}

function AppContent() {
  const { session, animation } = useGame();
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const is202 = session.gameVersion === '202';
  const isFastTrack = session.fastTrack?.active === true;

  const tabs: { id: Tab; icon: string; label: string; show: boolean }[] = [
    { id: 'profile', icon: '👤', label: 'Профиль', show: true },
    { id: 'balance', icon: '📊', label: 'Баланс', show: !isFastTrack },
    { id: 'assets', icon: '💎', label: 'Активы', show: !isFastTrack },
    { id: 'options', icon: '📋', label: '202', show: is202 && !isFastTrack },
    { id: 'calculator', icon: '🧮', label: 'Калькулятор', show: session.showCalculatorTab },
    { id: 'fasttrack', icon: '🏆', label: 'Дорожка', show: isFastTrack },
  ];

  const visibleTabs = tabs.filter(t => t.show);
  const effectiveActiveTab = visibleTabs.some(tab => tab.id === activeTab)
    ? activeTab
    : isFastTrack
      ? 'fasttrack'
      : 'profile';

  const renderScreen = () => {
    switch (effectiveActiveTab) {
      case 'profile': return <ProfileScreen />;
      case 'balance': return <BalanceScreen />;
      case 'assets': return <AssetsScreen />;
      case 'options': return <OptionsScreen />;
      case 'calculator': return <CalculatorScreen />;
      case 'fasttrack': return <FastTrackScreen />;
    }
  };

  return (
    <div className="app" style={session.usePlayerColorAccent ? getAccentStyle(session.profile.playerColor) : undefined}>
      <datalist id="asset-name-templates">
        <option value="MYT4U" />
        <option value="OK4U" />
        <option value="ON" />
        <option value="APP" />
        <option value="TSL" />
        <option value="VGC" />
        <option value="HGM" />
        <option value="TO" />
        <option value="TP" />
        <option value="NV" />
        <option value="NET" />
      </datalist>
      <InstallPrompt />
      <main className="app-main">
        {renderScreen()}
      </main>
      <DiceRoller />
      {animation && <Animations type={animation} />}
      <nav className="tab-bar">
        {visibleTabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-item ${effectiveActiveTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
          </button>
        ))}
      </nav>
    </div>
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
