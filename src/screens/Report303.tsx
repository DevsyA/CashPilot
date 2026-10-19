import { useState } from 'react';
import { useGame } from '../useGame';
import {
  calc303BusinessIncome,
  calc303RealEstateIncome,
  calc303TotalDebt,
  type Expenses303Data,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, Empty, LedgerRow, MoneyInput, Section, Sheet, money } from '../ui';
import {
  AutoRow, ChildrenTile, DebtTile, LifeGrid, LoanTable, StatementCard, StatementCols, StatementGroup,
} from './statementParts';

type ExpenseField = keyof Expenses303Data;

const LIVING_ROWS: { key: ExpenseField; label: string; hint?: string }[] = [
  { key: 'apartmentUtilities', label: 'Квартира', hint: 'коммуналка' },
  { key: 'foodAndMedicine', label: 'Питание и лекарства' },
  { key: 'education', label: 'Образование', hint: 'курсы и тренинги' },
  { key: 'clothes', label: 'Одежда' },
  { key: 'communication', label: 'Связь', hint: 'телефон и интернет' },
  { key: 'transport', label: 'Проезд', hint: 'транспорт или бензин' },
];

const CARE_ROWS: { key: ExpenseField; label: string }[] = [
  { key: 'grandmaCare', label: 'Опека бабушки' },
  { key: 'grandpaCare', label: 'Опека дедушки' },
];

function useStatement303() {
  const { session, updateSession } = useGame();
  const setExpense = (field: ExpenseField, value: number) =>
    updateSession(prev => ({ ...prev, game303: { ...prev.game303, expenses: { ...prev.game303.expenses, [field]: value } } }));
  return { session, updateSession, setExpense };
}

export function Life303() {
  const { session, updateSession, setExpense } = useStatement303();
  const expenses = session.game303.expenses;
  return (
    <LifeGrid>
      <ChildrenTile
        count={expenses.numberOfChildren}
        perChild={expenses.childExpensePerChild}
        onCount={value => setExpense('numberOfChildren', value)}
        onPerChild={value => setExpense('childExpensePerChild', value)}
      />
      <DebtTile
        amount={calc303TotalDebt(session.game303.personalDebt)}
        onChange={value => updateSession(prev => ({ ...prev, game303: { ...prev.game303, personalDebt: value } }))}
      />
    </LifeGrid>
  );
}

export function Statement303() {
  const { session, updateSession, setExpense } = useStatement303();
  const [details, setDetails] = useState<'realEstate' | 'business' | null>(null);
  const data = session.game303;
  const expenses = data.expenses;
  const summary = getFinanceSummary(session);
  const realEstateIncome = calc303RealEstateIncome(data.realEstate);
  const businessIncome = calc303BusinessIncome(data.business);
  const children = expenses.childExpensePerChild * expenses.numberOfChildren;
  const living = LIVING_ROWS.reduce((sum, row) => sum + expenses[row.key], 0);
  const care = CARE_ROWS.reduce((sum, row) => sum + expenses[row.key], 0);

  return (
    <>
      <StatementCols>
        <StatementCard
          title="Доходы"
          total={summary.totalIncome}
          tone="pos"
          hint="Доход от активов считается сам"
          footer={<><span>Из них пассивный</span><strong className="t-pos">{money(summary.passiveIncome)}</strong></>}
        >
          <StatementGroup>
            <LedgerRow label="Зарплата" hint={summary.salaryLocked ? 'заблокирована: больше одного бизнеса' : undefined}>
              <MoneyInput
                value={session.income.salary}
                disabled={summary.salaryLocked}
                onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))}
                ariaLabel="Зарплата"
              />
            </LedgerRow>
          </StatementGroup>
          <StatementGroup title="Активы">
            <AutoRow label="Недвижимость" hint="аренда минус платежи" value={realEstateIncome} onClick={() => setDetails('realEstate')} />
            <AutoRow label="Бизнес" hint={`${data.business.length} бизнесов`} value={businessIncome} onClick={() => setDetails('business')} />
          </StatementGroup>
        </StatementCard>

        <StatementCard title="Расходы" total={summary.totalExpenses} tone="neg" hint="Переносите с карточки профессии">
          <StatementGroup title="Быт">
            {LIVING_ROWS.map(row => (
              <LedgerRow key={row.key} label={row.label} hint={row.hint}>
                <MoneyInput value={expenses[row.key]} onChange={value => setExpense(row.key, value)} ariaLabel={row.label} />
              </LedgerRow>
            ))}
          </StatementGroup>
          <StatementGroup title="Опека">
            {CARE_ROWS.map(row => (
              <LedgerRow key={row.key} label={row.label}>
                <MoneyInput value={expenses[row.key]} onChange={value => setExpense(row.key, value)} ariaLabel={row.label} />
              </LedgerRow>
            ))}
          </StatementGroup>
          <LoanTable rows={[
            {
              key: 'apartment',
              label: 'Кредит на квартиру',
              amount: expenses.apartmentLoanAmount,
              payment: expenses.apartmentLoanPayment,
              onAmount: value => setExpense('apartmentLoanAmount', value),
              onPayment: value => setExpense('apartmentLoanPayment', value),
            },
            {
              key: 'car',
              label: 'Кредит на машину',
              amount: expenses.carLoanAmount,
              payment: expenses.carLoanPayment,
              onAmount: value => setExpense('carLoanAmount', value),
              onPayment: value => setExpense('carLoanPayment', value),
            },
          ]} />
          <StatementGroup title="Из блока выше">
            <AutoRow label="Дети" hint={`${expenses.numberOfChildren} × ${money(expenses.childExpensePerChild)}`} value={children} tone="neg" />
          </StatementGroup>
        </StatementCard>
      </StatementCols>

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
              { label: 'Опека', value: care, tone: 'coral' },
              { label: 'Дети', value: children, tone: 'coral' },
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
    </>
  );
}
