import { useGame } from '../useGame';
import {
    calcBusinessCF,
    calcDividends,
    calcMonthlyCashFlow,
    calcPassiveIncome,
    calcRealEstateCF,
    calcRealEstatePlayerShare,
    calcTotalExpenses,
    calcTotalIncome,
    isOutOfRatRace,
    type GameLogType,
} from '../types';

const LOG_ICONS: Record<GameLogType, string> = {
    dice: '🎲',
    asset_add: '➕',
    asset_remove: '➖',
    asset_edit: '✏️',
    expense: '💸',
    income: '💰',
    option: '📋',
    short: '📉',
    payday: '💵',
    rat_race_exit: '🏆',
    child: '👶',
    other: '📝',
};

export function GameLogScreen() {
    const { session, toggleLogError } = useGame();
    const log = session.gameLog;
    const totalIncome = calcTotalIncome(session.income, session.assets);
    const totalExpenses = calcTotalExpenses(session.expenses);
    const monthlyCashFlow = calcMonthlyCashFlow(session.income, session.assets, session.expenses);
    const passiveIncome = calcPassiveIncome(session.assets);
    const dividends = calcDividends(session.assets);
    const realEstateCF = calcRealEstateCF(session.assets);
    const businessCF = calcBusinessCF(session.assets);
    const stockValue = session.assets.stocks.reduce((sum, stock) => sum + stock.numberOfShares * stock.costPerShare, 0);
    const realEstateValue = session.assets.realEstate.reduce((sum, asset) => sum + calcRealEstatePlayerShare(asset.cost, asset), 0);
    const businessValue = session.assets.business.reduce((sum, asset) => sum + asset.cost, 0);
    const personalDebt = session.liabilities.homeMortgage + session.liabilities.schoolLoans + session.liabilities.carLoans + session.liabilities.creditCards + session.liabilities.retailDebt + session.liabilities.bankLoan;
    const investmentDebt = session.assets.realEstate.reduce((sum, asset) => sum + calcRealEstatePlayerShare(asset.mortgage, asset), 0)
        + session.assets.business.reduce((sum, asset) => sum + asset.liability, 0);
    const childExpense = session.expenses.childExpensePerChild * session.expenses.numberOfChildren;
    const escaped = isOutOfRatRace(session.assets, session.expenses, session.gameVersion);
    const money = (value: number) => `$${value.toLocaleString('ru-RU')}`;

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>📜 Аудит</h1>
                <span className="log-count-badge">{log.length} записей</span>
            </div>

            <div className="audit-summary-grid">
                <div className="card audit-card">
                    <h2 className="card-title">Персонаж</h2>
                    <div className="audit-row"><span>Профессия</span><strong>{session.profile.profession || 'Не указана'}</strong></div>
                    <div className="audit-row"><span>Версия</span><strong>Cashflow {session.gameVersion}</strong></div>
                    <div className="audit-row"><span>Статус</span><strong>{escaped ? 'Вне крысиных бегов' : 'Крысиные бега'}</strong></div>
                    <div className="audit-row"><span>Payday</span><strong className={monthlyCashFlow >= 0 ? 'positive-text' : 'negative-text'}>{money(monthlyCashFlow)}</strong></div>
                </div>

                <div className="card audit-card">
                    <h2 className="card-title income-title">Доходы</h2>
                    <div className="audit-row"><span>Зарплата</span><strong>{money(session.income.salary)}</strong></div>
                    <div className="audit-row"><span>Акции / фонды</span><strong>{money(dividends)}</strong></div>
                    <div className="audit-row"><span>Недвижимость</span><strong>{money(realEstateCF)}</strong></div>
                    <div className="audit-row"><span>Бизнес</span><strong>{money(businessCF)}</strong></div>
                    <div className="audit-total"><span>Всего / пассивно</span><strong>{money(totalIncome)} / {money(passiveIncome)}</strong></div>
                </div>

                <div className="card audit-card">
                    <h2 className="card-title expense-title">Расходы</h2>
                    <div className="audit-row"><span>Налоги</span><strong>{money(session.expenses.taxes)}</strong></div>
                    <div className="audit-row"><span>Дом / кредиты</span><strong>{money(session.expenses.homeMortgagePayment + session.expenses.schoolLoanPayment + session.expenses.carLoanPayment)}</strong></div>
                    <div className="audit-row"><span>Карты / потреб.</span><strong>{money(session.expenses.creditCardPayment + session.expenses.retailPayment)}</strong></div>
                    <div className="audit-row"><span>Дети</span><strong>{money(childExpense)}</strong></div>
                    <div className="audit-row"><span>Прочие / банк</span><strong>{money(session.expenses.otherExpenses + session.expenses.bankLoanPayment)}</strong></div>
                    <div className="audit-total"><span>Всего расходов</span><strong>{money(totalExpenses)}</strong></div>
                </div>

                <div className="card audit-card">
                    <h2 className="card-title">Активы и долги</h2>
                    <div className="audit-row"><span>Акции / недвижимость</span><strong>{money(stockValue)} / {money(realEstateValue)}</strong></div>
                    <div className="audit-row"><span>Бизнес</span><strong>{money(businessValue)}</strong></div>
                    <div className="audit-row"><span>Личные долги</span><strong className="negative-text">{money(personalDebt)}</strong></div>
                    <div className="audit-row"><span>Инвест. долги</span><strong className="negative-text">{money(investmentDebt)}</strong></div>
                </div>
            </div>

            <div className="log-section-title">
                <h2>Журнал действий</h2>
            </div>

            {log.length === 0 && (
                <div className="empty-state">
                    <div className="empty-icon">📜</div>
                    <p>Нет записей</p>
                    <p style={{ fontSize: '12px', color: 'var(--text-secondary)', marginTop: '8px' }}>
                        Все действия в игре будут записаны здесь
                    </p>
                </div>
            )}

            <div className="log-entries-flat">
                {log.map(entry => (
                    <div
                        key={entry.id}
                        className={`log-entry ${entry.isError ? 'log-entry-error' : ''}`}
                    >
                        <span className="log-icon">{LOG_ICONS[entry.type]}</span>
                        <div className="log-content">
                            <span className={`log-message ${entry.isError ? 'log-strikethrough' : ''}`}>
                                {entry.message}
                            </span>
                            {entry.details && (
                                <span className="log-details">{entry.details}</span>
                            )}
                            {entry.diceValues && entry.diceValues.length > 0 && (
                                <span className="log-dice">
                                    {entry.diceValues.map(d => ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'][d - 1]).join(' ')}
                                </span>
                            )}
                            <span className="log-time">
                                {new Date(entry.timestamp).toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit', second: '2-digit' })}
                            </span>
                        </div>
                        <button
                            className={`log-error-btn ${entry.isError ? 'active' : ''}`}
                            onClick={() => toggleLogError(entry.id)}
                            title={entry.isError ? 'Убрать пометку ошибки' : 'Пометить как ошибку'}
                        >
                            ⚠️
                        </button>
                    </div>
                ))}
            </div>
        </div>
    );
}
