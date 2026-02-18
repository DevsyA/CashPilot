import { useState } from 'react';
import { GameProvider, useGame } from './GameContext';
import { ProfileScreen } from './screens/ProfileScreen';
import { BalanceScreen } from './screens/BalanceScreen';
import { AssetsScreen } from './screens/AssetsScreen';
import { LiabilitiesScreen } from './screens/LiabilitiesScreen';
import { OptionsScreen } from './screens/OptionsScreen';
import { InstallPrompt } from './InstallPrompt';
import { DiceRoller } from './DiceRoller';
import './App.css';

type Tab = 'profile' | 'balance' | 'assets' | 'liabilities' | 'options';

function AppContent() {
  const { session } = useGame();
  const [activeTab, setActiveTab] = useState<Tab>('profile');
  const is202 = session.gameVersion === '202';

  const tabs: { id: Tab; icon: string; label: string; show: boolean }[] = [
    { id: 'profile', icon: '👤', label: 'Профиль', show: true },
    { id: 'balance', icon: '📊', label: 'Баланс', show: true },
    { id: 'assets', icon: '💎', label: 'Активы', show: true },
    { id: 'liabilities', icon: '🏦', label: 'Пассивы', show: true },
    { id: 'options', icon: '📋', label: '202', show: is202 },
  ];

  const visibleTabs = tabs.filter(t => t.show);

  // If user switches from 202 to 101 while on options tab
  if (activeTab === 'options' && !is202) {
    setActiveTab('profile');
  }

  const renderScreen = () => {
    switch (activeTab) {
      case 'profile': return <ProfileScreen />;
      case 'balance': return <BalanceScreen />;
      case 'assets': return <AssetsScreen />;
      case 'liabilities': return <LiabilitiesScreen />;
      case 'options': return <OptionsScreen />;
    }
  };

  return (
    <div className="app">
      <InstallPrompt />
      <main className="app-main">
        {renderScreen()}
      </main>
      <DiceRoller />
      <nav className="tab-bar">
        {visibleTabs.map(tab => (
          <button
            key={tab.id}
            className={`tab-item ${activeTab === tab.id ? 'active' : ''}`}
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
      <AppContent />
    </GameProvider>
  );
}

export default App;
