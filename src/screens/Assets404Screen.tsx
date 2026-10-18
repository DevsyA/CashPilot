import { useEffect, useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { useNav } from '../nav';
import {
  STOCK_404_NAMES,
  calc404BusinessIncome,
  calc404PropertyExpenses,
  can404ExitOuterCircle,
  get404PropertyCounts,
  is404BusinessGroupCompatible,
  type Business404Type,
  type PersonalProperty404Type,
  type Stock404Asset,
  type Stock404Name,
} from '../types';
import { generateId } from '../utils';
import {
  AddButton, Chips, CountInput, Empty, Field, FieldRow, KeyValues, ListItem, MoneyInput,
  Notice, ScreenHeader, Segmented, Sheet, TextInput, money, toneOf,
} from '../ui';

type Category = 'stocks' | 'business' | 'property' | 'whims';

type Editor =
  | { kind: 'form'; category: Category; id: string | null }
  | { kind: 'view'; category: Exclude<Category, 'stocks'>; id: string }
  | { kind: 'stock'; name: Stock404Name }
  | { kind: 'sale-stock'; name: Stock404Name }
  | { kind: 'sale-business'; id: string }
  | { kind: 'dividend'; name: Stock404Name }
  | { kind: 'convert' }
  | null;

const BUSINESS_TYPES: { value: Business404Type; label: string }[] = [
  { value: 'small', label: 'Мелкий' },
  { value: 'medium', label: 'Средний' },
  { value: 'large', label: 'Крупный' },
  { value: 'corruptLarge', label: 'Коррупционный крупный' },
];

const PROPERTY_TYPES: { value: PersonalProperty404Type; label: string; expense: number; limit: number }[] = [
  { value: 'apartment', label: 'Квартира', expense: 200, limit: 7 },
  { value: 'car', label: 'Автомобиль', expense: 600, limit: 7 },
  { value: 'cottage', label: 'Коттедж', expense: 1000, limit: 1 },
  { value: 'yacht', label: 'Яхта', expense: 1500, limit: 1 },
  { value: 'plane', label: 'Самолёт', expense: 5000, limit: 1 },
];

const ADD_LABEL: Record<Category, string> = {
  stocks: 'Купить акции',
  business: 'Открыть бизнес',
  property: 'Купить имущество',
  whims: 'Добавить причуду',
};

const businessLabel = (type: Business404Type) => BUSINESS_TYPES.find(t => t.value === type)?.label ?? type;
const propertyMeta = (type: PersonalProperty404Type) => PROPERTY_TYPES.find(t => t.value === type) ?? PROPERTY_TYPES[0];
const isLarge = (type: Business404Type) => type === 'large' || type === 'corruptLarge';

function groupStocks(stocks: Stock404Asset[]) {
  return STOCK_404_NAMES.map(name => {
    const lots = stocks.filter(s => s.name === name);
    const quantity = lots.reduce((sum, s) => sum + s.quantity, 0);
    const value = lots.reduce((sum, s) => sum + s.quantity * s.price, 0);
    return { name, lots, quantity, value, average: quantity > 0 ? Math.round(value / quantity) : 0 };
  }).filter(group => group.quantity > 0);
}

function investedFor(stocks: Stock404Asset[], name: Stock404Name, quantity: number) {
  let left = quantity;
  let invested = 0;
  for (const s of stocks) {
    if (s.name !== name || left <= 0) continue;
    const taken = Math.min(s.quantity, left);
    invested += taken * s.price;
    left -= taken;
  }
  return invested;
}

/** Списывает акции по партиям, начиная со старых. */
function takeFromLots(stocks: Stock404Asset[], name: Stock404Name, quantity: number) {
  let left = quantity;
  return stocks.flatMap(s => {
    if (s.name !== name || left <= 0) return [s];
    const taken = Math.min(s.quantity, left);
    left -= taken;
    return s.quantity - taken > 0 ? [{ ...s, quantity: s.quantity - taken }] : [];
  });
}

export function Assets404Screen() {
  const { session, updateSession, addLogEntry } = useGame();
  const { intent, consumeIntent } = useNav();
  const confirm = useConfirm();
  const data = session.game404;
  const outerOpen = can404ExitOuterCircle(data);
  const [category, setCategory] = useState<Category>('stocks');
  const [editor, setEditor] = useState<Editor>(null);

  const [stockForm, setStockForm] = useState<{ name: Stock404Name; quantity: number; price: number }>({ name: 'HGM', quantity: 0, price: 0 });
  const [bizForm, setBizForm] = useState<{ type: Business404Type; name: string; income: number }>({ type: 'small', name: '', income: 0 });
  const [propForm, setPropForm] = useState<{ type: PersonalProperty404Type; name: string; cost: number }>({ type: 'apartment', name: '', cost: 0 });
  const [whimForm, setWhimForm] = useState({ name: '', cost: 0 });
  const [deal, setDeal] = useState({ quantity: 0, price: 0 });

  const activeCategory: Category = !outerOpen && category === 'whims' ? 'business' : category;
  const close = () => setEditor(null);
  const groups = groupStocks(data.stocks);
  const counts = get404PropertyCounts(data.property);

  const openForm = (cat: Category, id: string | null = null) => {
    if (cat === 'stocks') {
      const s = id ? data.stocks.find(x => x.id === id) : null;
      setStockForm(s ? { name: s.name, quantity: s.quantity, price: s.price } : { name: 'HGM', quantity: 0, price: 0 });
    } else if (cat === 'business') {
      const b = id ? data.business.find(x => x.id === id) : null;
      setBizForm(b ? { type: b.type, name: b.name, income: b.income } : { type: data.business[0]?.type === 'medium' ? 'medium' : 'small', name: '', income: 0 });
    } else if (cat === 'property') {
      const p = id ? data.property.find(x => x.id === id) : null;
      setPropForm(p ? { type: p.type, name: p.name, cost: p.cost } : { type: 'apartment', name: '', cost: 0 });
    } else {
      const w = id ? data.whims.find(x => x.id === id) : null;
      setWhimForm(w ? { name: w.name, cost: w.cost } : { name: '', cost: 0 });
    }
    setEditor({ kind: 'form', category: cat, id });
  };

  useEffect(() => {
    if (intent !== 'add-asset') return;
    consumeIntent();
    openForm(activeCategory);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const patch = (fn: (g: typeof data) => Partial<typeof data>) =>
    updateSession(prev => ({ ...prev, game404: { ...prev.game404, ...fn(prev.game404) } }));
  const upsert = <T extends { id: string }>(list: T[], item: T, id: string | null) =>
    id ? list.map(x => x.id === id ? item : x) : [...list, item];

  const notice = (title: string, message: string) => confirm({ title, message, confirmText: 'Понятно', cancelText: 'Закрыть' });

  /* ---------- save ---------- */
  const save = async () => {
    if (!editor || editor.kind !== 'form') return;
    const { category: cat, id } = editor;
    const newId = id ?? generateId();

    if (cat === 'stocks') {
      if (stockForm.quantity <= 0) return;
      patch(g => ({ stocks: upsert(g.stocks, { ...stockForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменена партия' : 'Куплены'} акции «${stockForm.name}»`, details: `${stockForm.quantity} шт × ${money(stockForm.price)}` });
    }

    if (cat === 'business') {
      if (!bizForm.name.trim()) return;
      if (!outerOpen && isLarge(bizForm.type)) {
        await notice('Внешний круг закрыт', 'Крупный бизнес откроется, когда будут квартира, машина и $50 000 пассивного дохода.');
        return;
      }
      if (!is404BusinessGroupCompatible(data.business, bizForm.type, id)) {
        await notice('Нельзя смешивать бизнесы', 'Крупные не сочетаются со средними и мелкими, средние — с мелкими.');
        return;
      }
      const futureSmall = data.business.filter(x => x.type === 'small' && x.id !== id).length + (bizForm.type === 'small' ? 1 : 0);
      if (session.income.salary > 0 && (bizForm.type !== 'small' || futureSmall > 1)) {
        const quit = await confirm({
          title: 'Придётся уволиться',
          message: 'С работой можно держать только один мелкий бизнес. Средний, крупный или второй мелкий — после увольнения: зарплата обнулится.',
          confirmText: 'Уволиться и открыть',
          tone: 'danger',
        });
        if (!quit) return;
        updateSession(prev => ({ ...prev, income: { ...prev.income, salary: 0 } }));
      }
      patch(g => ({ business: upsert(g.business, { ...bizForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменён' : 'Открыт'} бизнес «${bizForm.name}»`, details: `${businessLabel(bizForm.type)}, доход ${money(bizForm.income)}` });
    }

    if (cat === 'property') {
      const meta = propertyMeta(propForm.type);
      const current = id ? data.property.find(x => x.id === id) : null;
      const nextCount = counts[propForm.type] - (current?.type === propForm.type ? 1 : 0) + 1;
      if (nextCount > meta.limit) {
        await notice('Лимит имущества', `${meta.label}: максимум ${meta.limit}.`);
        return;
      }
      const asset = { id: newId, type: propForm.type, name: propForm.name.trim() || meta.label, cost: propForm.cost };
      patch(g => ({ property: upsert(g.property, asset, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменено' : 'Куплено'} имущество «${asset.name}»`, details: `${meta.label}, ${money(asset.cost)}` });
    }

    if (cat === 'whims') {
      if (!outerOpen) {
        await notice('Внешний круг закрыт', 'Причуды доступны после выхода на внешний круг.');
        return;
      }
      if (data.whims.length - (id ? 1 : 0) + 1 > 8) {
        await notice('Лимит причуд', 'Причуд может быть не больше 8.');
        return;
      }
      const asset = { id: newId, name: whimForm.name.trim() || 'Причуда', cost: whimForm.cost };
      patch(g => ({ whims: upsert(g.whims, asset, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменена' : 'Добавлена'} причуда «${asset.name}»`, details: money(asset.cost) });
    }
    close();
  };

  const remove = async (cat: Category, id: string) => {
    if (!await confirm({ title: 'Удалить запись?', message: 'Запись исчезнет без продажи — для ошибочно добавленных.', confirmText: 'Удалить', tone: 'danger' })) return;
    patch(g => ({ [cat]: (g[cat] as { id: string }[]).filter(x => x.id !== id) }) as Partial<typeof data>);
    addLogEntry({ type: 'asset_remove', message: 'Удалена запись актива' });
    close();
  };

  /* ---------- deals ---------- */
  const sellStock = (name: Stock404Name) => {
    const group = groups.find(g => g.name === name);
    if (!group) return;
    const qty = Math.min(deal.quantity, group.quantity);
    if (qty <= 0) return;
    const gross = qty * deal.price;
    const invested = investedFor(data.stocks, name, qty);
    patch(g => ({ stocks: takeFromLots(g.stocks, name, qty) }));
    addLogEntry({ type: 'asset_remove', message: `Проданы акции «${name}»`, details: `${qty} шт × ${money(deal.price)} = ${money(gross)}, выгода ${money(gross - invested)}` });
    close();
  };

  const sellBusiness = (id: string) => {
    const b = data.business.find(x => x.id === id);
    if (!b) return;
    patch(g => ({ business: g.business.filter(x => x.id !== id) }));
    addLogEntry({ type: 'asset_remove', message: `Продан бизнес «${b.name}»`, details: `Получено ${money(deal.price)}` });
    close();
  };

  const receiveDividend = (name: Stock404Name) => {
    const group = groups.find(g => g.name === name);
    if (!group) return;
    addLogEntry({ type: 'income', message: `Дивиденды «${name}»`, details: `${group.quantity} шт × ${money(deal.price)} = ${money(group.quantity * deal.price)}` });
    close();
  };

  const convert = () => {
    const group = groups.find(g => g.name === 'TO');
    if (!group) return;
    const qty = Math.min(deal.quantity, group.quantity);
    if (qty <= 0) return;
    patch(g => ({ stocks: [...takeFromLots(g.stocks, 'TO', qty), { id: generateId(), name: 'TP', quantity: qty, price: deal.price }] }));
    addLogEntry({ type: 'asset_edit', message: 'TO конвертированы в TP', details: `${qty} шт × ${money(deal.price)} = ${money(qty * deal.price)}` });
    close();
  };

  /* ---------- derived ---------- */
  const stockValue = data.stocks.reduce((s, x) => s + x.quantity * x.price, 0);
  const bizIncome = calc404BusinessIncome(data.business);
  const propExpenses = calc404PropertyExpenses(data.property);
  const whimValue = data.whims.reduce((s, x) => s + x.cost, 0);

  const businessOptions = BUSINESS_TYPES.map(t => ({
    value: t.value,
    label: t.label,
    disabled: !outerOpen && isLarge(t.value),
    hint: !outerOpen && isLarge(t.value) ? 'Откроется на внешнем круге' : undefined,
  }));

  return (
    <div className="screen screen-assets">
      <ScreenHeader title="Активы" subtitle={<>Доход бизнеса <b className="t-pos">{money(bizIncome)}</b>, содержание имущества <b className="t-neg">{money(propExpenses)}</b></>} />

      <Segmented
        value={activeCategory}
        onChange={setCategory}
        options={[
          { value: 'stocks' as Category, label: 'Акции', count: groups.length },
          { value: 'business' as Category, label: 'Бизнес', count: data.business.length },
          { value: 'property' as Category, label: 'Имущество', count: data.property.length },
          ...(outerOpen ? [{ value: 'whims' as Category, label: 'Причуды', count: data.whims.length }] : []),
        ]}
      />

      {activeCategory === 'stocks' && <div className="cat-summary"><div><span>Стоимость акций</span><strong>{money(stockValue)}</strong></div></div>}
      {activeCategory === 'business' && (
        <div className="cat-summary">
          <div><span>Доход в месяц</span><strong className="t-pos">{money(bizIncome)}</strong></div>
          <div><span>Зарплата</span><strong>{data.business.some(b => b.type !== 'small') || data.business.filter(b => b.type === 'small').length > 1 ? 'уволены' : money(session.income.salary)}</strong></div>
        </div>
      )}
      {activeCategory === 'property' && (
        <div className="property-slots">
          {PROPERTY_TYPES.map(t => (
            <div key={t.value} className={counts[t.value] > 0 ? 'is-owned' : ''}>
              <span>{t.label}</span>
              <strong>{counts[t.value]}<small>/{t.limit}</small></strong>
            </div>
          ))}
        </div>
      )}
      {activeCategory === 'whims' && (
        <div className="cat-summary">
          <div><span>Причуд</span><strong>{data.whims.length}<small> из 8</small></strong></div>
          <div><span>Потрачено</span><strong>{money(whimValue)}</strong></div>
        </div>
      )}

      <AddButton onClick={() => openForm(activeCategory)}>{ADD_LABEL[activeCategory]}</AddButton>

      <div className="list">
        {activeCategory === 'stocks' && (groups.length === 0
          ? <Empty title="Акций нет" text="Покупки одной компании по разным ценам собираются в одну позицию." />
          : groups.map(g => (
            <ListItem key={g.name} title={g.name} meta={`${g.quantity.toLocaleString('ru-RU')} шт, средняя ${money(g.average)}`}
              value={money(g.value)} sub={`${g.lots.length} ${g.lots.length === 1 ? 'партия' : 'партии'}`}
              onClick={() => setEditor({ kind: 'stock', name: g.name })} />
          )))}
        {activeCategory === 'business' && (data.business.length === 0
          ? <Empty title="Бизнеса нет" text={outerOpen ? 'Крупные и средние бизнесы не сочетаются с мелкими.' : 'Пока доступны мелкий и средний бизнес.'} />
          : data.business.map(b => (
            <ListItem key={b.id} title={b.name} meta={businessLabel(b.type)} value={`${money(b.income)}/мес`} valueTone={toneOf(b.income)}
              onClick={() => setEditor({ kind: 'view', category: 'business', id: b.id })} />
          )))}
        {activeCategory === 'property' && (data.property.length === 0
          ? <Empty title="Имущества нет" text="Квартира отменяет аренду жилья, машина — проезд." />
          : data.property.map(p => {
            const meta = propertyMeta(p.type);
            return (
              <ListItem key={p.id} title={p.name} meta={meta.label} value={money(p.cost)} sub={`−${money(meta.expense)}/мес`}
                onClick={() => setEditor({ kind: 'view', category: 'property', id: p.id })} />
            );
          }))}
        {activeCategory === 'whims' && (data.whims.length === 0
          ? <Empty title="Причуд нет" text="Для победы нужно три причуды." />
          : data.whims.map(w => (
            <ListItem key={w.id} title={w.name} value={money(w.cost)} onClick={() => setEditor({ kind: 'view', category: 'whims', id: w.id })} />
          )))}
      </div>

      {/* ---------- stock position ---------- */}
      {editor?.kind === 'stock' && (() => {
        const g = groups.find(x => x.name === editor.name);
        if (!g) return null;
        return (
          <Sheet
            title={g.name}
            subtitle={`${g.quantity.toLocaleString('ru-RU')} шт на ${money(g.value)}`}
            onClose={close}
            footer={<>
              {g.name === 'TO' && <button type="button" className="btn" onClick={() => { setDeal({ quantity: g.quantity, price: 200 }); setEditor({ kind: 'convert' }); }}>В TP</button>}
              <button type="button" className="btn" onClick={() => { setDeal({ quantity: g.quantity, price: 0 }); setEditor({ kind: 'dividend', name: g.name }); }}>Дивиденды</button>
              <button type="button" className="btn btn-accent" onClick={() => { setDeal({ quantity: g.quantity, price: g.average }); setEditor({ kind: 'sale-stock', name: g.name }); }}>Продать</button>
            </>}
          >
            <KeyValues rows={[
              { label: 'Средняя цена', value: money(g.average) },
              { label: 'Стоимость', value: money(g.value), strong: true },
            ]} />
            <h3 className="subhead">Партии</h3>
            <ul className="lot-list">
              {g.lots.map(lot => (
                <li key={lot.id}>
                  <button type="button" onClick={() => openForm('stocks', lot.id)}>
                    {lot.quantity.toLocaleString('ru-RU')} шт × {money(lot.price)}
                  </button>
                  <button type="button" className="icon-btn icon-btn-danger" onClick={() => remove('stocks', lot.id)} aria-label="Удалить партию">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" /></svg>
                  </button>
                </li>
              ))}
            </ul>
          </Sheet>
        );
      })()}

      {/* ---------- other view ---------- */}
      {editor?.kind === 'view' && (() => {
        const { category: cat, id } = editor;
        let title = '';
        let rows: { label: string; value: string; tone?: 'pos' | 'neg'; strong?: boolean }[] = [];
        if (cat === 'business') {
          const b = data.business.find(x => x.id === id); if (!b) return null;
          title = b.name;
          rows = [{ label: 'Тип', value: businessLabel(b.type) }, { label: 'Доход в месяц', value: money(b.income), tone: toneOf(b.income), strong: true }];
        } else if (cat === 'property') {
          const p = data.property.find(x => x.id === id); if (!p) return null;
          const meta = propertyMeta(p.type);
          title = p.name;
          rows = [{ label: 'Тип', value: meta.label }, { label: 'Стоимость', value: money(p.cost) }, { label: 'Содержание в месяц', value: money(meta.expense), tone: 'neg', strong: true }];
        } else {
          const w = data.whims.find(x => x.id === id); if (!w) return null;
          title = w.name;
          rows = [{ label: 'Стоимость', value: money(w.cost), strong: true }];
        }
        return (
          <Sheet
            title={title}
            onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => remove(cat, id)}>Удалить</button>
              <button type="button" className={`btn ${cat === 'business' ? '' : 'btn-accent'}`} onClick={() => openForm(cat, id)}>Изменить</button>
              {cat === 'business' && <button type="button" className="btn btn-accent" onClick={() => { setDeal({ quantity: 1, price: 0 }); setEditor({ kind: 'sale-business', id }); }}>Продать</button>}
            </>}
          >
            <KeyValues rows={rows} />
          </Sheet>
        );
      })()}

      {/* ---------- forms ---------- */}
      {editor?.kind === 'form' && (
        <Sheet
          title={editor.id ? 'Изменить' : ADD_LABEL[editor.category]}
          onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={save}>{editor.id ? 'Сохранить' : 'Добавить'}</button>
          </>}
        >
          {editor.category === 'stocks' && <>
            <Field label="Компания">
              <Chips options={STOCK_404_NAMES.map(n => ({ value: n, label: n }))} value={stockForm.name} onChange={name => setStockForm({ ...stockForm, name })} />
            </Field>
            <FieldRow>
              <Field label="Количество"><CountInput value={stockForm.quantity} onChange={quantity => setStockForm({ ...stockForm, quantity })} /></Field>
              <Field label="Цена за акцию"><MoneyInput value={stockForm.price} onChange={price => setStockForm({ ...stockForm, price })} /></Field>
            </FieldRow>
            <KeyValues rows={[{ label: 'Всего', value: money(stockForm.quantity * stockForm.price), strong: true }]} />
          </>}
          {editor.category === 'business' && <>
            <Field label="Размер" hint={!outerOpen ? 'Крупные бизнесы откроются на внешнем круге' : 'Крупные не сочетаются со средними и мелкими'}>
              <Chips options={businessOptions} value={bizForm.type} onChange={type => setBizForm({ ...bizForm, type })} />
            </Field>
            {session.income.salary > 0 && bizForm.type !== 'small' && <Notice tone="warn">Этот бизнес потребует уволиться — зарплата обнулится.</Notice>}
            <Field label="Название"><TextInput value={bizForm.name} onChange={name => setBizForm({ ...bizForm, name })} placeholder="Название бизнеса" /></Field>
            <Field label="Доход в месяц"><MoneyInput value={bizForm.income} onChange={income => setBizForm({ ...bizForm, income })} allowNegative /></Field>
          </>}
          {editor.category === 'property' && <>
            <Field label="Что покупаете" hint={`Содержание ${money(propertyMeta(propForm.type).expense)} в месяц, максимум ${propertyMeta(propForm.type).limit}`}>
              <Chips
                options={PROPERTY_TYPES.map(t => ({ value: t.value, label: `${t.label} ${counts[t.value]}/${t.limit}` }))}
                value={propForm.type}
                onChange={type => setPropForm({ ...propForm, type })}
              />
            </Field>
            <Field label="Название"><TextInput value={propForm.name} onChange={name => setPropForm({ ...propForm, name })} placeholder={propertyMeta(propForm.type).label} /></Field>
            <Field label="Стоимость"><MoneyInput value={propForm.cost} onChange={cost => setPropForm({ ...propForm, cost })} /></Field>
          </>}
          {editor.category === 'whims' && <>
            <Field label="Название"><TextInput value={whimForm.name} onChange={name => setWhimForm({ ...whimForm, name })} placeholder="Причуда" /></Field>
            <Field label="Стоимость"><MoneyInput value={whimForm.cost} onChange={cost => setWhimForm({ ...whimForm, cost })} /></Field>
          </>}
        </Sheet>
      )}

      {/* ---------- stock sale ---------- */}
      {editor?.kind === 'sale-stock' && (() => {
        const g = groups.find(x => x.name === editor.name);
        if (!g) return null;
        const qty = Math.min(deal.quantity, g.quantity);
        const gross = qty * deal.price;
        const invested = investedFor(data.stocks, g.name, qty);
        return (
          <Sheet title={`Продать ${g.name}`} subtitle="Списываются сначала самые ранние партии" onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={() => sellStock(g.name)}>Продать за {money(gross)}</button>
            </>}
          >
            <FieldRow>
              <Field label={`Сколько, из ${g.quantity}`}><CountInput value={deal.quantity} onChange={quantity => setDeal({ ...deal, quantity: Math.min(g.quantity, quantity) })} /></Field>
              <Field label="Цена за акцию"><MoneyInput value={deal.price} onChange={price => setDeal({ ...deal, price })} /></Field>
            </FieldRow>
            <KeyValues rows={[
              { label: 'Вложено', value: money(invested) },
              { label: 'Выгода', value: money(gross - invested), tone: toneOf(gross - invested) },
              { label: 'Получите', value: money(gross), strong: true },
            ]} />
          </Sheet>
        );
      })()}

      {editor?.kind === 'sale-business' && (() => {
        const b = data.business.find(x => x.id === editor.id);
        if (!b) return null;
        return (
          <Sheet title={`Продать ${b.name}`} onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={() => sellBusiness(b.id)}>Продать за {money(deal.price)}</button>
            </>}
          >
            <Field label="Цена продажи"><MoneyInput value={deal.price} onChange={price => setDeal({ ...deal, price })} /></Field>
            <Notice>Доход {money(b.income)} в месяц исчезнет из отчёта.</Notice>
          </Sheet>
        );
      })()}

      {editor?.kind === 'dividend' && (() => {
        const g = groups.find(x => x.name === editor.name);
        if (!g) return null;
        return (
          <Sheet title={`Дивиденды ${g.name}`} subtitle="Разовая выплата — попадёт в журнал" onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={() => receiveDividend(g.name)}>Получить {money(g.quantity * deal.price)}</button>
            </>}
          >
            <Field label={`На одну акцию, всего ${g.quantity} шт`}><MoneyInput value={deal.price} onChange={price => setDeal({ ...deal, price })} /></Field>
          </Sheet>
        );
      })()}

      {editor?.kind === 'convert' && (() => {
        const g = groups.find(x => x.name === 'TO');
        if (!g) return null;
        const qty = Math.min(deal.quantity, g.quantity);
        return (
          <Sheet title="Обменять TO на TP" onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={convert}>Обменять {qty} шт</button>
            </>}
          >
            <FieldRow>
              <Field label={`Сколько, из ${g.quantity}`}><CountInput value={deal.quantity} onChange={quantity => setDeal({ ...deal, quantity: Math.min(g.quantity, quantity) })} /></Field>
              <Field label="Цена TP за штуку"><MoneyInput value={deal.price} onChange={price => setDeal({ ...deal, price })} placeholder="200" /></Field>
            </FieldRow>
            <KeyValues rows={[{ label: 'Стоимость новых TP', value: money(qty * deal.price), strong: true }]} />
          </Sheet>
        );
      })()}
    </div>
  );
}
