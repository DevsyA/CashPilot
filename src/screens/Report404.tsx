import { useGame } from '../useGame';
import {
  calc404BusinessIncome,
  calc404PropertyExpenses,
  clamp404Debt,
  get404Children,
  get404PaidChildren,
  get404PropertyCounts,
  type Gender404,
  type Expenses404Data,
  type Game404Data,
} from '../types';
import { getFinanceSummary } from '../finance';
import { Bars, LedgerRow, MoneyInput, Section, money } from '../ui';
import {
  AutoRow, ChildrenTile, DebtTile, LifeGrid, LoanTile, FamilyTile, StatementCard, StatementCols, StatementGroup,
} from './statementParts';
import { useNav } from '../nav';

type ExpenseField = keyof Expenses404Data;

const CHILD_EXPENSE = 300;

const LIVING_ROWS: { key: ExpenseField; label: string; coveredBy?: 'apartment' | 'car'; coveredText?: string }[] = [
  { key: 'rentHousing', label: 'Аренда жилья', coveredBy: 'apartment', coveredText: 'не платите — есть квартира' },
  { key: 'food', label: 'Питание' },
  { key: 'clothes', label: 'Одежда' },
  { key: 'transport', label: 'Проезд', coveredBy: 'car', coveredText: 'не платите — есть машина' },
  { key: 'phone', label: 'Телефон' },
];

function useStatement404() {
  const { session, updateSession } = useGame();
  const setExpense = (field: ExpenseField, value: number) =>
    updateSession(prev => ({ ...prev, game404: { ...prev.game404, expenses: { ...prev.game404.expenses, [field]: Math.max(0, value) } } }));
  return { session, updateSession, setExpense };
}

function childrenNote(data: Game404Data): string {
  if (data.gender === 'male') {
    return data.isMarried ? 'При разводе дети теряются' : 'У мужчины дети появляются только в браке';
  }
  return data.isMarried ? 'Пока вы замужем, за детей платит муж' : `${money(CHILD_EXPENSE)} в месяц на каждого`;
}

export function Life404() {
  const { session, updateSession, setExpense } = useStatement404();
  const data = session.game404;
  const setGame404 = (patch: Partial<Game404Data>) => updateSession(prev => {
    const next = { ...prev.game404, ...patch };
    // У мужчины вне брака детей нет: при разводе (или смене пола на мужской) они теряются.
    if (next.gender === 'male' && !next.isMarried) next.children = 0;
    return { ...prev, game404: next };
  });

  return (
    <LifeGrid>
      <ChildrenTile
        count={get404Children(data)}
        paidCount={get404PaidChildren(data)}
        perChild={CHILD_EXPENSE}
        onCount={value => setGame404({ children: Math.min(8, value) })}
        max={8}
        locked={data.gender === 'male' && !data.isMarried}
        note={childrenNote(data)}
      />
      <FamilyTile
        married={data.isMarried}
        onMarried={isMarried => setGame404({ isMarried })}
        gender={data.gender}
        onGender={(gender: Gender404) => setGame404({ gender })}
      />
      <DebtTile amount={data.debt} onChange={value => setGame404({ debt: clamp404Debt(value) })} />
      <LoanTile
        amount={data.expenses.loanAmount}
        payment={data.expenses.loanPayment}
        onAmount={value => setExpense('loanAmount', value)}
        onPayment={value => setExpense('loanPayment', value)}
      />
    </LifeGrid>
  );
}

export function Statement404() {
  const { session, updateSession, setExpense } = useStatement404();
  const { navigate } = useNav();
  const data = session.game404;
  const summary = getFinanceSummary(session);
  const businessIncome = calc404BusinessIncome(data.business);
  const propertyExpenses = calc404PropertyExpenses(data.property);
  const counts = get404PropertyCounts(data.property);

  const isCovered = (row: typeof LIVING_ROWS[number]) => row.coveredBy ? counts[row.coveredBy] > 0 : false;
  const living = LIVING_ROWS.reduce((sum, row) => sum + (isCovered(row) ? 0 : data.expenses[row.key]), 0);

  return (
    <>
      <StatementCols>
        <StatementCard title="Доходы" total={summary.totalIncome} tone="pos" hint="Доход бизнеса считается по активам">
          <StatementGroup>
            <LedgerRow label="Зарплата" hint={summary.salaryLocked ? 'уволены: средний, крупный или 2+ мелких бизнеса' : undefined}>
              <MoneyInput
                value={summary.salaryLocked ? 0 : session.income.salary}
                disabled={summary.salaryLocked}
                onChange={value => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: value } }))}
                ariaLabel="Зарплата"
              />
            </LedgerRow>
          </StatementGroup>
          <StatementGroup title="Активы">
            <AutoRow label="Бизнес" hint={`${data.business.length} бизнесов`} value={businessIncome} onClick={() => navigate('assets')} />
          </StatementGroup>
        </StatementCard>

        <StatementCard title="Расходы" total={summary.totalExpenses} tone="neg" hint="Имущество и дети добавляются автоматически">
          <StatementGroup title="Быт">
            {LIVING_ROWS.map(row => {
              const covered = isCovered(row);
              return (
                <LedgerRow key={row.key} label={row.label} hint={covered ? row.coveredText : undefined}>
                  <MoneyInput value={covered ? 0 : data.expenses[row.key]} disabled={covered} onChange={value => setExpense(row.key, value)} ariaLabel={row.label} />
                </LedgerRow>
              );
            })}
          </StatementGroup>
          <StatementGroup title="Считается само">
            <AutoRow label="Дети" hint={data.gender === 'female' && data.isMarried && data.children > 0 ? 'платит муж' : `${get404PaidChildren(data)} × ${money(CHILD_EXPENSE)}`} value={get404PaidChildren(data) * CHILD_EXPENSE} tone="neg" />
            <AutoRow label="Платёж по кредиту" hint={`остаток ${money(data.expenses.loanAmount)}`} value={data.expenses.loanPayment} tone="neg" />
            <AutoRow label="Содержание имущества" hint={`${data.property.length} предметов`} value={propertyExpenses} tone="neg" onClick={() => navigate('assets')} />
          </StatementGroup>
        </StatementCard>
      </StatementCols>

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
              { label: 'Дети', value: get404PaidChildren(data) * CHILD_EXPENSE, tone: 'coral' },
              { label: 'Имущество', value: propertyExpenses, tone: 'coral' },
            ]} />
          </div>
        </div>
      </Section>
    </>
  );
}
