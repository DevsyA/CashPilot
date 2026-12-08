import { createContext } from 'react';
import type { Gender404, GameSession, GameVersion } from './types';

export interface NewSessionInit {
    gameVersion: GameVersion;
    profession: string;
    playerColor: string;
    /** только для Cashflow 404 */
    gender?: Gender404;
}

export type AnimationType = 'coins' | 'confetti' | 'shimmer' | 'vortex' | null;

export interface GameContextType {
    session: GameSession;
    sessions: GameSession[];
    updateSession: (updater: (prev: GameSession) => GameSession) => void;
    switchSession: (id: string) => Promise<void>;
    createNewSession: (init?: NewSessionInit) => void;
    removeSession: (id: string) => Promise<void>;
    loadAllSessions: () => Promise<void>;
    animation: AnimationType;
    triggerAnimation: (type: AnimationType) => void;
}

export const GameContext = createContext<GameContextType | null>(null);
