import { useState } from 'react';
import { useGame } from '../useGame';
import { ResultsSheet } from './ResultsSheet';
import { useNav } from '../nav';
import { getFinanceSummary } from '../finance';
import { useGoalAction } from '../useGoalAction';
import { Ring, money } from '../ui';
import { Life101, Statement101 } from './Report101';
import { Life303, Statement303 } from './Report303';
import { Life404, Statement404 } from './Report404';

/** Отчёт игрока: Payday и цель сверху, семья и долги под рукой, ниже — бланк доходов и расходов. */
export function ReportScreen() {
  const { session } = useGame();
  const { navigate } = useNav();
  const summary = getFinanceSummary(session);
  const [showResults, setShowResults] = useState(false);
  const goalAction = useGoalAction(summary, () => setShowResults(true));
  const { goal } = summary;
  const remaining = Math.max(0, goal.target - goal.current);
  const version = session.gameVersion;

  const goalLine = goal.met
    ? 'Все условия выполнены'
    : goal.kind === 'win404'
      ? `Выполнено ${goal.requirements.filter(item => item.done).length} из ${goal.requirements.filter(item => !item.manual).length} условий`
      : summary.totalExpenses === 0 && goal.kind === 'ratRace'
        ? 'Заполните расходы ниже, чтобы увидеть цель'
        : goal.kind === 'outer404'
          ? `Не хватает ${money(remaining)} cashflow`
          : `Не хватает ${money(remaining)} пассивного дохода`;

  return (
    <div className="screen screen-report">
      <header className="report-head">
        <p className="home-version">
          <span className="player-dot" style={{ background: session.profile.playerColor || 'var(--accent)' }} aria-hidden="true" />
          Cashflow {version}
        </p>
        <h1>{session.profile.profession || 'Новая партия'}</h1>
      </header>

      <div className="report-top">
        <section className="payday" aria-label="Денежный поток">
          <span className="payday-label">Payday</span>
          <strong className={`payday-value ${summary.cashflow < 0 ? 't-neg' : ''}`}>{money(summary.cashflow)}</strong>
          <div className="payday-equation">
            <span><b className="t-pos">{money(summary.totalIncome)}</b> доход</span>
            <span aria-hidden="true">−</span>
            <span><b className="t-neg">{money(summary.totalExpenses)}</b> расходы</span>
          </div>
          <div className="payday-actions">
            <button type="button" className="btn btn-sm btn-accent" onClick={() => navigate('assets', 'add-asset')}>Купить актив</button>
            <button type="button" className="btn btn-sm" onClick={() => navigate('assets')}>Продать</button>
          </div>
        </section>

        <section className={`goal ${goal.met ? 'is-met' : ''}`}>
          <Ring progress={goal.met ? 100 : goal.progress} />
          <div className="goal-copy">
            <h2>{goal.title}</h2>
            <p>{goalLine}</p>
            {goal.kind !== 'ratRace' && (
              <ul className="checklist">
                {goal.requirements.map(item => (
                  <li key={item.label} className={item.done ? 'is-done' : item.manual ? 'is-manual' : ''}>
                    {item.label}
                    {item.manual && <small> — проверьте сами</small>}
                  </li>
                ))}
              </ul>
            )}
            {goal.kind === 'ratRace' && (
              <p className="goal-numbers">
                Пассивный <b>{money(summary.passiveIncome)}</b> из <b>{money(goal.target)}</b>
              </p>
            )}
          </div>
          {goalAction && (
            <button type="button" className="btn btn-accent goal-cta" onClick={goalAction.run}>{goalAction.label}</button>
          )}
        </section>
      </div>

      {version === '303' ? <Life303 /> : version === '404' ? <Life404 /> : <Life101 />}
      {version === '303' ? <Statement303 /> : version === '404' ? <Statement404 /> : <Statement101 />}
      {showResults && <ResultsSheet onClose={() => setShowResults(false)} />}
    </div>
  );
}
