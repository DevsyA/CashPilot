import { useGame } from '../useGame';
import {
  calc404BusinessIncome,
  calc404PropertyExpenses,
  clamp404Debt,
  get404PropertyCounts,
  type Expenses404Data,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, Ledger, LedgerRow, LedgerTotal, MoneyInput, Notice, ScreenHeader, Section, Toggle, money } from '../ui';
import { ChildrenRow, DerivedValue, LoanRow, StatementSum } from './statementParts';
import { useNav } from '../nav';

type ExpenseField = keyof Expenses404Data;

const LIVING_ROWS: { key: ExpenseField; label: string; coveredBy?: 'apartment' | 'car'; coveredText?: string }[] = [
  { key: 'rentHousing', label: 'Аренда жилья', coveredBy: 'apartment', coveredText: 'не платите — есть квартира' },
  { key: 'food', label: 'Питание' },
  { key: 'clothes', label: 'Одежда' },
  { key: 'transport', label: 'Проезд', coveredBy: 'car', coveredText: 'не платите — есть машина' },
  { key: 'phone', label: 'Телефон' },
];

export function Balance404Screen() {
  const { session, updateSession } = useGame();
  const { navigate } = useNav();
  const data = session.game404;
  const summary = getFinanceSummary(session);
  const businessIncome = calc404BusinessIncome(data.business);
  const propertyExpenses = calc404PropertyExpenses(data.property);
  const counts = get404PropertyCounts(data.property);

  const setGame404 = <K extends keyof typeof data>(field: K, value: typeof data[K]) =>
    updateSession(prev => ({ ...prev, game404: { ...prev.game404, [field]: value } }));
  const setExpense = (field: ExpenseField, value: number) =>
    updateSession(prev => ({ ...prev, game404: { ...prev.game404, expenses: { ...prev.game404.expenses, [field]: Math.max(0, value) } } }));

  const isCovered = (row: typeof LIVING_ROWS[number]) => row.coveredBy ? counts[row.coveredBy] > 0 : false;
  const living = LIVING_ROWS.reduce((sum, row) => sum + (isCovered(row) ? 0 : data.expenses[row.key]), 0);

  return (
    <div className="screen screen-statement">
      <ScreenHeader title="Отчёт" subtitle="Cashflow 404: имущество и дети добавляют фиксированные расходы автоматически." />
      <StatementSum income={summary.totalIncome} expenses={summary.totalExpenses} cashflow={summary.cashflow} />

      <div className="statement-cols">
        <Section title="Доходы">
          <Ledger>
            <LedgerRow label="Зарплата" hint={summary.salaryLocked ? 'уволены: средний, крупный или 2+ мелких бизнеса' : undefined}>
              <MoneyInput
                value={summary.salaryLocked ? 0 : session.income.salary}
                disabled={summary.salaryLocked}
                onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))}
                ariaLabel="Зарплата"
              />
            </LedgerRow>
            <LedgerRow label="Бизнес" hint={`${data.business.length} бизнесов`} onClick={() => navigate('assets')}>
              <DerivedValue value={businessIncome} />
            </LedgerRow>
          </Ledger>
          <LedgerTotal label="Всего доходов" value={summary.totalIncome} />

          <h3 className="subhead">Семья</h3>
          <Toggle
            checked={data.isMarried}
            onChange={value => setGame404('isMarried', value)}
            label="В браке"
            hint={data.isMarried ? 'Брак отмечен' : 'Не в браке'}
          />
        </Section>

        <Section title="Расходы">
          <Ledger>
            {LIVING_ROWS.map(row => {
              const covered = isCovered(row);
              return (
                <LedgerRow key={row.key} label={row.label} hint={covered ? row.coveredText : undefined}>
                  <MoneyInput value={covered ? 0 : data.expenses[row.key]} disabled={covered} onChange={value => setExpense(row.key, value)} ariaLabel={row.label} />
                </LedgerRow>
              );
            })}
            <ChildrenRow
              count={data.children}
              perChild={300}
              onCount={value => setGame404('children', Math.min(8, value))}
              max={8}
              fixedPerChild
            />
            <LoanRow
              label="Кредит"
              amount={data.expenses.loanAmount}
              payment={data.expenses.loanPayment}
              onAmount={value => setExpense('loanAmount', value)}
              onPayment={value => setExpense('loanPayment', value)}
            />
            <LedgerRow label="Содержание имущества" hint={`${data.property.length} предметов, считается автоматически`} onClick={() => navigate('assets')}>
              <DerivedValue value={propertyExpenses} />
            </LedgerRow>
          </Ledger>
          <LedgerTotal label="Всего расходов" value={summary.totalExpenses} tone="neg" />
        </Section>
      </div>

      <Section title="Долги" aside={<span className="section-note">{money(data.debt)} из $10 000</span>}>
        <Ledger>
          <LedgerRow label="Сумма долга" hint="максимум $10 000">
            <MoneyInput value={data.debt} onChange={value => setGame404('debt', clamp404Debt(value))} ariaLabel="Долги" />
          </LedgerRow>
        </Ledger>
        <div className="limit-bar"><span style={{ width: `${data.debt / 100}%` }} /></div>
        {data.debt >= 10000 && <Notice tone="warn">Достигнут лимит долгов.</Notice>}
      </Section>

      <Section title="Структура" className="section-structure">
        <div className="structure-grid">
          <div>
            <h3>Откуда деньги</h3>
            <Bars empty="Доходов пока нет" items={[
              { label: 'Зарплата', value: summary.salary, tone: 'sky' },
              { label: 'Бизнес', value: businessIncome, tone: 'plum' },
            ]} />
          </div>
          <div>
            <h3>Куда уходят</h3>
            <Bars empty="Расходов пока нет" items={[
              { label: 'Быт', value: living, tone: 'coral' },
              { label: 'Кредит', value: data.expenses.loanPayment, tone: 'coral' },
              { label: 'Дети', value: data.children * 300, tone: 'coral' },
              { label: 'Имущество', value: propertyExpenses, tone: 'coral' },
            ]} />
          </div>
        </div>
      </Section>
    </div>
  );
}
