import { createContext, useContext } from 'react';

export type Tab = 'home' | 'statement' | 'assets' | 'options' | 'calculator' | 'fasttrack' | 'game';

/** Намерение, с которым открывается вкладка: например, сразу открыть форму добавления актива. */
export type NavIntent = 'add-asset' | null;

export interface NavContextValue {
  navigate: (tab: Tab, intent?: NavIntent) => void;
  intent: NavIntent;
  consumeIntent: () => void;
  openJournal: () => void;
}

export const NavContext = createContext<NavContextValue | null>(null);

export function useNav(): NavContextValue {
  const context = useContext(NavContext);
  if (!context) throw new Error('useNav must be used inside NavContext');
  return context;
}
