import { useGame } from '../useGame';
import { useNav } from '../nav';
import { getFinanceSummary } from '../finance';
import { useGoalAction } from '../useGoalAction';
import { calcTotalExpenses } from '../types';
import { Empty, Ring, Section, money } from '../ui';
import { JournalEntry } from './JournalSheet';

function isFreshSession(session: ReturnType<typeof useGame>['session']): { profile: boolean; statement: boolean; assets: boolean } {
  const statementFilled = session.gameVersion === '303'
    ? Object.values(session.game303.expenses).some(value => value > 0)
    : session.gameVersion === '404'
      ? Object.values(session.game404.expenses).some(value => value > 0)
      : calcTotalExpenses(session.expenses) > 0;
  const assetCount = session.gameVersion === '303'
    ? session.game303.stocks.length + session.game303.realEstate.length + session.game303.business.length + session.game303.cars.length + session.game303.land.length
    : session.gameVersion === '404'
      ? session.game404.stocks.length + session.game404.business.length + session.game404.property.length
      : session.assets.stocks.length + session.assets.realEstate.length + session.assets.business.length;
  return {
    profile: session.profile.profession.trim().length > 0,
    statement: session.income.salary > 0 || statementFilled,
    assets: assetCount > 0,
  };
}

export function HomeScreen() {
  const { session } = useGame();
  const { navigate, openJournal } = useNav();
  const summary = getFinanceSummary(session);
  const goalAction = useGoalAction(summary);
  const { goal } = summary;
  const setup = isFreshSession(session);
  const setupDone = setup.profile && setup.statement && setup.assets;
  const recent = session.gameLog.slice(0, 4);
  const remaining = Math.max(0, goal.target - goal.current);

  const goalLine = goal.met
    ? 'Все условия выполнены'
    : goal.kind === 'win404'
      ? `Выполнено ${goal.requirements.filter(item => item.done).length} из ${goal.requirements.filter(item => !item.manual).length} условий`
      : summary.totalExpenses === 0 && goal.kind === 'ratRace'
        ? 'Заполните расходы в отчёте, чтобы увидеть цель'
        : `Не хватает ${money(remaining)} пассивного дохода`;

  return (
    <div className="screen screen-home">
      <header className="home-head">
        <div>
          <p className="home-version">
            <span className="player-dot" style={{ background: session.profile.playerColor || 'var(--accent)' }} aria-hidden="true" />
            Cashflow {session.gameVersion}
          </p>
          <h1>{session.profile.profession || 'Новая партия'}</h1>
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={openJournal}>Журнал</button>
      </header>

      <section className="payday" aria-label="Денежный поток">
        <span className="payday-label">Payday</span>
        <strong className={`payday-value ${summary.cashflow < 0 ? 't-neg' : ''}`}>{money(summary.cashflow)}</strong>
        <div className="payday-equation">
          <span><b className="t-pos">{money(summary.totalIncome)}</b> доход</span>
          <span aria-hidden="true">−</span>
          <span><b className="t-neg">{money(summary.totalExpenses)}</b> расходы</span>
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

      {!setupDone && (
        <Section title="Подготовка к партии">
          <ol className="setup-steps">
            <li className={setup.profile ? 'is-done' : ''}>
              <button type="button" onClick={() => navigate('game')}>
                <strong>Профессия и версия</strong>
                <span>Возьмите карточку профессии и выберите версию игры</span>
              </button>
            </li>
            <li className={setup.statement ? 'is-done' : ''}>
              <button type="button" onClick={() => navigate('statement')}>
                <strong>Зарплата и расходы</strong>
                <span>Перенесите цифры с карточки в отчёт</span>
              </button>
            </li>
            <li className={setup.assets ? 'is-done' : ''}>
              <button type="button" onClick={() => navigate('assets', 'add-asset')}>
                <strong>Первый актив</strong>
                <span>Когда купите акции, бизнес или недвижимость</span>
              </button>
            </li>
          </ol>
        </Section>
      )}

      <div className="quick-actions">
        <button type="button" className="quick" onClick={() => navigate('assets', 'add-asset')}>
          <strong>Купить актив</strong>
          <span>Акции, недвижимость, бизнес</span>
        </button>
        <button type="button" className="quick" onClick={() => navigate('assets')}>
          <strong>Продать актив</strong>
          <span>Выберите актив в списке</span>
        </button>
        <button type="button" className="quick" onClick={() => navigate('statement')}>
          <strong>Изменить отчёт</strong>
          <span>Кредиты, дети, расходы</span>
        </button>
      </div>

      <Section
        title="Последние события"
        aside={session.gameLog.length > 0 && <button type="button" className="link-btn" onClick={openJournal}>Весь журнал</button>}
      >
        {recent.length === 0 ? (
          <Empty title="Событий пока нет" text="Броски кубика, покупки и продажи будут появляться здесь." />
        ) : (
          <ol className="journal journal-compact">
            {recent.map(entry => <JournalEntry key={entry.id} entry={entry} />)}
          </ol>
        )}
      </Section>
    </div>
  );
}
