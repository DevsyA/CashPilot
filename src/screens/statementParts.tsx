import type { KeyboardEvent, ReactNode } from 'react';
import { MoneyInput, Stepper, money } from '../ui';

/* ---------- «Семья и долги»: плитки над отчётом ---------- */

export function LifeGrid({ children }: { children: ReactNode }) {
  return (
    <section className="life" aria-label="Семья и долги">
      {children}
    </section>
  );
}

function LifeTile({ label, aside, children, className = '' }: { label: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <div className={`life-tile ${className}`}>
      <div className="life-top">
        <span className="life-label">{label}</span>
        {aside && <span className="life-aside">{aside}</span>}
      </div>
      {children}
    </div>
  );
}

export function ChildrenTile({
  count,
  perChild,
  onCount,
  onPerChild,
  max = 99,
}: {
  count: number;
  perChild: number;
  onCount: (value: number) => void;
  /** без него сумма на ребёнка фиксирована правилами версии */
  onPerChild?: (value: number) => void;
  max?: number;
}) {
  return (
    <LifeTile label="Дети" aside={count > 0 ? <b className="t-neg">{money(count * perChild)}/мес</b> : max < 99 ? `до ${max}` : undefined}>
      <Stepper value={count} onChange={onCount} max={max} ariaLabel="Количество детей" />
      {onPerChild ? (
        <label className="life-sub">
          <span>На ребёнка</span>
          <MoneyInput value={perChild} onChange={onPerChild} ariaLabel="Расход на ребёнка" />
        </label>
      ) : (
        <p className="life-note">{money(perChild)} в месяц на каждого</p>
      )}
    </LifeTile>
  );
}

export function MarriageTile({ married, onChange }: { married: boolean; onChange: (value: boolean) => void }) {
  return (
    <button
      type="button"
      className={`life-tile life-marriage ${married ? 'is-on' : ''}`}
      role="switch"
      aria-checked={married}
      onClick={() => onChange(!married)}
    >
      <span className="life-top">
        <span className="life-label">Брак</span>
        <span className={`switch ${married ? 'is-on' : ''}`} aria-hidden="true" />
      </span>
      <span className="life-rings" aria-hidden="true"><i /><i /></span>
      <strong className="life-state">{married ? 'В браке' : 'Не в браке'}</strong>
    </button>
  );
}

function Steps({ value, step, onChange, max }: { value: number; step: number; onChange: (value: number) => void; max?: number }) {
  return (
    <div className="life-steps">
      <button type="button" onClick={() => onChange(Math.max(0, value - step))} disabled={value <= 0}>−{money(step)}</button>
      <button type="button" onClick={() => onChange(max === undefined ? value + step : Math.min(max, value + step))} disabled={max !== undefined && value >= max}>+{money(step)}</button>
    </div>
  );
}

export function DebtTile({ amount, onChange, limit = 10000 }: { amount: number; onChange: (value: number) => void; limit?: number }) {
  const share = Math.min(100, amount / limit * 100);
  return (
    <LifeTile label="Долг" aside={`из ${money(limit)}`} className={amount >= limit ? 'is-alert' : ''}>
      <MoneyInput value={amount} onChange={value => onChange(Math.min(limit, value))} ariaLabel="Сумма долга" />
      <div className="limit-bar" aria-hidden="true"><span style={{ width: `${share}%` }} /></div>
      <Steps value={amount} step={1000} onChange={onChange} max={limit} />
      {amount >= limit && <p className="life-note t-neg">Лимит долгов достигнут</p>}
    </LifeTile>
  );
}

export function LoanTile({
  label = 'Кредит',
  amount,
  payment,
  onAmount,
  onPayment,
  rate,
}: {
  label?: string;
  amount: number;
  payment: number;
  onAmount: (value: number) => void;
  onPayment?: (value: number) => void;
  /** платёж считается сам как доля от суммы (10% в 101/202) */
  rate?: number;
}) {
  const setAmount = (value: number) => {
    onAmount(value);
    if (rate !== undefined) onPayment?.(Math.round(value * rate));
  };
  return (
    <LifeTile label={label} aside={payment > 0 ? <b className="t-neg">{money(payment)}/мес</b> : undefined}>
      <MoneyInput value={amount} onChange={setAmount} ariaLabel={`${label}: сумма`} />
      <Steps value={amount} step={1000} onChange={setAmount} />
      {rate !== undefined || !onPayment ? (
        <p className="life-note">Платёж {Math.round((rate ?? 0) * 100)}% — {money(payment)} в месяц</p>
      ) : (
        <label className="life-sub">
          <span>Платёж / мес</span>
          <MoneyInput value={payment} onChange={onPayment} ariaLabel={`${label}: платёж`} />
        </label>
      )}
    </LifeTile>
  );
}

/* ---------- бланк отчёта ---------- */

/** Enter переводит фокус на следующее поле бланка — удобно переносить цифры с карточки. */
function focusNextOnEnter(event: KeyboardEvent<HTMLElement>) {
  if (event.key !== 'Enter' || !(event.target instanceof HTMLInputElement)) return;
  event.preventDefault();
  const inputs = Array.from(document.querySelectorAll<HTMLInputElement>('.screen-report input:not(:disabled)'));
  const next = inputs[inputs.indexOf(event.target) + 1];
  if (next) next.focus();
  else event.target.blur();
}

export function StatementCols({ children }: { children: ReactNode }) {
  return <div className="statement-cols" onKeyDown={focusNextOnEnter}>{children}</div>;
}

export function StatementCard({
  title,
  total,
  tone,
  hint,
  children,
  footer,
}: {
  title: string;
  total: number;
  tone: 'pos' | 'neg';
  hint?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <section className={`st-card st-${tone}`}>
      <header className="st-head">
        <div>
          <h2>{title}</h2>
          {hint && <p>{hint}</p>}
        </div>
        <strong className={total !== 0 ? `t-${tone}` : ''}>{money(total)}</strong>
      </header>
      {children}
      {footer && <footer className="st-foot">{footer}</footer>}
    </section>
  );
}

export function StatementGroup({ title, children }: { title?: string; children: ReactNode }) {
  return (
    <div className="st-group">
      {title && <h3>{title}</h3>}
      <div className="ledger">{children}</div>
    </div>
  );
}

export interface LoanLine {
  key: string;
  label: string;
  amount: number;
  payment: number;
  onAmount: (value: number) => void;
  onPayment: (value: number) => void;
}

/** Кредиты таблицей: остаток долга и платёж в одной строке. */
export function LoanTable({ title = 'Кредиты', rows }: { title?: string; rows: LoanLine[] }) {
  return (
    <div className="st-group">
      <h3>{title}</h3>
      <div className="loan-table">
        <div className="loan-head" aria-hidden="true">
          <span />
          <span>Остаток</span>
          <span>Платёж / мес</span>
        </div>
        {rows.map(row => (
          <div key={row.key} className="loan-line">
            <span className="ledger-label">
              {row.label}
              {row.amount > 0 && row.payment === 0 && <small className="t-warn">укажите платёж</small>}
            </span>
            <MoneyInput value={row.amount} onChange={row.onAmount} ariaLabel={`${row.label}: остаток`} />
            <MoneyInput value={row.payment} onChange={row.onPayment} ariaLabel={`${row.label}: платёж`} />
          </div>
        ))}
      </div>
    </div>
  );
}

/** Строка, которая считается сама: из блока «Семья и долги» или из активов. */
export function AutoRow({ label, hint, value, onClick, tone }: { label: string; hint?: ReactNode; value: number; onClick?: () => void; tone?: 'neg' }) {
  const content = (
    <>
      <span className="ledger-label">
        {label}
        {hint && <small>{hint}</small>}
      </span>
      <span className="ledger-value"><DerivedValue value={value} link={!!onClick} tone={tone} /></span>
    </>
  );
  if (onClick) return <button type="button" className="ledger-row is-auto is-link" onClick={onClick}>{content}</button>;
  return <div className="ledger-row is-auto">{content}</div>;
}

export function DerivedValue({ value, link = true, tone }: { value: number; link?: boolean; tone?: 'neg' }) {
  return (
    <span className="derived">
      <strong className={value < 0 || (tone === 'neg' && value > 0) ? 't-neg' : ''}>{money(value)}</strong>
      {link && <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>}
    </span>
  );
}
