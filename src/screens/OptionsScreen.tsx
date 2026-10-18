import { useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import type { OptionContract, OptionType, ShortSale } from '../types';
import { generateId } from '../utils';

const OPTION_TYPE_LABELS: Record<OptionType, string> = {
    call: '📈 Call (покупка)',
    put: '📉 Put (продажа)',
};

const ASSET_NAME_TEMPLATES = ['MYT4U', 'OK4U', 'ON'];

type Tab202 = 'options' | 'shorts';
type ExerciseState =
    | { kind: 'option'; asset: OptionContract; executionPrice: number }
    | { kind: 'short'; asset: ShortSale; executionPrice: number }
    | null;

export function OptionsScreen() {
    const { session, updateSession, addLogEntry } = useGame();
    const confirm = useConfirm();
    const [tab, setTab] = useState<Tab202>('options');
    const [exercise, setExercise] = useState<ExerciseState>(null);

    // ---- OPTIONS ----
    const [optForm, setOptForm] = useState({
        assetName: '', type: 'call' as OptionType, strikePrice: 0,
        quantity: 1, expiresInTurns: 3,
    });
    const [editOptId, setEditOptId] = useState<string | null>(null);

    const saveOption = () => {
        if (!optForm.assetName.trim()) return;
        updateSession(prev => {
            const opts = [...prev.options];
            if (editOptId) {
                const idx = opts.findIndex(o => o.id === editOptId);
                if (idx >= 0) opts[idx] = { ...optForm, id: editOptId, status: opts[idx].status, executionPrice: opts[idx].executionPrice };
            } else {
                opts.push({ ...optForm, id: generateId(), status: 'active' });
            }
            return { ...prev, options: opts };
        });
        resetOptForm();
        addLogEntry({
            type: 'option',
            message: `${editOptId ? 'Изменён' : 'Добавлен'} опцион ${optForm.type} «${optForm.assetName}»`,
            details: `Strike: $${optForm.strikePrice}, контрактов: ${optForm.quantity}`,
        });
    };

    const resetOptForm = () => {
        setOptForm({ assetName: '', type: 'call', strikePrice: 0, quantity: 1, expiresInTurns: 3 });
        setEditOptId(null);
    };

    const editOption = (o: OptionContract) => {
        setOptForm({ assetName: o.assetName, type: o.type, strikePrice: o.strikePrice, quantity: o.quantity, expiresInTurns: o.expiresInTurns });
        setEditOptId(o.id);
    };

    const deleteOption = async (id: string) => {
        if (!await confirm({ message: 'Удалить этот опцион?', confirmText: 'Удалить', tone: 'danger' })) return;
        const opt = session.options.find(o => o.id === id);
        updateSession(prev => ({ ...prev, options: prev.options.filter(o => o.id !== id) }));
        if (opt) addLogEntry({ type: 'option', message: `Удалён опцион ${opt.type} «${opt.assetName}»` });
        if (editOptId === id) resetOptForm();
    };

    const setOptionExpired = (id: string) => {
        const opt = session.options.find(o => o.id === id);
        updateSession(prev => ({
            ...prev,
            options: prev.options.map(o => o.id === id ? { ...o, status: 'expired' } : o),
        }));
        if (opt) addLogEntry({ type: 'option', message: `Опцион «${opt.assetName}»: истёк` });
    };

    // ---- SHORT SALES ----
    const [shortForm, setShortForm] = useState({
        assetName: '', numberOfShares: 0, pricePerShare: 0,
    });
    const [editShortId, setEditShortId] = useState<string | null>(null);

    const saveShort = () => {
        if (!shortForm.assetName.trim()) return;
        updateSession(prev => {
            const shorts = [...prev.shortSales];
            if (editShortId) {
                const idx = shorts.findIndex(s => s.id === editShortId);
                if (idx >= 0) shorts[idx] = { ...shortForm, id: editShortId, status: shorts[idx].status ?? 'active', executionPrice: shorts[idx].executionPrice };
            } else {
                shorts.push({ ...shortForm, id: generateId(), status: 'active' });
            }
            return { ...prev, shortSales: shorts };
        });
        resetShortForm();
        addLogEntry({
            type: 'short',
            message: `${editShortId ? 'Изменена' : 'Добавлена'} короткая продажа «${shortForm.assetName}»`,
            details: `${shortForm.numberOfShares} шт × $${shortForm.pricePerShare} при открытии`,
        });
    };

    const resetShortForm = () => {
        setShortForm({ assetName: '', numberOfShares: 0, pricePerShare: 0 });
        setEditShortId(null);
    };

    const editShort = (s: ShortSale) => {
        setShortForm({ assetName: s.assetName, numberOfShares: s.numberOfShares, pricePerShare: s.pricePerShare });
        setEditShortId(s.id);
    };

    const deleteShort = async (id: string) => {
        if (!await confirm({ message: 'Удалить эту короткую продажу?', confirmText: 'Удалить', tone: 'danger' })) return;
        const sh = session.shortSales.find(s => s.id === id);
        updateSession(prev => ({ ...prev, shortSales: prev.shortSales.filter(s => s.id !== id) }));
        if (sh) addLogEntry({ type: 'short', message: `Удалена короткая продажа «${sh.assetName}»` });
        if (editShortId === id) resetShortForm();
    };

    const optionPL = (asset: OptionContract, executionPrice: number) => {
        const diff = asset.type === 'call'
            ? executionPrice - asset.strikePrice
            : asset.strikePrice - executionPrice;
        return diff * asset.quantity;
    };

    const shortPL = (asset: ShortSale, executionPrice: number) => (
        asset.numberOfShares * (asset.pricePerShare - executionPrice)
    );

    const confirmExercise = () => {
        if (!exercise) return;
        if (exercise.kind === 'option') {
            const pl = optionPL(exercise.asset, exercise.executionPrice);
            updateSession(prev => ({
                ...prev,
                options: prev.options.map(option => option.id === exercise.asset.id
                    ? { ...option, status: 'exercised', executionPrice: exercise.executionPrice }
                    : option),
            }));
            addLogEntry({
                type: 'option',
                message: `Опцион «${exercise.asset.assetName}» исполнен`,
                details: `Цена исполнения: $${exercise.executionPrice}, результат: ${pl >= 0 ? '+' : ''}$${pl.toLocaleString('ru-RU')}`,
            });
        } else {
            const pl = shortPL(exercise.asset, exercise.executionPrice);
            updateSession(prev => ({
                ...prev,
                shortSales: prev.shortSales.map(short => short.id === exercise.asset.id
                    ? { ...short, status: 'exercised', executionPrice: exercise.executionPrice }
                    : short),
            }));
            addLogEntry({
                type: 'short',
                message: `Короткая продажа «${exercise.asset.assetName}» исполнена`,
                details: `Цена исполнения: $${exercise.executionPrice}, результат: ${pl >= 0 ? '+' : ''}$${pl.toLocaleString('ru-RU')}`,
            });
        }
        setExercise(null);
    };

    // Summaries
    const activeOptions = session.options.filter(o => o.status === 'active');
    const exercisedShortPL = session.shortSales.reduce((s, sh) => s + (sh.status === 'exercised' && sh.executionPrice !== undefined ? shortPL(sh, sh.executionPrice) : 0), 0);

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
                    <div className="summary-label">Коротких продаж</div>
                    <div className="summary-value">{session.shortSales.length}</div>
                </div>
                <div className={`summary-card ${exercisedShortPL >= 0 ? 'positive' : 'negative'}`}>
                    <div className="summary-label">P&L исполненных коротких</div>
                    <div className="summary-value">${exercisedShortPL.toLocaleString('ru-RU')}</div>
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
                            <input type="text" value={optForm.assetName} onChange={e => setOptForm({ ...optForm, assetName: e.target.value })} placeholder="Например: MYT4U" list="asset-name-templates" />
                            <div className="template-chips">
                                {ASSET_NAME_TEMPLATES.map(name => (
                                    <button key={name} type="button" className="template-chip" onClick={() => setOptForm({ ...optForm, assetName: name })}>{name}</button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Тип опциона</label>
                            <select value={optForm.type} onChange={e => setOptForm({ ...optForm, type: e.target.value as OptionType })}>
                                <option value="call">Call (право купить)</option>
                                <option value="put">Put (право продать)</option>
                            </select>
                        </div>

                        <div className="form-group">
                            <label>Цена исполнения (Strike)</label>
                            <input type="number" value={optForm.strikePrice || ''} onChange={e => setOptForm({ ...optForm, strikePrice: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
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
                                    <strong>{o.quantity} контрактов</strong>
                                </div>
                                <div className="item-details">
                                    <span className="turn-dots" aria-label={`Осталось кругов: ${o.expiresInTurns}`}>
                                        {Array.from({ length: Math.max(0, o.expiresInTurns) }).map((_, index) => <i key={index} />)}
                                    </span>
                                    <span className={`status-badge status-${o.status}`}>
                                        {o.status === 'active' ? '🟢 Активный' : o.status === 'exercised' ? '✅ Исполнен' : '⏰ Истёк'}
                                    </span>
                                </div>
                                {o.status === 'exercised' && o.executionPrice !== undefined && (
                                    <div className="item-details"><span>Результат</span><strong className={optionPL(o, o.executionPrice) >= 0 ? 'positive-text' : 'negative-text'}>{optionPL(o, o.executionPrice) >= 0 ? '+' : ''}${optionPL(o, o.executionPrice).toLocaleString('ru-RU')}</strong></div>
                                )}
                                {o.status === 'active' && (
                                    <div className="option-actions" onClick={e => e.stopPropagation()}>
                                        <button className="btn btn-sm" onClick={() => setExercise({ kind: 'option', asset: o, executionPrice: o.strikePrice })}>✅ Исполнить</button>
                                        <button className="btn btn-sm" onClick={() => setOptionExpired(o.id)}>⏰ Истёк</button>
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
                            <input type="text" value={shortForm.assetName} onChange={e => setShortForm({ ...shortForm, assetName: e.target.value })} placeholder="Название акции" list="asset-name-templates" />
                            <div className="template-chips">
                                {ASSET_NAME_TEMPLATES.map(name => (
                                    <button key={name} type="button" className="template-chip" onClick={() => setShortForm({ ...shortForm, assetName: name })}>{name}</button>
                                ))}
                            </div>
                        </div>

                        <div className="form-group">
                            <label>Кол-во акций</label>
                            <input type="number" value={shortForm.numberOfShares || ''} onChange={e => setShortForm({ ...shortForm, numberOfShares: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
                        </div>

                        <div className="form-row">
                            <div className="form-group">
                                <label>Цена открытия короткой продажи</label>
                                <input type="number" value={shortForm.pricePerShare || ''} onChange={e => setShortForm({ ...shortForm, pricePerShare: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" />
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
                            const isExercised = sh.status === 'exercised' && sh.executionPrice !== undefined;
                            const pl = isExercised ? shortPL(sh, sh.executionPrice ?? 0) : 0;
                            return (
                                <div key={sh.id} className="item-card" onClick={() => editShort(sh)}>
                                    <div className="item-header">
                                        <span className="item-name">📉 {sh.assetName}</span>
                                        <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteShort(sh.id); }}>🗑️</button>
                                    </div>
                                    <div className="item-details">
                                        <span>{sh.numberOfShares} шт × ${sh.pricePerShare}</span>
                                        <strong>${(sh.numberOfShares * sh.pricePerShare).toLocaleString('ru-RU')}</strong>
                                    </div>
                                    {isExercised ? (
                                        <div className="item-details">
                                            <span>Цена исполнения: ${sh.executionPrice}</span>
                                            <strong className={pl >= 0 ? 'positive-text' : 'negative-text'}>P&L: {pl >= 0 ? '+' : ''}${pl.toLocaleString('ru-RU')}</strong>
                                        </div>
                                    ) : (
                                        <div className="option-actions" onClick={e => e.stopPropagation()}>
                                            <button className="btn btn-sm" onClick={() => setExercise({ kind: 'short', asset: sh, executionPrice: sh.pricePerShare })}>Исполнить</button>
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>
                </>
            )}
            {exercise && (() => {
                const result = exercise.kind === 'option'
                    ? optionPL(exercise.asset, exercise.executionPrice)
                    : shortPL(exercise.asset, exercise.executionPrice);
                return (
                    <div className="confirm-dialog-backdrop" onClick={() => setExercise(null)} role="presentation">
                        <div className="confirm-dialog sale-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                            <h2 className="confirm-dialog-title">Исполнение</h2>
                            <p className="confirm-dialog-message">{exercise.kind === 'option' ? exercise.asset.assetName : exercise.asset.assetName}</p>
                            <div className="form-group">
                                <label>Цена исполнения</label>
                                <input type="number" value={exercise.executionPrice || ''} onChange={event => setExercise({ ...exercise, executionPrice: Number(event.target.value) || 0 } as ExerciseState)} placeholder="0" inputMode="numeric" />
                            </div>
                            <div className="sale-summary">
                                <div className="item-details"><span>Результат</span><strong className={result >= 0 ? 'positive-text' : 'negative-text'}>{result >= 0 ? '+' : ''}${result.toLocaleString('ru-RU')}</strong></div>
                            </div>
                            <div className="confirm-dialog-actions">
                                <button className="btn" onClick={() => setExercise(null)}>Отмена</button>
                                <button className="btn btn-accent" onClick={confirmExercise}>Исполнить</button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
