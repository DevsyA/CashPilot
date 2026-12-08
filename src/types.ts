import { generateId } from './utils';

// =============================================
// Cashflow 101/202 — Полная модель данных
// Соответствует бумажным бланкам игры
// =============================================

export type GameVersion = '101' | '202' | '303' | '404';
export type DiceAnimationStyle = 'classic' | 'flip' | 'shake' | 'tumble' | 'pulse' | 'chaos';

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
  owner?: 'current' | 'other';
  ownerName?: string;
  ownershipPercent?: number; // доля текущего игрока, если владеет не целиком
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
  cost?: number;              // legacy: больше не используется в UI
  quantity: number;            // количество контрактов
  expiresInTurns: number;     // через сколько кругов истекает
  status: 'active' | 'exercised' | 'expired';
  executionPrice?: number;
}

// --- Короткая продажа (Cashflow 202) ---
export interface ShortSale {
  id: string;
  assetName: string;
  numberOfShares: number;
  pricePerShare: number;      // цена на момент открытия короткой продажи
  currentPrice?: number;      // legacy: больше не используется в UI
  status?: 'active' | 'exercised';
  executionPrice?: number;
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

// --- Справочные суммы кредитов рядом с платежами ---
// Не участвуют в расчетах, нужны только для понимания "остаток/платеж".
export interface LoanAmountsData {
  homeMortgage: number;
  schoolLoan: number;
  carLoan: number;
  creditCard: number;
  retailDebt: number;
  bankLoan: number;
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
  stocks: StockAsset[];
  realEstate: RealEstateAsset[];
  business: BusinessAsset[];
}

// --- Скоростная дорожка ---
export interface FastTrackAsset {
  id: string;
  description: string;
  cost: number;
  cashFlow: number;
}

export interface FastTrackData {
  active: boolean;
  cashFlowDayIncome: number;  // пассивный доход на момент выхода
  targetIncome: number;       // цель: пассивный доход на момент выхода + $50 000
  assets: FastTrackAsset[];
  /** 202: для победы кроме дохода нужна своя мечта или две чужие */
  dream?: 'own' | 'others' | null;
}

// --- Cashflow 303 ---
export interface Expenses303Data {
  apartmentUtilities: number;
  foodAndMedicine: number;
  education: number;
  clothes: number;
  communication: number;
  transport: number;
  childExpensePerChild: number;
  numberOfChildren: number;
  apartmentLoanAmount: number;
  apartmentLoanPayment: number;
  carLoanAmount: number;
  carLoanPayment: number;
  grandmaCare: number;
  grandpaCare: number;
}

export interface Stock303Asset {
  id: string;
  name: string;
  quantity: number;
  price: number;
}

export interface RealEstate303Asset {
  id: string;
  description: string;
  cost: number;
  downPayment: number;
  loanPrincipal: number;
  loanPayment: number;
  rent: number;
}

export interface Car303Asset {
  id: string;
  name: string;
  purchasePrice: number;
}

export interface Land303Asset {
  id: string;
  acres: number;
  pricePerAcre: number;
}

export type Business303Type = 'small' | 'large';

export interface Business303Asset {
  id: string;
  type: Business303Type;
  name: string;
  income: number;
}

export interface Game303Data {
  expenses: Expenses303Data;
  stocks: Stock303Asset[];
  realEstate: RealEstate303Asset[];
  business: Business303Asset[];
  cars: Car303Asset[];
  land: Land303Asset[];
  personalDebt: number;
}

// --- Cashflow 404 ---
export const STOCK_404_NAMES = ['HGM', 'TO', 'TP', 'NV', 'NET'] as const;
export type Stock404Name = typeof STOCK_404_NAMES[number];
export type Business404Type = 'corruptLarge' | 'large' | 'medium' | 'small';

export interface Stock404Asset {
  id: string;
  name: Stock404Name;
  quantity: number;
  price: number;
}

export interface Business404Asset {
  id: string;
  type: Business404Type;
  name: string;
  income: number;
  /** стоимость при покупке, указывать необязательно */
  cost?: number;
}

export type PersonalProperty404Type = 'apartment' | 'car' | 'cottage' | 'yacht' | 'plane';

export interface PersonalProperty404Asset {
  id: string;
  type: PersonalProperty404Type;
  name: string;
  cost: number;
}

export interface Whim404Asset {
  id: string;
  name: string;
  cost: number;
}

export interface Expenses404Data {
  rentHousing: number;
  food: number;
  clothes: number;
  transport: number;
  phone: number;
  loanAmount: number;
  loanPayment: number;
}

export type Gender404 = 'male' | 'female';

export interface Game404Data {
  cash: number;
  /** игрок вышел на внешний круг (отмечается кнопкой, когда выполнены условия) */
  onOuterCircle: boolean;
  gender: Gender404;
  isMarried: boolean;
  children: number;
  whims: Whim404Asset[];
  debt: number;
  expenses: Expenses404Data;
  stocks: Stock404Asset[];
  business: Business404Asset[];
  property: PersonalProperty404Asset[];
}

// --- История и статистика партии (для «Итогов») ---
export interface HistoryPoint {
  at: number;
  passive: number;
  cashflow: number;
}

export interface GameStats {
  diceRolls: number;
  sixes: number;
  deals: number;
  undos: number;
}

export function createDefaultStats(): GameStats {
  return { diceRolls: 0, sixes: 0, deals: 0, undos: 0 };
}

// --- Полная игровая сессия ---
export interface GameSession {
  id: string;
  gameVersion: GameVersion;
  gameVersionLocked: boolean;
  profile: {
    name: string;
    profession: string;
    playerColor: string;
  };
  dice: {
    color: string;
    animation: DiceAnimationStyle;
    soundEnabled: boolean;
    voiceEnabled: boolean;
  };
  income: IncomeStatement;
  expenses: ExpenseStatement;
  loanAmounts: LoanAmountsData;
  assets: AssetsData;
  liabilities: LiabilitiesData;
  // Cashflow 202
  options: OptionContract[];
  shortSales: ShortSale[];
  showCalculatorTab: boolean;
  usePlayerColorAccent: boolean;
  // Game Log
  turnNumber: number;
  // Скоростная дорожка
  fastTrack: FastTrackData | null;
  game303: Game303Data;
  game404: Game404Data;
  /** точки пассивного дохода после каждой сделки */
  history: HistoryPoint[];
  stats: GameStats;
  /** когда объявлена победа (для итогов) */
  wonAt?: number | null;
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
  return assets.realEstate.reduce((sum, r) => sum + calcRealEstatePlayerShare(r.cashFlow, r), 0);
}

export function getRealEstateOwnershipPercent(asset: Pick<RealEstateAsset, 'owner' | 'ownershipPercent'>): number {
  const rawPercent = asset.ownershipPercent ?? 100;
  return Math.max(0, Math.min(100, rawPercent));
}

export function calcRealEstatePlayerShare(value: number, asset: Pick<RealEstateAsset, 'owner' | 'ownershipPercent'>): number {
  return value * getRealEstateOwnershipPercent(asset) / 100;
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

export function calcRatRaceExitTarget(exp: ExpenseStatement, gameVersion: GameVersion): number {
  const expenses = calcTotalExpenses(exp);
  return gameVersion === '202' ? expenses * 2 + 1 : expenses + 1;
}

/** Вышел из крысиных бегов? Для 101 нужен +$1 к расходам, для 202 — 2× расходы + $1. */
export function isOutOfRatRace(assets: AssetsData, exp: ExpenseStatement, gameVersion: GameVersion = '101'): boolean {
  const passive = calcPassiveIncome(assets);
  const target = calcRatRaceExitTarget(exp, gameVersion);
  return passive > 0 && passive >= target;
}

export function createDefault303Data(): Game303Data {
  return {
    expenses: {
      apartmentUtilities: 0,
      foodAndMedicine: 0,
      education: 0,
      clothes: 0,
      communication: 0,
      transport: 0,
      childExpensePerChild: 0,
      numberOfChildren: 0,
      apartmentLoanAmount: 0,
      apartmentLoanPayment: 0,
      carLoanAmount: 0,
      carLoanPayment: 0,
      grandmaCare: 0,
      grandpaCare: 0,
    },
    stocks: [],
    realEstate: [],
    business: [],
    cars: [],
    land: [],
    personalDebt: 0,
  };
}

export function calc303Expenses(expenses: Expenses303Data): number {
  return (
    expenses.apartmentUtilities +
    expenses.foodAndMedicine +
    expenses.education +
    expenses.clothes +
    expenses.communication +
    expenses.transport +
    expenses.childExpensePerChild * expenses.numberOfChildren +
    expenses.apartmentLoanPayment +
    expenses.carLoanPayment +
    expenses.grandmaCare +
    expenses.grandpaCare
  );
}

export function calc303RealEstateIncome(realEstate: RealEstate303Asset[]): number {
  return realEstate.reduce((sum, asset) => sum + asset.rent - asset.loanPayment, 0);
}

export function calc303BusinessIncome(business: Business303Asset[]): number {
  return business.reduce((sum, asset) => sum + asset.income, 0);
}

export function calc303TotalDebt(debt: number): number {
  return Math.max(0, Math.min(10000, debt));
}

export function createDefault404Data(): Game404Data {
  return {
    cash: 0,
    onOuterCircle: false,
    gender: 'male',
    isMarried: false,
    children: 0,
    whims: [],
    debt: 0,
    expenses: {
      rentHousing: 0,
      food: 0,
      clothes: 0,
      transport: 0,
      phone: 0,
      loanAmount: 0,
      loanPayment: 0,
    },
    stocks: [],
    business: [],
    property: [],
  };
}

export function clamp404Debt(value: number): number {
  return Math.max(0, Math.min(10000, value));
}

export function clamp404Cash(value: number): number {
  return Math.max(-10000, value);
}

export function calc404StockIncome(_stocks: Stock404Asset[]): number {
  return 0;
}

export function calc404BusinessIncome(business: Business404Asset[]): number {
  return business.reduce((sum, asset) => sum + asset.income, 0);
}

export function calc404PassiveIncome(data: Game404Data): number {
  return calc404StockIncome(data.stocks) + calc404BusinessIncome(data.business);
}

export function get404PropertyCounts(property: PersonalProperty404Asset[]): Record<PersonalProperty404Type, number> {
  return property.reduce<Record<PersonalProperty404Type, number>>((counts, asset) => {
    counts[asset.type] += 1;
    return counts;
  }, {
    apartment: 0,
    car: 0,
    cottage: 0,
    yacht: 0,
    plane: 0,
  });
}

export function calc404PropertyExpenses(property: PersonalProperty404Asset[]): number {
  const counts = get404PropertyCounts(property);
  return (
    counts.apartment * 200 +
    counts.car * 600 +
    counts.cottage * 1000 +
    counts.yacht * 1500 +
    counts.plane * 5000
  );
}

/** Дети по правилам 404: у мужчины они есть только пока он в браке. */
export function get404Children(data: Game404Data): number {
  return data.gender === 'male' && !data.isMarried ? 0 : data.children;
}

/** За скольких детей платит сам игрок: замужней женщине детей оплачивает муж. */
export function get404PaidChildren(data: Game404Data): number {
  return data.gender === 'female' && data.isMarried ? 0 : get404Children(data);
}

export function calc404Expenses(data: Game404Data): number {
  const exp = data.expenses;
  const propertyCounts = get404PropertyCounts(data.property);
  return (
    (propertyCounts.apartment > 0 ? 0 : exp.rentHousing) +
    exp.food +
    exp.clothes +
    (propertyCounts.car > 0 ? 0 : exp.transport) +
    exp.phone +
    exp.loanPayment +
    get404PaidChildren(data) * 300 +
    calc404PropertyExpenses(data.property)
  );
}

/** Нет ни долгов, ни непогашенного кредита: условие и выхода на внешний круг, и победы. */
export function is404DebtFree(data: Game404Data): boolean {
  return data.debt === 0 && data.expenses.loanAmount === 0;
}

/** Cashflow для выхода на внешний круг: прибыль от бизнесов минус расходы, без зарплаты (игрок должен уволиться). */
export function calc404OuterCashflow(data: Game404Data): number {
  return calc404PassiveIncome(data) - calc404Expenses(data);
}

/** Условия выхода на внешний круг, которые считает приложение ($3 000 000 наличными игрок проверяет сам). */
export function can404ExitOuterCircle(data: Game404Data): boolean {
  const propertyCounts = get404PropertyCounts(data.property);
  return (
    propertyCounts.apartment >= 1 &&
    propertyCounts.car >= 1 &&
    calc404OuterCashflow(data) >= 50000 &&
    is404DebtFree(data)
  );
}

export function can404Win(data: Game404Data): boolean {
  const propertyCounts = get404PropertyCounts(data.property);
  return (
    is404DebtFree(data) &&
    data.whims.length >= 3 &&
    propertyCounts.apartment >= 1 &&
    propertyCounts.car >= 1 &&
    propertyCounts.cottage >= 1 &&
    propertyCounts.yacht >= 1 &&
    propertyCounts.plane >= 1 &&
    calc404PassiveIncome(data) >= 50000
  );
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
    gameVersionLocked: false,
    profile: {
      name: '',
      profession: '',
      playerColor: '',
    },
    dice: {
      color: '#1d293b',
      animation: 'classic',
      soundEnabled: false,
      voiceEnabled: false,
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
    loanAmounts: {
      homeMortgage: 0,
      schoolLoan: 0,
      carLoan: 0,
      creditCard: 0,
      retailDebt: 0,
      bankLoan: 0,
    },
    assets: {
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
    showCalculatorTab: true,
    usePlayerColorAccent: true,
    turnNumber: 1,
    fastTrack: null,
    game303: createDefault303Data(),
    game404: createDefault404Data(),
    history: [],
    stats: createDefaultStats(),
    wonAt: null,
    createdAt: now,
    updatedAt: now,
  };
}
