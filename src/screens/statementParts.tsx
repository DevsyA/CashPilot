import type { ReactNode } from 'react';
import { Field, MoneyInput, Stepper, money } from '../ui';

/** Итоговая строка отчёта в форме уравнения: доход − расходы = поток. */
export function StatementSum({ income, expenses, cashflow }: { income: number; expenses: number; cashflow: number }) {
  return (
    <div className="statement-sum" aria-label="Итог отчёта">
      <div>
        <span>Доходы</span>
        <strong className="t-pos">{money(income)}</strong>
      </div>
      <i aria-hidden="true">−</i>
      <div>
        <span>Расходы</span>
        <strong className="t-neg">{money(expenses)}</strong>
      </div>
      <i aria-hidden="true">=</i>
      <div className="is-result">
        <span>Payday</span>
        <strong className={cashflow < 0 ? 't-neg' : ''}>{money(cashflow)}</strong>
      </div>
    </div>
  );
}

/** Кредит: остаток долга + ежемесячный платёж в одной строке бланка. */
export function LoanRow({
  label,
  amount,
  payment,
  onAmount,
  onPayment,
}: {
  label: string;
  amount: number;
  payment: number;
  onAmount: (value: number) => void;
  onPayment: (value: number) => void;
}) {
  return (
    <div className="ledger-row is-stacked">
      <span className="ledger-label">
        {label}
        {amount > 0 && payment === 0 && <small className="t-warn">укажите платёж</small>}
      </span>
      <div className="ledger-pair">
        <Field label="Долг"><MoneyInput value={amount} onChange={onAmount} ariaLabel={`${label}: долг`} /></Field>
        <Field label="Платёж / мес"><MoneyInput value={payment} onChange={onPayment} ariaLabel={`${label}: платёж`} /></Field>
      </div>
    </div>
  );
}

export function ChildrenRow({
  count,
  perChild,
  onCount,
  onPerChild,
  max = 99,
  fixedPerChild,
  extra,
}: {
  count: number;
  perChild: number;
  onCount: (value: number) => void;
  onPerChild?: (value: number) => void;
  max?: number;
  fixedPerChild?: boolean;
  extra?: ReactNode;
}) {
  return (
    <div className="ledger-row is-stacked">
      <span className="ledger-label">
        Дети
        <small>{count} × {money(perChild)} = {money(count * perChild)}</small>
      </span>
      <div className="ledger-pair">
        <Field label="Количество"><Stepper value={count} onChange={onCount} max={max} ariaLabel="Количество детей" /></Field>
        {fixedPerChild || !onPerChild
          ? <Field label="На ребёнка"><span className="static-value">{money(perChild)}</span></Field>
          : <Field label="На ребёнка"><MoneyInput value={perChild} onChange={onPerChild} ariaLabel="Расход на ребёнка" /></Field>}
      </div>
      {extra}
    </div>
  );
}

export function DerivedValue({ value }: { value: number }) {
  return (
    <span className="derived">
      <strong className={value < 0 ? 't-neg' : ''}>{money(value)}</strong>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </span>
  );
}
