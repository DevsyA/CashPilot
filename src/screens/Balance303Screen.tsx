import { useState } from 'react';
import { useGame } from '../useGame';
import {
  calc303BusinessIncome,
  calc303RealEstateIncome,
  calc303TotalDebt,
  type Expenses303Data,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, Empty, Ledger, LedgerRow, LedgerTotal, MoneyInput, Notice, ScreenHeader, Section, Sheet, money } from '../ui';
import { ChildrenRow, DerivedValue, LoanRow, StatementSum } from './statementParts';

type ExpenseField = keyof Expenses303Data;

const LIVING_ROWS: { key: ExpenseField; label: string; hint: string }[] = [
  { key: 'apartmentUtilities', label: 'Квартира', hint: 'коммуналка' },
  { key: 'foodAndMedicine', label: 'Питание и лекарства', hint: '' },
  { key: 'education', label: 'Образование', hint: 'курсы и тренинги' },
  { key: 'clothes', label: 'Одежда', hint: '' },
  { key: 'communication', label: 'Связь', hint: 'телефон и интернет' },
  { key: 'transport', label: 'Проезд', hint: 'транспорт или бензин' },
  { key: 'grandmaCare', label: 'Опека бабушки', hint: '' },
  { key: 'grandpaCare', label: 'Опека дедушки', hint: '' },
];

export function Balance303Screen() {
  const { session, updateSession } = useGame();
  const [details, setDetails] = useState<'realEstate' | 'business' | null>(null);
  const data = session.game303;
  const expenses = data.expenses;
  const summary = getFinanceSummary(session);
  const realEstateIncome = calc303RealEstateIncome(data.realEstate);
  const businessIncome = calc303BusinessIncome(data.business);
  const debt = calc303TotalDebt(data.personalDebt);

  const setExpense = (field: ExpenseField, value: number) =>
    updateSession(prev => ({ ...prev, game303: { ...prev.game303, expenses: { ...prev.game303.expenses, [field]: value } } }));

  const living = LIVING_ROWS.reduce((sum, row) => sum + expenses[row.key], 0) - expenses.grandmaCare - expenses.grandpaCare;

  return (
    <div className="screen screen-statement">
      <ScreenHeader title="Отчёт" subtitle="Cashflow 303: доход от активов считается сам, расходы переносите с карточки." />
      <StatementSum income={summary.totalIncome} expenses={summary.totalExpenses} cashflow={summary.cashflow} />

      <div className="statement-cols">
        <Section title="Доходы">
          <Ledger>
            <LedgerRow label="Зарплата" hint={summary.salaryLocked ? 'заблокирована: больше одного бизнеса' : undefined}>
              <MoneyInput
                value={session.income.salary}
                disabled={summary.salaryLocked}
                onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))}
                ariaLabel="Зарплата"
              />
            </LedgerRow>
            <LedgerRow label="Недвижимость" hint="аренда минус платежи" onClick={() => setDetails('realEstate')}>
              <DerivedValue value={realEstateIncome} />
            </LedgerRow>
            <LedgerRow label="Бизнес" hint={`${data.business.length} бизнесов`} onClick={() => setDetails('business')}>
              <DerivedValue value={businessIncome} />
            </LedgerRow>
          </Ledger>
          <LedgerTotal label="Всего доходов" value={summary.totalIncome} />
          <LedgerTotal label="Из них пассивный" value={summary.passiveIncome} tone="pos" />
        </Section>

        <Section title="Расходы">
          <Ledger>
            {LIVING_ROWS.map(row => (
              <LedgerRow key={row.key} label={row.label} hint={row.hint || undefined}>
                <MoneyInput value={expenses[row.key]} onChange={value => setExpense(row.key, value)} ariaLabel={row.label} />
              </LedgerRow>
            ))}
            <ChildrenRow
              count={expenses.numberOfChildren}
              perChild={expenses.childExpensePerChild}
              onCount={value => setExpense('numberOfChildren', value)}
              onPerChild={value => setExpense('childExpensePerChild', value)}
            />
            <LoanRow
              label="Кредит на квартиру"
              amount={expenses.apartmentLoanAmount}
              payment={expenses.apartmentLoanPayment}
              onAmount={value => setExpense('apartmentLoanAmount', value)}
              onPayment={value => setExpense('apartmentLoanPayment', value)}
            />
            <LoanRow
              label="Кредит на машину"
              amount={expenses.carLoanAmount}
              payment={expenses.carLoanPayment}
              onAmount={value => setExpense('carLoanAmount', value)}
              onPayment={value => setExpense('carLoanPayment', value)}
            />
          </Ledger>
          <LedgerTotal label="Всего расходов" value={summary.totalExpenses} tone="neg" />
        </Section>
      </div>

      <Section title="Личные долги" aside={<span className="section-note">{money(debt)} из $10 000</span>}>
        <Ledger>
          <LedgerRow label="Сумма долга" hint="максимум $10 000">
            <MoneyInput
              value={debt}
              onChange={value => updateSession(prev => ({ ...prev, game303: { ...prev.game303, personalDebt: Math.min(10000, value) } }))}
              ariaLabel="Личные долги"
            />
          </LedgerRow>
        </Ledger>
        <div className="limit-bar"><span style={{ width: `${debt / 100}%` }} /></div>
        {debt >= 10000 && <Notice tone="warn">Достигнут лимит долгов.</Notice>}
      </Section>

      <Section title="Структура" className="section-structure">
        <div className="structure-grid">
          <div>
            <h3>Откуда деньги</h3>
            <Bars empty="Доходов пока нет" items={[
              { label: 'Зарплата', value: session.income.salary, tone: 'sky' },
              { label: 'Недвижимость', value: realEstateIncome, tone: 'brass' },
              { label: 'Бизнес', value: businessIncome, tone: 'mint' },
            ]} />
          </div>
          <div>
            <h3>Куда уходят</h3>
            <Bars empty="Расходов пока нет" items={[
              { label: 'Быт', value: living, tone: 'coral' },
              { label: 'Кредиты', value: expenses.apartmentLoanPayment + expenses.carLoanPayment, tone: 'coral' },
              { label: 'Опека', value: expenses.grandmaCare + expenses.grandpaCare, tone: 'coral' },
              { label: 'Дети', value: expenses.childExpensePerChild * expenses.numberOfChildren, tone: 'coral' },
            ]} />
          </div>
        </div>
      </Section>

      {details && (
        <Sheet
          title={details === 'realEstate' ? 'Доход от недвижимости' : 'Доход от бизнеса'}
          subtitle={`Итого ${money(details === 'realEstate' ? realEstateIncome : businessIncome)} в месяц`}
          onClose={() => setDetails(null)}
        >
          {(details === 'realEstate' ? data.realEstate.length : data.business.length) === 0 ? (
            <Empty title="Здесь пока пусто" text="Добавьте активы на вкладке «Активы»." />
          ) : (
            <ul className="plain-list">
              {details === 'realEstate'
                ? data.realEstate.map(asset => (
                  <li key={asset.id}>
                    <span><strong>{asset.description}</strong><small>Аренда {money(asset.rent)} − платёж {money(asset.loanPayment)}</small></span>
                    <b className={asset.rent - asset.loanPayment < 0 ? 't-neg' : ''}>{money(asset.rent - asset.loanPayment)}</b>
                  </li>
                ))
                : data.business.map(asset => (
                  <li key={asset.id}>
                    <span><strong>{asset.name}</strong><small>{asset.type === 'small' ? 'Мелкий бизнес' : 'Крупный бизнес'}</small></span>
                    <b>{money(asset.income)}</b>
                  </li>
                ))}
            </ul>
          )}
        </Sheet>
      )}
    </div>
  );
}
