import { useState } from 'react';
import { useGame } from '../GameContext';
import { calcPassiveIncome, calcMonthlyCashFlow, calcTotalExpenses } from '../types';
import type { GameVersion } from '../types';

export function ProfileScreen() {
    const { session, sessions, updateSession, switchSession, createNewSession, removeSession, loadAllSessions } = useGame();
    const [showSessions, setShowSessions] = useState(false);

    const p = session.profile;
    const passiveInc = calcPassiveIncome(session.assets);
    const payday = calcMonthlyCashFlow(session.income, session.assets, session.expenses);
    const totalExp = calcTotalExpenses(session.expenses);
    const escaped = passiveInc >= totalExp && totalExp > 0;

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
                                <div className="session-name">{s.profile.name || 'Без имени'}</div>
                                <div className="session-meta">
                                    {s.profile.profession || '—'} • CF {s.gameVersion} • {new Date(s.updatedAt).toLocaleDateString('ru-RU')}
                                </div>
                                {s.id !== session.id && (
                                    <button className="btn-delete-sm" onClick={(e) => { e.stopPropagation(); if (confirm(`Удалить сессию «${s.profile.name || 'Без имени'}»?`)) removeSession(s.id); }}>✕</button>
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
                        onClick={() => updateSession(prev => ({ ...prev, gameVersion: '101' as GameVersion }))}
                    >
                        Cashflow 101
                    </button>
                    <button
                        className={`version-btn ${session.gameVersion === '202' ? 'active' : ''}`}
                        onClick={() => updateSession(prev => ({ ...prev, gameVersion: '202' as GameVersion }))}
                    >
                        Cashflow 202
                    </button>
                </div>
            </div>

            <div className="card">
                <h2 className="card-title">📝 Карточка профессии</h2>

                <div className="form-group">
                    <label>Имя игрока</label>
                    <input
                        type="text"
                        value={p.name}
                        onChange={e => updateSession(prev => ({ ...prev, profile: { ...prev.profile, name: e.target.value } }))}
                        placeholder="Введите имя"
                    />
                </div>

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

            {/* Сводка */}
            <div className="card">
                <h2 className="card-title">📊 Сводка</h2>

                {escaped && (
                    <div className="rat-race-mini">
                        🎉 Вы вышли из Крысиных Бегов!
                    </div>
                )}

                <div className="profile-summary">
                    <div className="summary-row">
                        <span>💼 Зарплата</span>
                        <strong>${session.income.salary.toLocaleString('ru-RU')}</strong>
                    </div>
                    <div className="summary-row">
                        <span>📈 Пассивный доход</span>
                        <strong className="positive-text">${passiveInc.toLocaleString('ru-RU')}</strong>
                    </div>
                    <div className="summary-row">
                        <span>💸 Расходы</span>
                        <strong className="negative-text">${totalExp.toLocaleString('ru-RU')}</strong>
                    </div>
                    <div className="summary-row">
                        <span>💰 Payday (Cashflow)</span>
                        <strong className={payday >= 0 ? 'positive-text' : 'negative-text'}>${payday.toLocaleString('ru-RU')}</strong>
                    </div>
                </div>
            </div>
        </div>
    );
}
