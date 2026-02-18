import { useGame } from '../GameContext';

export function LiabilitiesScreen() {
    const { session, updateSession } = useGame();
    const liab = session.liabilities;

    const setLiab = (field: keyof typeof liab, value: number) => {
        updateSession(prev => ({ ...prev, liabilities: { ...prev.liabilities, [field]: value } }));
    };

    const totalDebt = liab.homeMortgage + liab.schoolLoans + liab.carLoans + liab.creditCards + liab.retailDebt + liab.bankLoan;

    // Additional liabilities from assets (RE mortgages, business debts)
    const reMortgages = session.assets.realEstate.reduce((s, r) => s + r.mortgage, 0);
    const bizDebts = session.assets.business.reduce((s, b) => s + b.liability, 0);
    const grandTotal = totalDebt + reMortgages + bizDebts;

    return (
        <div className="screen">
            <div className="screen-header">
                <h1>🏦 Пассивы (Долги)</h1>
            </div>

            {/* Summary */}
            <div className="summary-grid two-col">
                <div className="summary-card negative">
                    <div className="summary-label">Личные долги</div>
                    <div className="summary-value negative-text">${totalDebt.toLocaleString('ru-RU')}</div>
                </div>
                <div className="summary-card negative">
                    <div className="summary-label">Всего обязательств</div>
                    <div className="summary-value negative-text">${grandTotal.toLocaleString('ru-RU')}</div>
                </div>
            </div>

            {/* Personal Liabilities */}
            <div className="card">
                <h2 className="card-title expense-title">📋 Личные обязательства</h2>

                <div className="form-group">
                    <label>Ипотека (дом)</label>
                    <input type="number" value={liab.homeMortgage || ''} onChange={e => setLiab('homeMortgage', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Образовательный кредит</label>
                    <input type="number" value={liab.schoolLoans || ''} onChange={e => setLiab('schoolLoans', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Автокредит</label>
                    <input type="number" value={liab.carLoans || ''} onChange={e => setLiab('carLoans', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Кредитные карты</label>
                    <input type="number" value={liab.creditCards || ''} onChange={e => setLiab('creditCards', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Потребительский кредит</label>
                    <input type="number" value={liab.retailDebt || ''} onChange={e => setLiab('retailDebt', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-group">
                    <label>Банковский кредит</label>
                    <input type="number" value={liab.bankLoan || ''} onChange={e => setLiab('bankLoan', Number(e.target.value) || 0)} placeholder="0" inputMode="numeric" />
                </div>

                <div className="form-total">
                    Итого личных долгов: <strong>${totalDebt.toLocaleString('ru-RU')}</strong>
                </div>
            </div>

            {/* Investment Liabilities (read-only, from assets) */}
            {(reMortgages > 0 || bizDebts > 0) && (
                <div className="card">
                    <h2 className="card-title">🏗️ Инвестиционные долги</h2>
                    <p className="card-hint">Управляются в разделе «Активы»</p>
                    {session.assets.realEstate.map(r => (
                        <div key={r.id} className="liab-row">
                            <span>🏠 {r.description}</span>
                            <strong>${r.mortgage.toLocaleString('ru-RU')}</strong>
                        </div>
                    ))}
                    {session.assets.business.map(b => (
                        <div key={b.id} className="liab-row">
                            <span>🏢 {b.description}</span>
                            <strong>${b.liability.toLocaleString('ru-RU')}</strong>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
