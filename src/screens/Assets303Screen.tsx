import { useEffect, useState } from 'react';
import { useGame } from '../useGame';
import { useConfirm } from '../useConfirm';
import { useNav } from '../nav';
import {
  calc303BusinessIncome,
  calc303RealEstateIncome,
  type Business303Type,
} from '../types';
import { generateId } from '../utils';
import {
  AddButton, Chips, CountInput, Empty, Field, FieldRow, KeyValues, ListItem, MoneyInput,
  Notice, ScreenHeader, Segmented, Sheet, TextInput, money, toneOf,
} from '../ui';

type Category = 'stocks' | 'business' | 'realEstate' | 'cars' | 'land';

type Editor =
  | { kind: 'form'; category: Category; id: string | null }
  | { kind: 'view'; category: Category; id: string }
  | { kind: 'sale'; category: Exclude<Category, 'business'>; id: string }
  | { kind: 'paydown'; id: string }
  | null;

const STOCK_TEMPLATES = ['APP', 'TSL', 'VGC'];
const ADD_LABEL: Record<Category, string> = {
  stocks: 'Купить акции',
  business: 'Открыть бизнес',
  realEstate: 'Купить недвижимость',
  cars: 'Купить машину',
  land: 'Купить землю',
};

const EMPTY_STOCK = { name: '', quantity: 0, price: 0 };
const EMPTY_RE = { description: '', cost: 0, downPayment: 0, loanPrincipal: 0, loanPayment: 0, rent: 0 };
const EMPTY_BIZ = { type: 'small' as Business303Type, name: '', income: 0 };
const EMPTY_CAR = { name: '', purchasePrice: 0 };
const EMPTY_LAND = { acres: 0, pricePerAcre: 0 };

export function Assets303Screen() {
  const { session, updateSession, addLogEntry } = useGame();
  const { intent, consumeIntent } = useNav();
  const confirm = useConfirm();
  const data = session.game303;
  const [category, setCategory] = useState<Category>('stocks');
  const [editor, setEditor] = useState<Editor>(null);

  const [stockForm, setStockForm] = useState(EMPTY_STOCK);
  const [reForm, setReForm] = useState(EMPTY_RE);
  const [bizForm, setBizForm] = useState(EMPTY_BIZ);
  const [carForm, setCarForm] = useState(EMPTY_CAR);
  const [landForm, setLandForm] = useState(EMPTY_LAND);
  const [sale, setSale] = useState({ price: 0, quantity: 0 });
  const [paydown, setPaydown] = useState({ amount: 0, newPayment: 0 });

  const hasSalary = session.income.salary > 0;
  const close = () => setEditor(null);

  const openForm = (cat: Category, id: string | null = null) => {
    if (cat === 'stocks') {
      const s = id ? data.stocks.find(x => x.id === id) : null;
      setStockForm(s ? { name: s.name, quantity: s.quantity, price: s.price } : EMPTY_STOCK);
    } else if (cat === 'realEstate') {
      const r = id ? data.realEstate.find(x => x.id === id) : null;
      setReForm(r ? { description: r.description, cost: r.cost, downPayment: r.downPayment, loanPrincipal: r.loanPrincipal, loanPayment: r.loanPayment, rent: r.rent } : EMPTY_RE);
    } else if (cat === 'business') {
      const b = id ? data.business.find(x => x.id === id) : null;
      setBizForm(b ? { type: b.type, name: b.name, income: b.income } : EMPTY_BIZ);
    } else if (cat === 'cars') {
      const c = id ? data.cars.find(x => x.id === id) : null;
      setCarForm(c ? { name: c.name, purchasePrice: c.purchasePrice } : EMPTY_CAR);
    } else {
      const l = id ? data.land.find(x => x.id === id) : null;
      setLandForm(l ? { acres: l.acres, pricePerAcre: l.pricePerAcre } : EMPTY_LAND);
    }
    setEditor({ kind: 'form', category: cat, id });
  };

  useEffect(() => {
    if (intent !== 'add-asset') return;
    consumeIntent();
    openForm(category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const patch303 = (fn: (g: typeof data) => Partial<typeof data>) =>
    updateSession(prev => ({ ...prev, game303: { ...prev.game303, ...fn(prev.game303) } }));

  const upsert = <T extends { id: string }>(list: T[], item: T, id: string | null) =>
    id ? list.map(x => x.id === id ? item : x) : [...list, item];

  /* ---------- save ---------- */
  const save = async () => {
    if (!editor || editor.kind !== 'form') return;
    const { category: cat, id } = editor;
    const newId = id ?? generateId();
    if (cat === 'stocks') {
      if (!stockForm.name.trim()) return;
      patch303(g => ({ stocks: upsert(g.stocks, { ...stockForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменены' : 'Куплены'} акции «${stockForm.name}»`, details: `${stockForm.quantity} шт × ${money(stockForm.price)}` });
    } else if (cat === 'realEstate') {
      if (!reForm.description.trim()) return;
      const loanPrincipal = Math.max(0, reForm.cost - reForm.downPayment);
      patch303(g => ({ realEstate: upsert(g.realEstate, { ...reForm, loanPrincipal, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменена' : 'Куплена'} недвижимость «${reForm.description}»`, details: `Стоимость ${money(reForm.cost)}, кредит ${money(loanPrincipal)}` });
    } else if (cat === 'business') {
      if (!bizForm.name.trim()) return;
      const editing = data.business.find(x => x.id === id);
      const smallCount = data.business.filter(x => x.type === 'small').length;
      const futureSmall = smallCount - (editing?.type === 'small' ? 1 : 0) + (bizForm.type === 'small' ? 1 : 0);
      if (hasSalary && (bizForm.type === 'large' || futureSmall > 1)) {
        const quit = await confirm({
          title: 'Придётся уволиться',
          message: 'Пока игрок получает зарплату, можно держать только один мелкий бизнес. Чтобы добавить этот, зарплата обнулится.',
          confirmText: 'Уволиться и открыть',
          tone: 'danger',
        });
        if (!quit) return;
        updateSession(prev => ({ ...prev, income: { ...prev.income, salary: 0 } }));
      }
      patch303(g => ({ business: upsert(g.business, { ...bizForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменён' : 'Открыт'} бизнес «${bizForm.name}»`, details: `Доход ${money(bizForm.income)}/мес` });
    } else if (cat === 'cars') {
      if (!carForm.name.trim()) return;
      patch303(g => ({ cars: upsert(g.cars, { ...carForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменён' : 'Куплен'} автомобиль «${carForm.name}»`, details: money(carForm.purchasePrice) });
    } else {
      if (landForm.acres <= 0) return;
      patch303(g => ({ land: upsert(g.land, { ...landForm, id: newId }, id) }));
      addLogEntry({ type: id ? 'asset_edit' : 'asset_add', message: `${id ? 'Изменена' : 'Куплена'} земля`, details: `${landForm.acres} акров × ${money(landForm.pricePerAcre)}` });
    }
    close();
  };

  const remove = async (cat: Category, id: string) => {
    if (!await confirm({ title: 'Удалить запись?', message: 'Актив исчезнет без продажи — для ошибочно добавленных записей.', confirmText: 'Удалить', tone: 'danger' })) return;
    patch303(g => ({ [cat]: (g[cat] as { id: string }[]).filter(x => x.id !== id) }) as Partial<typeof data>);
    addLogEntry({ type: 'asset_remove', message: 'Удалена запись актива' });
    close();
  };

  /* ---------- sale ---------- */
  const openSale = (cat: Exclude<Category, 'business'>, id: string) => {
    if (cat === 'stocks') { const s = data.stocks.find(x => x.id === id); if (s) setSale({ price: s.price, quantity: s.quantity }); }
    if (cat === 'realEstate') { const r = data.realEstate.find(x => x.id === id); if (r) setSale({ price: r.cost, quantity: 1 }); }
    if (cat === 'cars') { const c = data.cars.find(x => x.id === id); if (c) setSale({ price: c.purchasePrice, quantity: 1 }); }
    if (cat === 'land') { const l = data.land.find(x => x.id === id); if (l) setSale({ price: l.pricePerAcre, quantity: l.acres }); }
    setEditor({ kind: 'sale', category: cat, id });
  };

  const saleResult = (cat: Exclude<Category, 'business'>, id: string) => {
    if (cat === 'stocks') {
      const s = data.stocks.find(x => x.id === id); if (!s) return null;
      const qty = Math.min(sale.quantity, s.quantity);
      return { title: s.name, gross: qty * sale.price, debt: 0, invested: qty * s.price, qty, max: s.quantity };
    }
    if (cat === 'land') {
      const l = data.land.find(x => x.id === id); if (!l) return null;
      const qty = Math.min(sale.quantity, l.acres);
      return { title: `Земля, ${l.acres} акров`, gross: qty * sale.price, debt: 0, invested: qty * l.pricePerAcre, qty, max: l.acres };
    }
    if (cat === 'realEstate') {
      const r = data.realEstate.find(x => x.id === id); if (!r) return null;
      return { title: r.description, gross: sale.price, debt: r.loanPrincipal, invested: r.downPayment, qty: 1, max: 1 };
    }
    const c = data.cars.find(x => x.id === id); if (!c) return null;
    return { title: c.name, gross: sale.price, debt: 0, invested: c.purchasePrice, qty: 1, max: 1 };
  };

  const confirmSale = () => {
    if (!editor || editor.kind !== 'sale') return;
    const { category: cat, id } = editor;
    const r = saleResult(cat, id);
    if (!r) return;
    patch303(g => {
      if (cat === 'stocks') return { stocks: g.stocks.flatMap(s => s.id !== id ? [s] : s.quantity - r.qty > 0 ? [{ ...s, quantity: s.quantity - r.qty }] : []) };
      if (cat === 'land') return { land: g.land.flatMap(l => l.id !== id ? [l] : l.acres - r.qty > 0 ? [{ ...l, acres: l.acres - r.qty }] : []) };
      if (cat === 'realEstate') return { realEstate: g.realEstate.filter(x => x.id !== id) };
      return { cars: g.cars.filter(x => x.id !== id) };
    });
    const net = r.gross - r.debt;
    addLogEntry({
      type: 'asset_remove',
      message: `Продан актив «${r.title}»`,
      details: `Продажа ${money(r.gross)}, вложено ${money(r.invested)}, долги ${money(r.debt)}, на руки ${money(net)}, выгода ${money(net - r.invested)}`,
    });
    close();
  };

  /* ---------- paydown ---------- */
  const applyPaydown = () => {
    if (!editor || editor.kind !== 'paydown') return;
    const asset = data.realEstate.find(x => x.id === editor.id);
    if (!asset) return;
    const amount = Math.max(0, paydown.amount);
    const nextPrincipal = Math.max(0, asset.loanPrincipal - amount);
    const nextPayment = nextPrincipal === 0 ? 0 : paydown.newPayment;
    patch303(g => ({ realEstate: g.realEstate.map(x => x.id === asset.id ? { ...x, loanPrincipal: nextPrincipal, loanPayment: nextPayment } : x) }));
    addLogEntry({ type: 'asset_edit', message: `Погашен кредит «${asset.description}»`, details: `Погашено ${money(amount)}, остаток ${money(nextPrincipal)}` });
    close();
  };

  /* ---------- derived ---------- */
  const stockValue = data.stocks.reduce((s, x) => s + x.quantity * x.price, 0);
  const reIncome = calc303RealEstateIncome(data.realEstate);
  const bizIncome = calc303BusinessIncome(data.business);
  const reValue = data.realEstate.reduce((s, x) => s + x.cost, 0);
  const carValue = data.cars.reduce((s, x) => s + x.purchasePrice, 0);
  const landValue = data.land.reduce((s, x) => s + x.acres * x.pricePerAcre, 0);
  const catStats: Record<Category, [string, number, string, number | null]> = {
    stocks: ['Стоимость', stockValue, '', null],
    business: ['Бизнесов', data.business.length, 'Доход в месяц', bizIncome],
    realEstate: ['Стоимость', reValue, 'Доход в месяц', reIncome],
    cars: ['Стоимость', carValue, '', null],
    land: ['Стоимость', landValue, '', null],
  };
  const [l1, v1, l2, v2] = catStats[category];

  return (
    <div className="screen screen-assets">
      <ScreenHeader title="Активы" subtitle={<>Пассивный доход <b className="t-pos">{money(reIncome + bizIncome)}</b> в месяц</>} />

      <Segmented
        value={category}
        onChange={setCategory}
        options={[
          { value: 'stocks', label: 'Акции', count: data.stocks.length },
          { value: 'business', label: 'Бизнес', count: data.business.length },
          { value: 'realEstate', label: 'Недвижимость', count: data.realEstate.length },
          { value: 'cars', label: 'Машины', count: data.cars.length },
          { value: 'land', label: 'Земля', count: data.land.length },
        ]}
      />

      <div className="cat-summary">
        <div><span>{l1}</span><strong>{category === 'business' ? v1 : money(v1)}</strong></div>
        {v2 !== null && <div><span>{l2}</span><strong className={v2 < 0 ? 't-neg' : 't-pos'}>{money(v2)}</strong></div>}
      </div>

      <AddButton onClick={() => openForm(category)}>{ADD_LABEL[category]}</AddButton>

      <div className="list">
        {category === 'stocks' && (data.stocks.length === 0
          ? <Empty title="Акций нет" text="Купленные акции появятся здесь." />
          : data.stocks.map(s => (
            <ListItem key={s.id} title={s.name} meta={`${s.quantity.toLocaleString('ru-RU')} шт по ${money(s.price)}`} value={money(s.quantity * s.price)}
              onClick={() => setEditor({ kind: 'view', category: 'stocks', id: s.id })} />
          )))}
        {category === 'business' && (data.business.length === 0
          ? <Empty title="Бизнеса нет" text={hasSalary ? 'Пока есть зарплата, можно держать один мелкий бизнес.' : 'Откройте бизнес, когда выпадет сделка.'} />
          : data.business.map(b => (
            <ListItem key={b.id} title={b.name} meta={b.type === 'small' ? 'Мелкий' : 'Крупный'} value={`${money(b.income)}/мес`} valueTone={toneOf(b.income)}
              onClick={() => setEditor({ kind: 'view', category: 'business', id: b.id })} />
          )))}
        {category === 'realEstate' && (data.realEstate.length === 0
          ? <Empty title="Недвижимости нет" text="Квартиры и дома с арендой появятся здесь." />
          : data.realEstate.map(r => (
            <ListItem key={r.id} title={r.description} meta={`Кредит ${money(r.loanPrincipal)}`} value={`${money(r.rent - r.loanPayment)}/мес`}
              valueTone={toneOf(r.rent - r.loanPayment)} sub={money(r.cost)} onClick={() => setEditor({ kind: 'view', category: 'realEstate', id: r.id })} />
          )))}
        {category === 'cars' && (data.cars.length === 0
          ? <Empty title="Машин нет" />
          : data.cars.map(c => (
            <ListItem key={c.id} title={c.name} value={money(c.purchasePrice)} onClick={() => setEditor({ kind: 'view', category: 'cars', id: c.id })} />
          )))}
        {category === 'land' && (data.land.length === 0
          ? <Empty title="Земли нет" />
          : data.land.map(l => (
            <ListItem key={l.id} title={`${l.acres} акров`} meta={`по ${money(l.pricePerAcre)} за акр`} value={money(l.acres * l.pricePerAcre)}
              onClick={() => setEditor({ kind: 'view', category: 'land', id: l.id })} />
          )))}
      </div>

      {/* ---------- view ---------- */}
      {editor?.kind === 'view' && (() => {
        const { category: cat, id } = editor;
        let title = '';
        let rows: { label: string; value: string; tone?: 'pos' | 'neg'; strong?: boolean }[] = [];
        if (cat === 'stocks') {
          const s = data.stocks.find(x => x.id === id); if (!s) return null;
          title = s.name;
          rows = [{ label: 'Количество', value: `${s.quantity} шт` }, { label: 'Цена покупки', value: money(s.price) }, { label: 'Стоимость', value: money(s.quantity * s.price), strong: true }];
        } else if (cat === 'business') {
          const b = data.business.find(x => x.id === id); if (!b) return null;
          title = b.name;
          rows = [{ label: 'Тип', value: b.type === 'small' ? 'Мелкий' : 'Крупный' }, { label: 'Доход в месяц', value: money(b.income), tone: toneOf(b.income), strong: true }];
        } else if (cat === 'realEstate') {
          const r = data.realEstate.find(x => x.id === id); if (!r) return null;
          title = r.description;
          rows = [
            { label: 'Стоимость', value: money(r.cost) },
            { label: 'Первый взнос', value: money(r.downPayment) },
            { label: 'Остаток кредита', value: money(r.loanPrincipal), tone: r.loanPrincipal > 0 ? 'neg' : undefined },
            { label: 'Аренда', value: money(r.rent) },
            { label: 'Платёж по кредиту', value: money(r.loanPayment) },
            { label: 'Доход в месяц', value: money(r.rent - r.loanPayment), tone: toneOf(r.rent - r.loanPayment), strong: true },
          ];
        } else if (cat === 'cars') {
          const c = data.cars.find(x => x.id === id); if (!c) return null;
          title = c.name;
          rows = [{ label: 'Цена покупки', value: money(c.purchasePrice), strong: true }];
        } else {
          const l = data.land.find(x => x.id === id); if (!l) return null;
          title = `Земля, ${l.acres} акров`;
          rows = [{ label: 'Цена за акр', value: money(l.pricePerAcre) }, { label: 'Стоимость', value: money(l.acres * l.pricePerAcre), strong: true }];
        }
        const re = cat === 'realEstate' ? data.realEstate.find(x => x.id === id) : null;
        return (
          <Sheet
            title={title}
            onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => remove(cat, id)}>Удалить</button>
              <button type="button" className="btn" onClick={() => openForm(cat, id)}>Изменить</button>
              {re && re.loanPrincipal > 0 && (
                <button type="button" className="btn" onClick={() => { setPaydown({ amount: re.loanPrincipal, newPayment: 0 }); setEditor({ kind: 'paydown', id }); }}>Погасить</button>
              )}
              {cat !== 'business' && <button type="button" className="btn btn-accent" onClick={() => openSale(cat, id)}>Продать</button>}
            </>}
          >
            <KeyValues rows={rows} />
          </Sheet>
        );
      })()}

      {/* ---------- form ---------- */}
      {editor?.kind === 'form' && (
        <Sheet
          title={editor.id ? 'Изменить актив' : ADD_LABEL[editor.category]}
          onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={save}>{editor.id ? 'Сохранить' : 'Добавить'}</button>
          </>}
        >
          {editor.category === 'stocks' && <>
            <Field label="Название"><TextInput value={stockForm.name} onChange={name => setStockForm({ ...stockForm, name })} placeholder="APP" /></Field>
            <Chips options={STOCK_TEMPLATES.map(v => ({ value: v, label: v }))} value={stockForm.name} onChange={name => setStockForm({ ...stockForm, name })} />
            <FieldRow>
              <Field label="Количество"><CountInput value={stockForm.quantity} onChange={quantity => setStockForm({ ...stockForm, quantity })} /></Field>
              <Field label="Цена за акцию"><MoneyInput value={stockForm.price} onChange={price => setStockForm({ ...stockForm, price })} /></Field>
            </FieldRow>
            <KeyValues rows={[{ label: 'Всего', value: money(stockForm.quantity * stockForm.price), strong: true }]} />
          </>}
          {editor.category === 'business' && <>
            {hasSalary && <Notice tone="warn">Пока есть зарплата, доступен один мелкий бизнес. Крупный или второй мелкий — только после увольнения.</Notice>}
            <Field label="Размер">
              <Chips options={[{ value: 'small', label: 'Мелкий' }, { value: 'large', label: 'Крупный' }]} value={bizForm.type} onChange={type => setBizForm({ ...bizForm, type })} />
            </Field>
            <Field label="Название"><TextInput value={bizForm.name} onChange={name => setBizForm({ ...bizForm, name })} placeholder="Название бизнеса" /></Field>
            <Field label="Доход в месяц"><MoneyInput value={bizForm.income} onChange={income => setBizForm({ ...bizForm, income })} allowNegative /></Field>
          </>}
          {editor.category === 'realEstate' && <>
            <Field label="Описание"><TextInput value={reForm.description} onChange={description => setReForm({ ...reForm, description })} placeholder="Квартира, дом, гараж мечты" /></Field>
            <FieldRow>
              <Field label="Стоимость"><MoneyInput value={reForm.cost} onChange={cost => setReForm({ ...reForm, cost })} /></Field>
              <Field label="Первый взнос"><MoneyInput value={reForm.downPayment} onChange={downPayment => setReForm({ ...reForm, downPayment })} /></Field>
            </FieldRow>
            <FieldRow>
              <Field label="Аренда в месяц"><MoneyInput value={reForm.rent} onChange={rent => setReForm({ ...reForm, rent })} /></Field>
              <Field label="Платёж по кредиту"><MoneyInput value={reForm.loanPayment} onChange={loanPayment => setReForm({ ...reForm, loanPayment })} /></Field>
            </FieldRow>
            <KeyValues rows={[
              { label: 'Тело кредита', value: money(Math.max(0, reForm.cost - reForm.downPayment)), tone: 'neg' },
              { label: 'Доход в месяц', value: money(reForm.rent - reForm.loanPayment), tone: toneOf(reForm.rent - reForm.loanPayment), strong: true },
            ]} />
          </>}
          {editor.category === 'cars' && <>
            <Field label="Название"><TextInput value={carForm.name} onChange={name => setCarForm({ ...carForm, name })} placeholder="Марка машины" /></Field>
            <Field label="Цена покупки"><MoneyInput value={carForm.purchasePrice} onChange={purchasePrice => setCarForm({ ...carForm, purchasePrice })} /></Field>
          </>}
          {editor.category === 'land' && <>
            <FieldRow>
              <Field label="Акров"><CountInput value={landForm.acres} onChange={acres => setLandForm({ ...landForm, acres })} /></Field>
              <Field label="Цена за акр"><MoneyInput value={landForm.pricePerAcre} onChange={pricePerAcre => setLandForm({ ...landForm, pricePerAcre })} /></Field>
            </FieldRow>
            <KeyValues rows={[{ label: 'Стоимость', value: money(landForm.acres * landForm.pricePerAcre), strong: true }]} />
          </>}
        </Sheet>
      )}

      {/* ---------- sale ---------- */}
      {editor?.kind === 'sale' && (() => {
        const r = saleResult(editor.category, editor.id);
        if (!r) return null;
        const partial = editor.category === 'stocks' || editor.category === 'land';
        const net = r.gross - r.debt;
        return (
          <Sheet
            title={`Продать ${r.title}`}
            onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={confirmSale}>Продать за {money(r.gross)}</button>
            </>}
          >
            {partial ? (
              <FieldRow>
                <Field label={`Сколько, из ${r.max}`}><CountInput value={sale.quantity} onChange={quantity => setSale({ ...sale, quantity: Math.min(r.max, quantity) })} /></Field>
                <Field label={editor.category === 'land' ? 'Цена за акр' : 'Цена за акцию'}><MoneyInput value={sale.price} onChange={price => setSale({ ...sale, price })} /></Field>
              </FieldRow>
            ) : (
              <Field label="Цена продажи"><MoneyInput value={sale.price} onChange={price => setSale({ ...sale, price })} /></Field>
            )}
            <KeyValues rows={[
              { label: 'Сумма продажи', value: money(r.gross) },
              { label: 'Минус кредит', value: money(r.debt), tone: r.debt > 0 ? 'neg' : undefined },
              { label: 'Вложено', value: money(r.invested) },
              { label: 'Выгода', value: money(net - r.invested), tone: toneOf(net - r.invested) },
              { label: 'Получите на руки', value: money(net), tone: toneOf(net), strong: true },
            ]} />
          </Sheet>
        );
      })()}

      {/* ---------- paydown ---------- */}
      {editor?.kind === 'paydown' && (() => {
        const asset = data.realEstate.find(x => x.id === editor.id);
        if (!asset) return null;
        const left = Math.max(0, asset.loanPrincipal - paydown.amount);
        return (
          <Sheet
            title="Погасить кредит"
            subtitle={`${asset.description}: остаток ${money(asset.loanPrincipal)}`}
            onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={applyPaydown}>Погасить {money(Math.min(paydown.amount, asset.loanPrincipal))}</button>
            </>}
          >
            <Field label="Сколько гасите"><MoneyInput value={paydown.amount} onChange={amount => setPaydown({ ...paydown, amount: Math.min(asset.loanPrincipal, amount) })} /></Field>
            {left > 0 && (
              <Field label="Новый платёж в месяц" hint={`Сейчас ${money(asset.loanPayment)}`}>
                <MoneyInput value={paydown.newPayment} onChange={newPayment => setPaydown({ ...paydown, newPayment })} />
              </Field>
            )}
            <KeyValues rows={[{ label: 'Останется долга', value: money(left), strong: true }]} />
          </Sheet>
        );
      })()}
    </div>
  );
}
