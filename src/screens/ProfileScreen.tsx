import { useEffect, useRef, useState, type CSSProperties } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import type { DiceAnimationStyle, GameVersion } from '../types';

const PLAYER_COLORS = [
    { label: 'Синий', value: '#2563eb' },
    { label: 'Фиолетовый', value: '#7c3aed' },
    { label: 'Черные люди', value: '#111827' },
    { label: 'Зеленый', value: '#16a34a' },
    { label: 'Желтый', value: '#eab308' },
    { label: 'Красный', value: '#dc2626' },
    { label: 'Бежевый', value: '#d6b98c' },
    { label: 'Бронзовый', value: '#b7791f' },
    { label: 'Оранжевый', value: '#f97316' },
    { label: 'Белые люди', value: '#f8fafc' },
    { label: 'Салатовый', value: '#84cc16' },
    { label: 'Голубой', value: '#38bdf8' },
];

const DICE_COLORS = [
    { label: 'Графит', value: '#1d293b' },
    { label: 'Бирюза', value: '#14b8a6' },
    { label: 'Золото', value: '#eab308' },
    { label: 'Красный', value: '#dc2626' },
    { label: 'Фиолетовый', value: '#7c3aed' },
    { label: 'Белый', value: '#f8fafc' },
];

const DICE_ANIMATIONS: { label: string; value: DiceAnimationStyle }[] = [
    { label: 'Классика', value: 'classic' },
    { label: 'Кувырок', value: 'flip' },
    { label: 'Тряска', value: 'shake' },
    { label: 'Барабан', value: 'tumble' },
    { label: 'Пульс', value: 'pulse' },
    { label: 'Хаос', value: 'chaos' },
];

export function ProfileScreen() {
    const { session, sessions, updateSession, switchSession, createNewSession, removeSession, loadAllSessions } = useGame();
    const confirm = useConfirm();
    const [showSessions, setShowSessions] = useState(false);
    const [mineStage, setMineStage] = useState<'dark' | 'joke' | null>(null);
    const mineTimersRef = useRef<number[]>([]);

    const p = session.profile;
    const dice = session.dice ?? {
        color: '#1d293b',
        animation: 'classic' as DiceAnimationStyle,
        showRatAnimation: true,
        soundEnabled: false,
        voiceEnabled: false,
    };
    const playerColor = p.playerColor || 'var(--accent)';
    const formatSessionDate = (timestamp: number) => new Date(timestamp).toLocaleString('ru-RU', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    });

    useEffect(() => () => {
        mineTimersRef.current.forEach(timer => window.clearTimeout(timer));
    }, []);

    const selectPlayerColor = (color: string) => {
        updateSession(prev => ({ ...prev, profile: { ...prev.profile, playerColor: color } }));
        if (color !== '#111827') return;
        mineTimersRef.current.forEach(timer => window.clearTimeout(timer));
        setMineStage('dark');
        mineTimersRef.current = [
            window.setTimeout(() => setMineStage('joke'), 2000),
            window.setTimeout(() => setMineStage(null), 3000),
        ];
    };

    const setGameVersion = async (version: GameVersion) => {
        if (session.gameVersionLocked && session.gameVersion !== version) return;
        if (version !== '303' && version !== '404') {
            updateSession(prev => ({ ...prev, gameVersion: version }));
            return;
        }
        if (session.gameVersion === version) return;
        const confirmed = await confirm({
            title: `Перейти на Cashflow ${version}?`,
            message: `Версия ${version} сильно отличается от 101/202. После подтверждения сменить версию в этой сессии будет нельзя.`,
            confirmText: `Перейти на ${version}`,
            tone: 'danger',
        });
        if (!confirmed) return;
        updateSession(prev => ({ ...prev, gameVersion: version, gameVersionLocked: true }));
    };

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>👤 Профиль игрока</h1>
                <button className="btn btn-sm" onClick={() => { setShowSessions(!showSessions); loadAllSessions(); }}>
                    📋 Сессии
                </button>
            </div>

            {showSessions && (
                <div className="card sessions-panel">
                    <div className="sessions-header">
                        <h3>Сохранённые игры</h3>
                        <button className="btn btn-accent btn-sm" onClick={createNewSession}>+ Новая</button>
                    </div>
                    <div className="sessions-list">
                        {sessions.map(s => (
                            <div
                                key={s.id}
                                className={`session-item ${s.id === session.id ? 'active' : ''}`}
                                onClick={() => switchSession(s.id)}
                            >
                                <div className="session-name">{s.profile.profession || 'Профессия не указана'}</div>
                                <div className="session-meta">
                                    CF {s.gameVersion} • {formatSessionDate(s.updatedAt)}
                                </div>
                                {s.id !== session.id && (
                                    <button
                                        className="btn-delete-sm"
                                        onClick={async (e) => {
                                            e.stopPropagation();
                                            if (await confirm({
                                                message: `Удалить сессию от ${formatSessionDate(s.updatedAt)}?`,
                                                confirmText: 'Удалить',
                                                tone: 'danger',
                                            })) {
                                                removeSession(s.id);
                                            }
                                        }}
                                    >
                                        ✕
                                    </button>
                                )}
                            </div>
                        ))}
                    </div>
                </div>
            )}

            <div className="card">
                <h2 className="card-title">🎮 Версия игры</h2>
                <div className="version-selector">
                    <button
                        className={`version-btn ${session.gameVersion === '101' ? 'active' : ''}`}
                        disabled={session.gameVersionLocked && session.gameVersion !== '101'}
                        onClick={() => setGameVersion('101')}
                    >
                        <span className="version-icon">101</span>
                        <span className="version-copy">
                            <strong>Cashflow 101</strong>
                            <small>Базовая игра: активы, расходы, выход из крысиных бегов</small>
                        </span>
                    </button>
                    <button
                        className={`version-btn ${session.gameVersion === '202' ? 'active' : ''}`}
                        disabled={session.gameVersionLocked && session.gameVersion !== '202'}
                        onClick={() => setGameVersion('202')}
                    >
                        <span className="version-icon">202</span>
                        <span className="version-copy">
                            <strong>Cashflow 202</strong>
                            <small>Расширение с опционами и короткими продажами</small>
                        </span>
                    </button>
                    <button
                        className={`version-btn ${session.gameVersion === '303' ? 'active' : ''}`}
                        disabled={session.gameVersionLocked && session.gameVersion !== '303'}
                        onClick={() => setGameVersion('303')}
                    >
                        <span className="version-icon">303</span>
                        <span className="version-copy">
                            <strong>Cashflow 303</strong>
                            <small>Более смешная и динамичная интерпритация версии 101</small>
                        </span>
                    </button>
                    <button
                        className={`version-btn ${session.gameVersion === '404' ? 'active' : ''}`}
                        disabled={session.gameVersionLocked && session.gameVersion !== '404'}
                        onClick={() => setGameVersion('404')}
                    >
                        <span className="version-icon">404</span>
                        <span className="version-copy">
                            <strong>Cashflow 404</strong>
                            <small>Наличка, причуды, имущество, долги и новые правила бизнеса</small>
                        </span>
                    </button>
                </div>
                {session.gameVersionLocked && (
                    <div className="auto-hint" style={{ marginTop: 10 }}>
                        Версия этой сессии зафиксирована.
                    </div>
                )}
            </div>

            <div className="card">
                <h2 className="card-title">📝 Карточка профессии</h2>

                <div className="form-group">
                    <label>Профессия</label>
                    <input
                        type="text"
                        value={p.profession}
                        onChange={e => updateSession(prev => ({ ...prev, profile: { ...prev.profile, profession: e.target.value } }))}
                        placeholder="Например: Инженер"
                    />
                </div>
            </div>

            <div className="card player-custom-card" style={{ '--player-color': playerColor } as CSSProperties}>
                <h2 className="card-title">🎨 Цвет игрока</h2>

                <div className="color-picker-row named-colors">
                    {PLAYER_COLORS.map(color => (
                        <button
                            key={color.value}
                            type="button"
                            className={`color-choice ${p.playerColor === color.value ? 'active' : ''}`}
                            style={{ '--swatch': color.value } as CSSProperties}
                            onClick={() => selectPlayerColor(color.value)}
                        >
                            <span className="color-dot" />
                            <span>{color.label}</span>
                        </button>
                    ))}
                </div>
            </div>

            <div className="card">
                <h2 className="card-title">⚙️ Интерфейс</h2>
                <button
                    type="button"
                    className={`settings-toggle ${session.showCalculatorTab ? 'active' : ''}`}
                    onClick={() => updateSession(prev => ({ ...prev, showCalculatorTab: !prev.showCalculatorTab }))}
                >
                    <span>
                        <strong>Вкладка калькулятора</strong>
                        <small>{session.showCalculatorTab ? 'Показывается в нижнем меню' : 'Скрыта из нижнего меню'}</small>
                    </span>
                    <b>{session.showCalculatorTab ? 'Вкл' : 'Выкл'}</b>
                </button>
                <button
                    type="button"
                    className={`settings-toggle ${session.usePlayerColorAccent ? 'active' : ''}`}
                    onClick={() => updateSession(prev => ({ ...prev, usePlayerColorAccent: !prev.usePlayerColorAccent }))}
                >
                    <span>
                        <strong>Цвет меняет акцент</strong>
                        <small>{session.usePlayerColorAccent ? 'Интерфейс подстраивается под цвет игрока' : 'Интерфейс использует стандартный акцент'}</small>
                    </span>
                    <b>{session.usePlayerColorAccent ? 'Вкл' : 'Выкл'}</b>
                </button>
            </div>

            <div className="card player-custom-card" style={{ '--player-color': dice.color } as CSSProperties}>
                <h2 className="card-title">🎲 Кубик</h2>

                <div className="custom-section">
                    <div className="custom-section-title">Цвет кубика</div>
                    <div className="color-picker-row named-colors">
                        {DICE_COLORS.map(color => (
                            <button
                                key={color.value}
                                type="button"
                                className={`color-choice ${dice.color === color.value ? 'active' : ''}`}
                                style={{ '--swatch': color.value } as CSSProperties}
                                onClick={() => updateSession(prev => ({ ...prev, dice: { ...prev.dice, color: color.value } }))}
                            >
                                <span className="color-dot" />
                                <span>{color.label}</span>
                            </button>
                        ))}
                    </div>
                </div>

                <div className="custom-section">
                    <div className="custom-section-title">Анимация броска</div>
                    <div className="choice-chips">
                        {DICE_ANIMATIONS.map(animation => (
                            <button
                                key={animation.value}
                                type="button"
                                className={`choice-chip ${dice.animation === animation.value ? 'active' : ''}`}
                                onClick={() => updateSession(prev => ({ ...prev, dice: { ...prev.dice, animation: animation.value } }))}
                            >
                                {animation.label}
                            </button>
                        ))}
                    </div>
                </div>

                <div className="custom-section dice-toggle-section">
                    <button
                        type="button"
                        className={`settings-toggle ${dice.showRatAnimation ? 'active' : ''}`}
                        onClick={() => updateSession(prev => ({
                            ...prev,
                            dice: { ...prev.dice, showRatAnimation: !prev.dice.showRatAnimation },
                        }))}
                    >
                        <span>
                            <strong>Анимация движения игрока</strong>
                            <small>{dice.showRatAnimation ? 'Показывается после броска' : 'Выключена'}</small>
                        </span>
                        <b>{dice.showRatAnimation ? 'Вкл' : 'Выкл'}</b>
                    </button>
                    <button
                        type="button"
                        className={`settings-toggle ${dice.soundEnabled ? 'active' : ''}`}
                        onClick={() => updateSession(prev => ({
                            ...prev,
                            dice: { ...prev.dice, soundEnabled: !prev.dice.soundEnabled },
                        }))}
                    >
                        <span>
                            <strong>Звук броска</strong>
                            <small>{dice.soundEnabled ? 'Кубики звучат при броске' : 'Без звука'}</small>
                        </span>
                        <b>{dice.soundEnabled ? 'Вкл' : 'Выкл'}</b>
                    </button>
                    <button
                        type="button"
                        className={`settings-toggle ${dice.voiceEnabled ? 'active' : ''}`}
                        onClick={() => updateSession(prev => ({
                            ...prev,
                            dice: { ...prev.dice, voiceEnabled: !prev.dice.voiceEnabled },
                        }))}
                    >
                        <span>
                            <strong>Озвучка хода</strong>
                            <small>{dice.voiceEnabled ? 'Голос объявляет движение' : 'Голос выключен'}</small>
                        </span>
                        <b>{dice.voiceEnabled ? 'Вкл' : 'Выкл'}</b>
                    </button>
                </div>
            </div>

            {mineStage && (
                <div className={`mine-overlay mine-overlay-${mineStage}`}>
                    {mineStage === 'joke' && <strong>Шутка</strong>}
                </div>
            )}
        </div>
    );
}
