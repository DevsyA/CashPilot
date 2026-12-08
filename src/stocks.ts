import type { StockAsset } from './types';

export const sameTicker = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();

const round2 = (value: number) => Math.round(value * 100) / 100;

/** Две партии одной акции → одна позиция: количество складывается, цена и дивиденд — средневзвешенные. */
function combine(base: StockAsset, extra: StockAsset): StockAsset {
  const shares = base.numberOfShares + extra.numberOfShares;
  const weighted = (pick: (s: StockAsset) => number) => shares > 0
    ? round2((pick(base) * base.numberOfShares + pick(extra) * extra.numberOfShares) / shares)
    : pick(extra);
  return {
    ...base,
    numberOfShares: shares,
    costPerShare: weighted(s => s.costPerShare),
    dividendPerShare: weighted(s => s.dividendPerShare),
  };
}

/**
 * Сохраняет покупку или правку акции (101/202). Если такая акция уже есть,
 * партия вливается в неё — в списке всегда одна строка на тикер.
 */
export function upsertStock(stocks: StockAsset[], lot: StockAsset, editingId: string | null): StockAsset[] {
  const index = editingId ? stocks.findIndex(s => s.id === editingId) : -1;
  const rest = index >= 0 ? stocks.filter((_, i) => i !== index) : stocks;
  const twin = rest.find(s => sameTicker(s.name, lot.name));
  if (twin) return rest.map(s => s.id === twin.id ? combine(s, lot) : s);
  if (index >= 0) return [...rest.slice(0, index), lot, ...rest.slice(index)];
  return [...rest, lot];
}

/** Склеивает дубли, накопленные до объединения (миграция старых партий). */
export function mergeDuplicateStocks(stocks: StockAsset[]): StockAsset[] {
  return stocks.reduce<StockAsset[]>((list, stock) => upsertStock(list, stock, null), []);
}
