import { useConfirm } from './useConfirm';
import { useGame } from './useGame';
import type { FinanceSummary } from './finance';

export interface GoalAction {
  label: string;
  run: () => void;
}

/** Главное действие, которое открывается при выполнении цели версии. */
export function useGoalAction(summary: FinanceSummary): GoalAction | null {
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
    }));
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
        enterFastTrack(passiveIncome * 100);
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
      },
    };
  }

  return null;
}
