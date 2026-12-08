import { useConfirm } from './useConfirm';
import { useGame } from './useGame';
import type { FinanceSummary } from './finance';

export interface GoalAction {
  label: string;
  run: () => void;
}

/** Главное действие, которое открывается при выполнении цели версии. */
export function useGoalAction(summary: FinanceSummary, onWin?: () => void): GoalAction | null {
  const { session, updateSession, triggerAnimation } = useGame();
  const confirm = useConfirm();
  const { goal, passiveIncome } = summary;

  if (!goal.met || session.fastTrack?.active) return null;

  const enterFastTrack = (startIncome: number) => {
    triggerAnimation('vortex');
    updateSession(prev => ({
      ...prev,
      fastTrack: {
        active: true,
        cashFlowDayIncome: startIncome,
        targetIncome: startIncome + 50000,
        assets: prev.fastTrack?.assets ?? [],
      },
    }), 'Вы на скоростной дорожке');
  };

  if (goal.kind === 'ratRace') {
    return {
      label: 'Выйти на скоростную дорожку',
      run: () => enterFastTrack(passiveIncome * 100),
    };
  }

  if (goal.kind === 'exit303') {
    return {
      label: 'Выйти на скоростную дорожку',
      run: async () => {
        const ok = await confirm({
          title: 'Выйти на скоростную дорожку?',
          message: 'Проверьте вручную, что у игрока есть $1 000 000 наличными — приложение наличку не считает.',
          confirmText: 'Выйти',
        });
        if (!ok) return;
        // В 303 дорожка стартует с самого пассивного дохода: умножение на 100 — правило только 101/202.
        enterFastTrack(passiveIncome);
      },
    };
  }

  if (goal.kind === 'outer404') {
    return {
      label: 'Выйти на внешний круг',
      run: async () => {
        const ok = await confirm({
          title: 'Выйти на внешний круг?',
          message: 'Проверьте вручную, что у игрока есть $3 000 000 наличными — приложение наличку не считает.',
          confirmText: 'Выйти',
        });
        if (!ok) return;
        triggerAnimation('vortex');
        updateSession(prev => ({ ...prev, game404: { ...prev.game404, onOuterCircle: true } }), 'Вы на внешнем круге');
      },
    };
  }

  if (goal.kind === 'win404') {
    return {
      label: 'Объявить победу',
      run: async () => {
        const ok = await confirm({
          title: 'Объявить победу?',
          message: 'Все условия в приложении выполнены. Проверьте вручную $5 000 000 наличными.',
          confirmText: 'Победа',
        });
        if (!ok) return;
        triggerAnimation('confetti');
        updateSession(prev => ({ ...prev, wonAt: prev.wonAt ?? Date.now() }));
        onWin?.();
      },
    };
  }

  return null;
}
