import { useState } from 'react';
import { useGame } from '../useGame';
import {
  calcBusinessCF,
  calcDividends,
  calcRealEstateCF,
  calcRealEstatePlayerShare,
  type ExpenseStatement,
  type LoanAmountsData,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, Empty, LedgerRow, MoneyInput, Section, Sheet, money, toneOf } from '../ui';
import {
  AutoRow, ChildrenTile, LifeGrid, LoanTable, LoanTile, StatementCard, StatementCols, StatementGroup,
} from './statementParts';

type IncomeDetails = 'dividends' | 'realEstate' | 'business' | null;

const LOANS: { label: string; amount: keyof LoanAmountsData; payment: keyof ExpenseStatement }[] = [
  { label: 'Ипотека', amount: 'homeMortgage', payment: 'homeMortgagePayment' },
  { label: 'Кредит на образование', amount: 'schoolLoan', payment: 'schoolLoanPayment' },
  { label: 'Автокредит', amount: 'carLoan', payment: 'carLoanPayment' },
  { label: 'Кредитные карты', amount: 'creditCard', payment: 'creditCardPayment' },
  { label: 'Потребительский кредит', amount: 'retailDebt', payment: 'retailPayment' },
];

function useStatement101() {
  const { session, updateSession } = useGame();
  const setExpense = (field: keyof ExpenseStatement, value: number) =>
    updateSession(prev => ({ ...prev, expenses: { ...prev.expenses, [field]: value } }));
  const setLoan = (field: keyof LoanAmountsData, value: number) =>
    updateSession(prev => ({ ...prev, loanAmounts: { ...prev.loanAmounts, [field]: value } }));
  return { session, updateSession, setExpense, setLoan };
}

export function Life101() {
  const { session, setExpense, setLoan } = useStatement101();
  const { expenses, loanAmounts } = session;
  return (
    <LifeGrid>
      <ChildrenTile
        count={expenses.numberOfChildren}
        perChild={expenses.childExpensePerChild}
        onCount={value => setExpense('numberOfChildren', value)}
        onPerChild={value => setExpense('childExpensePerChild', value)}
        max={3}
      />
      <LoanTile
        label="Банковский кредит"
        amount={loanAmounts.bankLoan}
        payment={expenses.bankLoanPayment}
        onAmount={value => setLoan('bankLoan', value)}
        onPayment={value => setExpense('bankLoanPayment', value)}
        rate={0.1}
      />
    </LifeGrid>
  );
}

export function Statement101() {
  const { session, updateSession, setExpense, setLoan } = useStatement101();
  const { income, expenses, assets, loanAmounts } = session;
  const [details, setDetails] = useState<IncomeDetails>(null);
  const summary = getFinanceSummary(session);

  const dividends = calcDividends(assets);
  const realEstate = calcRealEstateCF(assets);
  const business = calcBusinessCF(assets);
  const children = expenses.childExpensePerChild * expenses.numberOfChildren;

  return (
    <>
      <StatementCols>
        <StatementCard
          title="Доходы"
          total={summary.totalIncome}
          tone="pos"
          hint="Зарплата с карточки, доход от активов считается сам"
          footer={<><span>Из них пассивный</span><strong className="t-pos">{money(summary.passiveIncome)}</strong></>}
        >
          <StatementGroup>
            <LedgerRow label="Зарплата">
              <MoneyInput value={income.salary} onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))} ariaLabel="Зарплата" />
            </LedgerRow>
          </StatementGroup>
          <StatementGroup title="Активы">
            <AutoRow label="Дивиденды и проценты" hint={`${assets.stocks.length} в портфеле`} value={dividends} onClick={() => setDetails('dividends')} />
            <AutoRow label="Недвижимость" hint={`${assets.realEstate.length} объектов`} value={realEstate} onClick={() => setDetails('realEstate')} />
            <AutoRow label="Бизнес" hint={`${assets.business.length} бизнесов`} value={business} onClick={() => setDetails('business')} />
          </StatementGroup>
        </StatementCard>

        <StatementCard title="Расходы" total={summary.totalExpenses} tone="neg" hint="Ежемесячные платежи с карточки профессии">
          <StatementGroup>
            <LedgerRow label="Налоги">
              <MoneyInput value={expenses.taxes} onChange={value => setExpense('taxes', value)} ariaLabel="Налоги" />
            </LedgerRow>
            <LedgerRow label="Прочие расходы">
              <MoneyInput value={expenses.otherExpenses} onChange={value => setExpense('otherExpenses', value)} ariaLabel="Прочие расходы" />
            </LedgerRow>
          </StatementGroup>
          <LoanTable rows={LOANS.map(loan => ({
            key: loan.amount,
            label: loan.label,
            amount: loanAmounts[loan.amount],
            payment: expenses[loan.payment] as number,
            onAmount: value => setLoan(loan.amount, value),
            onPayment: value => setExpense(loan.payment, value),
          }))} />
          <StatementGroup title="Из блока выше">
            <AutoRow label="Дети" hint={`${expenses.numberOfChildren} × ${money(expenses.childExpensePerChild)}`} value={children} tone="neg" />
            <AutoRow label="Банковский кредит" hint={`остаток ${money(loanAmounts.bankLoan)}`} value={expenses.bankLoanPayment} tone="neg" />
          </StatementGroup>
        </StatementCard>
      </StatementCols>

      <Section title="Структура" className="section-structure">
        <div className="structure-grid">
          <div>
            <h3>Откуда деньги</h3>
            <Bars
              empty="Доходов пока нет"
              items={[
                { label: 'Зарплата', value: income.salary, tone: 'sky' },
                { label: 'Акции', value: dividends, tone: 'mint' },
                { label: 'Недвижимость', value: realEstate, tone: 'brass' },
                { label: 'Бизнес', value: business, tone: 'plum' },
              ]}
            />
          </div>
          <div>
            <h3>Куда уходят</h3>
            <Bars
              empty="Расходов пока нет"
              items={[
                { label: 'Налоги и прочее', value: expenses.taxes + expenses.otherExpenses, tone: 'coral' },
                { label: 'Ипотека и образование', value: expenses.homeMortgagePayment + expenses.schoolLoanPayment, tone: 'coral' },
                { label: 'Погашаемые кредиты', value: expenses.carLoanPayment + expenses.creditCardPayment + expenses.retailPayment + expenses.bankLoanPayment, tone: 'coral' },
                { label: 'Дети', value: children, tone: 'coral' },
              ]}
            />
          </div>
        </div>
      </Section>

      {details && (
        <Sheet
          title={details === 'dividends' ? 'Дивиденды и проценты' : details === 'realEstate' ? 'Доход от недвижимости' : 'Доход от бизнеса'}
          subtitle={`Итого ${money(details === 'dividends' ? dividends : details === 'realEstate' ? realEstate : business)} в месяц`}
          onClose={() => setDetails(null)}
        >
          <IncomeBreakdown kind={details} />
        </Sheet>
      )}
    </>
  );
}

function IncomeBreakdown({ kind }: { kind: Exclude<IncomeDetails, null> }) {
  const { session } = useGame();
  const { assets } = session;
  const rows = kind === 'dividends'
    ? assets.stocks.map(stock => ({
      id: stock.id,
      title: stock.name,
      meta: `${stock.numberOfShares.toLocaleString('ru-RU')} шт × ${money(stock.dividendPerShare)}`,
      value: stock.numberOfShares * stock.dividendPerShare,
    }))
    : kind === 'realEstate'
      ? assets.realEstate.map(asset => ({
        id: asset.id,
        title: asset.description,
        meta: `Поток ${money(asset.cashFlow)} × ${asset.ownershipPercent ?? 100}% доли`,
        value: calcRealEstatePlayerShare(asset.cashFlow, asset),
      }))
      : assets.business.map(asset => ({ id: asset.id, title: asset.description, meta: `Стоимость ${money(asset.cost)}`, value: asset.cashFlow }));

  if (rows.length === 0) return <Empty title="Здесь пока пусто" text="Добавьте активы на вкладке «Активы» — доход посчитается сам." />;
  return (
    <ul className="plain-list">
      {rows.map(row => (
        <li key={row.id}>
          <span><strong>{row.title}</strong><small>{row.meta}</small></span>
          <b className={toneOf(row.value) === 'neg' ? 't-neg' : ''}>{money(row.value)}</b>
        </li>
      ))}
    </ul>
  );
}
