import { getFinanceSummary } from './finance';
import { generateId } from './utils';
import type {
  ExpenseStatement, Expenses303Data, Expenses404Data, GameSession, GameVersion, Gender404, LoanAmountsData,
} from './types';

/** Карточки 101 и 202 общие: у них один бланк. */
export type CardGroup = '101' | '303' | '404';
export const cardGroup = (version: GameVersion): CardGroup => version === '202' ? '101' : version;

/**
 * Своя карточка профессии: цифры с бланка плюс вводные игрока (цвет фишки, пол, кубик, интерфейс).
 * «Новая партия» по ней заполняет отчёт за секунду.
 */
export interface ProfessionCard {
  id: string;
  name: string;
  group: CardGroup;
  version: GameVersion;
  createdAt: number;
  salary: number;
  /** справочно для списка: Payday на старте */
  payday: number;
  playerColor: string;
  gender?: Gender404;
  dice: GameSession['dice'];
  usePlayerColorAccent: boolean;
  showCalculatorTab: boolean;
  expenses?: ExpenseStatement;
  loanAmounts?: LoanAmountsData;
  expenses303?: Expenses303Data;
  personalDebt303?: number;
  expenses404?: Expenses404Data;
  debt404?: number;
  isMarried404?: boolean;
  children404?: number;
}

export const PROFESSIONS_KEY = 'cashpilot.professions';
export const LAST_NEW_GAME_KEY = 'cashpilot.lastNewGame';

export interface LastNewGame {
  version: GameVersion;
  color: string;
  gender: Gender404;
}

export function cardFromSession(session: GameSession, name: string, id = generateId()): ProfessionCard {
  const group = cardGroup(session.gameVersion);
  const base: ProfessionCard = {
    id,
    name,
    group,
    version: session.gameVersion,
    createdAt: Date.now(),
    salary: session.income.salary,
    payday: getFinanceSummary(session).cashflow,
    playerColor: session.profile.playerColor,
    dice: { ...session.dice },
    usePlayerColorAccent: session.usePlayerColorAccent,
    showCalculatorTab: session.showCalculatorTab,
  };
  if (group === '303') {
    return { ...base, expenses303: { ...session.game303.expenses }, personalDebt303: session.game303.personalDebt };
  }
  if (group === '404') {
    const data = session.game404;
    return {
      ...base,
      gender: data.gender,
      expenses404: { ...data.expenses },
      debt404: data.debt,
      isMarried404: data.isMarried,
      children404: data.children,
    };
  }
  return { ...base, expenses: { ...session.expenses }, loanAmounts: { ...session.loanAmounts } };
}

/** Что карточка кладёт в новую партию поверх пустой. */
export function applyCard(card: ProfessionCard, base: GameSession): Partial<GameSession> {
  const patch: Partial<GameSession> = {
    income: { ...base.income, salary: card.salary },
    dice: { ...base.dice, ...card.dice },
    usePlayerColorAccent: card.usePlayerColorAccent,
    showCalculatorTab: card.showCalculatorTab,
  };
  if (card.group === '303' && card.expenses303) {
    patch.game303 = { ...base.game303, expenses: { ...card.expenses303 }, personalDebt: card.personalDebt303 ?? 0 };
  } else if (card.group === '404' && card.expenses404) {
    patch.game404 = {
      ...base.game404,
      gender: card.gender ?? base.game404.gender,
      expenses: { ...card.expenses404 },
      debt: card.debt404 ?? 0,
      isMarried: card.isMarried404 ?? false,
      children: card.children404 ?? 0,
    };
  } else if (card.expenses) {
    patch.expenses = { ...card.expenses };
    patch.loanAmounts = { ...base.loanAmounts, ...card.loanAmounts };
  }
  return patch;
}
