import { generateId } from './utils';

// =============================================
// Cashflow 101/202 — Полная модель данных
// Соответствует бумажным бланкам игры
// =============================================

export type GameVersion = '101' | '202';

// --- Активы: Акции/Фонды ---
export interface StockAsset {
  id: string;
  name: string;
  numberOfShares: number;
  costPerShare: number;
  dividendPerShare: number; // дивиденд/процент на акцию
}

// --- Активы: Недвижимость ---
export interface RealEstateAsset {
  id: string;
  description: string;
  downPayment: number;  // первоначальный взнос
  cost: number;         // полная стоимость
  mortgage: number;     // остаток ипотеки (пассив)
  cashFlow: number;     // ежемесячный денежный поток
}

// --- Активы: Бизнес ---
export interface BusinessAsset {
  id: string;
  description: string;
  downPayment: number;
  cost: number;
  liability: number;    // долг по бизнесу
  cashFlow: number;
}

// --- Опцион (Cashflow 202) ---
export type OptionType = 'call' | 'put';

export interface OptionContract {
  id: string;
  assetName: string;          // на какой актив (акция, недвижимость и т.п.)
  type: OptionType;           // call (покупка) / put (продажа)
  strikePrice: number;        // цена исполнения
  cost: number;               // стоимость опциона (премия)
  quantity: number;            // количество контрактов
  expiresInTurns: number;     // через сколько кругов истекает
  status: 'active' | 'exercised' | 'expired';
}

// --- Короткая продажа (Cashflow 202) ---
export interface ShortSale {
  id: string;
  assetName: string;
  numberOfShares: number;
  pricePerShare: number;      // цена продажи
  currentPrice: number;       // текущая цена
}

// --- Основная модель доходов ---
// salary — ручной ввод; дивиденды и CF рассчитываются автоматически из активов
export interface IncomeStatement {
  salary: number;
}

// --- Расходы ---
export interface ExpenseStatement {
  taxes: number;
  homeMortgagePayment: number;
  schoolLoanPayment: number;
  carLoanPayment: number;
  creditCardPayment: number;
  retailPayment: number;
  otherExpenses: number;
  childExpensePerChild: number;
  numberOfChildren: number;
  bankLoanPayment: number;
}

// --- Пассивы (долговые обязательства) ---
export interface LiabilitiesData {
  homeMortgage: number;
  schoolLoans: number;
  carLoans: number;
  creditCards: number;
  retailDebt: number;
  bankLoan: number;
}

// --- Активы (балансовый лист) ---
export interface AssetsData {
  savings: number;
  stocks: StockAsset[];
  realEstate: RealEstateAsset[];
  business: BusinessAsset[];
}

// --- Полная игровая сессия ---
export interface GameSession {
  id: string;
  gameVersion: GameVersion;
  profile: {
    name: string;
    profession: string;
  };
  income: IncomeStatement;
  expenses: ExpenseStatement;
  assets: AssetsData;
  liabilities: LiabilitiesData;
  // Cashflow 202
  options: OptionContract[];
  shortSales: ShortSale[];
  createdAt: number;
  updatedAt: number;
}

// =============================================
//    Авто-расчёт доходов из активов
// =============================================

/** Сумма дивидендов со всех акций/фондов */
export function calcDividends(assets: AssetsData): number {
  return assets.stocks.reduce((sum, s) => sum + s.numberOfShares * s.dividendPerShare, 0);
}

/** Суммарный денежный поток от недвижимости */
export function calcRealEstateCF(assets: AssetsData): number {
  return assets.realEstate.reduce((sum, r) => sum + r.cashFlow, 0);
}

/** Суммарный денежный поток от бизнесов */
export function calcBusinessCF(assets: AssetsData): number {
  return assets.business.reduce((sum, b) => sum + b.cashFlow, 0);
}

/** Пассивный доход = дивиденды + CF недвижимости + CF бизнесов */
export function calcPassiveIncome(assets: AssetsData): number {
  return calcDividends(assets) + calcRealEstateCF(assets) + calcBusinessCF(assets);
}

/** Общий доход = зарплата + пассивный доход */
export function calcTotalIncome(inc: IncomeStatement, assets: AssetsData): number {
  return inc.salary + calcPassiveIncome(assets);
}

export function calcTotalExpenses(exp: ExpenseStatement): number {
  return (
    exp.taxes +
    exp.homeMortgagePayment +
    exp.schoolLoanPayment +
    exp.carLoanPayment +
    exp.creditCardPayment +
    exp.retailPayment +
    exp.otherExpenses +
    exp.childExpensePerChild * exp.numberOfChildren +
    exp.bankLoanPayment
  );
}

/** Payday = общий доход − общие расходы */
export function calcMonthlyCashFlow(inc: IncomeStatement, assets: AssetsData, exp: ExpenseStatement): number {
  return calcTotalIncome(inc, assets) - calcTotalExpenses(exp);
}

/** Вышел из крысиных бегов? Пассивный доход ≥ расходы */
export function isOutOfRatRace(assets: AssetsData, exp: ExpenseStatement): boolean {
  return calcPassiveIncome(assets) >= calcTotalExpenses(exp);
}

// =============================================
//      Фабрика новой сессии
// =============================================

export function createDefaultSession(): GameSession {
  const id = generateId();
  const now = Date.now();
  return {
    id,
    gameVersion: '101',
    profile: {
      name: '',
      profession: '',
    },
    income: {
      salary: 0,
    },
    expenses: {
      taxes: 0,
      homeMortgagePayment: 0,
      schoolLoanPayment: 0,
      carLoanPayment: 0,
      creditCardPayment: 0,
      retailPayment: 0,
      otherExpenses: 0,
      childExpensePerChild: 0,
      numberOfChildren: 0,
      bankLoanPayment: 0,
    },
    assets: {
      savings: 0,
      stocks: [],
      realEstate: [],
      business: [],
    },
    liabilities: {
      homeMortgage: 0,
      schoolLoans: 0,
      carLoans: 0,
      creditCards: 0,
      retailDebt: 0,
      bankLoan: 0,
    },
    options: [],
    shortSales: [],
    createdAt: now,
    updatedAt: now,
  };
}
