import type { CSSProperties } from 'react';
import { useGame } from '../useGame';
import {
  calc404BusinessIncome,
  calc404Expenses,
  calc404PassiveIncome,
  calc404PropertyExpenses,
  can404ExitOuterCircle,
  can404Win,
  clamp404Debt,
  get404PropertyCounts,
  type Expenses404Data,
} from '../types';

type ExpenseField = keyof Expenses404Data;

const EXPENSE_ROWS: { key: ExpenseField; label: string; disabledWhen?: string }[] = [
  { key: 'rentHousing', label: 'Аренда жилья', disabledWhen: 'Есть квартира' },
  { key: 'food', label: 'Питание' },
  { key: 'clothes', label: 'Одежда' },
  { key: 'transport', label: 'Проезд', disabledWhen: 'Есть машина' },
  { key: 'phone', label: 'Телефонные переговоры' },
];

export function Balance404Screen() {
  const { session, updateSession, addLogEntry, triggerAnimation } = useGame();
  const data = session.game404;
  const businessIncome = calc404BusinessIncome(data.business);
  const passiveIncome = calc404PassiveIncome(data);
  const salaryLocked = data.business.some(asset => asset.type !== 'small') || data.business.filter(asset => asset.type === 'small').length > 1;
  const effectiveSalary = salaryLocked ? 0 : session.income.salary;
  const totalIncome = effectiveSalary + passiveIncome;
  const totalExpenses = calc404Expenses(data);
  const cashflow = totalIncome - totalExpenses;
  const propertyExpenses = calc404PropertyExpenses(data.property);
  const propertyCounts = get404PropertyCounts(data.property);
  const canExit = can404ExitOuterCircle(data);
  const canWin = can404Win(data);
  const exitProgress = Math.min(100, Math.max(0, passiveIncome / 50000 * 100));

  const setGame404 = <K extends keyof typeof data>(field: K, value: typeof data[K]) => {
    updateSession(prev => ({ ...prev, game404: { ...prev.game404, [field]: value } }));
  };

  const setExpense = (field: ExpenseField, value: number) => {
    updateSession(prev => ({
      ...prev,
      game404: {
        ...prev.game404,
        expenses: { ...prev.game404.expenses, [field]: Math.max(0, value) },
      },
    }));
  };

  const setLoan = (field: 'loanAmount' | 'loanPayment', value: number) => setExpense(field, value);

  const celebrateWin = () => {
    if (!canWin) return;
    triggerAnimation('confetti');
    addLogEntry({
      type: 'rat_race_exit',
      message: 'Cashflow 404: победа',
      details: 'Выполнены условия в программе: 3 причуды, квартира, машина, коттедж, яхта, самолет и $50 000 пассивного дохода. Наличка $5 000 000 проверяется вручную.',
    });
  };

  const incomeBreakdown = [
    { label: 'Зарплата', value: effectiveSalary, tone: 'blue' },
    { label: 'Бизнес', value: businessIncome, tone: 'violet' },
  ].filter(item => item.value !== 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const expenseBreakdown = [
    { label: 'Быт', value: (propertyCounts.apartment > 0 ? 0 : data.expenses.rentHousing) + data.expenses.food + data.expenses.clothes + (propertyCounts.car > 0 ? 0 : data.expenses.transport) + data.expenses.phone },
    { label: 'Кредит', value: data.expenses.loanPayment },
    { label: 'Дети', value: data.children * 300 },
    { label: 'Имущество', value: propertyExpenses },
  ].filter(item => item.value !== 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const incomeTotal = incomeBreakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);
  const expenseTotal = expenseBreakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);
  const barStyle = (value: number, total: number) => ({
    '--bar-size': `${total > 0 ? Math.max(4, Math.abs(value) / total * 100) : 0}%`,
  }) as CSSProperties;
  const barPercent = (value: number, total: number) => total > 0 ? Math.round(Math.abs(value) / total * 100) : 0;

  return (
    <div className="screen">
      <div className="screen-header">
        <h1>📊 Финансы 404</h1>
      </div>

      {canWin && (
        <div className="rat-race-banner success rat-race-exit-panel">
          <div>
            <strong>Победа 404 готова к ручной проверке</strong>
            <span>Проверь $5 000 000 налички на руках, остальные условия выполнены.</span>
          </div>
          <button type="button" className="btn btn-exit-race" onClick={celebrateWin}>Победа</button>
        </div>
      )}

      <section className="finance-hero">
        <div className="finance-hero-main">
          <h2>{session.profile.profession || 'Cashflow 404'}</h2>
          <div className={`hero-cashflow ${cashflow >= 0 ? 'positive-text' : 'negative-text'}`}>
            ${cashflow.toLocaleString('ru-RU')}
          </div>
          <p>Итоговый месячный поток</p>
        </div>
        <div className="finance-radar">
          <div className="radar-ring" style={{ '--coverage': `${exitProgress}%` } as CSSProperties}>
            <span>{Math.round(exitProgress)}%</span>
          </div>
          <div>
            <strong>Цель: $50 000</strong>
            <small>пассивного дохода</small>
          </div>
        </div>
      </section>

      <div className={`rat-race-banner rat-race-exit-panel ${canExit ? 'success' : ''}`}>
        <div>
          <strong>{canExit ? 'Условия победы 404' : 'Внешний круг закрыт'}</strong>
          {canExit ? (
            <>
              <span>Нужно: 3 причуды, квартира, машина, яхта, самолет, коттедж, $5 000 000 налички и $50 000 пассивного дохода.</span>
              <span>
                Сейчас: {data.whims.length}/3 причуд, {propertyCounts.apartment}/1 квартир,
                {' '}{propertyCounts.car}/1 машин, {propertyCounts.yacht}/1 яхт,
                {' '}{propertyCounts.plane}/1 самолетов, {propertyCounts.cottage}/1 коттеджей,
                {' '}${passiveIncome.toLocaleString('ru-RU')} пассивного дохода.
              </span>
              <span>Наличка $5 000 000 проверяется вручную.</span>
            </>
          ) : (
            <>
              <span>Нужно: квартира, машина и $50 000 пассивного дохода.</span>
              <span>
                Сейчас: {propertyCounts.apartment} квартир, {propertyCounts.car} машин,
                {' '}${passiveIncome.toLocaleString('ru-RU')} пассивного дохода.
              </span>
            </>
          )}
        </div>
      </div>

      <div className="summary-grid">
        <div className={`summary-card ${cashflow >= 0 ? 'positive' : 'negative'}`}>
          <div className="summary-label">Cashflow</div>
          <div className="summary-value">${cashflow.toLocaleString('ru-RU')}</div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Расходы</div>
          <div className="summary-value negative-text">${totalExpenses.toLocaleString('ru-RU')}</div>
        </div>
        <div className="summary-card">
          <div className="summary-label">Пассивный доход</div>
          <div className="summary-value positive-text">${passiveIncome.toLocaleString('ru-RU')}</div>
        </div>
      </div>

      <div className="insights-grid insights-grid-spaced">
        <div className="card insight-card">
          <div className="insight-header">
            <h2>Структура доходов</h2>
            <span>${totalIncome.toLocaleString('ru-RU')}</span>
          </div>
          <div className="bar-stack">
            {incomeBreakdown.length === 0 ? (
              <div className="empty-line">Доходы пока не заполнены</div>
            ) : incomeBreakdown.map(item => (
              <div key={item.label} className={`bar-row tone-${item.tone}`}>
                <div className="bar-label">
                  <span>{item.label}</span>
                  <strong>${item.value.toLocaleString('ru-RU')} <em>{barPercent(item.value, incomeTotal)}%</em></strong>
                </div>
                <div className="bar-track"><span style={barStyle(item.value, incomeTotal)} /></div>
              </div>
            ))}
          </div>
        </div>

        <div className="card insight-card">
          <div className="insight-header">
            <h2>Структура расходов</h2>
            <span>${totalExpenses.toLocaleString('ru-RU')}</span>
          </div>
          <div className="bar-stack">
            {expenseBreakdown.length === 0 ? (
              <div className="empty-line">Расходы пока не заполнены</div>
            ) : expenseBreakdown.map(item => (
              <div key={item.label} className="bar-row tone-red">
                <div className="bar-label">
                  <span>{item.label}</span>
                  <strong>${item.value.toLocaleString('ru-RU')} <em>{barPercent(item.value, expenseTotal)}%</em></strong>
                </div>
                <div className="bar-track"><span style={barStyle(item.value, expenseTotal)} /></div>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title income-title">💰 Доходы и статус</h2>
        <div className="form-group">
          <label>Зарплата</label>
          <input type="number" value={session.income.salary || ''} disabled={salaryLocked} onChange={event => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: Number(event.target.value) || 0 } }))} placeholder="0" inputMode="numeric" />
          {salaryLocked && <div className="auto-hint">Зарплата заблокирована: игрок уволен из-за бизнесов.</div>}
        </div>
        <button type="button" className={`settings-toggle ${data.isMarried ? 'active' : ''}`} onClick={() => setGame404('isMarried', !data.isMarried)}>
          <span>
            <strong>Игрок в браке</strong>
            <small>{data.isMarried ? 'Брак отмечен' : 'Игрок не в браке'}</small>
          </span>
          <b>{data.isMarried ? 'Да' : 'Нет'}</b>
        </button>
        <div className="expense-row">
          <div className="expense-row-title">Дети</div>
          <div className="form-group">
            <label>Количество</label>
            <input type="number" min="0" max="8" value={data.children || ''} onChange={event => setGame404('children', Math.max(0, Math.min(8, Number(event.target.value) || 0)))} placeholder="0" inputMode="numeric" />
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="card-title expense-title">💸 Расходы 404</h2>
        {EXPENSE_ROWS.map(row => {
          const disabled = row.key === 'rentHousing' ? propertyCounts.apartment > 0 : row.key === 'transport' ? propertyCounts.car > 0 : false;
          return (
            <div key={row.key} className="expense-row">
              <div className="expense-row-title">{row.label}</div>
              <div className="form-group">
                <label>{disabled ? row.disabledWhen : 'Платёж'}</label>
                <input type="number" value={disabled ? '' : data.expenses[row.key] || ''} disabled={disabled} onChange={event => setExpense(row.key, Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
              </div>
            </div>
          );
        })}
        <div className="loan-row">
          <div className="loan-row-title">Кредит</div>
          <div className="form-group">
            <label>Сумма кредита</label>
            <input type="number" value={data.expenses.loanAmount || ''} onChange={event => setLoan('loanAmount', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
          </div>
          <div className="form-group">
            <label>Платёж</label>
            <input type="number" value={data.expenses.loanPayment || ''} onChange={event => setLoan('loanPayment', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
          </div>
        </div>
        <div className="loan-row">
          <div className="loan-row-title">Долги</div>
          <div className="form-group">
            <label>Сумма долга</label>
            <input type="number" value={data.debt || ''} onChange={event => setGame404('debt', clamp404Debt(Number(event.target.value) || 0))} placeholder="0" inputMode="numeric" />
          </div>
          <div className="auto-field">
            <span className="auto-label">Лимит долгов</span>
            <span className="auto-value">${data.debt.toLocaleString('ru-RU')} / $10 000</span>
          </div>
        </div>
        <div className="auto-field">
          <span className="auto-label">Фиксированные расходы имущества</span>
          <span className="auto-value">${propertyExpenses.toLocaleString('ru-RU')}</span>
        </div>
        <div className="auto-field">
          <span className="auto-label">Дети</span>
          <span className="auto-value">{data.children} × $300 = ${(data.children * 300).toLocaleString('ru-RU')}</span>
        </div>
        <div className="form-total">Итого расходов: <strong>${totalExpenses.toLocaleString('ru-RU')}</strong></div>
      </div>

    </div>
  );
}
