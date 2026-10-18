import type { CSSProperties } from 'react';
import { useState } from 'react';
import { useGame } from '../useGame';
import { useConfirm } from '../useConfirm';
import {
    calc303BusinessIncome,
    calc303Expenses,
    calc303RealEstateIncome,
    calc303TotalDebt,
    type Expenses303Data,
} from '../types';

type ExpenseField = keyof Expenses303Data;
type IncomeDetails303 = 'realEstate' | 'business' | null;

const EXPENSE_ROWS: { key: ExpenseField; label: string }[] = [
    { key: 'apartmentUtilities', label: 'На квартиру (коммуналка)' },
    { key: 'foodAndMedicine', label: 'На питание и лекарства' },
    { key: 'education', label: 'На образование (курсы и тренинги)' },
    { key: 'clothes', label: 'На одежду (обновление гардероба)' },
    { key: 'communication', label: 'На связь (мобильный и интернет)' },
    { key: 'transport', label: 'На проезд (транспорт или бензин)' },
    { key: 'grandmaCare', label: 'На опеку (бабушки)' },
    { key: 'grandpaCare', label: 'На опеку (дедушки)' },
];

export function Balance303Screen() {
    const { session, updateSession, addLogEntry, triggerAnimation } = useGame();
    const confirm = useConfirm();
    const [incomeDetails, setIncomeDetails] = useState<IncomeDetails303>(null);
    const data = session.game303;
    const expenses = data.expenses;

    const realEstateIncome = calc303RealEstateIncome(data.realEstate);
    const businessIncome = calc303BusinessIncome(data.business);
    const totalIncome = session.income.salary + realEstateIncome + businessIncome;
    const totalExpenses = calc303Expenses(expenses);
    const cashflow = totalIncome - totalExpenses;
    const debt = calc303TotalDebt(data.personalDebt);
    const passiveIncome = realEstateIncome + businessIncome;
    const salaryLocked = data.business.length > 1;
    const personalCreditDebt = expenses.apartmentLoanAmount + expenses.carLoanAmount + debt;
    const realEstateLoanDebt = data.realEstate.reduce((sum, asset) => sum + asset.loanPrincipal, 0);
    const canExitRatRace = passiveIncome >= 50000 && personalCreditDebt === 0 && realEstateLoanDebt === 0;
    const passiveProgress = Math.min(100, Math.max(0, passiveIncome / 50000 * 100));

    const setExpense = (field: ExpenseField, value: number) => {
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                expenses: { ...prev.game303.expenses, [field]: value },
            },
        }));
    };

    const setPersonalDebt = (value: number) => {
        updateSession(prev => ({
            ...prev,
            game303: {
                ...prev.game303,
                personalDebt: Math.max(0, Math.min(10000, value)),
            },
        }));
    };

    const enterFastTrack303 = async () => {
        if (!canExitRatRace) return;
        const confirmed = await confirm({
            title: 'Выйти на скоростную дорожку?',
            message: 'Проверьте руками: перед выходом у игрока должно быть $1 000 000 наличными. Программа наличку не учитывает.',
            confirmText: 'Выйти',
        });
        if (!confirmed) return;
        triggerAnimation('vortex');
        const fastTrackStartIncome = passiveIncome * 100;
        updateSession(prev => ({
            ...prev,
            fastTrack: {
                active: true,
                cashFlowDayIncome: fastTrackStartIncome,
                targetIncome: fastTrackStartIncome + 50000,
                assets: [],
            },
        }));
        addLogEntry({
            type: 'rat_race_exit',
            message: 'Cashflow 303: выход на скоростную дорожку',
            details: `Пассивный доход: $${passiveIncome.toLocaleString('ru-RU')}, старт дорожки: $${fastTrackStartIncome.toLocaleString('ru-RU')}. Наличка $1 000 000 проверяется вручную.`,
        });
    };

    const breakdown = [
        { label: 'Зарплата', value: session.income.salary, tone: 'blue' },
        { label: 'Недвижимость', value: realEstateIncome, tone: 'amber' },
        { label: 'Бизнес', value: businessIncome, tone: 'green' },
    ].filter(item => item.value !== 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const breakdownTotal = breakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);
    const expenseBreakdown = [
        { label: 'Погашаемые кредиты', value: expenses.apartmentLoanPayment + expenses.carLoanPayment },
        { label: 'Опека', value: expenses.grandmaCare + expenses.grandpaCare },
        { label: 'Дети', value: expenses.childExpensePerChild * expenses.numberOfChildren },
        {
            label: 'Бытовые расходы',
            value: expenses.apartmentUtilities + expenses.foodAndMedicine + expenses.education + expenses.clothes + expenses.communication + expenses.transport,
        },
    ].filter(item => item.value !== 0).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
    const expenseBreakdownTotal = expenseBreakdown.reduce((sum, item) => sum + Math.abs(item.value), 0);
    const barStyle = (value: number, total: number) => ({
        '--bar-size': `${total > 0 ? Math.max(4, Math.abs(value) / total * 100) : 0}%`,
    }) as CSSProperties;
    const barPercent = (value: number, total: number) => total > 0 ? Math.round(Math.abs(value) / total * 100) : 0;

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>📊 Финансы 303</h1>
            </div>

            <section className="finance-hero">
                <div className="finance-hero-main">
                    <h2>{session.profile.profession || 'Cashflow 303'}</h2>
                    <div className={`hero-cashflow ${cashflow >= 0 ? 'positive-text' : 'negative-text'}`}>
                        ${cashflow.toLocaleString('ru-RU')}
                    </div>
                    <p>Итоговый месячный поток</p>
                </div>
                <div className="finance-radar">
                    <div className="radar-ring" style={{ '--coverage': `${passiveProgress}%` } as CSSProperties}>
                        <span>{Math.round(passiveProgress)}%</span>
                    </div>
                    <div>
                        <strong>Цель: $50 000</strong>
                        <small>пассивного дохода</small>
                    </div>
                </div>
            </section>

            <div className={`rat-race-banner rat-race-exit-panel ${canExitRatRace ? 'success' : ''}`}>
                <div>
                    <strong>{canExitRatRace ? 'Можно выходить на скоростную дорожку' : 'Условия выхода 303'}</strong>
                    <span>
                        Нужно: пассивный доход $50 000, все личные кредиты и кредиты недвижимости погашены, наличными $1 000 000.
                        На дорожке стартовый пассивный доход умножается на 100, цель: прибавить ещё $50 000 либо купить свою мечту.
                    </span>
                    <span>
                        Сейчас: пассивный доход ${passiveIncome.toLocaleString('ru-RU')}, личные кредиты/долги ${personalCreditDebt.toLocaleString('ru-RU')}, кредиты недвижимости ${realEstateLoanDebt.toLocaleString('ru-RU')}.
                    </span>
                </div>
                {canExitRatRace && (
                    <button type="button" className="btn btn-exit-race" onClick={enterFastTrack303}>
                        Выйти на Скоростную дорожку
                    </button>
                )}
            </div>

            <div className="summary-grid">
                <div className={`summary-card ${cashflow >= 0 ? 'positive' : 'negative'}`}>
                    <div className="summary-label">Cashflow</div>
                    <div className="summary-value">${cashflow.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card">
                    <div className="summary-label">Доходы</div>
                    <div className="summary-value positive-text">${totalIncome.toLocaleString('ru-RU')}</div>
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
                        {breakdown.length === 0 ? (
                            <div className="empty-line">Доходы пока не заполнены</div>
                        ) : breakdown.map(item => (
                            <div key={item.label} className={`bar-row tone-${item.tone}`}>
                                <div className="bar-label">
                                    <span>{item.label}</span>
                                    <strong>
                                        ${item.value.toLocaleString('ru-RU')}
                                        <em>{barPercent(item.value, breakdownTotal)}%</em>
                                    </strong>
                                </div>
                                <div className="bar-track"><span style={barStyle(item.value, breakdownTotal)} /></div>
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
                                        <em>{barPercent(item.value, expenseBreakdownTotal)}%</em>
                                    </strong>
                                </div>
                                <div className="bar-track"><span style={barStyle(item.value, expenseBreakdownTotal)} /></div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            <div className="card">
                <h2 className="card-title income-title">💰 Доходы</h2>
                <div className="form-group">
                    <label>Зарплата</label>
                    <input
                        type="number"
                        value={session.income.salary || ''}
                        disabled={salaryLocked}
                        onChange={event => updateSession(prev => ({ ...prev, income: { ...prev.income, salary: Number(event.target.value) || 0 } }))}
                        placeholder="0"
                        inputMode="numeric"
                    />
                    {salaryLocked && <div className="auto-hint">Зарплату нельзя менять, когда у игрока больше одного бизнеса.</div>}
                </div>
                <button type="button" className="auto-field auto-field-button" onClick={() => setIncomeDetails('realEstate')}>
                    <span className="auto-label">🏠 Недвижимость</span>
                    <span className="auto-value">${realEstateIncome.toLocaleString('ru-RU')}</span>
                </button>
                <button type="button" className="auto-field auto-field-button" onClick={() => setIncomeDetails('business')}>
                    <span className="auto-label">🏢 Бизнес</span>
                    <span className="auto-value">${businessIncome.toLocaleString('ru-RU')}</span>
                </button>
            </div>

            <div className="card">
                <h2 className="card-title expense-title">💸 Расходы 303</h2>

                {EXPENSE_ROWS.map(row => (
                    <div key={row.key} className="expense-row">
                        <div className="expense-row-title">{row.label}</div>
                        <div className="form-group">
                            <label>Платёж</label>
                            <input
                                type="number"
                                value={expenses[row.key] || ''}
                                onChange={event => setExpense(row.key, Number(event.target.value) || 0)}
                                placeholder="0"
                                inputMode="numeric"
                            />
                        </div>
                    </div>
                ))}

                <div className="expense-row child-expense-row">
                    <div className="expense-row-title">Дети</div>
                    <div className="form-group">
                        <label>Расход на ребёнка</label>
                        <input type="number" value={expenses.childExpensePerChild || ''} onChange={event => setExpense('childExpensePerChild', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Кол-во детей</label>
                        <input type="number" value={expenses.numberOfChildren || ''} onChange={event => setExpense('numberOfChildren', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Кредит на квартиру</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={expenses.apartmentLoanAmount || ''} onChange={event => setExpense('apartmentLoanAmount', Math.max(0, Number(event.target.value) || 0))} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.apartmentLoanPayment || ''} onChange={event => setExpense('apartmentLoanPayment', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="loan-row">
                    <div className="loan-row-title">Кредит на машину</div>
                    <div className="form-group">
                        <label>Сумма кредита</label>
                        <input type="number" value={expenses.carLoanAmount || ''} onChange={event => setExpense('carLoanAmount', Math.max(0, Number(event.target.value) || 0))} placeholder="0" inputMode="numeric" />
                    </div>
                    <div className="form-group">
                        <label>Платёж</label>
                        <input type="number" value={expenses.carLoanPayment || ''} onChange={event => setExpense('carLoanPayment', Number(event.target.value) || 0)} placeholder="0" inputMode="numeric" />
                    </div>
                </div>

                <div className="form-total">
                    Итого расходов: <strong>${totalExpenses.toLocaleString('ru-RU')}</strong>
                </div>
            </div>

            <div className="card">
                <h2 className="card-title expense-title">🧾 Личные долги</h2>
                <div className="form-group">
                    <label>Сумма долга</label>
                    <input
                        type="number"
                        value={debt || ''}
                        onChange={event => setPersonalDebt(Number(event.target.value) || 0)}
                        placeholder="0"
                        inputMode="numeric"
                    />
                </div>
                <div className="form-total">
                    Долги: <strong>${debt.toLocaleString('ru-RU')}</strong> / $10 000
                </div>
            </div>

            {incomeDetails && (
                <div className="confirm-dialog-backdrop" onClick={() => setIncomeDetails(null)} role="presentation">
                    <div className="confirm-dialog income-details-dialog" role="dialog" aria-modal="true" onClick={event => event.stopPropagation()}>
                        <div className="income-details-header">
                            <div>
                                <h2 className="confirm-dialog-title">{incomeDetails === 'realEstate' ? 'Доход от недвижимости' : 'Доход от бизнеса'}</h2>
                                <p className="confirm-dialog-message">Полная расшифровка дохода 303</p>
                            </div>
                            <button className="btn-delete-sm" onClick={() => setIncomeDetails(null)} aria-label="Закрыть">✕</button>
                        </div>
                        <div className="income-details-total">
                            <span>Итого</span>
                            <strong>${(incomeDetails === 'realEstate' ? realEstateIncome : businessIncome).toLocaleString('ru-RU')}</strong>
                        </div>
                        <div className="income-details-list">
                            {incomeDetails === 'realEstate' && (
                                data.realEstate.length === 0 ? (
                                    <div className="empty-state compact"><p>Недвижимости пока нет</p></div>
                                ) : data.realEstate.map(asset => {
                                    const amount = asset.rent - asset.loanPayment;
                                    return (
                                        <div key={asset.id} className="income-details-row">
                                            <div>
                                                <strong>{asset.description}</strong>
                                                <span>Аренда ${asset.rent.toLocaleString('ru-RU')} - платёж ${asset.loanPayment.toLocaleString('ru-RU')}</span>
                                            </div>
                                            <b className={amount >= 0 ? 'positive-text' : 'negative-text'}>${amount.toLocaleString('ru-RU')}</b>
                                        </div>
                                    );
                                })
                            )}
                            {incomeDetails === 'business' && (
                                data.business.length === 0 ? (
                                    <div className="empty-state compact"><p>Бизнесов пока нет</p></div>
                                ) : data.business.map(asset => (
                                    <div key={asset.id} className="income-details-row">
                                        <div>
                                            <strong>{asset.name}</strong>
                                            <span>{asset.type === 'small' ? 'Мелкий бизнес' : 'Крупный бизнес'}</span>
                                        </div>
                                        <b className={asset.income >= 0 ? 'positive-text' : 'negative-text'}>${asset.income.toLocaleString('ru-RU')}</b>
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
