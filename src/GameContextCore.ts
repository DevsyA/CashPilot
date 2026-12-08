import { createContext } from 'react';
import type { Gender404, GameSession, GameVersion } from './types';

export interface NewSessionInit {
    gameVersion: GameVersion;
    profession: string;
    playerColor: string;
    /** только для Cashflow 404 */
    gender?: Gender404;
    /** заполняет отчёт из карточки профессии */
    apply?: (base: GameSession) => Partial<GameSession>;
}

export interface UndoState {
    id: number;
    label: string;
}

export type AnimationType = 'coins' | 'confetti' | 'shimmer' | 'vortex' | null;

export interface GameContextType {
    session: GameSession;
    sessions: GameSession[];
    /** undoLabel — это действие (сделка, продажа, удаление): после него появится плашка «Отменить» */
    updateSession: (updater: (prev: GameSession) => GameSession, undoLabel?: string) => void;
    switchSession: (id: string) => Promise<void>;
    createNewSession: (init?: NewSessionInit) => void;
    removeSession: (id: string) => Promise<void>;
    loadAllSessions: () => Promise<void>;
    animation: AnimationType;
    triggerAnimation: (type: AnimationType) => void;
    undo: UndoState | null;
    undoLast: () => void;
    dismissUndo: () => void;
}

export const GameContext = createContext<GameContextType | null>(null);
