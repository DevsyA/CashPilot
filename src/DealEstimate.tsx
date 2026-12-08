import { useGame } from './useGame';
import { getFinanceSummary, type GoalKind } from './finance';
import { money } from './ui';

const GOAL_WORD: Record<GoalKind | 'fastTrack', string> = {
  ratRace: 'к выходу',
  exit303: 'к выходу на дорожку',
  outer404: 'к внешнему кругу',
  win404: 'к победе',
  fastTrack: 'к победе',
};

function formatMonths(months: number): string {
  if (months < 1) return 'меньше чем за Payday';
  const rounded = Math.ceil(months);
  if (rounded < 12) return `${rounded} Payday`;
  const years = Math.floor(rounded / 12);
  const rest = rounded % 12;
  return rest > 0 ? `${years} г. ${rest} мес.` : `${years} г.`;
}

const percent = (value: number) => `${Math.round(value * 10) / 10}`.replace('.', ',') + '%';

/**
 * Оценка сделки при покупке: годовая окупаемость вложенного, срок окупаемости и вклад в цель версии.
 * invested — сколько наличных уходит сейчас (взнос, цена акций), monthly — денежный поток в месяц.
 */
export function DealEstimate({ invested, monthly, fastTrackTarget }: { invested?: number; monthly: number; fastTrackTarget?: number }) {
  const { session } = useGame();
  const summary = getFinanceSummary(session);
  if (monthly === 0 && !invested) return null;

  const kind: GoalKind | 'fastTrack' = fastTrackTarget !== undefined ? 'fastTrack' : summary.goal.kind;
  // Для 404 цель — набор условий; вклад сделки считаем к денежной части цели ($50 000).
  // Пока расходы не заполнены, цель выхода — $1, и процент к ней ничего не значит.
  const goalUnknown = summary.goal.kind === 'ratRace' && summary.totalExpenses === 0;
  const target = fastTrackTarget ?? (goalUnknown ? 0 : summary.goal.target);
  const share = target > 0 ? monthly / target * 100 : 0;
  const roi = invested && invested > 0 ? monthly * 12 / invested * 100 : null;
  const payback = invested && invested > 0 && monthly > 0 ? invested / monthly : null;

  if (monthly < 0) {
    return (
      <div className="deal-estimate is-bad">
        <strong>Убыточная сделка</strong>
        <span>Каждый Payday будете доплачивать {money(-monthly)}{share !== 0 && target > 0 ? `, это ${percent(share)} ${GOAL_WORD[kind]}` : ''}.</span>
      </div>
    );
  }

  return (
    <div className="deal-estimate">
      <div className="deal-cells">
        {roi !== null && (
          <div>
            <span>Окупаемость в год</span>
            <strong className={roi >= 20 ? 't-pos' : ''}>{percent(roi)}</strong>
          </div>
        )}
        {payback !== null && (
          <div>
            <span>Окупится за</span>
            <strong>{formatMonths(payback)}</strong>
          </div>
        )}
        {target > 0 && monthly > 0 && (
          <div>
            <span>Вклад в цель</span>
            <strong className="t-pos">+{percent(share)} {GOAL_WORD[kind]}</strong>
          </div>
        )}
      </div>
      {roi !== null && roi < 10 && monthly > 0 && <small>Меньше 10% в год — вложение окупается медленно.</small>}
      {roi === null && monthly > 0 && <small>Укажите вложение, чтобы увидеть окупаемость.</small>}
    </div>
  );
}
