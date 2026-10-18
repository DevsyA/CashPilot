import { useGame } from '../useGame';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { Balance303Screen } from './Balance303Screen';
import { Balance404Screen } from './Balance404Screen';
import {
    calcTotalIncome,
    calcTotalExpenses,
    calcMonthlyCashFlow,
    calcPassiveIncome,
    calcRatRaceExitTarget,
    calcDividends,
    calcRealEstateCF,
    calcRealEstatePlayerShare,
    calcBusinessCF,
    isOutOfRatRace,
} from '../types';

type IncomeDetailsModal = 'dividends' | 'realEstate' | 'business' | null;

function BalanceLegacyScreen() {
    const { session, updateSession, addLogEntry, triggerAnimation } = useGame();
    const { income, expenses, assets, loanAmounts } = session;
    const [incomeDetails, setIncomeDetails] = useState<IncomeDetailsModal>(null);

    // Авто-рассчитываемые значения
    const dividends = calcDividends(assets);
    const reCF = calcRealEstateCF(assets);
    const bizCF = calcBusinessCF(assets);
    const passiveInc = calcPassiveIncome(assets);
    const totalIncome = calcTotalIncome(income, assets);
    const totalExpenses = calcTotalExpenses(expenses);
    const monthlyCF = calcMonthlyCashFlow(income, assets, expenses);
    const ratRaceTarget = calcRatRaceExitTarget(expenses, session.gameVersion);
    const escaped = isOutOfRatRace(assets, expenses, session.gameVersion);
    const passiveCoverage = ratRaceTarget > 0 ? Math.min(100, Math.max(0, passiveInc / ratRaceTarget * 100)) : 0;

    const incomeBreakdown = [
        { label: 'Зарплата', value: income.salary, tone: 'blue' },
        { label: 'Акции', value: dividends, tone: 'green' },
        { label: 'Недвижимость', value: reCF, tone: 'amber' },
        { label: 'Бизнес', value: bizCF, tone: 'violet' },
    ].filter(item => item.value !== 0)
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

    const expenseBreakdown = [
        { label: 'Непогашаемые кредиты', value: expenses.homeMortgagePayment + expenses.schoolLoanPayment },
        { label: 'Погашаемые кредиты', value: expenses.carLoanPayment + expenses.creditCardPayment + expenses.retailPayment + expenses.bankLoanPayment },
        { label: 'Налоги и прочие расходы', value: expenses.taxes + expenses.otherExpenses },
        { label: 'Дети', value: expenses.childExpensePerChild * expenses.numberOfChildren },
    ].filter(item => item.value !== 0)
        .sort((a, b) => Math.abs(b.value) - Math.abs(a.value));

    const incomeBreakdownTotal = incomeBreakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);
    const expenseBreakdownTotal = expenseBreakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);

    const breakdownStyle = (value: number, total: number) => ({
        '--bar-size': `${total > 0 ? Math.max(4, Math.abs(value) / total * 100) : 0}%`,
    }) as CSSProperties;

    const breakdownPercent = (value: number, total: number) => (
        total > 0 ? Math.round(Math.abs(value) / total * 100) : 0
    );

    const detailsTitle = incomeDetails === 'dividends'
        ? 'Проценты / дивиденды'
        : incomeDetails === 'realEstate'
            ? 'Доход от недвижимости'
            : 'Доход от бизнеса';

    const detailsTotal = incomeDetails === 'dividends'
        ? dividends
        : incomeDetails === 'realEstate'
            ? reCF
            : bizCF;

    const setExpense = (field: keyof typeof expenses, value: number) => {
        updateSession(prev => ({ ...prev, expenses: { ...prev.expenses, [field]: value } }));
    };

    const setLoanAmount = (field: keyof typeof loanAmounts, value: number) => {
        updateSession(prev => ({ ...prev, loanAmounts: { ...prev.loanAmounts, [field]: value } }));
    };

    const enterFastTrack = () => {
        if (!escaped) return;
        const fastTrackStartIncome = passiveInc * 100;
        triggerAnimation('vortex');
        updateSession(prev => ({
            ...prev,
            fastTrack: {
                active: true,
                cashFlowDayIncome: fastTrackStartIncome,
                targetIncome: fastTrackStartIncome + 50000,
                assets: prev.fastTrack?.assets ?? [],
            },
        }));
        addLogEntry({
            type: 'rat_race_exit',
            message: 'Выход из крысиных бегов',
            details: `Пассивный доход: $${passiveInc.toLocaleString('ru-RU')}, порог: $${ratRaceTarget.toLocaleString('ru-RU')} (${session.gameVersion})`,
        });
    };

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>📊 Финансовый отчёт</h1>
            </div>

            {/* Rat Race indicator */}
            {escaped && (
                <div className="rat-race-banner success rat-race-exit-panel">
                    <div>
                        <strong>Порог пройден</strong>
                        <span>
                            Пассивный доход ${passiveInc.toLocaleString('ru-RU')} / цель ${ratRaceTarget.toLocaleString('ru-RU')}
                        </span>
                    </div>
                    <button type="button" className="btn btn-exit-race" onClick={enterFastTrack}>
                        Выйти на Скоростную дорожку
                    </button>
                </div>
            )}

            <section className="finance-hero">
                <div className="finance-hero-main">
                    <h2>{session.profile.profession || 'Финансовый профиль'}</h2>
                    <div className={`hero-cashflow ${monthlyCF >= 0 ? 'positive-text' : 'negative-text'}`}>
                        ${monthlyCF.toLocaleString('ru-RU')}
                    </div>
                    <p>Свободный денежный поток за месяц</p>
                </div>
                <div className="finance-radar" style={{ '--coverage': `${passiveCoverage}%` } as CSSProperties}>
                    <div className="radar-ring">
                        <span>{Math.round(passiveCoverage)}%</span>
                    </div>
                    <div>
                        <strong>Покрытие расходов</strong>
                        <small>пассивным доходом</small>
                    </div>
                </div>
            </section>

            <div className="insights-grid">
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
                                    <strong>
                                        ${item.value.toLocaleString('ru-RU')}
                                        <em>{breakdownPercent(item.value, incomeBreakdownTotal)}%</em>
                                    </strong>
                                </div>
                                <div className="bar-track"><span style={breakdownStyle(item.value, incomeBreakdownTotal)} /></div>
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
                                    <strong>
                                        ${item.value.toLocaleString('ru-RU')}
                                        <em>{breakdownPercent(item.value, expenseBreakdownTotal)}%</em>
                                    </strong>
                                </div>
                                <div className="bar-track"><span style={breakdownStyle(item.value, expenseBreakdownTotal)} /></div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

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
                <button type="button" className="auto-field auto-field-button" onClick={() => setIncomeDetails('dividends')}>
                    <span className="auto-label">📈 Проценты / Дивиденды</span>
                    <span className="auto-value">${dividends.toLocaleString('ru-RU')}</span>
                </button>

                <button type="button" className="auto-field auto-field-button" onClick={() => setIncomeDetails('realEstate')}>
                    <span className="auto-label">🏠 Доход от недвижимости</span>
                    <span className="auto-value">${reCF.toLocaleString('ru-RU')}</span>
                </button>

                <button type="button" className="auto-field auto-field-button" onClick={() => setIncomeDetails('business')}>
                    <span className="auto-label">🏢 Доход от бизнеса</span>
                    <span className="auto-value">${bizCF.toLocaleString('ru-RU')}</span>
                </button>

                <div className="form-total">
                    Итого доходов: <strong>${totalIncome.toLocaleString('ru-RU')}</strong>
                </div>
            </div>

            {/* РАСХОДЫ */}
            <div className="card">
                <h2 className="card-title expense-title">💸 Расходы</h2>

                <div className="expense-row">
                    <div className="expense-row-title">Налоги</div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.taxes || ''} onChange={e => setExpense('taxes', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Ипотека</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.homeMortgage || ''} onChange={e => setLoanAmount('homeMortgage', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.homeMortgagePayment || ''} onChange={e => setExpense('homeMortgagePayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Образовательный кредит</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.schoolLoan || ''} onChange={e => setLoanAmount('schoolLoan', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.schoolLoanPayment || ''} onChange={e => setExpense('schoolLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Автокредит</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.carLoan || ''} onChange={e => setLoanAmount('carLoan', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.carLoanPayment || ''} onChange={e => setExpense('carLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Кредитная карта</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.creditCard || ''} onChange={e => setLoanAmount('creditCard', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.creditCardPayment || ''} onChange={e => setExpense('creditCardPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Потребительский кредит</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.retailDebt || ''} onChange={e => setLoanAmount('retailDebt', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.retailPayment || ''} onChange={e => setExpense('retailPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="expense-row">
                    <div className="expense-row-title">Прочие расходы</div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.otherExpenses || ''} onChange={e => setExpense('otherExpenses', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="expense-row child-expense-row">
                    <div className="expense-row-title">Дети</div>
                    <div className="form-group">
                        <label>Расход на ребёнка</label>
                        <input type="number" value={expenses.childExpensePerChild || ''} onChange={e => setExpense('childExpensePerChild', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Кол-во детей</label>
                        <input type="number" value={expenses.numberOfChildren || ''} onChange={e => setExpense('numberOfChildren', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Банковский кредит</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={loanAmounts.bankLoan || ''} onChange={e => setLoanAmount('bankLoan', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.bankLoanPayment || ''} onChange={e => setExpense('bankLoanPayment', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="form-total">
                    Итого расходов: <strong>${totalExpenses.toLocaleString('ru-RU')}</strong>
                </div>
            </div>

            {incomeDetails && (
                <div className="confirm-dialog-backdrop" onClick={() => setIncomeDetails(null)} role="presentation">
                    <div
                        className="confirm-dialog income-details-dialog"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="income-details-title"
                        onClick={event => event.stopPropagation()}
                    >
                        <div className="income-details-header">
                            <div>
                                <h2 id="income-details-title" className="confirm-dialog-title">{detailsTitle}</h2>
                                <p className="confirm-dialog-message">Полная расшифровка ежемесячного дохода</p>
                            </div>
                            <button className="btn-delete-sm" onClick={() => setIncomeDetails(null)} aria-label="Закрыть">✕</button>
                        </div>

                        <div className="income-details-total">
                            <span>Итого</span>
                            <strong>${detailsTotal.toLocaleString('ru-RU')}</strong>
                        </div>

                        <div className="income-details-list">
                            {incomeDetails === 'dividends' && (
                                assets.stocks.length === 0 ? (
                                    <div className="empty-state compact"><p>Акций и фондов пока нет</p></div>
                                ) : assets.stocks.map(stock => {
                                    const amount = stock.numberOfShares * stock.dividendPerShare;
                                    return (
                                        <div key={stock.id} className="income-details-row">
                                            <div>
                                                <strong>{stock.name}</strong>
                                                <span>{stock.numberOfShares.toLocaleString('ru-RU')} шт × ${stock.dividendPerShare.toLocaleString('ru-RU')}</span>
                                            </div>
                                            <b>${amount.toLocaleString('ru-RU')}</b>
                                        </div>
                                    );
                                })
                            )}

                            {incomeDetails === 'realEstate' && (
                                assets.realEstate.length === 0 ? (
                                    <div className="empty-state compact"><p>Недвижимости пока нет</p></div>
                                ) : assets.realEstate.map(asset => {
                                    const percent = asset.ownershipPercent ?? 100;
                                    const amount = calcRealEstatePlayerShare(asset.cashFlow, asset);
                                    return (
                                        <div key={asset.id} className="income-details-row">
                                            <div>
                                                <strong>{asset.description}</strong>
                                                <span>CF ${asset.cashFlow.toLocaleString('ru-RU')} × {percent}% доли</span>
                                            </div>
                                            <b className={amount >= 0 ? 'positive-text' : 'negative-text'}>${amount.toLocaleString('ru-RU')}</b>
                                        </div>
                                    );
                                })
                            )}

                            {incomeDetails === 'business' && (
                                assets.business.length === 0 ? (
                                    <div className="empty-state compact"><p>Бизнесов пока нет</p></div>
                                ) : assets.business.map(asset => (
                                    <div key={asset.id} className="income-details-row">
                                        <div>
                                            <strong>{asset.description}</strong>
                                            <span>Ежемесячный денежный поток</span>
                                        </div>
                                        <b className={asset.cashFlow >= 0 ? 'positive-text' : 'negative-text'}>${asset.cashFlow.toLocaleString('ru-RU')}</b>
                                    </div>
                                ))
                            )}
                        </div>

                        <div className="confirm-dialog-actions">
                            <button className="btn btn-accent" onClick={() => setIncomeDetails(null)}>Закрыть</button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}

export function BalanceScreen() {
    const { session } = useGame();
    if (session.gameVersion === '404') return <Balance404Screen />;
    return session.gameVersion === '303' ? <Balance303Screen /> : <BalanceLegacyScreen />;
}
