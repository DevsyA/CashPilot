import {
  calc303BusinessIncome,
  calc303Expenses,
  calc303RealEstateIncome,
  calc303TotalDebt,
  calc404Expenses,
  calc404OuterCashflow,
  calc404PassiveIncome,
  calcMonthlyCashFlow,
  calcPassiveIncome,
  calcRatRaceExitTarget,
  calcTotalExpenses,
  calcTotalIncome,
  can404ExitOuterCircle,
  can404Win,
  is404DebtFree,
  get404PropertyCounts,
  isOutOfRatRace,
  type GameSession,
} from './types';

export type GoalKind = 'ratRace' | 'exit303' | 'outer404' | 'win404';

export interface Requirement {
  label: string;
  done: boolean;
  /** проверяется игроком вручную — приложение не считает наличку */
  manual?: boolean;
}

export interface FinanceSummary {
  cashflow: number;
  totalIncome: number;
  totalExpenses: number;
  passiveIncome: number;
  salary: number;
  salaryLocked: boolean;
  goal: {
    kind: GoalKind;
    title: string;
    current: number;
    target: number;
    progress: number;
    met: boolean;
    requirements: Requirement[];
  };
}

const pct = (current: number, target: number) => target > 0 ? Math.min(100, Math.max(0, current / target * 100)) : 0;

export function is404SalaryLocked(session: GameSession): boolean {
  const business = session.game404.business;
  return business.some(asset => asset.type !== 'small') || business.filter(asset => asset.type === 'small').length > 1;
}

export function getFinanceSummary(session: GameSession): FinanceSummary {
  if (session.gameVersion === '303') {
    const data = session.game303;
    const realEstate = calc303RealEstateIncome(data.realEstate);
    const business = calc303BusinessIncome(data.business);
    const passiveIncome = realEstate + business;
    const totalIncome = session.income.salary + passiveIncome;
    const totalExpenses = calc303Expenses(data.expenses);
    const personalDebt = data.expenses.apartmentLoanAmount + data.expenses.carLoanAmount + calc303TotalDebt(data.personalDebt);
    const realEstateDebt = data.realEstate.reduce((sum, asset) => sum + asset.loanPrincipal, 0);
    const requirements: Requirement[] = [
      { label: 'Пассивный доход от $50 000', done: passiveIncome >= 50000 },
      { label: 'Все долги и кредиты погашены', done: personalDebt === 0 && realEstateDebt === 0 },
      { label: '$1 000 000 наличными', done: false, manual: true },
    ];
    return {
      cashflow: totalIncome - totalExpenses,
      totalIncome,
      totalExpenses,
      passiveIncome,
      salary: session.income.salary,
      salaryLocked: data.business.length > 1,
      goal: {
        kind: 'exit303',
        title: 'Выход на скоростную дорожку',
        current: passiveIncome,
        target: 50000,
        progress: pct(passiveIncome, 50000),
        met: requirements.every(item => item.done || item.manual),
        requirements,
      },
    };
  }

  if (session.gameVersion === '404') {
    const data = session.game404;
    const salaryLocked = is404SalaryLocked(session);
    const salary = salaryLocked ? 0 : session.income.salary;
    const passiveIncome = calc404PassiveIncome(data);
    const totalIncome = salary + passiveIncome;
    const totalExpenses = calc404Expenses(data);
    const counts = get404PropertyCounts(data.property);
    const outerOpen = data.onOuterCircle;
    const outerCashflow = calc404OuterCashflow(data);
    const debtFree = { label: 'Нет долгов и кредитов', done: is404DebtFree(data) };
    const requirements: Requirement[] = outerOpen
      ? [
        { label: 'Пассивный доход от $50 000', done: passiveIncome >= 50000 },
        debtFree,
        { label: `Причуды: ${Math.min(data.whims.length, 3)} из 3`, done: data.whims.length >= 3 },
        { label: 'Квартира и машина', done: counts.apartment >= 1 && counts.car >= 1 },
        { label: 'Коттедж', done: counts.cottage >= 1 },
        { label: 'Яхта', done: counts.yacht >= 1 },
        { label: 'Самолёт', done: counts.plane >= 1 },
        { label: '$5 000 000 наличными', done: false, manual: true },
      ]
      : [
        { label: 'Cashflow без зарплаты от $50 000', done: outerCashflow >= 50000 },
        { label: 'Своя квартира', done: counts.apartment >= 1 },
        { label: 'Своя машина', done: counts.car >= 1 },
        debtFree,
        { label: '$3 000 000 наличными', done: false, manual: true },
      ];
    return {
      cashflow: totalIncome - totalExpenses,
      totalIncome,
      totalExpenses,
      passiveIncome,
      salary,
      salaryLocked,
      goal: {
        kind: outerOpen ? 'win404' : 'outer404',
        title: outerOpen ? 'Победа в Cashflow 404' : 'Выход на внешний круг',
        current: outerOpen ? passiveIncome : outerCashflow,
        target: 50000,
        progress: pct(requirements.filter(item => item.done).length, requirements.filter(item => !item.manual).length),
        met: outerOpen ? can404Win(data) : can404ExitOuterCircle(data),
        requirements,
      },
    };
  }

  const passiveIncome = calcPassiveIncome(session.assets);
  const target = calcRatRaceExitTarget(session.expenses, session.gameVersion);
  const expenses = calcTotalExpenses(session.expenses);
  const met = isOutOfRatRace(session.assets, session.expenses, session.gameVersion);
  return {
    cashflow: calcMonthlyCashFlow(session.income, session.assets, session.expenses),
    totalIncome: calcTotalIncome(session.income, session.assets),
    totalExpenses: expenses,
    passiveIncome,
    salary: session.income.salary,
    salaryLocked: false,
    goal: {
      kind: 'ratRace',
      title: 'Выход из крысиных бегов',
      current: passiveIncome,
      target,
      progress: expenses > 0 ? pct(passiveIncome, target) : 0,
      met,
      requirements: [
        {
          label: session.gameVersion === '202'
            ? 'Пассивный доход больше двойных расходов'
            : 'Пассивный доход больше расходов',
          done: met,
        },
      ],
    },
  };
}
