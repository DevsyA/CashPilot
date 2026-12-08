import { useState } from 'react';
import { CountInput, KeyValues, MoneyInput, Notice, Segmented, Sheet, money } from '../ui';

const BILLS = [5000000, 1000000, 500000, 100000, 50000, 10000, 5000, 1000, 500, 100, 50, 10];
const SMALLEST = BILLS[BILLS.length - 1];

const billLabel = (value: number) =>
  value >= 1000000 ? `$${value / 1000000} млн` : value >= 1000 ? `$${value / 1000} тыс` : `$${value}`;

/** Раскладывает сумму на купюры, начиная с крупных. */
function splitIntoBills(amount: number) {
  let left = amount;
  return BILLS.flatMap(bill => {
    const count = Math.floor(left / bill);
    left -= count * bill;
    return count > 0 ? [{ bill, count }] : [];
  });
}

/** Развод мужчины в 404: отдать в банк половину наличных. Наличные можно посчитать по купюрам или ввести суммой. */
export function DivorceSheet({ onConfirm, onClose }: { onConfirm: () => void; onClose: () => void }) {
  const [mode, setMode] = useState<'bills' | 'sum'>('bills');
  const [counts, setCounts] = useState<Record<number, number>>({});
  const [sum, setSum] = useState(0);

  const billsTotal = BILLS.reduce((total, bill) => total + bill * (counts[bill] ?? 0), 0);
  const cash = mode === 'bills' ? billsTotal : sum;
  // Половина округляется до самой мелкой купюры в пользу игрока.
  const exactHalf = cash / 2;
  const toBank = Math.floor(exactHalf / SMALLEST) * SMALLEST;
  const payout = splitIntoBills(toBank);

  return (
    <Sheet
      title="Развод"
      subtitle="Мужчина отдаёт в банк 50% наличных, дети остаются с бывшей женой"
      onClose={onClose}
      footer={<>
        <button type="button" className="btn" onClick={onClose}>Отмена</button>
        <button type="button" className="btn btn-danger" onClick={onConfirm}>Развестись</button>
      </>}
    >
      <Segmented
        options={[{ value: 'bills', label: 'По купюрам' }, { value: 'sum', label: 'Суммой' }]}
        value={mode}
        onChange={setMode}
      />

      {mode === 'bills' ? (
        <div className="bill-grid">
          {BILLS.map(bill => (
            <label key={bill} className="bill-row">
              <span className="bill-name">{billLabel(bill)}</span>
              <CountInput
                value={counts[bill] ?? 0}
                onChange={value => setCounts(prev => ({ ...prev, [bill]: value }))}
                ariaLabel={`Купюр по ${billLabel(bill)}`}
              />
            </label>
          ))}
        </div>
      ) : (
        <MoneyInput value={sum} onChange={setSum} />
      )}

      <KeyValues rows={[
        { label: 'Наличные', value: money(cash) },
        { label: 'Отдать в банк', value: money(toBank), tone: 'neg', strong: true },
        { label: 'Останется', value: money(cash - toBank), tone: 'pos' },
      ]} />

      {toBank !== exactHalf && (
        <Notice>Ровно половина — {money(exactHalf)}. Округлено до ${SMALLEST} в вашу пользу.</Notice>
      )}

      {payout.length > 0 && (
        <p className="bill-payout">
          Отдать: {payout.map(({ bill, count }) => `${billLabel(bill)} × ${count}`).join(', ')}
        </p>
      )}
    </Sheet>
  );
}
