import { DealEstimate } from '../DealEstimate';
import { useEffect, useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import { PaydayReminder } from './PaydayReminder';
import { useNav } from '../nav';
import { Assets303Screen } from './Assets303Screen';
import { Assets404Screen } from './Assets404Screen';
import { calcBusinessCF, calcDividends, calcPassiveIncome, calcRealEstateCF, calcRealEstatePlayerShare } from '../types';
import type { BusinessAsset, GameSession, RealEstateAsset, StockAsset } from '../types';
import { generateId } from '../utils';
import { sameTicker, upsertStock } from '../stocks';
import {
  AddButton, Chips, Empty, Field, FieldRow, KeyValues, ListItem, MoneyInput, CountInput,
  ScreenHeader, Segmented, Sheet, TextInput, money, toneOf,
} from '../ui';

type Category = 'stocks' | 'realEstate' | 'business';

type Editor =
  | { kind: 'form'; category: Category; id: string | null }
  | { kind: 'view'; category: Category; id: string }
  | { kind: 'sale'; category: Category; id: string }
  | null;

const STOCK_TEMPLATES = ['MYT4U', 'OK4U', 'ON'];
const REAL_ESTATE_TEMPLATES = ['Дом 3/2', 'Дом 2/1', 'Дуплекс', 'Четырёхплекс', 'Восьмиплекс'];
const BUSINESS_TEMPLATES = ['Автомойка', 'Пиццерия', 'Магазин'];

const EMPTY_STOCK = { name: '', numberOfShares: 0, costPerShare: 0, dividendPerShare: 0 };
const EMPTY_RE = { description: '', downPayment: 0, cost: 0, mortgage: 0, cashFlow: 0, owner: 'current' as 'current' | 'other', ownerName: '', ownershipPercent: 100 };
const EMPTY_BIZ = { description: '', downPayment: 0, cost: 0, liability: 0, cashFlow: 0 };

type SplitKind = 'split' | 'reverse';

/**
 * Дробление 2:1 удваивает количество и делит цены пополам, обратное 1:2 — наоборот.
 * Касается всех партий акции, а также активных опционов и коротких продаж на неё.
 * Нечётное количество при обратном дроблении округляется в пользу игрока.
 */
function applySplit(session: GameSession, ticker: string, kind: SplitKind): GameSession {
  const split = kind === 'split';
  const shares = (n: number, playerWantsMore: boolean) =>
    split ? n * 2 : playerWantsMore ? Math.ceil(n / 2) : Math.floor(n / 2);
  const price = (p: number) => split ? p / 2 : p * 2;
  return {
    ...session,
    assets: {
      ...session.assets,
      stocks: session.assets.stocks.map(s => sameTicker(s.name, ticker)
        ? { ...s, numberOfShares: shares(s.numberOfShares, true), costPerShare: price(s.costPerShare), dividendPerShare: price(s.dividendPerShare) }
        : s),
    },
    options: session.options.map(o => o.status === 'active' && sameTicker(o.assetName, ticker)
      ? { ...o, quantity: shares(o.quantity, true), strikePrice: price(o.strikePrice) }
      : o),
    // В короткой продаже акции взяты в долг: меньше акций — меньше возвращать.
    shortSales: session.shortSales.map(x => x.status !== 'exercised' && sameTicker(x.assetName, ticker)
      ? { ...x, numberOfShares: shares(x.numberOfShares, false), pricePerShare: price(x.pricePerShare) }
      : x),
  };
}

const CATEGORY_NOUN: Record<Category, string> = { stocks: 'акции', realEstate: 'недвижимость', business: 'бизнес' };

function AssetsLegacyScreen() {
  const { session, updateSession } = useGame();
  const { intent, consumeIntent } = useNav();
  const confirm = useConfirm();
  const [category, setCategory] = useState<Category>('stocks');
  const [editor, setEditor] = useState<Editor>(null);
  const a = session.assets;

  const [stockForm, setStockForm] = useState(EMPTY_STOCK);
  const [reForm, setReForm] = useState(EMPTY_RE);
  const [bizForm, setBizForm] = useState(EMPTY_BIZ);
  const [sale, setSale] = useState({ price: 0, quantity: 0 });

  const openForm = (cat: Category, id: string | null = null) => {
    if (cat === 'stocks') {
      const s = id ? a.stocks.find(item => item.id === id) : null;
      setStockForm(s ? { name: s.name, numberOfShares: s.numberOfShares, costPerShare: s.costPerShare, dividendPerShare: s.dividendPerShare } : EMPTY_STOCK);
    } else if (cat === 'realEstate') {
      const r = id ? a.realEstate.find(item => item.id === id) : null;
      setReForm(r ? { description: r.description, downPayment: r.downPayment, cost: r.cost, mortgage: r.mortgage, cashFlow: r.cashFlow, owner: r.owner ?? 'current', ownerName: r.ownerName ?? '', ownershipPercent: r.ownershipPercent ?? 100 } : EMPTY_RE);
    } else {
      const b = id ? a.business.find(item => item.id === id) : null;
      setBizForm(b ? { description: b.description, downPayment: b.downPayment, cost: b.cost, liability: b.liability, cashFlow: b.cashFlow } : EMPTY_BIZ);
    }
    setEditor({ kind: 'form', category: cat, id });
  };

  useEffect(() => {
    if (intent !== 'add-asset') return;
    consumeIntent();
    openForm(category);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intent]);

  const close = () => setEditor(null);

  /* ---------- save ---------- */
  const save = () => {
    if (!editor || editor.kind !== 'form') return;
    const { id } = editor;
    if (editor.category === 'stocks') {
      const lot = { ...stockForm, name: stockForm.name.trim() || 'Акции', id: id ?? generateId() };
      const merging = a.stocks.some(s => s.id !== id && sameTicker(s.name, lot.name));
      updateSession(prev => ({ ...prev, assets: { ...prev.assets, stocks: upsertStock(prev.assets.stocks, lot, id) } }),
        merging ? `Докуплено: ${lot.name}` : id ? 'Изменения сохранены' : `Куплено: ${lot.name}`);
    } else if (editor.category === 'realEstate') {
      const next = { ...reForm, description: reForm.description.trim() || 'Недвижимость', mortgage: Math.max(0, reForm.cost - reForm.downPayment) };
      updateSession(prev => {
        const realEstate = id
          ? prev.assets.realEstate.map(r => r.id === id ? { ...next, id } : r)
          : [...prev.assets.realEstate, { ...next, id: generateId() }];
        return { ...prev, assets: { ...prev.assets, realEstate } };
      }, id ? 'Изменения сохранены' : `Куплено: ${next.description}`);
    } else {
      const next = { ...bizForm, description: bizForm.description.trim() || 'Бизнес' };
      updateSession(prev => {
        const business = id
          ? prev.assets.business.map(b => b.id === id ? { ...next, id } : b)
          : [...prev.assets.business, { ...next, id: generateId() }];
        return { ...prev, assets: { ...prev.assets, business } };
      }, id ? 'Изменения сохранены' : `Куплено: ${next.description}`);
    }
    close();
  };

  /* ---------- delete ---------- */
  const remove = async (cat: Category, id: string) => {
    if (!await confirm({
      title: 'Удалить запись?',
      message: 'Актив исчезнет без продажи — используйте это, если он был добавлен по ошибке.',
      confirmText: 'Удалить',
      tone: 'danger',
    })) return;
    updateSession(prev => ({
      ...prev,
      assets: {
        stocks: cat === 'stocks' ? prev.assets.stocks.filter(s => s.id !== id) : prev.assets.stocks,
        realEstate: cat === 'realEstate' ? prev.assets.realEstate.filter(r => r.id !== id) : prev.assets.realEstate,
        business: cat === 'business' ? prev.assets.business.filter(b => b.id !== id) : prev.assets.business,
      },
    }), 'Запись удалена');
    close();
  };

  /* ---------- sale ---------- */
  const openSale = (cat: Category, id: string) => {
    if (cat === 'stocks') {
      const s = a.stocks.find(item => item.id === id);
      if (s) setSale({ price: s.costPerShare, quantity: s.numberOfShares });
    } else if (cat === 'realEstate') {
      const r = a.realEstate.find(item => item.id === id);
      if (r) setSale({ price: calcRealEstatePlayerShare(r.cost, r), quantity: 1 });
    } else {
      const b = a.business.find(item => item.id === id);
      if (b) setSale({ price: b.cost, quantity: 1 });
    }
    setEditor({ kind: 'sale', category: cat, id });
  };

  const saleResult = (cat: Category, id: string) => {
    if (cat === 'stocks') {
      const s = a.stocks.find(item => item.id === id);
      if (!s) return null;
      const qty = Math.min(sale.quantity, s.numberOfShares);
      return { title: s.name, gross: qty * sale.price, debt: 0, net: qty * sale.price, qty };
    }
    if (cat === 'realEstate') {
      const r = a.realEstate.find(item => item.id === id);
      if (!r) return null;
      const debt = calcRealEstatePlayerShare(r.mortgage, r);
      return { title: r.description, gross: sale.price, debt, net: sale.price - debt, qty: 1 };
    }
    const b = a.business.find(item => item.id === id);
    if (!b) return null;
    return { title: b.description, gross: sale.price, debt: b.liability, net: sale.price - b.liability, qty: 1 };
  };

  const confirmSale = () => {
    if (!editor || editor.kind !== 'sale') return;
    const { category: cat, id } = editor;
    const result = saleResult(cat, id);
    if (!result) return;
    updateSession(prev => {
      if (cat === 'stocks') {
        const stocks = prev.assets.stocks.flatMap(s => {
          if (s.id !== id) return [s];
          const left = s.numberOfShares - result.qty;
          return left > 0 ? [{ ...s, numberOfShares: left }] : [];
        });
        return { ...prev, assets: { ...prev.assets, stocks } };
      }
      if (cat === 'realEstate') return { ...prev, assets: { ...prev.assets, realEstate: prev.assets.realEstate.filter(r => r.id !== id) } };
      return { ...prev, assets: { ...prev.assets, business: prev.assets.business.filter(b => b.id !== id) } };
    }, `Продано: ${result.title}`);
    close();
  };

  /* ---------- derived ---------- */
  const stockValue = a.stocks.reduce((s, x) => s + x.numberOfShares * x.costPerShare, 0);
  const reValue = a.realEstate.reduce((s, x) => s + calcRealEstatePlayerShare(x.cost, x), 0);
  const bizValue = a.business.reduce((s, x) => s + x.cost, 0);
  const catIncome = category === 'stocks' ? calcDividends(a) : category === 'realEstate' ? calcRealEstateCF(a) : calcBusinessCF(a);
  const catValue = category === 'stocks' ? stockValue : category === 'realEstate' ? reValue : bizValue;

  const splitStock = async (ticker: string, kind: SplitKind) => {
    const isOptionsGame = session.gameVersion === '202';
    const ok = await confirm({
      title: kind === 'split' ? `Дробление ${ticker} 2:1` : `Обратное дробление ${ticker} 1:2`,
      message: (kind === 'split'
        ? 'Количество акций удвоится, цена и дивиденд на акцию уменьшатся вдвое.'
        : 'Количество акций уменьшится вдвое (нечётное округлится в вашу пользу), цена и дивиденд на акцию удвоятся.')
        + ` Изменятся все партии ${ticker}${isOptionsGame ? ', а также опционы и короткие продажи на неё' : ''}.`,
      confirmText: 'Применить',
    });
    if (!ok) return;
    updateSession(prev => applySplit(prev, ticker, kind), kind === 'split' ? `Дробление ${ticker} 2:1` : `Обратное дробление ${ticker}`);
    close();
  };

  const findStock = (id: string) => a.stocks.find(s => s.id === id) as StockAsset;
  const findRe = (id: string) => a.realEstate.find(r => r.id === id) as RealEstateAsset;
  const findBiz = (id: string) => a.business.find(b => b.id === id) as BusinessAsset;

  return (
    <div className="screen screen-assets">
      <ScreenHeader title="Активы" subtitle={<>Пассивный доход <b className="t-pos">{money(calcPassiveIncome(a))}</b> в месяц</>} />
      <PaydayReminder />

      <Segmented
        value={category}
        onChange={setCategory}
        options={[
          { value: 'stocks', label: 'Акции', count: a.stocks.length },
          { value: 'realEstate', label: 'Недвижимость', count: a.realEstate.length },
          { value: 'business', label: 'Бизнес', count: a.business.length },
        ]}
      />

      <div className="cat-summary">
        <div><span>Стоимость</span><strong>{money(catValue)}</strong></div>
        <div><span>{category === 'stocks' ? 'Дивиденды' : 'Поток'} в месяц</span><strong className={catIncome < 0 ? 't-neg' : 't-pos'}>{money(catIncome)}</strong></div>
      </div>

      <AddButton onClick={() => openForm(category)}>
        {category === 'stocks' ? 'Купить акции' : category === 'realEstate' ? 'Купить недвижимость' : 'Купить бизнес'}
      </AddButton>

      <div className="list">
        {category === 'stocks' && (a.stocks.length === 0
          ? <Empty title="Акций нет" text="Купленные акции и фонды появятся здесь. Дивиденды попадут в отчёт автоматически." />
          : a.stocks.map(s => (
            <ListItem
              key={s.id}
              title={s.name}
              meta={`${s.numberOfShares.toLocaleString('ru-RU')} шт по ${money(s.costPerShare)}`}
              value={money(s.numberOfShares * s.costPerShare)}
              sub={s.dividendPerShare > 0 ? `+${money(s.numberOfShares * s.dividendPerShare)}/мес` : undefined}
              onClick={() => setEditor({ kind: 'view', category: 'stocks', id: s.id })}
            />
          )))}
        {category === 'realEstate' && (a.realEstate.length === 0
          ? <Empty title="Недвижимости нет" text="Добавьте дом или квартиру, когда купите сделку." />
          : a.realEstate.map(r => {
            const cf = calcRealEstatePlayerShare(r.cashFlow, r);
            return (
              <ListItem
                key={r.id}
                title={r.description}
                meta={`Ипотека ${money(r.mortgage)}${(r.ownershipPercent ?? 100) < 100 ? `, доля ${r.ownershipPercent}%` : ''}`}
                value={`${money(cf)}/мес`}
                valueTone={toneOf(cf)}
                sub={money(calcRealEstatePlayerShare(r.cost, r))}
                onClick={() => setEditor({ kind: 'view', category: 'realEstate', id: r.id })}
              />
            );
          }))}
        {category === 'business' && (a.business.length === 0
          ? <Empty title="Бизнеса нет" text="Добавьте бизнес, когда купите его на поле." />
          : a.business.map(b => (
            <ListItem
              key={b.id}
              title={b.description}
              meta={`Долг ${money(b.liability)}`}
              value={`${money(b.cashFlow)}/мес`}
              valueTone={toneOf(b.cashFlow)}
              sub={money(b.cost)}
              onClick={() => setEditor({ kind: 'view', category: 'business', id: b.id })}
            />
          )))}
      </div>

      {/* ---------- view ---------- */}
      {editor?.kind === 'view' && (() => {
        const { category: cat, id } = editor;
        let title = '';
        let rows: { label: string; value: string; tone?: 'pos' | 'neg'; strong?: boolean }[] = [];
        if (cat === 'stocks') {
          const s = findStock(id); if (!s) return null;
          title = s.name;
          rows = [
            { label: 'Количество', value: `${s.numberOfShares.toLocaleString('ru-RU')} шт` },
            { label: 'Цена покупки', value: money(s.costPerShare) },
            { label: 'Стоимость', value: money(s.numberOfShares * s.costPerShare), strong: true },
            { label: 'Дивиденды в месяц', value: money(s.numberOfShares * s.dividendPerShare), tone: 'pos' },
          ];
        } else if (cat === 'realEstate') {
          const r = findRe(id); if (!r) return null;
          const cf = calcRealEstatePlayerShare(r.cashFlow, r);
          title = r.description;
          rows = [
            { label: 'Стоимость', value: money(r.cost) },
            { label: 'Первый взнос', value: money(r.downPayment) },
            { label: 'Ипотека', value: money(r.mortgage), tone: 'neg' },
            { label: 'Доля игрока', value: `${r.ownershipPercent ?? 100}%` },
            ...(r.owner === 'other' ? [{ label: 'Совладелец', value: r.ownerName || 'Другой игрок' }] : []),
            { label: 'Поток в месяц', value: money(cf), tone: toneOf(cf), strong: true },
          ];
        } else {
          const b = findBiz(id); if (!b) return null;
          title = b.description;
          rows = [
            { label: 'Стоимость', value: money(b.cost) },
            { label: 'Первый взнос', value: money(b.downPayment) },
            { label: 'Долг', value: money(b.liability), tone: 'neg' },
            { label: 'Поток в месяц', value: money(b.cashFlow), tone: toneOf(b.cashFlow), strong: true },
          ];
        }
        return (
          <Sheet
            title={title}
            subtitle={CATEGORY_NOUN[cat]}
            onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => remove(cat, id)}>Удалить</button>
              <button type="button" className="btn" onClick={() => openForm(cat, id)}>Изменить</button>
              <button type="button" className="btn btn-accent" onClick={() => openSale(cat, id)}>Продать</button>
            </>}
          >
            <KeyValues rows={rows} />
            {cat === 'stocks' && (
              <div className="split-actions">
                <button type="button" className="btn btn-sm" onClick={() => splitStock(findStock(id).name, 'split')}>Дробление 2:1</button>
                <button type="button" className="btn btn-sm" onClick={() => splitStock(findStock(id).name, 'reverse')}>Обратное 1:2</button>
              </div>
            )}
          </Sheet>
        );
      })()}

      {/* ---------- form ---------- */}
      {editor?.kind === 'form' && (
        <Sheet
          title={editor.id ? 'Изменить актив' : editor.category === 'stocks' ? 'Купить акции' : editor.category === 'realEstate' ? 'Купить недвижимость' : 'Купить бизнес'}
          onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={save}>{editor.id ? 'Сохранить' : 'Добавить'}</button>
          </>}
        >
          {editor.category === 'stocks' && <>
            <Field label="Название (необязательно)" hint={a.stocks.some(s => s.id !== editor.id && stockForm.name.trim() && sameTicker(s.name, stockForm.name)) ? 'Такая акция уже есть — покупка добавится к позиции по средней цене' : undefined}>
              <TextInput value={stockForm.name} onChange={name => setStockForm({ ...stockForm, name })} placeholder="Например, MYT4U" list="asset-name-templates" />
            </Field>
            <Chips options={STOCK_TEMPLATES.map(v => ({ value: v, label: v }))} value={stockForm.name} onChange={name => setStockForm({ ...stockForm, name })} />
            <FieldRow>
              <Field label="Количество"><CountInput value={stockForm.numberOfShares} onChange={v => setStockForm({ ...stockForm, numberOfShares: v })} /></Field>
              <Field label="Цена за акцию"><MoneyInput value={stockForm.costPerShare} onChange={v => setStockForm({ ...stockForm, costPerShare: v })} /></Field>
            </FieldRow>
            <Field label="Дивиденд на акцию в месяц" hint="Для фондов и сертификатов — доход на единицу">
              <MoneyInput value={stockForm.dividendPerShare} onChange={v => setStockForm({ ...stockForm, dividendPerShare: v })} />
            </Field>
            <KeyValues rows={[
              { label: 'Всего потрачено', value: money(stockForm.numberOfShares * stockForm.costPerShare), strong: true },
              { label: 'Дивиденды в месяц', value: money(stockForm.numberOfShares * stockForm.dividendPerShare), tone: 'pos' },
            ]} />
            {!editor.id && <DealEstimate invested={stockForm.numberOfShares * stockForm.costPerShare} monthly={stockForm.numberOfShares * stockForm.dividendPerShare} />}
          </>}

          {editor.category === 'realEstate' && <>
            <Field label="Описание (необязательно)">
              <TextInput value={reForm.description} onChange={description => setReForm({ ...reForm, description })} placeholder="Например, дом 3/2" />
            </Field>
            <Chips options={REAL_ESTATE_TEMPLATES.map(v => ({ value: v, label: v }))} value={reForm.description} onChange={description => setReForm({ ...reForm, description })} />
            <FieldRow>
              <Field label="Стоимость"><MoneyInput value={reForm.cost} onChange={v => setReForm({ ...reForm, cost: v })} /></Field>
              <Field label="Первый взнос"><MoneyInput value={reForm.downPayment} onChange={v => setReForm({ ...reForm, downPayment: v })} /></Field>
            </FieldRow>
            <Field label="Денежный поток в месяц" hint="Отрицательный поток — кнопкой ±">
              <MoneyInput value={reForm.cashFlow} onChange={v => setReForm({ ...reForm, cashFlow: v })} allowNegative />
            </Field>
            <Field label="Кому принадлежит">
              <Chips
                options={[{ value: 'current', label: 'Только мне' }, { value: 'other', label: 'Вместе с игроком' }]}
                value={reForm.owner}
                onChange={owner => setReForm({ ...reForm, owner, ownershipPercent: owner === 'current' ? 100 : reForm.ownershipPercent === 100 ? 50 : reForm.ownershipPercent })}
              />
            </Field>
            {reForm.owner === 'other' && (
              <FieldRow>
                <Field label="Имя совладельца"><TextInput value={reForm.ownerName} onChange={ownerName => setReForm({ ...reForm, ownerName })} placeholder="Игрок" /></Field>
                <Field label="Моя доля, %"><CountInput value={reForm.ownershipPercent} onChange={v => setReForm({ ...reForm, ownershipPercent: Math.min(100, v) })} placeholder="50" /></Field>
              </FieldRow>
            )}
            <KeyValues rows={[
              { label: 'Ипотека', value: money(Math.max(0, reForm.cost - reForm.downPayment)), tone: 'neg' },
              { label: 'Мой поток в месяц', value: money(calcRealEstatePlayerShare(reForm.cashFlow, reForm)), tone: toneOf(reForm.cashFlow), strong: true },
            ]} />
            {!editor.id && <DealEstimate invested={calcRealEstatePlayerShare(reForm.downPayment, reForm)} monthly={calcRealEstatePlayerShare(reForm.cashFlow, reForm)} />}
          </>}

          {editor.category === 'business' && <>
            <Field label="Название (необязательно)">
              <TextInput value={bizForm.description} onChange={description => setBizForm({ ...bizForm, description })} placeholder="Например, автомойка" />
            </Field>
            <Chips options={BUSINESS_TEMPLATES.map(v => ({ value: v, label: v }))} value={bizForm.description} onChange={description => setBizForm({ ...bizForm, description })} />
            <FieldRow>
              <Field label="Стоимость"><MoneyInput value={bizForm.cost} onChange={v => setBizForm({ ...bizForm, cost: v })} /></Field>
              <Field label="Первый взнос"><MoneyInput value={bizForm.downPayment} onChange={v => setBizForm({ ...bizForm, downPayment: v })} /></Field>
            </FieldRow>
            <FieldRow>
              <Field label="Долг"><MoneyInput value={bizForm.liability} onChange={v => setBizForm({ ...bizForm, liability: v })} /></Field>
              <Field label="Поток в месяц"><MoneyInput value={bizForm.cashFlow} onChange={v => setBizForm({ ...bizForm, cashFlow: v })} allowNegative /></Field>
            </FieldRow>
            {!editor.id && <DealEstimate invested={bizForm.downPayment || bizForm.cost} monthly={bizForm.cashFlow} />}
          </>}
        </Sheet>
      )}

      {/* ---------- sale ---------- */}
      {editor?.kind === 'sale' && (() => {
        const result = saleResult(editor.category, editor.id);
        if (!result) return null;
        const isStock = editor.category === 'stocks';
        const max = isStock ? findStock(editor.id).numberOfShares : 1;
        return (
          <Sheet
            title={`Продать ${result.title}`}
            subtitle="Долги по активу гасятся из суммы продажи"
            onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={confirmSale}>Продать за {money(result.gross)}</button>
            </>}
          >
            {isStock ? (
              <FieldRow>
                <Field label={`Сколько, из ${max}`}><CountInput value={sale.quantity} onChange={v => setSale({ ...sale, quantity: Math.min(max, v) })} /></Field>
                <Field label="Цена за акцию"><MoneyInput value={sale.price} onChange={v => setSale({ ...sale, price: v })} /></Field>
              </FieldRow>
            ) : (
              <Field label={editor.category === 'realEstate' ? 'Цена продажи моей доли' : 'Цена продажи'}>
                <MoneyInput value={sale.price} onChange={v => setSale({ ...sale, price: v })} />
              </Field>
            )}
            <KeyValues rows={[
              { label: 'Сумма продажи', value: money(result.gross) },
              { label: 'Минус долги', value: money(result.debt), tone: result.debt > 0 ? 'neg' : undefined },
              { label: 'Получите на руки', value: money(result.net), tone: toneOf(result.net), strong: true },
            ]} />
          </Sheet>
        );
      })()}
    </div>
  );
}

export function AssetsScreen() {
  const { session } = useGame();
  if (session.gameVersion === '404') return <Assets404Screen />;
  if (session.gameVersion === '303') return <Assets303Screen />;
  return <AssetsLegacyScreen />;
}
