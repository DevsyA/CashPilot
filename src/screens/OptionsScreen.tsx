import { useState } from 'react';
import { useGame } from '../GameContext';
import type { OptionContract, OptionType, ShortSale } from '../types';
import { generateId } from '../utils';

const OPTION_TYPE_LABELS: Record<OptionType, string> = {
    call: '📈 Call (покупка)',
    put: '📉 Put (продажа)',
};

type Tab202 = 'options' | 'shorts';

export function OptionsScreen() {
    const { session, updateSession } = useGame();
    const [tab, setTab] = useState<Tab202>('options');

    // ---- OPTIONS ----
    const [optForm, setOptForm] = useState({
        assetName: '', type: 'call' as OptionType, strikePrice: 0,
        cost: 0, quantity: 1, expiresInTurns: 3,
    });
    const [editOptId, setEditOptId] = useState<string | null>(null);

    const saveOption = () => {
        if (!optForm.assetName.trim()) return;
        updateSession(prev => {
            const opts = [...prev.options];
            if (editOptId) {
                const idx = opts.findIndex(o => o.id === editOptId);
                if (idx >= 0) opts[idx] = { ...optForm, id: editOptId, status: opts[idx].status };
            } else {
                opts.push({ ...optForm, id: generateId(), status: 'active' });
            }
            return { ...prev, options: opts };
        });
        resetOptForm();
    };

    const resetOptForm = () => {
        setOptForm({ assetName: '', type: 'call', strikePrice: 0, cost: 0, quantity: 1, expiresInTurns: 3 });
        setEditOptId(null);
    };

    const editOption = (o: OptionContract) => {
        setOptForm({ assetName: o.assetName, type: o.type, strikePrice: o.strikePrice, cost: o.cost, quantity: o.quantity, expiresInTurns: o.expiresInTurns });
        setEditOptId(o.id);
    };

    const deleteOption = (id: string) => {
        updateSession(prev => ({ ...prev, options: prev.options.filter(o => o.id !== id) }));
        if (editOptId === id) resetOptForm();
    };

    const setOptionStatus = (id: string, status: OptionContract['status']) => {
        updateSession(prev => ({
            ...prev,
            options: prev.options.map(o => o.id === id ? { ...o, status } : o),
        }));
    };

    // ---- SHORT SALES ----
    const [shortForm, setShortForm] = useState({
        assetName: '', numberOfShares: 0, pricePerShare: 0, currentPrice: 0,
    });
    const [editShortId, setEditShortId] = useState<string | null>(null);

    const saveShort = () => {
        if (!shortForm.assetName.trim()) return;
        updateSession(prev => {
            const shorts = [...prev.shortSales];
            if (editShortId) {
                const idx = shorts.findIndex(s => s.id === editShortId);
                if (idx >= 0) shorts[idx] = { ...shortForm, id: editShortId };
            } else {
                shorts.push({ ...shortForm, id: generateId() });
            }
            return { ...prev, shortSales: shorts };
        });
        resetShortForm();
    };

    const resetShortForm = () => {
        setShortForm({ assetName: '', numberOfShares: 0, pricePerShare: 0, currentPrice: 0 });
        setEditShortId(null);
    };

    const editShort = (s: ShortSale) => {
        setShortForm({ assetName: s.assetName, numberOfShares: s.numberOfShares, pricePerShare: s.pricePerShare, currentPrice: s.currentPrice });
        setEditShortId(s.id);
    };

    const deleteShort = (id: string) => {
        updateSession(prev => ({ ...prev, shortSales: prev.shortSales.filter(s => s.id !== id) }));
        if (editShortId === id) resetShortForm();
    };

    // Summaries
    const activeOptions = session.options.filter(o => o.status === 'active');
    const totalOptCost = session.options.reduce((s, o) => s + o.cost * o.quantity, 0);
    const totalShortValue = session.shortSales.reduce((s, sh) => s + sh.numberOfShares * sh.pricePerShare, 0);
    const totalShortPL = session.shortSales.reduce((s, sh) => s + sh.numberOfShares * (sh.pricePerShare - sh.currentPrice), 0);

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>📋 Cashflow 202</h1>
            </div>

            {/* Summary */}
            <div className="summary-grid">
                <div className="summary-card">
                    <div className="summary-label">Активных опционов</div>
                    <div className="summary-value">{activeOptions.length}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Вложено в опционы</div>
                    <div className="summary-value">${totalOptCost.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Коротких продаж</div>
                    <div className="summary-value">{session.shortSales.length}</div>
                </div>
                <div className={`summary-card ${totalShortPL >= 0 ? 'positive' : 'negative'}`}>
                    <div className="summary-label">P&L коротких</div>
                    <div className="summary-value">${totalShortPL.toLocaleString('ru-RU')}</div>
                </div>
            </div>

            {/* Tabs */}
            <div className="asset-tabs">
                <button className={`asset-tab ${tab === 'options' ? 'active' : ''}`} onClick={() => setTab('options')}>
                    📜 Опционы ({session.options.length})
                </button>
                <button className={`asset-tab ${tab === 'shorts' ? 'active' : ''}`} onClick={() => setTab('shorts')}>
                    📉 Короткие продажи ({session.shortSales.length})
                </button>
            </div>

            {/* OPTIONS TAB */}
            {tab === 'options' && (
                <>
                    <div className="card form-card">
                        <h3>{editOptId ? 'Редактировать' : '+ Добавить'} опцион</h3>

                        <div className="form-group">
                            <label>Актив</label>
                            <input type="text" value={optForm.assetName} onChange={e => setOptForm({ ...optForm, assetName: e.target.value })} placeholder="Например: MYT4U" />
                        </div>

                        <div className="form-group">
                            <label>Тип опциона</label>
                            <select value={optForm.type} onChange={e => setOptForm({ ...optForm, type: e.target.value as OptionType })}>
                                <option value="call">Call (право купить)</option>
                                <option value="put">Put (право продать)</option>
                            </select>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Цена исполнения (Strike)</label>
                                <input type="number" value={optForm.strikePrice || ''} onChange={e => setOptForm({ ...optForm, strikePrice: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                            </div>
                            <div className="form-group">
                                <label>Стоимость (премия)</label>
                                <input type="number" value={optForm.cost || ''} onChange={e => setOptForm({ ...optForm, cost: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                            </div>
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Кол-во контрактов</label>
                                <input type="number" value={optForm.quantity || ''} onChange={e => setOptForm({ ...optForm, quantity: Number(e.target.value) || 0 })} placeholder="1" inputMode="numeric" />
                            </div>
                            <div className="form-group">
                                <label>Истекает через (кругов)</label>
                                <input type="number" value={optForm.expiresInTurns || ''} onChange={e => setOptForm({ ...optForm, expiresInTurns: Number(e.target.value) || 0 })} placeholder="3" inputMode="numeric" />
                            </div>
                        </div>

                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveOption}>{editOptId ? 'Сохранить' : 'Добавить'}</button>
                            {editOptId && <button className="btn" onClick={resetOptForm}>Отмена</button>}
                        </div>
                    </div>

                    <div className="items-list">
                        {session.options.length === 0 && (
                            <div className="empty-state"><div className="empty-icon">📜</div><p>Нет опционов</p></div>
                        )}
                        {session.options.map(o => (
                            <div key={o.id} className={`item-card ${o.status !== 'active' ? 'item-inactive' : ''}`} onClick={() => editOption(o)}>
                                <div className="item-header">
                                    <span className="item-name">{OPTION_TYPE_LABELS[o.type]} — {o.assetName}</span>
                                    <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteOption(o.id); }}>🗑️</button>
                                </div>
                                <div className="item-details">
                                    <span>Strike: ${o.strikePrice}</span>
                                    <strong>Премия: ${o.cost} × {o.quantity}</strong>
                                </div>
                                <div className="item-details">
                                    <span>Осталось кругов: {o.expiresInTurns}</span>
                                    <span className={`status-badge status-${o.status}`}>
                                        {o.status === 'active' ? '🟢 Активный' : o.status === 'exercised' ? '✅ Исполнен' : '⏰ Истёк'}
                                    </span>
                                </div>
                                {o.status === 'active' && (
                                    <div className="option-actions" onClick={e => e.stopPropagation()}>
                                        <button className="btn btn-sm" onClick={() => setOptionStatus(o.id, 'exercised')}>✅ Исполнить</button>
                                        <button className="btn btn-sm" onClick={() => setOptionStatus(o.id, 'expired')}>⏰ Истёк</button>
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* SHORT SALES TAB */}
            {tab === 'shorts' && (
                <>
                    <div className="card form-card">
                        <h3>{editShortId ? 'Редактировать' : '+ Добавить'} короткую продажу</h3>

                        <div className="form-group">
                            <label>Актив</label>
                            <input type="text" value={shortForm.assetName} onChange={e => setShortForm({ ...shortForm, assetName: e.target.value })} placeholder="Название акции" />
                        </div>

                        <div className="form-group">
                            <label>Кол-во акций</label>
                            <input type="number" value={shortForm.numberOfShares || ''} onChange={e => setShortForm({ ...shortForm, numberOfShares: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Цена продажи (за шт.)</label>
                                <input type="number" value={shortForm.pricePerShare || ''} onChange={e => setShortForm({ ...shortForm, pricePerShare: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                            </div>
                            <div className="form-group">
                                <label>Текущая цена</label>
                                <input type="number" value={shortForm.currentPrice || ''} onChange={e => setShortForm({ ...shortForm, currentPrice: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                            </div>
                        </div>

                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveShort}>{editShortId ? 'Сохранить' : 'Добавить'}</button>
                            {editShortId && <button className="btn" onClick={resetShortForm}>Отмена</button>}
                        </div>
                    </div>

                    <div className="items-list">
                        {session.shortSales.length === 0 && (
                            <div className="empty-state"><div className="empty-icon">📉</div><p>Нет коротких продаж</p></div>
                        )}
                        {session.shortSales.map(sh => {
                            const pl = sh.numberOfShares * (sh.pricePerShare - sh.currentPrice);
                            return (
                                <div key={sh.id} className="item-card" onClick={() => editShort(sh)}>
                                    <div className="item-header">
                                        <span className="item-name">📉 {sh.assetName}</span>
                                        <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteShort(sh.id); }}>🗑️</button>
                                    </div>
                                    <div className="item-details">
                                        <span>{sh.numberOfShares} шт × ${sh.pricePerShare}</span>
                                        <strong>${totalShortValue.toLocaleString('ru-RU')}</strong>
                                    </div>
                                    <div className="item-details">
                                        <span>Тек. цена: ${sh.currentPrice}</span>
                                        <strong className={pl >= 0 ? 'positive-text' : 'negative-text'}>
                                            P&L: {pl >= 0 ? '+' : ''}${pl.toLocaleString('ru-RU')}
                                        </strong>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
        </div>
    );
}
