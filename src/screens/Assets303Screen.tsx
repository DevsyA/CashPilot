import { useState } from 'react';
import { useGame } from '../useGame';
import { useConfirm } from '../useConfirm';
import {
    calc303BusinessIncome,
    calc303RealEstateIncome,
    calc303TotalDebt,
    type Business303Asset,
    type Business303Type,
    type Car303Asset,
    type Land303Asset,
    type RealEstate303Asset,
    type Stock303Asset,
} from '../types';
import { generateId } from '../utils';

type Tab303 = 'stocks' | 'business' | 'property';
type PropertyTab303 = 'realEstate' | 'cars' | 'land';
type Sale303State =
    | { type: 'stock'; asset: Stock303Asset; price: number; quantity: number }
    | { type: 'realEstate'; asset: RealEstate303Asset; price: number }
    | { type: 'car'; asset: Car303Asset; price: number }
    | { type: 'land'; asset: Land303Asset; price: number; acres: number }
    | null;
type Sale303Result = {
    gross: number;
    debt: number;
    net: number;
    invested: number;
    profit: number;
    title: string;
};

const STOCK_303_TEMPLATES = ['APP', 'TSL', 'VGC'];

export function Assets303Screen() {
    const { session, updateSession, addLogEntry } = useGame();
    const confirm = useConfirm();
    const data = session.game303;
    const [tab, setTab] = useState<Tab303>('stocks');
    const [propertyTab, setPropertyTab] = useState<PropertyTab303>('realEstate');
    const [sale, setSale] = useState<Sale303State>(null);

    const [stockForm, setStockForm] = useState({ name: '', quantity: 0, price: 0 });
    const [editStockId, setEditStockId] = useState<string | null>(null);
    const [realEstateForm, setRealEstateForm] = useState({ description: '', cost: 0, downPayment: 0, loanPrincipal: 0, loanPayment: 0, rent: 0 });
    const [editRealEstateId, setEditRealEstateId] = useState<string | null>(null);
    const [paydown, setPaydown] = useState<{ asset: RealEstate303Asset; amount: number; newPayment: number } | null>(null);
    const [businessForm, setBusinessForm] = useState<{ type: Business303Type; name: string; income: number }>({ type: 'small', name: '', income: 0 });
    const [editBusinessId, setEditBusinessId] = useState<string | null>(null);
    const [carForm, setCarForm] = useState({ name: '', purchasePrice: 0 });
    const [editCarId, setEditCarId] = useState<string | null>(null);
    const [landForm, setLandForm] = useState({ acres: 0, pricePerAcre: 0 });
    const [editLandId, setEditLandId] = useState<string | null>(null);

    const stockValue = data.stocks.reduce((sum, stock) => sum + stock.quantity * stock.price, 0);
    const carValue = data.cars.reduce((sum, car) => sum + car.purchasePrice, 0);
    const landValue = data.land.reduce((sum, land) => sum + land.acres * land.pricePerAcre, 0);
    const realEstateIncome = calc303RealEstateIncome(data.realEstate);
    const businessIncome = calc303BusinessIncome(data.business);
    const totalDebt = calc303TotalDebt(data.personalDebt);
    const hasSalary = session.income.salary > 0;
    const smallBusinessCount = data.business.filter(item => item.type === 'small').length;

    const saveStock = () => {
        if (!stockForm.name.trim()) return;
        const asset: Stock303Asset = { ...stockForm, id: editStockId ?? generateId() };
        updateSession(prev => {
            const stocks = editStockId
                ? prev.game303.stocks.map(stock => stock.id === editStockId ? asset : stock)
                : [...prev.game303.stocks, asset];
            return { ...prev, game303: { ...prev.game303, stocks } };
        });
        addLogEntry({ type: editStockId ? 'asset_edit' : 'asset_add', message: `${editStockId ? 'Изменена' : 'Добавлена'} акция 303 «${asset.name}»` });
        setStockForm({ name: '', quantity: 0, price: 0 });
        setEditStockId(null);
    };

    const saveRealEstate = () => {
        if (!realEstateForm.description.trim()) return;
        const loanPrincipal = Math.max(0, realEstateForm.cost - realEstateForm.downPayment);
        const asset: RealEstate303Asset = { ...realEstateForm, loanPrincipal, id: editRealEstateId ?? generateId() };
        updateSession(prev => {
            const realEstate = editRealEstateId
                ? prev.game303.realEstate.map(item => item.id === editRealEstateId ? asset : item)
                : [...prev.game303.realEstate, asset];
            return { ...prev, game303: { ...prev.game303, realEstate } };
        });
        addLogEntry({ type: editRealEstateId ? 'asset_edit' : 'asset_add', message: `${editRealEstateId ? 'Изменена' : 'Добавлена'} недвижимость 303 «${asset.description}»` });
        setRealEstateForm({ description: '', cost: 0, downPayment: 0, loanPrincipal: 0, loanPayment: 0, rent: 0 });
        setEditRealEstateId(null);
    };

    const applyPaydown = () => {
        if (!paydown) return;
        const amount = Math.max(0, paydown.amount);
        const nextPrincipal = Math.max(0, paydown.asset.loanPrincipal - amount);
        const nextPayment = nextPrincipal === 0 ? 0 : Math.max(0, paydown.newPayment);
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                realEstate: prev.game303.realEstate.map(asset => asset.id === paydown.asset.id
                    ? { ...asset, loanPrincipal: nextPrincipal, loanPayment: nextPayment }
                    : asset),
            },
        }));
        addLogEntry({
            type: 'asset_edit',
            message: `Погашен кредит по недвижимости «${paydown.asset.description}»`,
            details: `Погашено: $${amount.toLocaleString('ru-RU')}, остаток: $${nextPrincipal.toLocaleString('ru-RU')}`,
        });
        setPaydown(null);
    };

    const saveBusiness = async () => {
        if (!businessForm.name.trim()) return;
        const editing = data.business.find(item => item.id === editBusinessId);
        const futureSmallCount = smallBusinessCount - (editing?.type === 'small' ? 1 : 0) + (businessForm.type === 'small' ? 1 : 0);
        if (hasSalary && (businessForm.type === 'large' || futureSmallCount > 1)) {
            const quit = await confirm({
                title: 'Нужно уволиться',
                message: 'Пока игрок работает и получает зарплату, доступен максимум один мелкий бизнес. Чтобы добавить этот бизнес, зарплата будет обнулена.',
                confirmText: 'Уволиться',
                tone: 'danger',
            });
            if (!quit) return;
            updateSession(prev => ({ ...prev, income: { ...prev.income, salary: 0 } }));
        }
        const asset: Business303Asset = { ...businessForm, id: editBusinessId ?? generateId() };
        updateSession(prev => {
            const business = editBusinessId
                ? prev.game303.business.map(item => item.id === editBusinessId ? asset : item)
                : [...prev.game303.business, asset];
            return { ...prev, game303: { ...prev.game303, business } };
        });
        addLogEntry({ type: editBusinessId ? 'asset_edit' : 'asset_add', message: `${editBusinessId ? 'Изменён' : 'Добавлен'} бизнес 303 «${asset.name}»` });
        setBusinessForm({ type: 'small', name: '', income: 0 });
        setEditBusinessId(null);
    };

    const saveCar = () => {
        if (!carForm.name.trim()) return;
        const asset: Car303Asset = { ...carForm, id: editCarId ?? generateId() };
        updateSession(prev => {
            const cars = editCarId
                ? prev.game303.cars.map(car => car.id === editCarId ? asset : car)
                : [...prev.game303.cars, asset];
            return { ...prev, game303: { ...prev.game303, cars } };
        });
        addLogEntry({ type: editCarId ? 'asset_edit' : 'asset_add', message: `${editCarId ? 'Изменён' : 'Добавлен'} автомобиль 303 «${asset.name}»` });
        setCarForm({ name: '', purchasePrice: 0 });
        setEditCarId(null);
    };

    const getSaleResult = (): Sale303Result => {
        if (!sale) return { gross: 0, debt: 0, net: 0, invested: 0, profit: 0, title: '' };
        if (sale.type === 'stock') {
            const quantity = Math.min(Math.max(0, sale.quantity), sale.asset.quantity);
            const gross = quantity * sale.price;
            const invested = quantity * sale.asset.price;
            return { gross, debt: 0, net: gross, invested, profit: gross - invested, title: sale.asset.name };
        }
        if (sale.type === 'realEstate') {
            const net = sale.price - sale.asset.loanPrincipal;
            return { gross: sale.price, debt: sale.asset.loanPrincipal, net, invested: sale.asset.downPayment, profit: net - sale.asset.downPayment, title: sale.asset.description };
        }
        if (sale.type === 'land') {
            const acres = Math.min(Math.max(0, sale.acres), sale.asset.acres);
            const gross = acres * sale.price;
            const invested = acres * sale.asset.pricePerAcre;
            return { gross, debt: 0, net: gross, invested, profit: gross - invested, title: `${sale.asset.acres} акров` };
        }
        return { gross: sale.price, debt: 0, net: sale.price, invested: sale.asset.purchasePrice, profit: sale.price - sale.asset.purchasePrice, title: sale.asset.name };
    };

    const confirmSale = () => {
        if (!sale) return;
        const result = getSaleResult();
        updateSession(prev => {
            if (sale.type === 'stock') {
                const quantity = Math.min(Math.max(0, sale.quantity), sale.asset.quantity);
                const stocks = prev.game303.stocks.flatMap(stock => {
                    if (stock.id !== sale.asset.id) return [stock];
                    const remaining = stock.quantity - quantity;
                    return remaining > 0 ? [{ ...stock, quantity: remaining }] : [];
                });
                return { ...prev, game303: { ...prev.game303, stocks } };
            }
            if (sale.type === 'realEstate') {
                return { ...prev, game303: { ...prev.game303, realEstate: prev.game303.realEstate.filter(asset => asset.id !== sale.asset.id) } };
            }
            if (sale.type === 'land') {
                const acres = Math.min(Math.max(0, sale.acres), sale.asset.acres);
                const land = prev.game303.land.flatMap(item => {
                    if (item.id !== sale.asset.id) return [item];
                    const remaining = item.acres - acres;
                    return remaining > 0 ? [{ ...item, acres: remaining }] : [];
                });
                return { ...prev, game303: { ...prev.game303, land } };
            }
            return { ...prev, game303: { ...prev.game303, cars: prev.game303.cars.filter(car => car.id !== sale.asset.id) } };
        });
        addLogEntry({
            type: 'asset_remove',
            message: `Cashflow 303: продан актив «${result.title}»`,
            details: `Сумма продажи: $${result.gross.toLocaleString('ru-RU')}, вложено: $${result.invested.toLocaleString('ru-RU')}, долги: $${result.debt.toLocaleString('ru-RU')}, получено: $${result.net.toLocaleString('ru-RU')}, итоговая выгода: $${result.profit.toLocaleString('ru-RU')}`,
        });
        setSale(null);
    };

    const saveLand = () => {
        if (landForm.acres <= 0) return;
        const asset: Land303Asset = { ...landForm, id: editLandId ?? generateId() };
        updateSession(prev => {
            const land = editLandId
                ? prev.game303.land.map(item => item.id === editLandId ? asset : item)
                : [...prev.game303.land, asset];
            return { ...prev, game303: { ...prev.game303, land } };
        });
        addLogEntry({ type: editLandId ? 'asset_edit' : 'asset_add', message: `${editLandId ? 'Изменена' : 'Добавлена'} земля 303`, details: `${asset.acres} акров × $${asset.pricePerAcre}` });
        setLandForm({ acres: 0, pricePerAcre: 0 });
        setEditLandId(null);
    };

    const removeFrom = async (kind: Exclude<Tab303, 'property'>, id: string) => {
        if (!await confirm({ message: 'Удалить запись?', confirmText: 'Удалить', tone: 'danger' })) return;
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                stocks: kind === 'stocks' ? prev.game303.stocks.filter(item => item.id !== id) : prev.game303.stocks,
                business: kind === 'business' ? prev.game303.business.filter(item => item.id !== id) : prev.game303.business,
            },
        }));
    };

    const removeRealEstate = async (id: string) => {
        if (!await confirm({ message: 'Удалить недвижимость?', confirmText: 'Удалить', tone: 'danger' })) return;
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                realEstate: prev.game303.realEstate.filter(item => item.id !== id),
            },
        }));
    };

    const removeCar = async (id: string) => {
        if (!await confirm({ message: 'Удалить автомобиль?', confirmText: 'Удалить', tone: 'danger' })) return;
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                cars: prev.game303.cars.filter(item => item.id !== id),
            },
        }));
    };

    const removeLand = async (id: string) => {
        if (!await confirm({ message: 'Удалить землю?', confirmText: 'Удалить', tone: 'danger' })) return;
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                land: prev.game303.land.filter(item => item.id !== id),
            },
        }));
    };

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>💎 Активы 303</h1>
            </div>

            <div className="summary-grid">
                <div className="summary-card"><div className="summary-label">Акции</div><div className="summary-value">${stockValue.toLocaleString('ru-RU')}</div></div>
                <div className="summary-card"><div className="summary-label">Недвижимость CF</div><div className="summary-value">${realEstateIncome.toLocaleString('ru-RU')}</div></div>
                <div className="summary-card"><div className="summary-label">Бизнес CF</div><div className="summary-value">${businessIncome.toLocaleString('ru-RU')}</div></div>
                <div className="summary-card"><div className="summary-label">Автомобили</div><div className="summary-value">${carValue.toLocaleString('ru-RU')}</div></div>
                <div className="summary-card"><div className="summary-label">Земля</div><div className="summary-value">${landValue.toLocaleString('ru-RU')}</div></div>
                <div className="summary-card negative"><div className="summary-label">Долги</div><div className="summary-value">${totalDebt.toLocaleString('ru-RU')}</div></div>
            </div>

            <div className="asset-tabs">
                <button className={`asset-tab ${tab === 'stocks' ? 'active' : ''}`} onClick={() => setTab('stocks')}>📈 Акции ({data.stocks.length})</button>
                <button className={`asset-tab ${tab === 'business' ? 'active' : ''}`} onClick={() => setTab('business')}>🏢 Бизнес ({data.business.length})</button>
                <button className={`asset-tab ${tab === 'property' ? 'active' : ''}`} onClick={() => setTab('property')}>🏠 Имущество ({data.realEstate.length + data.cars.length + data.land.length})</button>
            </div>

            {tab === 'stocks' && (
                <>
                    <div className="card form-card asset-form">
                        <h3>{editStockId ? 'Редактировать' : '+ Добавить'} акции</h3>
                        <div className="form-group">
                            <label>Название</label>
                            <input value={stockForm.name} onChange={event => setStockForm({ ...stockForm, name: event.target.value })} placeholder="APP" list="asset-name-templates" />
                            <div className="template-chips">{STOCK_303_TEMPLATES.map(name => <button key={name} className="template-chip" onClick={() => setStockForm({ ...stockForm, name })}>{name}</button>)}</div>
                        </div>
                        <div className="form-group"><label>Количество</label><input type="number" value={stockForm.quantity || ''} onChange={event => setStockForm({ ...stockForm, quantity: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Цена</label><input type="number" value={stockForm.price || ''} onChange={event => setStockForm({ ...stockForm, price: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions"><button className="btn btn-accent" onClick={saveStock}>{editStockId ? 'Сохранить' : 'Добавить'}</button></div>
                    </div>
                    <div className="items-list">
                        {data.stocks.map(stock => (
                            <div key={stock.id} className="item-card" onClick={() => { setStockForm({ name: stock.name, quantity: stock.quantity, price: stock.price }); setEditStockId(stock.id); }}>
                                <div className="item-header">
                                    <span className="item-name">{stock.name}</span>
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setSale({ type: 'stock', asset: stock, price: stock.price, quantity: stock.quantity }); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeFrom('stocks', stock.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>{stock.quantity} шт × ${stock.price}</span><strong>${(stock.quantity * stock.price).toLocaleString('ru-RU')}</strong></div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {tab === 'business' && (
                <>
                    <div className="card form-card asset-form">
                        <h3>{editBusinessId ? 'Редактировать' : '+ Добавить'} бизнес</h3>
                        {hasSalary && <div className="empty-line">Пока есть зарплата, доступен максимум один мелкий бизнес. Для большего нужно уволиться.</div>}
                        <div className="form-group"><label>Тип</label><select value={businessForm.type} onChange={event => setBusinessForm({ ...businessForm, type: event.target.value as Business303Type })}><option value="small">Мелкий</option><option value="large">Крупный</option></select></div>
                        <div className="form-group"><label>Название</label><input value={businessForm.name} onChange={event => setBusinessForm({ ...businessForm, name: event.target.value })} placeholder="Название бизнеса" /></div>
                        <div className="form-group"><label>Доход</label><input type="number" value={businessForm.income || ''} onChange={event => setBusinessForm({ ...businessForm, income: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions"><button className="btn btn-accent" onClick={saveBusiness}>{editBusinessId ? 'Сохранить' : 'Добавить'}</button></div>
                    </div>
                    <div className="items-list">
                        {data.business.map(asset => (
                            <div key={asset.id} className="item-card" onClick={() => { setBusinessForm({ type: asset.type, name: asset.name, income: asset.income }); setEditBusinessId(asset.id); }}>
                                <div className="item-header"><span className="item-name">{asset.type === 'small' ? 'Мелкий' : 'Крупный'}: {asset.name}</span><button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeFrom('business', asset.id); }}>🗑️</button></div>
                                <div className="item-details"><span>Доход</span><strong className="positive-text">${asset.income.toLocaleString('ru-RU')}</strong></div>
                            </div>
                        ))}
                    </div>
                </>
            )}

            {tab === 'property' && (
                <>
                    <div className="asset-tabs asset-tabs-secondary">
                        <button className={`asset-tab ${propertyTab === 'realEstate' ? 'active' : ''}`} onClick={() => setPropertyTab('realEstate')}>🏠 Недвижимость ({data.realEstate.length})</button>
                        <button className={`asset-tab ${propertyTab === 'cars' ? 'active' : ''}`} onClick={() => setPropertyTab('cars')}>🚗 Авто ({data.cars.length})</button>
                        <button className={`asset-tab ${propertyTab === 'land' ? 'active' : ''}`} onClick={() => setPropertyTab('land')}>🌾 Земля ({data.land.length})</button>
                    </div>

                    {propertyTab === 'realEstate' && <div className="card form-card asset-form">
                        <h3>{editRealEstateId ? 'Редактировать' : '+ Добавить'} недвижимость</h3>
                        <div className="form-group"><label>Описание</label><input value={realEstateForm.description} onChange={event => setRealEstateForm({ ...realEstateForm, description: event.target.value })} placeholder="Квартира, дом, гараж мечты" /></div>
                        <div className="form-group"><label>Общая стоимость</label><input type="number" value={realEstateForm.cost || ''} onChange={event => setRealEstateForm({ ...realEstateForm, cost: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Первый взнос</label><input type="number" value={realEstateForm.downPayment || ''} onChange={event => setRealEstateForm({ ...realEstateForm, downPayment: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="auto-field"><span className="auto-label">Тело кредита</span><span className="auto-value">${Math.max(0, realEstateForm.cost - realEstateForm.downPayment).toLocaleString('ru-RU')}</span></div>
                        <div className="form-group"><label>Платёж по кредиту</label><input type="number" value={realEstateForm.loanPayment || ''} onChange={event => setRealEstateForm({ ...realEstateForm, loanPayment: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Аренда</label><input type="number" value={realEstateForm.rent || ''} onChange={event => setRealEstateForm({ ...realEstateForm, rent: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-total">Итоговый доход: <strong>${(realEstateForm.rent - realEstateForm.loanPayment).toLocaleString('ru-RU')}</strong></div>
                        <div className="form-actions"><button className="btn btn-accent" onClick={saveRealEstate}>{editRealEstateId ? 'Сохранить' : 'Добавить'}</button></div>
                    </div>}
                    {propertyTab === 'realEstate' && <div className="items-list">
                        {data.realEstate.map(asset => (
                            <div key={asset.id} className="item-card" onClick={() => { setRealEstateForm(asset); setEditRealEstateId(asset.id); }}>
                                <div className="item-header">
                                    <span className="item-name">{asset.description}</span>
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setPaydown({ asset, amount: 0, newPayment: asset.loanPayment }); }}>Погасить</button>
                                        <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setSale({ type: 'realEstate', asset, price: asset.cost }); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeRealEstate(asset.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>Аренда - платёж</span><strong>${asset.rent.toLocaleString('ru-RU')} - ${asset.loanPayment.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Итоговый доход</span><strong className={asset.rent - asset.loanPayment >= 0 ? 'positive-text' : 'negative-text'}>${(asset.rent - asset.loanPayment).toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Стоимость / взнос</span><strong>${asset.cost.toLocaleString('ru-RU')} / ${asset.downPayment.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Тело кредита</span><strong>${asset.loanPrincipal.toLocaleString('ru-RU')}</strong></div>
                            </div>
                        ))}
                    </div>}

                    {propertyTab === 'cars' && <div className="card form-card asset-form">
                        <h3>{editCarId ? 'Редактировать' : '+ Добавить'} автомобиль</h3>
                        <div className="form-group"><label>Название</label><input value={carForm.name} onChange={event => setCarForm({ ...carForm, name: event.target.value })} placeholder="Название автомобиля" /></div>
                        <div className="form-group"><label>Цена покупки</label><input type="number" value={carForm.purchasePrice || ''} onChange={event => setCarForm({ ...carForm, purchasePrice: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-actions"><button className="btn btn-accent" onClick={saveCar}>{editCarId ? 'Сохранить' : 'Добавить'}</button></div>
                    </div>}
                    {propertyTab === 'cars' && <div className="items-list">
                        {data.cars.map(car => (
                            <div key={car.id} className="item-card" onClick={() => { setCarForm({ name: car.name, purchasePrice: car.purchasePrice }); setEditCarId(car.id); }}>
                                <div className="item-header">
                                    <span className="item-name">{car.name}</span>
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setSale({ type: 'car', asset: car, price: car.purchasePrice }); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeCar(car.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>Цена покупки</span><strong>${car.purchasePrice.toLocaleString('ru-RU')}</strong></div>
                            </div>
                        ))}
                    </div>}

                    {propertyTab === 'land' && <div className="card form-card asset-form">
                        <h3>{editLandId ? 'Редактировать' : '+ Добавить'} землю</h3>
                        <div className="form-group"><label>Количество акров</label><input type="number" value={landForm.acres || ''} onChange={event => setLandForm({ ...landForm, acres: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Цена за 1 акр</label><input type="number" value={landForm.pricePerAcre || ''} onChange={event => setLandForm({ ...landForm, pricePerAcre: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-total">Стоимость: <strong>${(landForm.acres * landForm.pricePerAcre).toLocaleString('ru-RU')}</strong></div>
                        <div className="form-actions"><button className="btn btn-accent" onClick={saveLand}>{editLandId ? 'Сохранить' : 'Добавить'}</button></div>
                    </div>}
                    {propertyTab === 'land' && <div className="items-list">
                        {data.land.map(land => (
                            <div key={land.id} className="item-card" onClick={() => { setLandForm({ acres: land.acres, pricePerAcre: land.pricePerAcre }); setEditLandId(land.id); }}>
                                <div className="item-header">
                                    <span className="item-name">Земля: {land.acres} акров</span>
                                    <div className="item-actions">
                                        <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setSale({ type: 'land', asset: land, price: land.pricePerAcre, acres: land.acres }); }}>Продажа</button>
                                        <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeLand(land.id); }}>🗑️</button>
                                    </div>
                                </div>
                                <div className="item-details"><span>{land.acres} акров × ${land.pricePerAcre}</span><strong>${(land.acres * land.pricePerAcre).toLocaleString('ru-RU')}</strong></div>
                            </div>
                        ))}
                    </div>}
                </>
            )}

            {paydown && (
                <div className="confirm-dialog-backdrop" onClick={() => setPaydown(null)} role="presentation">
                    <div className="confirm-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                        <h2 className="confirm-dialog-title">Погасить кредит</h2>
                        <p className="confirm-dialog-message">{paydown.asset.description}</p>
                        <div className="form-group"><label>Сколько гасим</label><input type="number" value={paydown.amount || ''} onChange={event => setPaydown({ ...paydown, amount: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="form-group"><label>Новый платёж</label><input type="number" value={paydown.newPayment || ''} onChange={event => setPaydown({ ...paydown, newPayment: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                        <div className="confirm-dialog-actions"><button className="btn" onClick={() => setPaydown(null)}>Отмена</button><button className="btn btn-accent" onClick={applyPaydown}>Применить</button></div>
                    </div>
                </div>
            )}

            {sale && (() => {
                const result = getSaleResult();
                return (
                    <div className="confirm-dialog-backdrop" onClick={() => setSale(null)} role="presentation">
                        <div className="confirm-dialog sale-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                            <h2 className="confirm-dialog-title">Продажа актива</h2>
                            <p className="confirm-dialog-message">{result.title}</p>
                            {sale.type === 'stock' && (
                                <>
                                    <div className="form-group"><label>Сколько продать</label><input type="number" value={sale.quantity || ''} onChange={event => setSale({ ...sale, quantity: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                                    <div className="form-group"><label>Цена продажи</label><input type="number" value={sale.price || ''} onChange={event => setSale({ ...sale, price: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                                </>
                            )}
                            {sale.type === 'land' && (
                                <>
                                    <div className="form-group"><label>Сколько акров продать</label><input type="number" value={sale.acres || ''} onChange={event => setSale({ ...sale, acres: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                                    <div className="form-group"><label>Цена продажи за 1 акр</label><input type="number" value={sale.price || ''} onChange={event => setSale({ ...sale, price: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
                                </>
                            )}
                            {sale.type !== 'stock' && sale.type !== 'land' && (
                                <div className="form-group"><label>Цена продажи</label><input type="number" value={sale.price || ''} onChange={event => setSale({ ...sale, price: Number(event.target.value) || 0 } as Sale303State)} placeholder="0" inputMode="numeric" /></div>
                            )}
                            <div className="sale-summary">
                                <div className="item-details"><span>Сумма продажи</span><strong>${result.gross.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Минус долги</span><strong>${result.debt.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Вложенные средства</span><strong>${result.invested.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details"><span>Итоговая выгода</span><strong className={result.profit >= 0 ? 'positive-text' : 'negative-text'}>${result.profit.toLocaleString('ru-RU')}</strong></div>
                                <div className="item-details sale-net"><span>Получишь денег</span><strong className={result.net >= 0 ? 'positive-text' : 'negative-text'}>${result.net.toLocaleString('ru-RU')}</strong></div>
                            </div>
                            <div className="confirm-dialog-actions">
                                <button className="btn" onClick={() => setSale(null)}>Отмена</button>
                                <button className="btn btn-accent" onClick={confirmSale}>Продать</button>
                            </div>
                        </div>
                    </div>
                );
            })()}
        </div>
    );
}
