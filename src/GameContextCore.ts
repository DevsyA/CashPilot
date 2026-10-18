import { createContext } from 'react';
import type { GameLogType, GameSession, GameVersion } from './types';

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
    addLogEntry: (entry: { type: GameLogType; message: string; details?: string; diceValues?: number[] }) => void;
    toggleLogError: (logId: string) => void;
    animation: AnimationType;
    triggerAnimation: (type: AnimationType) => void;
}

export const GameContext = createContext<GameContextType | null>(null);
