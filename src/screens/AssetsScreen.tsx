import { useState } from 'react';
import { useGame } from '../GameContext';
import type { StockAsset, RealEstateAsset, BusinessAsset } from '../types';
import { generateId } from '../utils';

type AssetTab = 'stocks' | 'realEstate' | 'business';

export function AssetsScreen() {
    const { session, updateSession } = useGame();
    const [tab, setTab] = useState<AssetTab>('stocks');
    const a = session.assets;

    // ---- STOCKS ----
    const [stockForm, setStockForm] = useState({ name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 });
    const [editStockId, setEditStockId] = useState<string | null>(null);

    const saveStock = () => {
        if (!stockForm.name.trim()) return;
        updateSession(prev => {
            const stocks = [...prev.assets.stocks];
            if (editStockId) {
                const idx = stocks.findIndex(s => s.id === editStockId);
                if (idx >= 0) stocks[idx] = { ...stockForm, id: editStockId };
            } else {
                stocks.push({ ...stockForm, id: generateId() });
            }
            return { ...prev, assets: { ...prev.assets, stocks } };
        });
        setStockForm({ name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 });
        setEditStockId(null);
    };

    const editStock = (s: StockAsset) => {
        setStockForm({ name: s.name, numberOfShares: s.numberOfShares, costPerShare: s.costPerShare, dividendPerShare: s.dividendPerShare });
        setEditStockId(s.id);
    };

    const deleteStock = (id: string) => {
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, stocks: prev.assets.stocks.filter(s => s.id !== id) } }));
        if (editStockId === id) { setEditStockId(null); setStockForm({ name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 }); }
    };

    // ---- REAL ESTATE ----
    const [reForm, setReForm] = useState({ description: '', downPayment: 0, cost: 0, mortgage: 0, cashFlow: 0 });
    const [editReId, setEditReId] = useState<string | null>(null);

    const saveRe = () => {
        if (!reForm.description.trim()) return;
        updateSession(prev => {
            const re = [...prev.assets.realEstate];
            if (editReId) {
                const idx = re.findIndex(r => r.id === editReId);
                if (idx >= 0) re[idx] = { ...reForm, id: editReId };
            } else {
                re.push({ ...reForm, id: generateId() });
            }
            return { ...prev, assets: { ...prev.assets, realEstate: re } };
        });
        setReForm({ description: '', downPayment: 0, cost: 0, mortgage: 0, cashFlow: 0 });
        setEditReId(null);
    };

    const editRe = (r: RealEstateAsset) => {
        setReForm({ description: r.description, downPayment: r.downPayment, cost: r.cost, mortgage: r.mortgage, cashFlow: r.cashFlow });
        setEditReId(r.id);
    };

    const deleteRe = (id: string) => {
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, realEstate: prev.assets.realEstate.filter(r => r.id !== id) } }));
        if (editReId === id) { setEditReId(null); setReForm({ description: '', downPayment: 0, cost: 0, mortgage: 0, cashFlow: 0 }); }
    };

    // ---- BUSINESS ----
    const [bizForm, setBizForm] = useState({ description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 });
    const [editBizId, setEditBizId] = useState<string | null>(null);

    const saveBiz = () => {
        if (!bizForm.description.trim()) return;
        updateSession(prev => {
            const biz = [...prev.assets.business];
            if (editBizId) {
                const idx = biz.findIndex(b => b.id === editBizId);
                if (idx >= 0) biz[idx] = { ...bizForm, id: editBizId };
            } else {
                biz.push({ ...bizForm, id: generateId() });
            }
            return { ...prev, assets: { ...prev.assets, business: biz } };
        });
        setBizForm({ description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 });
        setEditBizId(null);
    };

    const editBiz = (b: BusinessAsset) => {
        setBizForm({ description: b.description, downPayment: b.downPayment, cost: b.cost, liability: b.liability, cashFlow: b.cashFlow });
        setEditBizId(b.id);
    };

    const deleteBiz = (id: string) => {
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, business: prev.assets.business.filter(b => b.id !== id) } }));
        if (editBizId === id) { setEditBizId(null); setBizForm({ description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 }); }
    };

    // Summaries
    const totalStockValue = a.stocks.reduce((s, st) => s + st.numberOfShares * st.costPerShare, 0);
    const totalReValue = a.realEstate.reduce((s, r) => s + r.cost, 0);
    const totalBizValue = a.business.reduce((s, b) => s + b.cost, 0);

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>💎 Активы</h1>
            </div>

            {/* Summary */}
            <div className="summary-grid">
                <div className="summary-card">
                    <div className="summary-label">Сбережения</div>
                    <div className="summary-value">${a.savings.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Акции/Фонды</div>
                    <div className="summary-value">${totalStockValue.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Недвижимость</div>
                    <div className="summary-value">${totalReValue.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Бизнес</div>
                    <div className="summary-value">${totalBizValue.toLocaleString('ru-RU')}</div>
                </div>
            </div>

            {/* Savings */}
            <div className="card">
                <h2 className="card-title">🏦 Сбережения</h2>
                <div className="form-group">
                    <label>Сумма сбережений</label>
                    <input
                        type="number"
                        value={a.savings || ''}
                        onChange={e => updateSession(prev => ({ ...prev, assets: { ...prev.assets, savings: Number(e.target.value) || 0 } }))}
                        placeholder="0"
                        inputMode="numeric"
                    />
                </div>
            </div>

            {/* Asset Tabs */}
            <div className="asset-tabs">
                <button className={`asset-tab ${tab === 'stocks' ? 'active' : ''}`} onClick={() => setTab('stocks')}>📈 Акции ({a.stocks.length})</button>
                <button className={`asset-tab ${tab === 'realEstate' ? 'active' : ''}`} onClick={() => setTab('realEstate')}>🏠 Недвижимость ({a.realEstate.length})</button>
                <button className={`asset-tab ${tab === 'business' ? 'active' : ''}`} onClick={() => setTab('business')}>🏢 Бизнес ({a.business.length})</button>
            </div>

            {/* STOCKS TAB */}
            {tab === 'stocks' && (
                <>
                    <div className="card form-card">
                        <h3>{editStockId ? 'Редактировать' : '+ Добавить'} акции/фонды</h3>
                        <div className="form-group"><label>Название</label><input type="text" value={stockForm.name} onChange={e => setStockForm({ ...stockForm, name: e.target.value })} placeholder="Например: MYT4U" /></div>
                        <div className="form-group"><label>Кол-во акций</label><input type="number" value={stockForm.numberOfShares || ''} onChange={e => setStockForm({ ...stockForm, numberOfShares: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Цена за акцию</label><input type="number" value={stockForm.costPerShare || ''} onChange={e => setStockForm({ ...stockForm, costPerShare: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Дивиденд на акцию</label><input type="number" value={stockForm.dividendPerShare || ''} onChange={e => setStockForm({ ...stockForm, dividendPerShare: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveStock}>{editStockId ? 'Сохранить' : 'Добавить'}</button>
                            {editStockId && <button className="btn" onClick={() => { setEditStockId(null); setStockForm({ name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 }); }}>Отмена</button>}
                        </div>
                    </div>
                    <div className="items-list">
                        {a.stocks.length === 0 && <div className="empty-state"><div className="empty-icon">📈</div><p>Нет акций/фондов</p></div>}
                        {a.stocks.map(s => (
                            <div key={s.id} className="item-card" onClick={() => editStock(s)}>
                                <div className="item-header">
                                    <span className="item-name">{s.name}</span>
                                    <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteStock(s.id); }}>🗑️</button>
                                </div>
                                <div className="item-details">
                                    <span>{s.numberOfShares} шт × ${s.costPerShare}</span>
                                    <strong>${(s.numberOfShares * s.costPerShare).toLocaleString('ru-RU')}</strong>
                                </div>
                                {s.dividendPerShare > 0 && <div className="item-details"><span>Дивиденд/акцию</span><strong className="positive-text">${s.dividendPerShare}</strong></div>}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* REAL ESTATE TAB */}
            {tab === 'realEstate' && (
                <>
                    <div className="card form-card">
                        <h3>{editReId ? 'Редактировать' : '+ Добавить'} недвижимость</h3>
                        <div className="form-group"><label>Описание</label><input type="text" value={reForm.description} onChange={e => setReForm({ ...reForm, description: e.target.value })} placeholder="Например: 3к кондо" /></div>
                        <div className="form-group"><label>Первоначальный взнос</label><input type="number" value={reForm.downPayment || ''} onChange={e => setReForm({ ...reForm, downPayment: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Стоимость</label><input type="number" value={reForm.cost || ''} onChange={e => setReForm({ ...reForm, cost: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Ипотека (остаток)</label><input type="number" value={reForm.mortgage || ''} onChange={e => setReForm({ ...reForm, mortgage: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Денежный поток (мес.)</label><input type="number" value={reForm.cashFlow || ''} onChange={e => setReForm({ ...reForm, cashFlow: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveRe}>{editReId ? 'Сохранить' : 'Добавить'}</button>
                            {editReId && <button className="btn" onClick={() => { setEditReId(null); setReForm({ description: '', downPayment: 0, cost: 0, mortgage: 0, cashFlow: 0 }); }}>Отмена</button>}
                        </div>
                    </div>
                    <div className="items-list">
                        {a.realEstate.length === 0 && <div className="empty-state"><div className="empty-icon">🏠</div><p>Нет недвижимости</p></div>}
                        {a.realEstate.map(r => (
                            <div key={r.id} className="item-card" onClick={() => editRe(r)}>
                                <div className="item-header">
                                    <span className="item-name">{r.description}</span>
                                    <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteRe(r.id); }}>🗑️</button>
                                </div>
                                <div className="item-details"><span>Стоимость</span><strong>${r.cost.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Взнос / Ипотека</span><strong>${r.downPayment.toLocaleString('ru-RU')} / ${r.mortgage.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Денежный поток</span><strong className={r.cashFlow >= 0 ? 'positive-text' : 'negative-text'}>${r.cashFlow.toLocaleString('ru-RU')}/мес</strong></div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* BUSINESS TAB */}
            {tab === 'business' && (
                <>
                    <div className="card form-card">
                        <h3>{editBizId ? 'Редактировать' : '+ Добавить'} бизнес</h3>
                        <div className="form-group"><label>Описание</label><input type="text" value={bizForm.description} onChange={e => setBizForm({ ...bizForm, description: e.target.value })} placeholder="Например: Автомойка" /></div>
                        <div className="form-group"><label>Первоначальный взнос</label><input type="number" value={bizForm.downPayment || ''} onChange={e => setBizForm({ ...bizForm, downPayment: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Стоимость</label><input type="number" value={bizForm.cost || ''} onChange={e => setBizForm({ ...bizForm, cost: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Долг</label><input type="number" value={bizForm.liability || ''} onChange={e => setBizForm({ ...bizForm, liability: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Денежный поток (мес.)</label><input type="number" value={bizForm.cashFlow || ''} onChange={e => setBizForm({ ...bizForm, cashFlow: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveBiz}>{editBizId ? 'Сохранить' : 'Добавить'}</button>
                            {editBizId && <button className="btn" onClick={() => { setEditBizId(null); setBizForm({ description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 }); }}>Отмена</button>}
                        </div>
                    </div>
                    <div className="items-list">
                        {a.business.length === 0 && <div className="empty-state"><div className="empty-icon">🏢</div><p>Нет бизнесов</p></div>}
                        {a.business.map(b => (
                            <div key={b.id} className="item-card" onClick={() => editBiz(b)}>
                                <div className="item-header">
                                    <span className="item-name">{b.description}</span>
                                    <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteBiz(b.id); }}>🗑️</button>
                                </div>
                                <div className="item-details"><span>Стоимость</span><strong>${b.cost.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Взнос / Долг</span><strong>${b.downPayment.toLocaleString('ru-RU')} / ${b.liability.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Денежный поток</span><strong className={b.cashFlow >= 0 ? 'positive-text' : 'negative-text'}>${b.cashFlow.toLocaleString('ru-RU')}/мес</strong></div>
                            </div>
                        ))}
                    </div>
                </>
            )}
        </div>
    );
}
