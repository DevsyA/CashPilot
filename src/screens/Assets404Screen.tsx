import { useEffect, useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import {
  STOCK_404_NAMES,
  calc404BusinessIncome,
  calc404PropertyExpenses,
  can404ExitOuterCircle,
  get404PropertyCounts,
  is404BusinessGroupCompatible,
  type Business404Asset,
  type Business404Type,
  type PersonalProperty404Asset,
  type PersonalProperty404Type,
  type Stock404Asset,
  type Stock404Name,
  type Whim404Asset,
} from '../types';
import { generateId } from '../utils';

type Tab404 = 'stocks' | 'business' | 'property' | 'whims';
type Stock404Group = {
  name: Stock404Name;
  stocks: Stock404Asset[];
  quantity: number;
  value: number;
  averagePrice: number;
};
type Sale404State =
  | { type: 'stock'; name: Stock404Name; quantityAvailable: number; price: number; quantity: number }
  | { type: 'business'; asset: Business404Asset; price: number }
  | null;
type Conversion404State = { name: 'TO'; quantityAvailable: number; quantity: number; pricePerShare: number } | null;
type Dividend404State = { name: Stock404Name; quantityAvailable: number; amountPerShare: number } | null;

const BUSINESS_TYPES: { value: Business404Type; label: string }[] = [
  { value: 'corruptLarge', label: 'Коррупционный крупный' },
  { value: 'large', label: 'Крупный' },
  { value: 'medium', label: 'Средний' },
  { value: 'small', label: 'Мелкий' },
];
const INNER_CIRCLE_BUSINESS_TYPES = BUSINESS_TYPES.filter(type => type.value !== 'corruptLarge' && type.value !== 'large');

const PROPERTY_TYPES: { value: PersonalProperty404Type; label: string; expense: number; limit: number }[] = [
  { value: 'apartment', label: 'Квартира', expense: 200, limit: 7 },
  { value: 'car', label: 'Автомобиль', expense: 600, limit: 7 },
  { value: 'cottage', label: 'Коттедж', expense: 1000, limit: 1 },
  { value: 'yacht', label: 'Яхта', expense: 1500, limit: 1 },
  { value: 'plane', label: 'Самолет', expense: 5000, limit: 1 },
];

function getBusinessTypeLabel(type: Business404Type): string {
  return BUSINESS_TYPES.find(item => item.value === type)?.label ?? type;
}

function getPropertyTypeLabel(type: PersonalProperty404Type): string {
  return PROPERTY_TYPES.find(item => item.value === type)?.label ?? type;
}

function getPropertyTypeMeta(type: PersonalProperty404Type) {
  return PROPERTY_TYPES.find(item => item.value === type) ?? PROPERTY_TYPES[0];
}

function businessRuleText(type: Business404Type): string {
  const group = type === 'corruptLarge' || type === 'large' ? 'крупными' : type === 'medium' ? 'средними' : 'мелкими';
  return `Этот бизнес можно сочетать только с ${group} бизнесами.`;
}

function buildStockGroups(stocks: Stock404Asset[]): Stock404Group[] {
  return STOCK_404_NAMES.map(name => {
    const groupStocks = stocks.filter(stock => stock.name === name);
    const quantity = groupStocks.reduce((sum, stock) => sum + stock.quantity, 0);
    const value = groupStocks.reduce((sum, stock) => sum + stock.quantity * stock.price, 0);
    return {
      name,
      stocks: groupStocks,
      quantity,
      value,
      averagePrice: quantity > 0 ? Math.round(value / quantity) : 0,
    };
  }).filter(group => group.quantity > 0);
}

function calcStockInvestment(stocks: Stock404Asset[], name: Stock404Name, quantity: number): number {
  let remaining = Math.max(0, quantity);
  let invested = 0;
  for (const stock of stocks) {
    if (stock.name !== name || remaining <= 0) continue;
    const taken = Math.min(stock.quantity, remaining);
    invested += taken * stock.price;
    remaining -= taken;
  }
  return invested;
}

export function Assets404Screen() {
  const { session, updateSession, addLogEntry } = useGame();
  const confirm = useConfirm();
  const data = session.game404;
  const [tab, setTab] = useState<Tab404>('stocks');
  const [sale, setSale] = useState<Sale404State>(null);
  const [conversion, setConversion] = useState<Conversion404State>(null);
  const [dividend, setDividend] = useState<Dividend404State>(null);
  const [stockForm, setStockForm] = useState<{ name: Stock404Name; quantity: number; price: number }>({ name: 'HGM', quantity: 0, price: 0 });
  const [editStockId, setEditStockId] = useState<string | null>(null);
  const [businessForm, setBusinessForm] = useState<{ type: Business404Type; name: string; income: number }>({ type: 'small', name: '', income: 0 });
  const [editBusinessId, setEditBusinessId] = useState<string | null>(null);
  const [propertyForm, setPropertyForm] = useState<{ type: PersonalProperty404Type; name: string; cost: number }>({ type: 'apartment', name: '', cost: 0 });
  const [editPropertyId, setEditPropertyId] = useState<string | null>(null);
  const [whimForm, setWhimForm] = useState({ name: '', cost: 0 });
  const [editWhimId, setEditWhimId] = useState<string | null>(null);

  const stockValue = data.stocks.reduce((sum, stock) => sum + stock.quantity * stock.price, 0);
  const businessIncome = calc404BusinessIncome(data.business);
  const propertyExpenses = calc404PropertyExpenses(data.property);
  const propertyValue = data.property.reduce((sum, asset) => sum + asset.cost, 0);
  const whimValue = data.whims.reduce((sum, asset) => sum + asset.cost, 0);
  const propertyCounts = get404PropertyCounts(data.property);
  const currentStock = editStockId ? data.stocks.find(stock => stock.id === editStockId) : null;
  const currentBusiness = editBusinessId ? data.business.find(asset => asset.id === editBusinessId) : null;
  const currentProperty = editPropertyId ? data.property.find(asset => asset.id === editPropertyId) : null;
  const currentWhim = editWhimId ? data.whims.find(asset => asset.id === editWhimId) : null;
  const stockGroups = buildStockGroups(data.stocks);
  const outerCircleOpen = can404ExitOuterCircle(data);
  const availableBusinessTypes = outerCircleOpen ? BUSINESS_TYPES : INNER_CIRCLE_BUSINESS_TYPES;

  useEffect(() => {
    if (!outerCircleOpen && tab === 'whims') {
      setTab('business');
    }
  }, [outerCircleOpen, tab]);

  useEffect(() => {
    const isLargeBusiness = businessForm.type === 'corruptLarge' || businessForm.type === 'large';
    if (!outerCircleOpen && !editBusinessId && isLargeBusiness) {
      setBusinessForm(prev => ({ ...prev, type: 'medium' }));
    }
  }, [businessForm.type, editBusinessId, outerCircleOpen]);

  const saveStock = () => {
    if (stockForm.quantity <= 0) return;
    const asset: Stock404Asset = { ...stockForm, id: editStockId ?? generateId() };
    updateSession(prev => {
      const stocks = editStockId
        ? prev.game404.stocks.map(stock => stock.id === editStockId ? asset : stock)
        : [...prev.game404.stocks, asset];
      return { ...prev, game404: { ...prev.game404, stocks } };
    });
    addLogEntry({
      type: editStockId ? 'asset_edit' : 'asset_add',
      message: `${editStockId ? 'Изменена' : 'Добавлена'} акция 404 «${asset.name}»`,
      details: `${asset.quantity} шт × $${asset.price}`,
    });
    setStockForm({ name: 'HGM', quantity: 0, price: 0 });
    setEditStockId(null);
  };

  const saveBusiness = async () => {
    if (!businessForm.name.trim()) return;
    if (!outerCircleOpen && (businessForm.type === 'corruptLarge' || businessForm.type === 'large')) {
      await confirm({
        title: 'Внешний круг закрыт',
        message: 'Крупные бизнесы доступны после выполнения условий: квартира, машина и $50 000 пассивного дохода.',
        confirmText: 'Понятно',
      });
      return;
    }
    if (!is404BusinessGroupCompatible(data.business, businessForm.type, editBusinessId)) {
      await confirm({
        title: 'Нельзя смешивать бизнесы',
        message: 'Крупные бизнесы любого вида нельзя сочетать со средними/мелкими. Средние нельзя сочетать с мелкими.',
        confirmText: 'Понятно',
      });
      return;
    }
    const futureSmallCount = data.business.filter(item => item.type === 'small' && item.id !== editBusinessId).length + (businessForm.type === 'small' ? 1 : 0);
    const requiresQuit = session.income.salary > 0 && (businessForm.type !== 'small' || futureSmallCount > 1);
    if (requiresQuit) {
      const quit = await confirm({
        title: 'Нужно уволиться',
        message: 'Без увольнения нельзя заводить больше одного мелкого бизнеса, а также нельзя иметь средний или крупный бизнес. Зарплата будет обнулена.',
        confirmText: 'Уволиться',
        tone: 'danger',
      });
      if (!quit) return;
      updateSession(prev => ({ ...prev, income: { ...prev.income, salary: 0 } }));
    }
    const asset: Business404Asset = { ...businessForm, id: editBusinessId ?? generateId() };
    updateSession(prev => {
      const business = editBusinessId
        ? prev.game404.business.map(item => item.id === editBusinessId ? asset : item)
        : [...prev.game404.business, asset];
      return { ...prev, game404: { ...prev.game404, business } };
    });
    addLogEntry({
      type: editBusinessId ? 'asset_edit' : 'asset_add',
      message: `${editBusinessId ? 'Изменён' : 'Добавлен'} бизнес 404 «${asset.name}»`,
      details: `${getBusinessTypeLabel(asset.type)}, доход: $${asset.income}`,
    });
    setBusinessForm({ type: 'small', name: '', income: 0 });
    setEditBusinessId(null);
  };

  const saveProperty = async () => {
    const meta = getPropertyTypeMeta(propertyForm.type);
    const currentType = currentProperty?.type;
    const nextCount = propertyCounts[propertyForm.type] - (currentType === propertyForm.type ? 1 : 0) + 1;
    if (nextCount > meta.limit) {
      await confirm({
        title: 'Лимит имущества',
        message: `${meta.label}: максимум ${meta.limit}.`,
        confirmText: 'Понятно',
      });
      return;
    }
    const asset: PersonalProperty404Asset = {
      id: editPropertyId ?? generateId(),
      type: propertyForm.type,
      name: propertyForm.name.trim() || meta.label,
      cost: Math.max(0, propertyForm.cost),
    };
    updateSession(prev => {
      const property = editPropertyId
        ? prev.game404.property.map(item => item.id === editPropertyId ? asset : item)
        : [...prev.game404.property, asset];
      return { ...prev, game404: { ...prev.game404, property } };
    });
    addLogEntry({
      type: editPropertyId ? 'asset_edit' : 'asset_add',
      message: `${editPropertyId ? 'Изменено' : 'Добавлено'} имущество 404 «${asset.name}»`,
      details: `${meta.label}, стоимость: $${asset.cost.toLocaleString('ru-RU')}`,
    });
    setPropertyForm({ type: 'apartment', name: '', cost: 0 });
    setEditPropertyId(null);
  };

  const saveWhim = async () => {
    if (!outerCircleOpen) {
      await confirm({
        title: 'Внешний круг закрыт',
        message: 'Причуды доступны после выполнения условий: квартира, машина и $50 000 пассивного дохода.',
        confirmText: 'Понятно',
      });
      return;
    }
    const nextCount = data.whims.length - (editWhimId ? 1 : 0) + 1;
    if (nextCount > 8) {
      await confirm({
        title: 'Лимит причуд',
        message: 'Причуд может быть максимум 8.',
        confirmText: 'Понятно',
      });
      return;
    }
    const asset: Whim404Asset = {
      id: editWhimId ?? generateId(),
      name: whimForm.name.trim() || 'Причуда',
      cost: Math.max(0, whimForm.cost),
    };
    updateSession(prev => {
      const whims = editWhimId
        ? prev.game404.whims.map(item => item.id === editWhimId ? asset : item)
        : [...prev.game404.whims, asset];
      return { ...prev, game404: { ...prev.game404, whims } };
    });
    addLogEntry({
      type: editWhimId ? 'asset_edit' : 'asset_add',
      message: `${editWhimId ? 'Изменена' : 'Добавлена'} причуда 404 «${asset.name}»`,
      details: `Стоимость: $${asset.cost.toLocaleString('ru-RU')}`,
    });
    setWhimForm({ name: '', cost: 0 });
    setEditWhimId(null);
  };

  const removeStock = async (id: string) => {
    if (!await confirm({ message: 'Удалить акцию?', confirmText: 'Удалить', tone: 'danger' })) return;
    updateSession(prev => ({
      ...prev,
      game404: { ...prev.game404, stocks: prev.game404.stocks.filter(stock => stock.id !== id) },
    }));
  };

  const removeBusiness = async (id: string) => {
    if (!await confirm({ message: 'Удалить бизнес?', confirmText: 'Удалить', tone: 'danger' })) return;
    updateSession(prev => ({
      ...prev,
      game404: { ...prev.game404, business: prev.game404.business.filter(asset => asset.id !== id) },
    }));
  };

  const removeProperty = async (id: string) => {
    if (!await confirm({ message: 'Удалить имущество?', confirmText: 'Удалить', tone: 'danger' })) return;
    updateSession(prev => ({
      ...prev,
      game404: { ...prev.game404, property: prev.game404.property.filter(asset => asset.id !== id) },
    }));
  };

  const removeWhim = async (id: string) => {
    if (!await confirm({ message: 'Удалить причуду?', confirmText: 'Удалить', tone: 'danger' })) return;
    updateSession(prev => ({
      ...prev,
      game404: { ...prev.game404, whims: prev.game404.whims.filter(asset => asset.id !== id) },
    }));
  };

  const convertTOtoTP = async () => {
    if (!conversion) return;
    const quantity = Math.min(Math.max(0, conversion.quantity), conversion.quantityAvailable);
    const pricePerShare = Math.max(0, conversion.pricePerShare);
    if (quantity <= 0) return;
    const cost = quantity * pricePerShare;
    updateSession(prev => {
      let remaining = quantity;
      const stocks = prev.game404.stocks.flatMap(stock => {
        if (stock.name !== 'TO' || remaining <= 0) return [stock];
        const converted = Math.min(stock.quantity, remaining);
        remaining -= converted;
        const left = stock.quantity - converted;
        return left > 0 ? [{ ...stock, quantity: left }] : [];
      });
      stocks.push({ id: generateId(), name: 'TP', quantity, price: pricePerShare });
      return {
        ...prev,
        game404: {
          ...prev.game404,
          stocks,
        },
      };
    });
    addLogEntry({
      type: 'asset_edit',
      message: 'Cashflow 404: TO конвертирована в TP',
      details: `${quantity} акций × $${pricePerShare.toLocaleString('ru-RU')} = $${cost.toLocaleString('ru-RU')}`,
    });
    setConversion(null);
  };

  const receiveDividends = () => {
    if (!dividend) return;
    const amountPerShare = Math.max(0, dividend.amountPerShare);
    const total = dividend.quantityAvailable * amountPerShare;
    addLogEntry({
      type: 'income',
      message: `Cashflow 404: получены дивиденды «${dividend.name}»`,
      details: `${dividend.quantityAvailable} акций × $${amountPerShare.toLocaleString('ru-RU')} = $${total.toLocaleString('ru-RU')}`,
    });
    setDividend(null);
  };

  const getSaleResult = () => {
    if (!sale) return { gross: 0, invested: 0, profit: 0, title: '' };
    if (sale.type === 'stock') {
      const quantity = Math.min(Math.max(0, sale.quantity), sale.quantityAvailable);
      const gross = quantity * sale.price;
      const invested = calcStockInvestment(data.stocks, sale.name, quantity);
      return { gross, invested, profit: gross - invested, title: sale.name };
    }
    return { gross: sale.price, invested: 0, profit: sale.price, title: sale.asset.name };
  };

  const confirmSale = () => {
    if (!sale) return;
    const result = getSaleResult();
    updateSession(prev => {
      if (sale.type === 'stock') {
        const quantity = Math.min(Math.max(0, sale.quantity), sale.quantityAvailable);
        if (quantity <= 0) return prev;
        let remainingToSell = quantity;
        const stocks = prev.game404.stocks.flatMap(stock => {
          if (stock.name !== sale.name || remainingToSell <= 0) return [stock];
          const sold = Math.min(stock.quantity, remainingToSell);
          remainingToSell -= sold;
          const remaining = stock.quantity - sold;
          return remaining > 0 ? [{ ...stock, quantity: remaining }] : [];
        });
        return { ...prev, game404: { ...prev.game404, stocks } };
      }
      return {
        ...prev,
        game404: {
          ...prev.game404,
          business: prev.game404.business.filter(asset => asset.id !== sale.asset.id),
        },
      };
    });
    addLogEntry({
      type: 'asset_remove',
      message: `Cashflow 404: продан актив «${result.title}»`,
      details: `Получено: $${result.gross.toLocaleString('ru-RU')}, выгода: $${result.profit.toLocaleString('ru-RU')}`,
    });
    setSale(null);
  };

  return (
    <div className="screen">
      <div className="screen-header">
        <h1>💎 Активы 404</h1>
      </div>

      <div className="summary-grid">
        <div className="summary-card"><div className="summary-label">Акции</div><div className="summary-value">${stockValue.toLocaleString('ru-RU')}</div></div>
        <div className="summary-card"><div className="summary-label">Бизнес CF</div><div className="summary-value positive-text">${businessIncome.toLocaleString('ru-RU')}</div></div>
        <div className="summary-card"><div className="summary-label">Имущество</div><div className="summary-value">${propertyValue.toLocaleString('ru-RU')}</div></div>
        {outerCircleOpen && <div className="summary-card"><div className="summary-label">Причуды</div><div className="summary-value">${whimValue.toLocaleString('ru-RU')}</div></div>}
        <div className="summary-card negative"><div className="summary-label">Расходы имущества</div><div className="summary-value">${propertyExpenses.toLocaleString('ru-RU')}</div></div>
        {tab === 'property' && PROPERTY_TYPES.map(type => (
          <div key={type.value} className="summary-card">
            <div className="summary-label">{type.label}</div>
            <div className="summary-value">{propertyCounts[type.value]} / {type.limit}</div>
          </div>
        ))}
      </div>

      <div className="asset-tabs asset-tabs-wrap">
        <button className={`asset-tab ${tab === 'stocks' ? 'active' : ''}`} onClick={() => setTab('stocks')}>📈 Акции ({data.stocks.length})</button>
        <button className={`asset-tab ${tab === 'business' ? 'active' : ''}`} onClick={() => setTab('business')}>🏢 Бизнес ({data.business.length})</button>
        <button className={`asset-tab ${tab === 'property' ? 'active' : ''}`} onClick={() => setTab('property')}>🏠 Имущество ({data.property.length})</button>
        {outerCircleOpen && <button className={`asset-tab ${tab === 'whims' ? 'active' : ''}`} onClick={() => setTab('whims')}>✨ Причуды ({data.whims.length})</button>}
      </div>

      {tab === 'stocks' && (
        <>
          <div className="card form-card asset-form">
            <h3>{editStockId ? 'Редактировать' : '+ Добавить'} акции</h3>
            <div className="form-group">
              <label>Название</label>
              <select value={stockForm.name} onChange={event => setStockForm({ ...stockForm, name: event.target.value as Stock404Name })}>
                {STOCK_404_NAMES.map(name => <option key={name} value={name}>{name}</option>)}
              </select>
              <div className="template-chips">
                {STOCK_404_NAMES.map(name => <button key={name} type="button" className="template-chip" onClick={() => setStockForm({ ...stockForm, name })}>{name}</button>)}
              </div>
            </div>
            <div className="form-group"><label>Количество</label><input type="number" value={stockForm.quantity || ''} onChange={event => setStockForm({ ...stockForm, quantity: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
            <div className="form-group"><label>Цена</label><input type="number" value={stockForm.price || ''} onChange={event => setStockForm({ ...stockForm, price: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
            <div className="form-actions">
              <button className="btn btn-accent" onClick={saveStock}>{editStockId ? 'Сохранить' : 'Добавить'}</button>
              {editStockId && <button className="btn" onClick={() => { setEditStockId(null); setStockForm({ name: 'HGM', quantity: 0, price: 0 }); }}>Отмена</button>}
            </div>
            {currentStock && <div className="auto-hint">Редактируется: {currentStock.name}</div>}
          </div>

          <div className="items-list asset-items-grid">
            {stockGroups.length === 0 && <div className="empty-state"><div className="empty-icon">📈</div><p>Акций пока нет</p></div>}
            {stockGroups.map(group => (
              <div key={group.name} className="item-card asset-group-card stock-group-card">
                <div className="item-header">
                  <span className="item-name">{group.name}</span>
                  <div className="item-actions">
                    {group.name === 'TO' && <button className="btn btn-sm" onClick={() => setConversion({ name: 'TO', quantityAvailable: group.quantity, quantity: group.quantity, pricePerShare: 200 })}>TO → TP</button>}
                    <button className="btn btn-sm" onClick={() => setDividend({ name: group.name, quantityAvailable: group.quantity, amountPerShare: 0 })}>Получить дивиденды</button>
                    <button className="btn btn-sm" onClick={() => setSale({ type: 'stock', name: group.name, quantityAvailable: group.quantity, price: group.averagePrice, quantity: group.quantity })}>Продажа</button>
                  </div>
                </div>
                <div className="item-details"><span>Всего акций</span><strong>{group.quantity.toLocaleString('ru-RU')} шт</strong></div>
                <div className="item-details"><span>Средняя цена</span><strong>${group.averagePrice.toLocaleString('ru-RU')}</strong></div>
                <div className="item-details"><span>Стоимость</span><strong>${group.value.toLocaleString('ru-RU')}</strong></div>
                <div className="stock-lot-list">
                  {group.stocks.map(stock => (
                    <div key={stock.id} className="stock-lot-row" onClick={() => { setStockForm({ name: stock.name, quantity: stock.quantity, price: stock.price }); setEditStockId(stock.id); }}>
                      <span>Партия</span>
                      <strong>{stock.quantity.toLocaleString('ru-RU')} шт × ${stock.price.toLocaleString('ru-RU')}</strong>
                      <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeStock(stock.id); }}>🗑️</button>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'business' && (
        <>
          <div className="card form-card asset-form">
            <h3>{editBusinessId ? 'Редактировать' : '+ Добавить'} бизнес</h3>
            <div className="form-group">
              <label>Тип</label>
              <select value={businessForm.type} onChange={event => setBusinessForm({ ...businessForm, type: event.target.value as Business404Type })}>
                {availableBusinessTypes.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
              <div className="auto-hint">{businessRuleText(businessForm.type)}</div>
              {!outerCircleOpen && <div className="auto-hint">Крупные бизнесы откроются на внешнем круге.</div>}
            </div>
            <div className="form-group"><label>Название</label><input value={businessForm.name} onChange={event => setBusinessForm({ ...businessForm, name: event.target.value })} placeholder="Название бизнеса" /></div>
            <div className="form-group"><label>Доход</label><input type="number" value={businessForm.income || ''} onChange={event => setBusinessForm({ ...businessForm, income: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
            <div className="form-actions">
              <button className="btn btn-accent" onClick={saveBusiness}>{editBusinessId ? 'Сохранить' : 'Добавить'}</button>
              {editBusinessId && <button className="btn" onClick={() => { setEditBusinessId(null); setBusinessForm({ type: 'small', name: '', income: 0 }); }}>Отмена</button>}
            </div>
            {currentBusiness && <div className="auto-hint">Редактируется: {currentBusiness.name}</div>}
          </div>
          <div className="items-list">
            {data.business.length === 0 && <div className="empty-state"><div className="empty-icon">🏢</div><p>Бизнесов пока нет</p></div>}
            {data.business.map(asset => (
              <div key={asset.id} className="item-card" onClick={() => { setBusinessForm({ type: asset.type, name: asset.name, income: asset.income }); setEditBusinessId(asset.id); }}>
                <div className="item-header">
                  <span className="item-name">{getBusinessTypeLabel(asset.type)}: {asset.name}</span>
                  <div className="item-actions">
                    <button className="btn btn-sm" onClick={event => { event.stopPropagation(); setSale({ type: 'business', asset, price: 0 }); }}>Продажа</button>
                    <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeBusiness(asset.id); }}>🗑️</button>
                  </div>
                </div>
                <div className="item-details"><span>Доход</span><strong className={asset.income >= 0 ? 'positive-text' : 'negative-text'}>${asset.income.toLocaleString('ru-RU')}/мес</strong></div>
              </div>
            ))}
          </div>
        </>
      )}

      {tab === 'property' && (
        <>
          <div className="card form-card asset-form">
            <h3>{editPropertyId ? 'Редактировать' : '+ Добавить'} имущество</h3>
            <div className="form-group">
              <label>Тип</label>
              <select value={propertyForm.type} onChange={event => setPropertyForm({ ...propertyForm, type: event.target.value as PersonalProperty404Type })}>
                {PROPERTY_TYPES.map(type => <option key={type.value} value={type.value}>{type.label}</option>)}
              </select>
              <div className="auto-hint">Лимит: {getPropertyTypeMeta(propertyForm.type).limit}. Расход: ${getPropertyTypeMeta(propertyForm.type).expense.toLocaleString('ru-RU')}/мес.</div>
            </div>
            <div className="form-group"><label>Название</label><input value={propertyForm.name} onChange={event => setPropertyForm({ ...propertyForm, name: event.target.value })} placeholder={getPropertyTypeLabel(propertyForm.type)} /></div>
            <div className="form-group"><label>Стоимость</label><input type="number" value={propertyForm.cost || ''} onChange={event => setPropertyForm({ ...propertyForm, cost: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
            <div className="form-actions">
              <button className="btn btn-accent" onClick={saveProperty}>{editPropertyId ? 'Сохранить' : 'Добавить'}</button>
              {editPropertyId && <button className="btn" onClick={() => { setEditPropertyId(null); setPropertyForm({ type: 'apartment', name: '', cost: 0 }); }}>Отмена</button>}
            </div>
            {currentProperty && <div className="auto-hint">Редактируется: {currentProperty.name}</div>}
          </div>

          <div className="items-list asset-items-grid">
            {data.property.length === 0 && <div className="empty-state"><div className="empty-icon">🏠</div><p>Имущества пока нет</p></div>}
            {data.property.map(asset => {
              const meta = getPropertyTypeMeta(asset.type);
              return (
                <div key={asset.id} className="item-card" onClick={() => { setPropertyForm({ type: asset.type, name: asset.name, cost: asset.cost }); setEditPropertyId(asset.id); }}>
                  <div className="item-header">
                    <span className="item-name">{meta.label}: {asset.name}</span>
                    <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeProperty(asset.id); }}>🗑️</button>
                  </div>
                  <div className="item-details"><span>Стоимость</span><strong>${asset.cost.toLocaleString('ru-RU')}</strong></div>
                  <div className="item-details"><span>Фиксированный расход</span><strong className="negative-text">${meta.expense.toLocaleString('ru-RU')}/мес</strong></div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'whims' && (
        <>
          <div className="card form-card asset-form">
            <h3>{editWhimId ? 'Редактировать' : '+ Добавить'} причуду</h3>
            <div className="auto-field">
              <span className="auto-label">Лимит</span>
              <span className="auto-value">{data.whims.length} / 8</span>
            </div>
            <div className="form-group"><label>Название</label><input value={whimForm.name} onChange={event => setWhimForm({ ...whimForm, name: event.target.value })} placeholder="Название причуды" /></div>
            <div className="form-group"><label>Стоимость</label><input type="number" value={whimForm.cost || ''} onChange={event => setWhimForm({ ...whimForm, cost: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
            <div className="form-actions">
              <button className="btn btn-accent" onClick={saveWhim}>{editWhimId ? 'Сохранить' : 'Добавить'}</button>
              {editWhimId && <button className="btn" onClick={() => { setEditWhimId(null); setWhimForm({ name: '', cost: 0 }); }}>Отмена</button>}
            </div>
            {currentWhim && <div className="auto-hint">Редактируется: {currentWhim.name}</div>}
          </div>

          <div className="items-list asset-items-grid">
            {data.whims.length === 0 && <div className="empty-state"><div className="empty-icon">✨</div><p>Причуд пока нет</p></div>}
            {data.whims.map(asset => (
              <div key={asset.id} className="item-card" onClick={() => { setWhimForm({ name: asset.name, cost: asset.cost }); setEditWhimId(asset.id); }}>
                <div className="item-header">
                  <span className="item-name">{asset.name}</span>
                  <button className="btn-delete-sm" onClick={event => { event.stopPropagation(); removeWhim(asset.id); }}>🗑️</button>
                </div>
                <div className="item-details"><span>Стоимость</span><strong>${asset.cost.toLocaleString('ru-RU')}</strong></div>
              </div>
            ))}
          </div>
        </>
      )}

      {conversion && (() => {
        const quantity = Math.min(Math.max(0, conversion.quantity), conversion.quantityAvailable);
        const total = quantity * Math.max(0, conversion.pricePerShare);
        return (
          <div className="confirm-dialog-backdrop" onClick={() => setConversion(null)} role="presentation">
            <div className="confirm-dialog sale-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
              <h2 className="confirm-dialog-title">Конвертация TO → TP</h2>
              <p className="confirm-dialog-message">{conversion.quantityAvailable.toLocaleString('ru-RU')} акций TO доступно</p>
              <div className="form-group"><label>Количество</label><input type="number" value={conversion.quantity || ''} onChange={event => setConversion({ ...conversion, quantity: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
              <div className="form-group"><label>Стоимость за 1 шт.</label><input type="number" value={conversion.pricePerShare || ''} onChange={event => setConversion({ ...conversion, pricePerShare: Number(event.target.value) || 0 })} placeholder="200" inputMode="numeric" /></div>
              <div className="form-total">Итого: <strong>${total.toLocaleString('ru-RU')}</strong></div>
              <div className="confirm-dialog-actions">
                <button className="btn" onClick={() => setConversion(null)}>Отмена</button>
                <button className="btn btn-accent" onClick={convertTOtoTP}>Конвертировать</button>
              </div>
            </div>
          </div>
        );
      })()}

      {dividend && (() => {
        const amountPerShare = Math.max(0, dividend.amountPerShare);
        const total = dividend.quantityAvailable * amountPerShare;
        return (
          <div className="confirm-dialog-backdrop" onClick={() => setDividend(null)} role="presentation">
            <div className="confirm-dialog sale-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
              <h2 className="confirm-dialog-title">Получить дивиденды</h2>
              <p className="confirm-dialog-message">{dividend.name}: {dividend.quantityAvailable.toLocaleString('ru-RU')} акций</p>
              <div className="form-group"><label>Сколько денег за 1 шт.</label><input type="number" value={dividend.amountPerShare || ''} onChange={event => setDividend({ ...dividend, amountPerShare: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
              <div className="form-total">Итого: <strong>${total.toLocaleString('ru-RU')}</strong></div>
              <div className="confirm-dialog-actions">
                <button className="btn" onClick={() => setDividend(null)}>Отмена</button>
                <button className="btn btn-accent" onClick={receiveDividends}>Получить</button>
              </div>
            </div>
          </div>
        );
      })()}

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
              {sale.type === 'business' && (
                <div className="form-group"><label>Цена продажи</label><input type="number" value={sale.price || ''} onChange={event => setSale({ ...sale, price: Number(event.target.value) || 0 })} placeholder="0" inputMode="numeric" /></div>
              )}
              <div className="sale-summary">
                <div className="item-details"><span>Получишь денег</span><strong className="positive-text">${result.gross.toLocaleString('ru-RU')}</strong></div>
                <div className="item-details"><span>Вложено</span><strong>${result.invested.toLocaleString('ru-RU')}</strong></div>
                <div className="item-details sale-net"><span>Итоговая выгода</span><strong className={result.profit >= 0 ? 'positive-text' : 'negative-text'}>${result.profit.toLocaleString('ru-RU')}</strong></div>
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
