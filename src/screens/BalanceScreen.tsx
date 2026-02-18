import { useGame } from '../GameContext';
import {
    calcTotalIncome,
    calcTotalExpenses,
    calcMonthlyCashFlow,
    calcPassiveIncome,
    calcDividends,
    calcRealEstateCF,
    calcBusinessCF,
    isOutOfRatRace,
} from '../types';

export function BalanceScreen() {
    const { session, updateSession } = useGame();
    const { income, expenses, assets } = session;

    // Авто-рассчитываемые значения
    const dividends = calcDividends(assets);
    const reCF = calcRealEstateCF(assets);
    const bizCF = calcBusinessCF(assets);
    const passiveInc = calcPassiveIncome(assets);
    const totalIncome = calcTotalIncome(income, assets);
    const totalExpenses = calcTotalExpenses(expenses);
    const monthlyCF = calcMonthlyCashFlow(income, assets, expenses);
    const escaped = isOutOfRatRace(assets, expenses);

    const setExpense = (field: keyof typeof expenses, value: number) => {
        updateSession(prev => ({ ...prev, expenses: { ...prev.expenses, [field]: value } }));
    };

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>📊 Финансовый отчёт</h1>
            </div>

            {/* Rat Race indicator */}
            {escaped && (
                <div className="rat-race-banner success">
                    🎉 Пассивный доход ≥ Расходы — Вы вышли из Крысиных Бегов!
                </div>
            )}

            {/* Summary */}
            <div className="summary-grid">
                <div className={`summary-card ${monthlyCF >= 0 ? 'positive' : 'negative'}`}>
                    <div className="summary-label">Payday (Cashflow)</div>
                    <div className="summary-value">${monthlyCF.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Общий доход</div>
                    <div className="summary-value positive-text">${totalIncome.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Общие расходы</div>
                    <div className="summary-value negative-text">${totalExpenses.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Пассивный доход</div>
                    <div className="summary-value">${passiveInc.toLocaleString('ru-RU')}</div>
                </div>
            </div>

            {/* ДОХОДЫ */}
            <div className="card">
                <h2 className="card-title income-title">💰 Доходы</h2>

                <div className="form-group">
                    <label>Зарплата</label>
                    <input type="number" value={income.salary || ''} onChange={e => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: Number(e.target.value) || 0 } }))} placeholder="0" inputMode="numeric" />
                </div>

                {/* Авто-рассчитываемые поля (только чтение) */}
                <div className="auto-field">
                    <span className="auto-label">📈 Проценты / Дивиденды</span>
                    <span className="auto-value">${dividends.toLocaleString('ru-RU')}</span>
                    <span className="auto-hint">← из акций/фондов</span>
                </div>

                <div className="auto-field">
                    <span className="auto-label">🏠 Доход от недвижимости</span>
                    <span className="auto-value">${reCF.toLocaleString('ru-RU')}</span>
                    <span className="auto-hint">← из активов</span>
                </div>

                <div className="auto-field">
                    <span className="auto-label">🏢 Доход от бизнеса</span>
                    <span className="auto-value">${bizCF.toLocaleString('ru-RU')}</span>
                    <span className="auto-hint">← из активов</span>
                </div>

                <div className="form-total">
                    Итого доходов: <strong>${totalIncome.toLocaleString('ru-RU')}</strong>
                </div>
            </div>

            {/* РАСХОДЫ */}
            <div className="card">
                <h2 className="card-title expense-title">💸 Расходы</h2>

                <div className="form-group">
                    <label>Налоги</label>
                    <input type="number" value={expenses.taxes || ''} onChange={e => setExpense('taxes', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Ипотека (платёж)</label>
                    <input type="number" value={expenses.homeMortgagePayment || ''} onChange={e => setExpense('homeMortgagePayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Образовательный кредит (платёж)</label>
                    <input type="number" value={expenses.schoolLoanPayment || ''} onChange={e => setExpense('schoolLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Автокредит (платёж)</label>
                    <input type="number" value={expenses.carLoanPayment || ''} onChange={e => setExpense('carLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Кредитная карта (платёж)</label>
                    <input type="number" value={expenses.creditCardPayment || ''} onChange={e => setExpense('creditCardPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Потребительский кредит (платёж)</label>
                    <input type="number" value={expenses.retailPayment || ''} onChange={e => setExpense('retailPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Прочие расходы</label>
                    <input type="number" value={expenses.otherExpenses || ''} onChange={e => setExpense('otherExpenses', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-row">
                    <div className="form-group">
                        <label>Расход на ребёнка</label>
                        <input type="number" value={expenses.childExpensePerChild || ''} onChange={e => setExpense('childExpensePerChild', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Кол-во детей</label>
                        <input type="number" value={expenses.numberOfChildren || ''} onChange={e => setExpense('numberOfChildren', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="form-group">
                    <label>Банковский кредит (платёж)</label>
                    <input type="number" value={expenses.bankLoanPayment || ''} onChange={e => setExpense('bankLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-total">
                    Итого расходов: <strong>${totalExpenses.toLocaleString('ru-RU')}</strong>
                </div>
            </div>
        </div>
    );
}
