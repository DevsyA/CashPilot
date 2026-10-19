import { createContext } from 'react';
import type { GameSession, GameVersion } from './types';

export interface NewSessionInit {
    gameVersion: GameVersion;
    profession: string;
    playerColor: string;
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
