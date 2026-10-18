import { useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { Assets303Screen } from './Assets303Screen';
import { Assets404Screen } from './Assets404Screen';
import { calcRealEstatePlayerShare } from '../types';
import type { StockAsset, RealEstateAsset, BusinessAsset } from '../types';
import { generateId } from '../utils';

type AssetTab = 'stocks' | 'realEstate' | 'business';
type SaleState =
    | { type: 'stock'; asset: StockAsset; pricePerShare: number; shares: number }
    | { type: 'realEstate'; asset: RealEstateAsset; salePrice: number }
    | { type: 'business'; asset: BusinessAsset; salePrice: number }
    | null;
type RealEstateForm = Omit<RealEstateAsset, 'id'> & {
    owner: 'current' | 'other';
    ownerName: string;
    ownershipPercent: number;
};

const ASSET_NAME_TEMPLATES = ['MYT4U', 'OK4U', 'ON'];
const REAL_ESTATE_TEMPLATES = ['дом 3/2', 'дом 2/1', 'дуплекс', 'четырехплекс', 'восьмиплекс'];
const BUSINESS_TEMPLATES = ['Карточка 1', 'Карточка 2', 'Карточка 3', 'Автомойка'];
const DEFAULT_RE_FORM: RealEstateForm = {
    description: '',
    downPayment: 0,
    cost: 0,
    mortgage: 0,
    cashFlow: 0,
    owner: 'current',
    ownerName: '',
    ownershipPercent: 100,
};

function AssetsLegacyScreen() {
    const { session, updateSession, addLogEntry } = useGame();
    const confirm = useConfirm();
    const [tab, setTab] = useState<AssetTab>('stocks');
    const [sale, setSale] = useState<SaleState>(null);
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
        addLogEntry({
            type: editStockId ? 'asset_edit' : 'asset_add',
            message: `${editStockId ? 'Изменена' : 'Добавлена'} акция «${stockForm.name}»`,
            details: `${stockForm.numberOfShares} шт × $${stockForm.costPerShare}, дивиденд: $${stockForm.dividendPerShare}`,
        });
        setEditStockId(null);
    };

    const editStock = (s: StockAsset) => {
        setStockForm({ name: s.name, numberOfShares: s.numberOfShares, costPerShare: s.costPerShare, dividendPerShare: s.dividendPerShare });
        setEditStockId(s.id);
    };

    const deleteStock = async (id: string) => {
        if (!await confirm({ message: 'Удалить эту акцию/фонд?', confirmText: 'Удалить', tone: 'danger' })) return;
        const stock = session.assets.stocks.find(s => s.id === id);
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, stocks: prev.assets.stocks.filter(s => s.id !== id) } }));
        if (stock) addLogEntry({ type: 'asset_remove', message: `Удалена акция «${stock.name}»` });
        if (editStockId === id) { setEditStockId(null); setStockForm({ name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 }); }
    };

    // ---- REAL ESTATE ----
    const [reForm, setReForm] = useState(DEFAULT_RE_FORM);
    const [editReId, setEditReId] = useState<string | null>(null);

    const saveRe = () => {
        if (!reForm.description.trim()) return;
        const mortgage = Math.max(0, reForm.cost - reForm.downPayment);
        const nextForm = { ...reForm, mortgage };
        updateSession(prev => {
            const re = [...prev.assets.realEstate];
            if (editReId) {
                const idx = re.findIndex(r => r.id === editReId);
                if (idx >= 0) re[idx] = { ...nextForm, id: editReId };
            } else {
                re.push({ ...nextForm, id: generateId() });
            }
            return { ...prev, assets: { ...prev.assets, realEstate: re } };
        });
        setReForm(DEFAULT_RE_FORM);
        addLogEntry({
            type: editReId ? 'asset_edit' : 'asset_add',
            message: `${editReId ? 'Изменена' : 'Добавлена'} недвижимость «${reForm.description}»`,
            details: `Стоимость: $${reForm.cost}, ипотека: $${mortgage}, CF: $${calcRealEstatePlayerShare(reForm.cashFlow, reForm).toLocaleString('ru-RU')}/мес, доля: ${reForm.ownershipPercent}%`,
        });
        setEditReId(null);
    };

    const editRe = (r: RealEstateAsset) => {
        setReForm({
            description: r.description,
            downPayment: r.downPayment,
            cost: r.cost,
            mortgage: r.mortgage,
            cashFlow: r.cashFlow,
            owner: r.owner ?? 'current',
            ownerName: r.ownerName ?? '',
            ownershipPercent: r.ownershipPercent ?? 100,
        });
        setEditReId(r.id);
    };

    const deleteRe = async (id: string) => {
        if (!await confirm({ message: 'Удалить этот объект недвижимости?', confirmText: 'Удалить', tone: 'danger' })) return;
        const re = session.assets.realEstate.find(r => r.id === id);
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, realEstate: prev.assets.realEstate.filter(r => r.id !== id) } }));
        if (re) addLogEntry({ type: 'asset_remove', message: `Удалена недвижимость «${re.description}»` });
        if (editReId === id) { setEditReId(null); setReForm(DEFAULT_RE_FORM); }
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
        addLogEntry({
            type: editBizId ? 'asset_edit' : 'asset_add',
            message: `${editBizId ? 'Изменён' : 'Добавлен'} бизнес «${bizForm.description}»`,
            details: `Стоимость: $${bizForm.cost}, CF: $${bizForm.cashFlow}/мес`,
        });
        setEditBizId(null);
    };

    const editBiz = (b: BusinessAsset) => {
        setBizForm({ description: b.description, downPayment: b.downPayment, cost: b.cost, liability: b.liability, cashFlow: b.cashFlow });
        setEditBizId(b.id);
    };

    const deleteBiz = async (id: string) => {
        if (!await confirm({ message: 'Удалить этот бизнес?', confirmText: 'Удалить', tone: 'danger' })) return;
        const biz = session.assets.business.find(b => b.id === id);
        updateSession(prev => ({ ...prev, assets: { ...prev.assets, business: prev.assets.business.filter(b => b.id !== id) } }));
        if (biz) addLogEntry({ type: 'asset_remove', message: `Удалён бизнес «${biz.description}»` });
        if (editBizId === id) { setEditBizId(null); setBizForm({ description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 }); }
    };

    const openStockSale = (asset: StockAsset) => {
        setSale({ type: 'stock', asset, pricePerShare: asset.costPerShare, shares: asset.numberOfShares });
    };

    const openRealEstateSale = (asset: RealEstateAsset) => {
        setSale({ type: 'realEstate', asset, salePrice: calcRealEstatePlayerShare(asset.cost, asset) });
    };

    const openBusinessSale = (asset: BusinessAsset) => {
        setSale({ type: 'business', asset, salePrice: asset.cost });
    };

    const getSaleResult = () => {
        if (!sale) return { gross: 0, debt: 0, net: 0, title: '' };
        if (sale.type === 'stock') {
            const shares = Math.min(Math.max(0, sale.shares), sale.asset.numberOfShares);
            const gross = shares * sale.pricePerShare;
            return { gross, debt: 0, net: gross, title: sale.asset.name };
        }
        if (sale.type === 'realEstate') {
            const debt = calcRealEstatePlayerShare(sale.asset.mortgage, sale.asset);
            return { gross: sale.salePrice, debt, net: sale.salePrice - debt, title: sale.asset.description };
        }
        return { gross: sale.salePrice, debt: sale.asset.liability, net: sale.salePrice - sale.asset.liability, title: sale.asset.description };
    };

    const closeSale = () => setSale(null);

    const confirmSale = () => {
        if (!sale) return;
        const result = getSaleResult();

        updateSession(prev => {
            if (sale.type === 'stock') {
                const sharesToSell = Math.min(Math.max(0, sale.shares), sale.asset.numberOfShares);
                const stocks = prev.assets.stocks.flatMap(stock => {
                    if (stock.id !== sale.asset.id) return [stock];
                    const remainingShares = stock.numberOfShares - sharesToSell;
                    return remainingShares > 0 ? [{ ...stock, numberOfShares: remainingShares }] : [];
                });
                return { ...prev, assets: { ...prev.assets, stocks } };
            }
            if (sale.type === 'realEstate') {
                return { ...prev, assets: { ...prev.assets, realEstate: prev.assets.realEstate.filter(asset => asset.id !== sale.asset.id) } };
            }
            return { ...prev, assets: { ...prev.assets, business: prev.assets.business.filter(asset => asset.id !== sale.asset.id) } };
        });

        addLogEntry({
            type: 'asset_remove',
            message: `Продан актив «${result.title}»`,
            details: `Сумма продажи: $${result.gross.toLocaleString('ru-RU')}, долги: $${result.debt.toLocaleString('ru-RU')}, получено: $${result.net.toLocaleString('ru-RU')}`,
        });
        closeSale();
    };

    // Summaries
    const totalStockValue = a.stocks.reduce((s, st) => s + st.numberOfShares * st.costPerShare, 0);
    const totalReValue = a.realEstate.reduce((s, r) => s + calcRealEstatePlayerShare(r.cost, r), 0);
    const totalBizValue = a.business.reduce((s, b) => s + b.cost, 0);

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>💎 Активы</h1>
            </div>

            {/* Summary */}
            <div className="summary-grid">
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

            {/* Asset Tabs */}
            <div className="asset-tabs">
                <button className={`asset-tab ${tab === 'stocks' ? 'active' : ''}`} onClick={() => setTab('stocks')}>📈 Акции ({a.stocks.length})</button>
                <button className={`asset-tab ${tab === 'realEstate' ? 'active' : ''}`} onClick={() => setTab('realEstate')}>🏠 Недвижимость ({a.realEstate.length})</button>
                <button className={`asset-tab ${tab === 'business' ? 'active' : ''}`} onClick={() => setTab('business')}>🏢 Бизнес ({a.business.length})</button>
            </div>

            {/* STOCKS TAB */}
            {tab === 'stocks' && (
                <>
                    <div className="card form-card asset-form">
                        <h3>{editStockId ? 'Редактировать' : '+ Добавить'} акции/фонды</h3>
                        <div className="form-group">
                            <label>Название</label>
                            <input type="text" value={stockForm.name} onChange={e => setStockForm({ ...stockForm, name: e.target.value })} placeholder="Например: MYT4U" list="asset-name-templates" />
                            <div className="template-chips">
                                {ASSET_NAME_TEMPLATES.map(name => (
                                    <button key={name} type="button" className="template-chip" onClick={() => setStockForm({ ...stockForm, name })}>{name}</button>
                                ))}
                            </div>
                        </div>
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
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={e => { e.stopPropagation(); openStockSale(s); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteStock(s.id); }}>🗑️</button>
                                    </div>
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
                    <div className="card form-card asset-form">
                        <h3>{editReId ? 'Редактировать' : '+ Добавить'} недвижимость</h3>
                        <div className="form-group">
                            <label>Описание</label>
                            <input type="text" value={reForm.description} onChange={e => setReForm({ ...reForm, description: e.target.value })} placeholder="Например: дом 3/2" />
                            <div className="template-chips">
                                {REAL_ESTATE_TEMPLATES.map(name => (
                                    <button key={name} type="button" className="template-chip" onClick={() => setReForm({ ...reForm, description: name })}>{name}</button>
                                ))}
                            </div>
                        </div>
                        <div className="form-group">
                            <label>Владелец</label>
                            <select value={reForm.owner} onChange={e => setReForm({ ...reForm, owner: e.target.value as 'current' | 'other' })}>
                                <option value="current">Текущий игрок</option>
                                <option value="other">Другой игрок</option>
                            </select>
                        </div>
                        {reForm.owner === 'other' && (
                            <div className="form-group"><label>Имя владельца</label><input type="text" value={reForm.ownerName} onChange={e => setReForm({ ...reForm, ownerName: e.target.value })} placeholder="Имя игрока" /></div>
                        )}
                        <div className="form-group"><label>Первоначальный взнос</label><input type="number" value={reForm.downPayment || ''} onChange={e => setReForm({ ...reForm, downPayment: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Стоимость</label><input type="number" value={reForm.cost || ''} onChange={e => setReForm({ ...reForm, cost: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="auto-field"><span className="auto-label">Ипотека (остаток)</span><span className="auto-value">${Math.max(0, reForm.cost - reForm.downPayment).toLocaleString('ru-RU')}</span></div>
                        <div className="form-group"><label>Денежный поток (мес.)</label><input type="number" value={reForm.cashFlow || ''} onChange={e => setReForm({ ...reForm, cashFlow: Number(e.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group">
                            <label>Доля игрока, %</label>
                            <input
                                type="number"
                                value={reForm.ownershipPercent || ''}
                                onChange={e => setReForm({ ...reForm, ownershipPercent: Math.max(0, Math.min(100, Number(e.target.value) || 0)) })}
                                placeholder="100"
                                inputMode="numeric"
                            />
                        </div>
                        <div className="form-total">
                            Доля CF игрока: <strong>${calcRealEstatePlayerShare(reForm.cashFlow, reForm).toLocaleString('ru-RU')}/мес</strong>
                        </div>
                        <div className="form-actions">
                            <button className="btn btn-accent" onClick={saveRe}>{editReId ? 'Сохранить' : 'Добавить'}</button>
                            {editReId && <button className="btn" onClick={() => { setEditReId(null); setReForm(DEFAULT_RE_FORM); }}>Отмена</button>}
                        </div>
                    </div>
                    <div className="items-list">
                        {a.realEstate.length === 0 && <div className="empty-state"><div className="empty-icon">🏠</div><p>Нет недвижимости</p></div>}
                        {a.realEstate.map(r => (
                            <div key={r.id} className="item-card" onClick={() => editRe(r)}>
                                {(() => {
                                    const playerCF = calcRealEstatePlayerShare(r.cashFlow, r);
                                    const playerCost = calcRealEstatePlayerShare(r.cost, r);
                                    const percent = r.ownershipPercent ?? 100;
                                    return (
                                        <>
                                <div className="item-header">
                                    <span className="item-name">{r.description}</span>
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={e => { e.stopPropagation(); openRealEstateSale(r); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteRe(r.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>Стоимость / доля</span><strong>${playerCost.toLocaleString('ru-RU')} ({percent}%)</strong></div>
                                <div className="item-details"><span>Взнос / Ипотека</span><strong>${r.downPayment.toLocaleString('ru-RU')} / ${r.mortgage.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Денежный поток игрока</span><strong className={playerCF >= 0 ? 'positive-text' : 'negative-text'}>${playerCF.toLocaleString('ru-RU')}/мес</strong></div>
                                {r.owner === 'other' && <div className="item-details"><span>Владелец</span><strong>{r.ownerName || 'Другой игрок'}</strong></div>}
                                        </>
                                    );
                                })()}
                            </div>
                        ))}
                    </div>
                </>
            )}

            {/* BUSINESS TAB */}
            {tab === 'business' && (
                <>
                    <div className="card form-card asset-form">
                        <h3>{editBizId ? 'Редактировать' : '+ Добавить'} бизнес</h3>
                        <div className="form-group">
                            <label>Описание</label>
                            <input type="text" value={bizForm.description} onChange={e => setBizForm({ ...bizForm, description: e.target.value })} placeholder="Например: Автомойка" />
                            <div className="template-chips">
                                {BUSINESS_TEMPLATES.map(name => (
                                    <button key={name} type="button" className="template-chip" onClick={() => setBizForm({ ...bizForm, description: name })}>{name}</button>
                                ))}
                            </div>
                        </div>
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
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={e => { e.stopPropagation(); openBusinessSale(b); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={e => { e.stopPropagation(); deleteBiz(b.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>Стоимость</span><strong>${b.cost.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Взнос / Долг</span><strong>${b.downPayment.toLocaleString('ru-RU')} / ${b.liability.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Денежный поток</span><strong className={b.cashFlow >= 0 ? 'positive-text' : 'negative-text'}>${b.cashFlow.toLocaleString('ru-RU')}/мес</strong></div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {sale && (() => {
                const result = getSaleResult();
                const isStock = sale.type === 'stock';
                return (
                    <div className="confirm-dialog-backdrop" onClick={closeSale} role="presentation">
                        <div
                            className="confirm-dialog sale-dialog"
                            role="dialog"
                            aria-modal="true"
                            aria-labelledby="sale-dialog-title"
                            onClick={event => event.stopPropagation()}
                        >
                            <h2 id="sale-dialog-title" className="confirm-dialog-title">Продажа актива</h2>
                            <p className="confirm-dialog-message">{result.title}</p>

                            {isStock ? (
                                <>
                                    <div className="form-group">
                                        <label>Сколько акций продать</label>
                                        <input
                                            type="number"
                                            value={sale.shares || ''}
                                            onChange={e => setSale({ ...sale, shares: Number(e.target.value) || 0 })}
                                            placeholder="0"
                                            inputMode="numeric"
                                        />
                                    </div>
                                    <div className="form-group">
                                        <label>Цена продажи за акцию</label>
                                        <input
                                            type="number"
                                            value={sale.pricePerShare || ''}
                                            onChange={e => setSale({ ...sale, pricePerShare: Number(e.target.value) || 0 })}
                                            placeholder="0"
                                            inputMode="numeric"
                                        />
                                    </div>
                                </>
                            ) : (
                                <div className="form-group">
                                    <label>{sale.type === 'realEstate' ? 'Цена продажи вашей доли' : 'Цена продажи бизнеса'}</label>
                                    <input
                                        type="number"
                                        value={sale.salePrice || ''}
                                        onChange={e => setSale({ ...sale, salePrice: Number(e.target.value) || 0 } as SaleState)}
                                        placeholder="0"
                                        inputMode="numeric"
                                    />
                                </div>
                            )}

                            <div className="sale-summary">
                                <div className="item-details"><span>Сумма продажи</span><strong>${result.gross.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Минус долги</span><strong>${result.debt.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details sale-net"><span>Получишь денег</span><strong className={result.net >= 0 ? 'positive-text' : 'negative-text'}>${result.net.toLocaleString('ru-RU')}</strong></div>
                            </div>

                            <div className="confirm-dialog-actions">
                                <button className="btn" onClick={closeSale}>Отмена</button>
                                <button className="btn btn-accent" onClick={confirmSale}>Продать</button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}

export function AssetsScreen() {
    const { session } = useGame();
    if (session.gameVersion === '404') return <Assets404Screen />;
    return session.gameVersion === '303' ? <Assets303Screen /> : <AssetsLegacyScreen />;
}
