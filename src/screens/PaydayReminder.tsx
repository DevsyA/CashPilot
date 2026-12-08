import { useGame } from '../useGame';
import { useNav } from '../nav';
import { getFinanceSummary } from '../finance';
import { money } from '../ui';

/** Напоминалка на вкладке активов: сколько получать на клетке Payday после покупок и продаж. */
export function PaydayReminder() {
  const { session } = useGame();
  const { navigate } = useNav();
  const summary = getFinanceSummary(session);
  const negative = summary.cashflow < 0;

  return (
    <button type="button" className={`payday-reminder ${negative ? 'is-neg' : ''}`} onClick={() => navigate('statement')}>
      <span className="pr-copy">
        <span className="pr-label">Payday</span>
        <span className="pr-hint">{negative ? 'На клетке Payday вы платите банку' : 'Получите на клетке Payday'}</span>
      </span>
      <strong className="pr-value">{money(summary.cashflow)}</strong>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M9 6l6 6-6 6" /></svg>
    </button>
  );
}
