import { useState, useEffect, useCallback, type ReactNode } from 'react';
import type { DiceAnimationStyle, GameSession, GameLogEntry, GameLogType, PersonalProperty404Asset, Whim404Asset } from './types';
import { createDefault303Data, createDefault404Data, createDefaultSession } from './types';
import { saveSession, loadSession, listSessions, deleteSession } from './db';
import { generateId } from './utils';
import { GameContext, type AnimationType, type NewSessionInit } from './GameContextCore';

const VALID_DICE_ANIMATIONS = ['classic', 'flip', 'shake', 'tumble', 'pulse', 'chaos'] as const;

function migrate404Property(rawProperty: unknown): PersonalProperty404Asset[] {
    if (Array.isArray(rawProperty)) return rawProperty as PersonalProperty404Asset[];
    if (!rawProperty || typeof rawProperty !== 'object') return [];
    const legacy = rawProperty as {
        apartments?: number;
        cars?: number;
        cottage?: boolean;
        yacht?: boolean;
        plane?: boolean;
    };
    const property: PersonalProperty404Asset[] = [];
    for (let index = 0; index < Math.max(0, legacy.apartments ?? 0); index += 1) {
        property.push({ id: generateId(), type: 'apartment', name: `Квартира ${index + 1}`, cost: 0 });
    }
    for (let index = 0; index < Math.max(0, legacy.cars ?? 0); index += 1) {
        property.push({ id: generateId(), type: 'car', name: `Автомобиль ${index + 1}`, cost: 0 });
    }
    if (legacy.cottage) property.push({ id: generateId(), type: 'cottage', name: 'Коттедж', cost: 0 });
    if (legacy.yacht) property.push({ id: generateId(), type: 'yacht', name: 'Яхта', cost: 0 });
    if (legacy.plane) property.push({ id: generateId(), type: 'plane', name: 'Самолет', cost: 0 });
    return property;
}

function migrate404Whims(rawWhims: unknown): Whim404Asset[] {
    if (Array.isArray(rawWhims)) return rawWhims as Whim404Asset[];
    if (typeof rawWhims !== 'number') return [];
    return Array.from({ length: Math.max(0, Math.min(8, rawWhims)) }, (_, index) => ({
        id: generateId(),
        name: `Причуда ${index + 1}`,
        cost: 0,
    }));
}

/** Migrate old sessions that lack new fields */
function migrateSession(s: GameSession): GameSession {
    const savedDiceAnimation = s.dice?.animation as string | undefined;
    const diceAnimation: DiceAnimationStyle = savedDiceAnimation === 'float' || savedDiceAnimation === 'skew' || savedDiceAnimation === 'zoom' || savedDiceAnimation === 'throw3d'
        ? 'classic'
        : VALID_DICE_ANIMATIONS.some(animation => animation === savedDiceAnimation)
            ? savedDiceAnimation as DiceAnimationStyle
            : 'classic';
    const legacy303 = s.game303 as typeof s.game303 & { debts?: { amount: number }[] } | undefined;

    return {
        ...s,
        gameVersionLocked: s.gameVersionLocked ?? false,
        profile: {
            name: s.profile?.name ?? '',
            profession: s.profile?.profession ?? '',
            playerColor: s.profile?.playerColor ?? '',
        },
        dice: {
            color: s.dice?.color ?? '#1d293b',
            animation: diceAnimation,
            showRatAnimation: s.dice?.showRatAnimation ?? true,
            soundEnabled: s.dice?.soundEnabled ?? false,
            voiceEnabled: s.dice?.voiceEnabled ?? false,
        },
        loanAmounts: s.loanAmounts ?? {
            homeMortgage: 0,
            schoolLoan: 0,
            carLoan: 0,
            creditCard: 0,
            retailDebt: 0,
            bankLoan: 0,
        },
        showCalculatorTab: s.showCalculatorTab ?? true,
        usePlayerColorAccent: s.usePlayerColorAccent ?? true,
        gameLog: s.gameLog ?? [],
        turnNumber: s.turnNumber ?? 1,
        fastTrack: s.fastTrack ?? null,
        game303: {
            ...createDefault303Data(),
            ...s.game303,
            expenses: {
                ...createDefault303Data().expenses,
                ...s.game303?.expenses,
            },
            stocks: s.game303?.stocks ?? [],
            realEstate: s.game303?.realEstate?.map(asset => ({
                ...asset,
                cost: asset.cost ?? (asset as typeof asset & { loanAmount?: number }).loanAmount ?? 0,
                downPayment: asset.downPayment ?? 0,
                loanPrincipal: asset.loanPrincipal ?? Math.max(0, (asset.cost ?? (asset as typeof asset & { loanAmount?: number }).loanAmount ?? 0) - (asset.downPayment ?? 0)),
            })) ?? [],
            business: s.game303?.business ?? [],
            cars: s.game303?.cars ?? [],
            land: s.game303?.land ?? [],
            personalDebt: s.game303?.personalDebt
                ?? legacy303?.debts?.reduce((sum, debt) => sum + debt.amount, 0)
                ?? 0,
        },
        game404: {
            ...createDefault404Data(),
            ...s.game404,
            expenses: {
                ...createDefault404Data().expenses,
                ...s.game404?.expenses,
            },
            property: migrate404Property(s.game404?.property),
            whims: migrate404Whims(s.game404?.whims),
            stocks: s.game404?.stocks ?? [],
            business: s.game404?.business ?? [],
        },
    };
}

export function GameProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<GameSession>(createDefaultSession);
    const [sessions, setSessions] = useState<GameSession[]>([]);
    const [initialized, setInitialized] = useState(false);
    const [animation, setAnimation] = useState<AnimationType>(null);

    useEffect(() => {
        (async () => {
            const all = await listSessions();
            setSessions(all);
            if (all.length > 0) {
                setSession(migrateSession(all[0]));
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
        if (s) setSession(migrateSession(s));
    }, []);

    const createNewSession = useCallback((init?: NewSessionInit) => {
        const base = createDefaultSession();
        const ns: GameSession = init
            ? {
                ...base,
                gameVersion: init.gameVersion,
                gameVersionLocked: init.gameVersion === '303' || init.gameVersion === '404',
                profile: { ...base.profile, profession: init.profession, playerColor: init.playerColor },
            }
            : base;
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
                setSession(migrateSession(all[0]));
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

    const addLogEntry = useCallback((entry: { type: GameLogType; message: string; details?: string; diceValues?: number[] }) => {
        setSession(prev => {
            const logEntry: GameLogEntry = {
                id: generateId(),
                timestamp: Date.now(),
                turnNumber: prev.turnNumber,
                isError: false,
                ...entry,
            };
            return {
                ...prev,
                gameLog: [logEntry, ...prev.gameLog],
                updatedAt: Date.now(),
            };
        });
    }, []);

    const toggleLogError = useCallback((logId: string) => {
        setSession(prev => ({
            ...prev,
            gameLog: prev.gameLog.map(e =>
                e.id === logId ? { ...e, isError: !e.isError } : e
            ),
            updatedAt: Date.now(),
        }));
    }, []);

    const triggerAnimation = useCallback((type: AnimationType) => {
        setAnimation(type);
        if (type) {
            setTimeout(() => setAnimation(null), type === 'confetti' ? 10000 : 3000);
        }
    }, []);

    if (!initialized) {
        return (
            <div className="app-loading">
                Загрузка...
            </div>
        );
    }

    return (
        <GameContext.Provider value={{
            session, sessions, updateSession, switchSession,
            createNewSession, removeSession, loadAllSessions,
            addLogEntry, toggleLogError,
            animation, triggerAnimation,
        }}>
            {children}
        </GameContext.Provider>
    );
}
