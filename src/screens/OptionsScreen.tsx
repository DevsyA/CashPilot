import { useState } from 'react';
import { useConfirm } from '../useConfirm';
import { useGame } from '../useGame';
import type { OptionContract, OptionType, ShortSale } from '../types';
import { generateId } from '../utils';
import {
  AddButton, Chips, CountInput, Empty, Field, FieldRow, KeyValues, ListItem, MoneyInput,
  ScreenHeader, Segmented, Sheet, TextInput, money, signedMoney, toneOf,
} from '../ui';

type Tab = 'options' | 'shorts';
type Editor =
  | { kind: 'option-form'; id: string | null }
  | { kind: 'option-view'; id: string }
  | { kind: 'short-form'; id: string | null }
  | { kind: 'short-view'; id: string }
  | { kind: 'exercise-option'; id: string }
  | { kind: 'exercise-short'; id: string }
  | null;

const TEMPLATES = ['MYT4U', 'OK4U', 'ON'];
const STATUS_LABEL: Record<OptionContract['status'], string> = { active: 'Активен', exercised: 'Исполнен', expired: 'Истёк' };

const optionPL = (o: OptionContract, price: number) => (o.type === 'call' ? price - o.strikePrice : o.strikePrice - price) * o.quantity;
const shortPL = (s: ShortSale, price: number) => s.numberOfShares * (s.pricePerShare - price);

export function OptionsScreen() {
  const { session, updateSession, addLogEntry } = useGame();
  const confirm = useConfirm();
  const [tab, setTab] = useState<Tab>('options');
  const [editor, setEditor] = useState<Editor>(null);
  const [optForm, setOptForm] = useState({ assetName: '', type: 'call' as OptionType, strikePrice: 0, quantity: 1, expiresInTurns: 3 });
  const [shortForm, setShortForm] = useState({ assetName: '', numberOfShares: 0, pricePerShare: 0 });
  const [execPrice, setExecPrice] = useState(0);
  const close = () => setEditor(null);

  const options = session.options;
  const shorts = session.shortSales;
  const active = options.filter(o => o.status === 'active');
  const openShorts = shorts.filter(s => s.status !== 'exercised');
  const closedPL = options.reduce((sum, o) => sum + (o.status === 'exercised' && o.executionPrice !== undefined ? optionPL(o, o.executionPrice) : 0), 0)
    + shorts.reduce((sum, s) => sum + (s.status === 'exercised' && s.executionPrice !== undefined ? shortPL(s, s.executionPrice) : 0), 0);

  const openOptionForm = (id: string | null) => {
    const o = id ? options.find(x => x.id === id) : null;
    setOptForm(o ? { assetName: o.assetName, type: o.type, strikePrice: o.strikePrice, quantity: o.quantity, expiresInTurns: o.expiresInTurns } : { assetName: '', type: 'call', strikePrice: 0, quantity: 1, expiresInTurns: 3 });
    setEditor({ kind: 'option-form', id });
  };
  const openShortForm = (id: string | null) => {
    const s = id ? shorts.find(x => x.id === id) : null;
    setShortForm(s ? { assetName: s.assetName, numberOfShares: s.numberOfShares, pricePerShare: s.pricePerShare } : { assetName: '', numberOfShares: 0, pricePerShare: 0 });
    setEditor({ kind: 'short-form', id });
  };

  const saveOption = (id: string | null) => {
    if (!optForm.assetName.trim()) return;
    updateSession(prev => ({
      ...prev,
      options: id
        ? prev.options.map(o => o.id === id ? { ...o, ...optForm } : o)
        : [...prev.options, { ...optForm, id: generateId(), status: 'active' }],
    }));
    addLogEntry({ type: 'option', message: `${id ? 'Изменён' : 'Куплен'} опцион ${optForm.type} «${optForm.assetName}»`, details: `Strike ${money(optForm.strikePrice)}, контрактов ${optForm.quantity}` });
    close();
  };

  const saveShort = (id: string | null) => {
    if (!shortForm.assetName.trim()) return;
    updateSession(prev => ({
      ...prev,
      shortSales: id
        ? prev.shortSales.map(s => s.id === id ? { ...s, ...shortForm } : s)
        : [...prev.shortSales, { ...shortForm, id: generateId(), status: 'active' }],
    }));
    addLogEntry({ type: 'short', message: `${id ? 'Изменена' : 'Открыта'} короткая продажа «${shortForm.assetName}»`, details: `${shortForm.numberOfShares} шт × ${money(shortForm.pricePerShare)}` });
    close();
  };

  const removeItem = async (kind: 'option' | 'short', id: string) => {
    if (!await confirm({ title: 'Удалить запись?', message: 'Запись исчезнет без расчёта результата.', confirmText: 'Удалить', tone: 'danger' })) return;
    updateSession(prev => kind === 'option'
      ? { ...prev, options: prev.options.filter(o => o.id !== id) }
      : { ...prev, shortSales: prev.shortSales.filter(s => s.id !== id) });
    addLogEntry({ type: kind, message: kind === 'option' ? 'Удалён опцион' : 'Удалена короткая продажа' });
    close();
  };

  const expire = (id: string) => {
    const o = options.find(x => x.id === id);
    updateSession(prev => ({ ...prev, options: prev.options.map(x => x.id === id ? { ...x, status: 'expired' } : x) }));
    if (o) addLogEntry({ type: 'option', message: `Опцион «${o.assetName}» истёк` });
    close();
  };

  const exercise = () => {
    if (editor?.kind === 'exercise-option') {
      const o = options.find(x => x.id === editor.id); if (!o) return;
      updateSession(prev => ({ ...prev, options: prev.options.map(x => x.id === o.id ? { ...x, status: 'exercised', executionPrice: execPrice } : x) }));
      addLogEntry({ type: 'option', message: `Опцион «${o.assetName}» исполнен`, details: `Цена ${money(execPrice)}, результат ${signedMoney(optionPL(o, execPrice))}` });
    }
    if (editor?.kind === 'exercise-short') {
      const s = shorts.find(x => x.id === editor.id); if (!s) return;
      updateSession(prev => ({ ...prev, shortSales: prev.shortSales.map(x => x.id === s.id ? { ...x, status: 'exercised', executionPrice: execPrice } : x) }));
      addLogEntry({ type: 'short', message: `Короткая продажа «${s.assetName}» закрыта`, details: `Цена ${money(execPrice)}, результат ${signedMoney(shortPL(s, execPrice))}` });
    }
    close();
  };

  return (
    <div className="screen screen-assets">
      <ScreenHeader title="Опционы и шорты" subtitle={<>Закрытые сделки принесли <b className={closedPL < 0 ? 't-neg' : 't-pos'}>{signedMoney(closedPL)}</b></>} />

      <Segmented value={tab} onChange={setTab} options={[
        { value: 'options', label: 'Опционы', count: active.length },
        { value: 'shorts', label: 'Короткие продажи', count: openShorts.length },
      ]} />

      {tab === 'options' && <>
        <AddButton onClick={() => openOptionForm(null)}>Купить опцион</AddButton>
        <p className="hint-line">Срок активных опционов уменьшается на круг при каждом броске кубика.</p>
        <div className="list">
          {options.length === 0 ? <Empty title="Опционов нет" text="Call — право купить по цене strike, put — право продать." /> : options.map(o => (
            <ListItem
              key={o.id}
              muted={o.status !== 'active'}
              title={<>{o.assetName} <span className={`tag tag-${o.type}`}>{o.type}</span></>}
              meta={o.status === 'active' ? `Strike ${money(o.strikePrice)}, осталось ${o.expiresInTurns} кр.` : STATUS_LABEL[o.status]}
              value={o.status === 'exercised' && o.executionPrice !== undefined ? signedMoney(optionPL(o, o.executionPrice)) : `${o.quantity} шт`}
              valueTone={o.status === 'exercised' && o.executionPrice !== undefined ? toneOf(optionPL(o, o.executionPrice)) : undefined}
              sub={o.status === 'active' ? <span className="turn-dots">{Array.from({ length: Math.min(8, Math.max(0, o.expiresInTurns)) }).map((_, i) => <i key={i} />)}</span> : undefined}
              onClick={() => setEditor({ kind: 'option-view', id: o.id })}
            />
          ))}
        </div>
      </>}

      {tab === 'shorts' && <>
        <AddButton onClick={() => openShortForm(null)}>Открыть короткую продажу</AddButton>
        <div className="list">
          {shorts.length === 0 ? <Empty title="Коротких продаж нет" text="Зарабатываете, если цена акции упадёт ниже цены открытия." /> : shorts.map(s => {
            const done = s.status === 'exercised' && s.executionPrice !== undefined;
            const pl = done ? shortPL(s, s.executionPrice ?? 0) : 0;
            return (
              <ListItem
                key={s.id}
                muted={done}
                title={s.assetName}
                meta={done ? `Закрыта по ${money(s.executionPrice ?? 0)}` : `${s.numberOfShares} шт по ${money(s.pricePerShare)}`}
                value={done ? signedMoney(pl) : money(s.numberOfShares * s.pricePerShare)}
                valueTone={done ? toneOf(pl) : undefined}
                onClick={() => setEditor({ kind: 'short-view', id: s.id })}
              />
            );
          })}
        </div>
      </>}

      {editor?.kind === 'option-view' && (() => {
        const o = options.find(x => x.id === editor.id); if (!o) return null;
        return (
          <Sheet title={`${o.assetName}, ${o.type}`} subtitle={STATUS_LABEL[o.status]} onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => removeItem('option', o.id)}>Удалить</button>
              <button type="button" className="btn" onClick={() => openOptionForm(o.id)}>Изменить</button>
              {o.status === 'active' && <>
                <button type="button" className="btn" onClick={() => expire(o.id)}>Истёк</button>
                <button type="button" className="btn btn-accent" onClick={() => { setExecPrice(o.strikePrice); setEditor({ kind: 'exercise-option', id: o.id }); }}>Исполнить</button>
              </>}
            </>}
          >
            <KeyValues rows={[
              { label: 'Тип', value: o.type === 'call' ? 'Call — право купить' : 'Put — право продать' },
              { label: 'Strike', value: money(o.strikePrice) },
              { label: 'Контрактов', value: String(o.quantity) },
              { label: 'Осталось кругов', value: String(o.expiresInTurns) },
              ...(o.status === 'exercised' && o.executionPrice !== undefined ? [{ label: 'Результат', value: signedMoney(optionPL(o, o.executionPrice)), tone: toneOf(optionPL(o, o.executionPrice)), strong: true }] : []),
            ]} />
          </Sheet>
        );
      })()}

      {editor?.kind === 'short-view' && (() => {
        const s = shorts.find(x => x.id === editor.id); if (!s) return null;
        const done = s.status === 'exercised';
        return (
          <Sheet title={s.assetName} subtitle={done ? 'Закрыта' : 'Открыта'} onClose={close}
            footer={<>
              <button type="button" className="btn btn-danger-ghost" onClick={() => removeItem('short', s.id)}>Удалить</button>
              <button type="button" className="btn" onClick={() => openShortForm(s.id)}>Изменить</button>
              {!done && <button type="button" className="btn btn-accent" onClick={() => { setExecPrice(s.pricePerShare); setEditor({ kind: 'exercise-short', id: s.id }); }}>Закрыть</button>}
            </>}
          >
            <KeyValues rows={[
              { label: 'Акций', value: String(s.numberOfShares) },
              { label: 'Цена открытия', value: money(s.pricePerShare) },
              ...(done && s.executionPrice !== undefined ? [
                { label: 'Цена закрытия', value: money(s.executionPrice) },
                { label: 'Результат', value: signedMoney(shortPL(s, s.executionPrice)), tone: toneOf(shortPL(s, s.executionPrice)), strong: true },
              ] : []),
            ]} />
          </Sheet>
        );
      })()}

      {editor?.kind === 'option-form' && (
        <Sheet title={editor.id ? 'Изменить опцион' : 'Купить опцион'} onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={() => saveOption(editor.id)}>{editor.id ? 'Сохранить' : 'Добавить'}</button>
          </>}
        >
          <Field label="Актив"><TextInput value={optForm.assetName} onChange={assetName => setOptForm({ ...optForm, assetName })} placeholder="MYT4U" list="asset-name-templates" /></Field>
          <Chips options={TEMPLATES.map(v => ({ value: v, label: v }))} value={optForm.assetName} onChange={assetName => setOptForm({ ...optForm, assetName })} />
          <Field label="Тип">
            <Chips options={[{ value: 'call', label: 'Call — купить' }, { value: 'put', label: 'Put — продать' }]} value={optForm.type} onChange={type => setOptForm({ ...optForm, type })} />
          </Field>
          <Field label="Цена исполнения (strike)"><MoneyInput value={optForm.strikePrice} onChange={strikePrice => setOptForm({ ...optForm, strikePrice })} /></Field>
          <FieldRow>
            <Field label="Контрактов"><CountInput value={optForm.quantity} onChange={quantity => setOptForm({ ...optForm, quantity })} placeholder="1" /></Field>
            <Field label="Истекает через, кругов"><CountInput value={optForm.expiresInTurns} onChange={expiresInTurns => setOptForm({ ...optForm, expiresInTurns })} placeholder="3" /></Field>
          </FieldRow>
        </Sheet>
      )}

      {editor?.kind === 'short-form' && (
        <Sheet title={editor.id ? 'Изменить короткую продажу' : 'Открыть короткую продажу'} onClose={close}
          footer={<>
            <button type="button" className="btn" onClick={close}>Отмена</button>
            <button type="button" className="btn btn-accent" onClick={() => saveShort(editor.id)}>{editor.id ? 'Сохранить' : 'Открыть'}</button>
          </>}
        >
          <Field label="Акция"><TextInput value={shortForm.assetName} onChange={assetName => setShortForm({ ...shortForm, assetName })} placeholder="MYT4U" list="asset-name-templates" /></Field>
          <Chips options={TEMPLATES.map(v => ({ value: v, label: v }))} value={shortForm.assetName} onChange={assetName => setShortForm({ ...shortForm, assetName })} />
          <FieldRow>
            <Field label="Акций"><CountInput value={shortForm.numberOfShares} onChange={numberOfShares => setShortForm({ ...shortForm, numberOfShares })} /></Field>
            <Field label="Цена открытия"><MoneyInput value={shortForm.pricePerShare} onChange={pricePerShare => setShortForm({ ...shortForm, pricePerShare })} /></Field>
          </FieldRow>
        </Sheet>
      )}

      {(editor?.kind === 'exercise-option' || editor?.kind === 'exercise-short') && (() => {
        const isOption = editor.kind === 'exercise-option';
        const o = isOption ? options.find(x => x.id === editor.id) : null;
        const s = !isOption ? shorts.find(x => x.id === editor.id) : null;
        const pl = o ? optionPL(o, execPrice) : s ? shortPL(s, execPrice) : 0;
        return (
          <Sheet title={isOption ? 'Исполнить опцион' : 'Закрыть короткую продажу'} subtitle={o?.assetName ?? s?.assetName} onClose={close}
            footer={<>
              <button type="button" className="btn" onClick={close}>Отмена</button>
              <button type="button" className="btn btn-accent" onClick={exercise}>{isOption ? 'Исполнить' : 'Закрыть'}</button>
            </>}
          >
            <Field label="Текущая цена акции"><MoneyInput value={execPrice} onChange={setExecPrice} /></Field>
            <KeyValues rows={[{ label: 'Результат', value: signedMoney(pl), tone: toneOf(pl), strong: true }]} />
          </Sheet>
        );
      })()}
    </div>
  );
}
