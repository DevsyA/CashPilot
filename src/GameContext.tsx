import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import type { GameSession } from './types';
import { createDefaultSession } from './types';
import { saveSession, loadSession, listSessions, deleteSession } from './db';

interface GameContextType {
    session: GameSession;
    sessions: GameSession[];
    updateSession: (updater: (prev: GameSession) => GameSession) => void;
    switchSession: (id: string) => Promise<void>;
    createNewSession: () => void;
    removeSession: (id: string) => Promise<void>;
    loadAllSessions: () => Promise<void>;
}

const GameContext = createContext<GameContextType | null>(null);

export function useGame(): GameContextType {
    const ctx = useContext(GameContext);
    if (!ctx) throw new Error('useGame must be used within GameProvider');
    return ctx;
}

export function GameProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<GameSession>(createDefaultSession);
    const [sessions, setSessions] = useState<GameSession[]>([]);
    const [initialized, setInitialized] = useState(false);

    useEffect(() => {
        (async () => {
            const all = await listSessions();
            setSessions(all);
            if (all.length > 0) {
                setSession(all[0]);
            } else {
                const def = createDefaultSession();
                await saveSession(def);
                setSession(def);
                setSessions([def]);
            }
            setInitialized(true);
        })();
    }, []);

    // Auto-save (debounced)
    useEffect(() => {
        if (!initialized) return;
        const timer = setTimeout(() => {
            saveSession(session);
        }, 150);
        return () => clearTimeout(timer);
    }, [session, initialized]);

    const updateSession = useCallback((updater: (prev: GameSession) => GameSession) => {
        setSession(prev => {
            const next = updater(prev);
            next.updatedAt = Date.now();
            return next;
        });
    }, []);

    const switchSession = useCallback(async (id: string) => {
        const s = await loadSession(id);
        if (s) setSession(s);
    }, []);

    const createNewSession = useCallback(() => {
        const ns = createDefaultSession();
        setSession(ns);
        saveSession(ns).then(async () => {
            const all = await listSessions();
            setSessions(all);
        });
    }, []);

    const removeSession = useCallback(async (id: string) => {
        await deleteSession(id);
        const all = await listSessions();
        setSessions(all);
        if (session.id === id) {
            if (all.length > 0) {
                setSession(all[0]);
            } else {
                const def = createDefaultSession();
                await saveSession(def);
                setSession(def);
                setSessions([def]);
            }
        }
    }, [session.id]);

    const loadAllSessions = useCallback(async () => {
        const all = await listSessions();
        setSessions(all);
    }, []);

    if (!initialized) {
        return (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100vh', color: '#8888aa' }}>
                Загрузка...
            </div>
        );
    }

    return (
        <GameContext.Provider value={{ session, sessions, updateSession, switchSession, createNewSession, removeSession, loadAllSessions }}>
            {children}
        </GameContext.Provider>
    );
}
