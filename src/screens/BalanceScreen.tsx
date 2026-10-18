import { useState } from 'react';
import { useGame } from '../useGame';
import { Balance303Screen } from './Balance303Screen';
import { Balance404Screen } from './Balance404Screen';
import {
  calcBusinessCF,
  calcDividends,
  calcRealEstateCF,
  calcRealEstatePlayerShare,
  type ExpenseStatement,
  type LoanAmountsData,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, Empty, Ledger, LedgerRow, LedgerTotal, MoneyInput, ScreenHeader, Section, Sheet, money, toneOf } from '../ui';
import { ChildrenRow, DerivedValue, LoanRow, StatementSum } from './statementParts';

type IncomeDetails = 'dividends' | 'realEstate' | 'business' | null;

const LOANS: { label: string; amount: keyof LoanAmountsData; payment: keyof ExpenseStatement }[] = [
  { label: 'Ипотека', amount: 'homeMortgage', payment: 'homeMortgagePayment' },
  { label: 'Кредит на образование', amount: 'schoolLoan', payment: 'schoolLoanPayment' },
  { label: 'Автокредит', amount: 'carLoan', payment: 'carLoanPayment' },
  { label: 'Кредитные карты', amount: 'creditCard', payment: 'creditCardPayment' },
  { label: 'Потребительский кредит', amount: 'retailDebt', payment: 'retailPayment' },
];

function BalanceLegacyScreen() {
  const { session, updateSession } = useGame();
  const { income, expenses, assets, loanAmounts } = session;
  const [details, setDetails] = useState<IncomeDetails>(null);
  const summary = getFinanceSummary(session);

  const dividends = calcDividends(assets);
  const realEstate = calcRealEstateCF(assets);
  const business = calcBusinessCF(assets);

  const setExpense = (field: keyof ExpenseStatement, value: number) =>
    updateSession(prev => ({ ...prev, expenses: { ...prev.expenses, [field]: value } }));
  const setLoan = (field: keyof LoanAmountsData, value: number) =>
    updateSession(prev => ({ ...prev, loanAmounts: { ...prev.loanAmounts, [field]: value } }));

  return (
    <div className="screen screen-statement">
      <ScreenHeader title="Отчёт" subtitle="Перенесите цифры с карточки профессии. Доход от активов считается сам." />
      <StatementSum income={summary.totalIncome} expenses={summary.totalExpenses} cashflow={summary.cashflow} />

      <div className="statement-cols">
        <Section title="Доходы">
          <Ledger>
            <LedgerRow label="Зарплата">
              <MoneyInput value={income.salary} onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))} ariaLabel="Зарплата" />
            </LedgerRow>
            <LedgerRow label="Дивиденды и проценты" hint={`${assets.stocks.length} в портфеле`} onClick={() => setDetails('dividends')}>
              <DerivedValue value={dividends} />
            </LedgerRow>
            <LedgerRow label="Недвижимость" hint={`${assets.realEstate.length} объектов`} onClick={() => setDetails('realEstate')}>
              <DerivedValue value={realEstate} />
            </LedgerRow>
            <LedgerRow label="Бизнес" hint={`${assets.business.length} бизнесов`} onClick={() => setDetails('business')}>
              <DerivedValue value={business} />
            </LedgerRow>
          </Ledger>
          <LedgerTotal label="Всего доходов" value={summary.totalIncome} />
          <LedgerTotal label="Из них пассивный" value={summary.passiveIncome} tone="pos" />
        </Section>

        <Section title="Расходы">
          <Ledger>
            <LedgerRow label="Налоги">
              <MoneyInput value={expenses.taxes} onChange={value => setExpense('taxes', value)} ariaLabel="Налоги" />
            </LedgerRow>
            {LOANS.map(loan => (
              <LoanRow
                key={loan.amount}
                label={loan.label}
                amount={loanAmounts[loan.amount]}
                payment={expenses[loan.payment] as number}
                onAmount={value => setLoan(loan.amount, value)}
                onPayment={value => setExpense(loan.payment, value)}
              />
            ))}
            <LedgerRow label="Прочие расходы">
              <MoneyInput value={expenses.otherExpenses} onChange={value => setExpense('otherExpenses', value)} ariaLabel="Прочие расходы" />
            </LedgerRow>
            <ChildrenRow
              count={expenses.numberOfChildren}
              perChild={expenses.childExpensePerChild}
              onCount={value => setExpense('numberOfChildren', value)}
              onPerChild={value => setExpense('childExpensePerChild', value)}
            />
            <LoanRow
              label="Банковский кредит"
              amount={loanAmounts.bankLoan}
              payment={expenses.bankLoanPayment}
              onAmount={value => setLoan('bankLoan', value)}
              onPayment={value => setExpense('bankLoanPayment', value)}
            />
          </Ledger>
          <LedgerTotal label="Всего расходов" value={summary.totalExpenses} tone="neg" />
        </Section>
      </div>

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
                { label: 'Дети', value: expenses.childExpensePerChild * expenses.numberOfChildren, tone: 'coral' },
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
    </div>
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

export function BalanceScreen() {
  const { session } = useGame();
  if (session.gameVersion === '303') return <Balance303Screen />;
  if (session.gameVersion === '404') return <Balance404Screen />;
  return <BalanceLegacyScreen />;
}
