import { useState, useEffect, useCallback, useRef, type ReactNode } from 'react';
import type { DiceAnimationStyle, GameSession, PersonalProperty404Asset, Whim404Asset } from './types';
import { calc404PassiveIncome, createDefault303Data, createDefault404Data, createDefaultSession, createDefaultStats } from './types';
import { saveSession, loadSession, listSessions, deleteSession } from './db';
import { generateId } from './utils';
import { getFinanceSummary } from './finance';
import { mergeDuplicateStocks } from './stocks';
import { vibrate } from './prefs';
import { GameContext, type AnimationType, type NewSessionInit, type UndoState } from './GameContextCore';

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

/** Раньше внешний круг 404 открывался сам: квартира, машина и $50 000 пассивного дохода. */
function wasOn404OuterCircle(raw: GameSession['game404'] | undefined): boolean {
    if (!raw) return false;
    const property = migrate404Property(raw.property);
    const passive = calc404PassiveIncome({ ...createDefault404Data(), ...raw, property, stocks: raw.stocks ?? [], business: raw.business ?? [] });
    return property.some(p => p.type === 'apartment') && property.some(p => p.type === 'car') && passive >= 50000;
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

    const rest = { ...s } as GameSession & { gameLog?: unknown };
    delete rest.gameLog;

    return {
        ...rest,
        gameVersionLocked: s.gameVersionLocked ?? false,
        profile: {
            name: s.profile?.name ?? '',
            profession: s.profile?.profession ?? '',
            playerColor: s.profile?.playerColor ?? '',
        },
        dice: {
            color: s.dice?.color ?? '#1d293b',
            animation: diceAnimation,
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
        turnNumber: s.turnNumber ?? 1,
        assets: {
            stocks: mergeDuplicateStocks(s.assets?.stocks ?? []),
            realEstate: s.assets?.realEstate ?? [],
            business: s.assets?.business ?? [],
        },
        history: s.history ?? [],
        stats: { ...createDefaultStats(), ...s.stats },
        wonAt: s.wonAt ?? null,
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
            onOuterCircle: s.game404?.onOuterCircle ?? wasOn404OuterCircle(s.game404),
        },
    };
}

/** После сделки — точка на графике пассивного дохода и +1 к счётчику сделок. */
function recordDeal(prev: GameSession, next: GameSession): GameSession {
    const before = getFinanceSummary(prev);
    const after = getFinanceSummary(next);
    const history = next.history.length > 0
        ? next.history
        : [{ at: prev.createdAt, passive: before.passiveIncome, cashflow: before.cashflow }];
    const last = history[history.length - 1];
    const changed = last.passive !== after.passiveIncome || last.cashflow !== after.cashflow;
    return {
        ...next,
        history: changed ? [...history, { at: Date.now(), passive: after.passiveIncome, cashflow: after.cashflow }].slice(-300) : history,
        stats: { ...next.stats, deals: next.stats.deals + 1 },
    };
}

export function GameProvider({ children }: { children: ReactNode }) {
    const [session, setSession] = useState<GameSession>(createDefaultSession);
    const [sessions, setSessions] = useState<GameSession[]>([]);
    const [initialized, setInitialized] = useState(false);
    const [animation, setAnimation] = useState<AnimationType>(null);
    const [undo, setUndo] = useState<UndoState | null>(null);
    const sessionRef = useRef(session);
    const undoSeq = useRef(0);
    const restoreRef = useRef<(() => void) | null>(null);

    useEffect(() => {
        sessionRef.current = session;
    }, [session]);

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

    const offerUndo = useCallback((label: string, restore: () => void) => {
        undoSeq.current += 1;
        restoreRef.current = restore;
        setUndo({ id: undoSeq.current, label });
    }, []);

    const dismissUndo = useCallback(() => {
        restoreRef.current = null;
        setUndo(null);
    }, []);

    const updateSession = useCallback((updater: (prev: GameSession) => GameSession, undoLabel?: string) => {
        if (undoLabel) {
            // Снимок до действия: если действие делает несколько обновлений подряд, откатываются все.
            const snapshot = sessionRef.current;
            offerUndo(undoLabel, () => setSession(current => current.id === snapshot.id
                ? { ...snapshot, stats: { ...snapshot.stats, undos: current.stats.undos + 1 }, updatedAt: Date.now() }
                : current));
            vibrate(15);
        }
        setSession(prev => {
            const updated = updater(prev);
            const next = undoLabel ? recordDeal(prev, updated) : updated;
            next.updatedAt = Date.now();
            return next;
        });
    }, [offerUndo]);

    const undoLast = useCallback(() => {
        const restore = restoreRef.current;
        if (!restore) return;
        restore();
        dismissUndo();
        vibrate([10, 40, 10]);
    }, [dismissUndo]);

    const switchSession = useCallback(async (id: string) => {
        const s = await loadSession(id);
        if (s) {
            dismissUndo();
            setSession(migrateSession(s));
        }
    }, [dismissUndo]);

    const createNewSession = useCallback((init?: NewSessionInit) => {
        const base = createDefaultSession();
        const ns: GameSession = init
            ? {
                ...base,
                gameVersion: init.gameVersion,
                gameVersionLocked: init.gameVersion === '303' || init.gameVersion === '404',
                profile: { ...base.profile, profession: init.profession, playerColor: init.playerColor },
                game404: { ...base.game404, gender: init.gender ?? base.game404.gender },
                ...init.apply?.(base),
            }
            : base;
        dismissUndo();
        setSession(ns);
        saveSession(ns).then(async () => {
            const all = await listSessions();
            setSessions(all);
        });
    }, [dismissUndo]);

    const removeSession = useCallback(async (id: string) => {
        const removed = await loadSession(id);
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
        if (removed) {
            offerUndo('Партия удалена', () => {
                void saveSession(removed).then(async () => setSessions(await listSessions()));
            });
        }
    }, [session.id, offerUndo]);

    const loadAllSessions = useCallback(async () => {
        const all = await listSessions();
        setSessions(all);
    }, []);

    const triggerAnimation = useCallback((type: AnimationType) => {
        setAnimation(type);
        if (type) {
            vibrate(type === 'confetti' ? [60, 60, 60, 60, 160] : [40, 50, 80]);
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
            animation, triggerAnimation,
            undo, undoLast, dismissUndo,
        }}>
            {children}
        </GameContext.Provider>
    );
}
